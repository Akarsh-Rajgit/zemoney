import pytest
from app import create_app, db as _db
from app import bcrypt
from app.models import Role, Organization, User


@pytest.fixture(scope="session")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.create_all()
        _seed_roles()
        yield app
        _db.drop_all()


@pytest.fixture(scope="function")
def db(app):
    with app.app_context():
        yield _db
        _db.session.rollback()


@pytest.fixture(scope="function")
def client(app):
    return app.test_client()


@pytest.fixture(scope="function")
def auth_headers(client, app):
    with app.app_context():
        org = Organization(name="Test Org")
        _db.session.add(org)
        _db.session.flush()
        role = Role.query.filter_by(name="admin").first()
        user = User(
            organization_id=org.id, role_id=role.id,
            name="Test Admin", email="admin@testorg.com",
            password_hash=bcrypt.generate_password_hash("Test@1234").decode(),
        )
        _db.session.add(user)
        _db.session.commit()

    res = client.post("/api/v1/auth/login", json={"email": "admin@testorg.com", "password": "Test@1234"})
    token = res.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _seed_roles():
    for name, display, perms in [
        ("admin", "Administrator", {
            "invoices": ["read","write","delete"], "customers": ["read","write","delete"],
            "vendors": ["read","write","delete"], "purchase_orders": ["read","write","delete","approve"],
            "reports": ["read"], "users": ["read","write","delete"],
        }),
        ("accountant", "Accountant", {"invoices": ["read","write"], "customers": ["read","write"]}),
        ("employee",   "Employee",   {}),
    ]:
        if not Role.query.filter_by(name=name).first():
            _db.session.add(Role(name=name, display_name=display, permissions=perms))
    _db.session.commit()
