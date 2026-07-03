from datetime import date, timedelta

def _make_customer(client, headers):
    res = client.post("/api/v1/customers/", json={"name":"Test Customer"}, headers=headers)
    return res.get_json()["customer"]["id"]

def _payload(cid):
    today = date.today().isoformat()
    due = (date.today()+timedelta(days=30)).isoformat()
    return {"customer_id": cid, "invoice_date": today, "due_date": due,
            "items": [{"description":"Dev work","quantity":10,"unit_price":1500,"gst_rate":18}]}

def test_create_invoice(client, auth_headers):
    cid = _make_customer(client, auth_headers)
    res = client.post("/api/v1/invoices/", json=_payload(cid), headers=auth_headers)
    assert res.status_code == 201
    inv = res.get_json()["invoice"]
    assert inv["invoice_number"].startswith("INV-")
    assert float(inv["total_amount"]) == 17700.00   # 10×1500 + 18% GST

def test_list_invoices(client, auth_headers):
    res = client.get("/api/v1/invoices/", headers=auth_headers)
    assert res.status_code == 200
    assert "invoices" in res.get_json()

def test_get_invoice(client, auth_headers):
    cid = _make_customer(client, auth_headers)
    iid = client.post("/api/v1/invoices/", json=_payload(cid), headers=auth_headers).get_json()["invoice"]["id"]
    assert client.get(f"/api/v1/invoices/{iid}", headers=auth_headers).status_code == 200

def test_delete_invoice(client, auth_headers):
    cid = _make_customer(client, auth_headers)
    iid = client.post("/api/v1/invoices/", json=_payload(cid), headers=auth_headers).get_json()["invoice"]["id"]
    assert client.delete(f"/api/v1/invoices/{iid}", headers=auth_headers).status_code == 200

def test_invoice_not_found(client, auth_headers):
    assert client.get("/api/v1/invoices/nonexistent", headers=auth_headers).status_code == 404
