def test_register(client):
    res = client.post("/api/v1/auth/register", json={
        "org_name": "Acme Ltd", "name": "John Doe",
        "email": "john@acme.com", "password": "Secure@123",
    })
    assert res.status_code == 201
    assert res.get_json()["user"]["email"] == "john@acme.com"

def test_register_duplicate(client):
    payload = {"org_name":"X","name":"A","email":"dup@x.com","password":"Secure@123"}
    client.post("/api/v1/auth/register", json=payload)
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409

def test_register_weak_password(client):
    assert client.post("/api/v1/auth/register", json={
        "org_name":"Y","name":"B","email":"b@y.com","password":"short"
    }).status_code == 400

def test_login_success(client):
    client.post("/api/v1/auth/register", json={
        "org_name":"Lo","name":"U","email":"u@lo.com","password":"Login@123"})
    res = client.post("/api/v1/auth/login", json={"email":"u@lo.com","password":"Login@123"})
    assert res.status_code == 200
    assert "access_token" in res.get_json()

def test_login_wrong_password(client):
    assert client.post("/api/v1/auth/login", json={
        "email":"nobody@x.com","password":"wrong"}).status_code == 401

def test_me(client, auth_headers):
    res = client.get("/api/v1/auth/me", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["role"] == "admin"

def test_me_unauthenticated(client):
    assert client.get("/api/v1/auth/me").status_code == 401
