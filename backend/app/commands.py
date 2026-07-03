import click
from app import db

def register_commands(app):
    @app.cli.command("seed-data")
    def seed_data():
        from app.models import Role
        roles = [
            {"name": "admin", "display_name": "Administrator", "permissions": {
                "invoices": ["read","write","delete"], "customers": ["read","write","delete"],
                "vendors": ["read","write","delete"], "purchase_orders": ["read","write","delete","approve"],
                "reports": ["read"], "users": ["read","write","delete"], "settings": ["read","write"]}},
            {"name": "accountant", "display_name": "Accountant", "permissions": {
                "invoices": ["read","write"], "customers": ["read","write"],
                "vendors": ["read","write"], "purchase_orders": ["read","write","approve"],
                "reports": ["read"], "users": [], "settings": ["read"]}},
            {"name": "employee", "display_name": "Employee", "permissions": {
                "invoices": ["read"], "customers": ["read"],
                "vendors": ["read"], "purchase_orders": ["read","write"],
                "reports": [], "users": [], "settings": []}},
        ]
        for r in roles:
            existing = Role.query.filter_by(name=r["name"]).first()
            if not existing:
                db.session.add(Role(**r))
                click.echo(f"  ✓ Created role: {r['name']}")
            else:
                existing.permissions = r["permissions"]
                click.echo(f"  ↺ Updated role: {r['name']}")
        db.session.commit()
        click.echo("Seed complete.")

    @app.cli.command("create-admin")
    @click.option("--org-name", prompt="Organisation name")
    @click.option("--name", prompt="Admin full name")
    @click.option("--email", prompt="Admin email")
    @click.option("--password", prompt=True, hide_input=True, confirmation_prompt=True)
    def create_admin(org_name, name, email, password):
        from app.models import Organization, User, Role
        from app import bcrypt
        role = Role.query.filter_by(name="admin").first()
        if not role:
            click.echo("Run 'flask seed-data' first."); return
        if User.query.filter_by(email=email.lower()).first():
            click.echo(f"Email {email} already registered."); return
        org = Organization(name=org_name)
        db.session.add(org); db.session.flush()
        user = User(organization_id=org.id, role_id=role.id, name=name,
                    email=email.lower(),
                    password_hash=bcrypt.generate_password_hash(password).decode())
        db.session.add(user); db.session.commit()
        click.echo(f"✓ Admin '{name}' created for '{org_name}'.")
