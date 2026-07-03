from decimal import Decimal
from datetime import date
from flask import Blueprint, request, jsonify, send_file, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models import Invoice, InvoiceItem, Customer, Payment, Organization
from app.middleware.rbac import require_permission, get_current_org_id
from app.utils.audit import log_action

invoices_bp = Blueprint("invoices", __name__)

def _num(org_id):
    from app.models import Invoice
    today = date.today()
    fy = today.year if today.month >= 4 else today.year - 1
    prefix = f"INV-{fy}-"
    count = Invoice.query.filter(Invoice.organization_id==org_id, Invoice.invoice_number.like(f"{prefix}%")).count()
    return f"{prefix}{str(count+1).zfill(4)}"

def _calc(invoice, org):
    from decimal import Decimal, ROUND_HALF_UP
    two = Decimal("0.01")
    is_interstate = (invoice.place_of_supply and org.state and
                     invoice.place_of_supply.upper() != org.state.upper())
    sub = disc = cgst = sgst = igst = Decimal("0")
    for item in invoice.items:
        gross = (Decimal(str(item.quantity)) * Decimal(str(item.unit_price))).quantize(two, ROUND_HALF_UP)
        d = (gross * Decimal(str(item.discount_percent or 0)) / 100).quantize(two, ROUND_HALF_UP)
        taxable = gross - d
        rate = Decimal(str(item.gst_rate))
        if is_interstate:
            _igst = (taxable * rate / 100).quantize(two, ROUND_HALF_UP)
            _cgst = _sgst = Decimal("0")
        else:
            _cgst = _sgst = (taxable * rate / 2 / 100).quantize(two, ROUND_HALF_UP)
            _igst = Decimal("0")
        tax = _cgst + _sgst + _igst
        item.amount = taxable; item.cgst_rate = Decimal("0") if is_interstate else rate/2
        item.sgst_rate = Decimal("0") if is_interstate else rate/2
        item.igst_rate = rate if is_interstate else Decimal("0")
        item.tax_amount = tax; item.total = taxable + tax
        sub += gross; disc += d; cgst += _cgst; sgst += _sgst; igst += _igst
    invoice.subtotal = sub; invoice.discount_amount = disc
    invoice.cgst_amount = cgst; invoice.sgst_amount = sgst; invoice.igst_amount = igst
    invoice.total_amount = (sub - disc + cgst + sgst + igst).quantize(two, ROUND_HALF_UP)
    invoice.outstanding_amount = invoice.total_amount - invoice.paid_amount

@invoices_bp.get("/")
@jwt_required()
@require_permission("invoices","read")
def list_invoices():
    org_id = get_current_org_id()
    page = request.args.get("page",1,type=int)
    per_page = min(request.args.get("per_page",20,type=int),100)
    q = Invoice.query.filter_by(organization_id=org_id, is_deleted=False)
    if request.args.get("status"): q = q.filter(Invoice.status==request.args["status"])
    if request.args.get("search"):
        s = request.args["search"]
        q = q.join(Customer).filter(db.or_(Invoice.invoice_number.ilike(f"%{s}%"), Customer.name.ilike(f"%{s}%")))
    p = q.order_by(Invoice.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({"invoices": [_summary(i) for i in p.items],
                    "pagination": {"total": p.total,"pages": p.pages,"page": page,"per_page": per_page}}), 200

@invoices_bp.post("/")
@jwt_required()
@require_permission("invoices","write")
def create_invoice():
    org_id = get_current_org_id(); actor = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    customer = Customer.query.filter_by(id=data.get("customer_id"), organization_id=org_id, is_deleted=False).first()
    if not customer: return jsonify({"error": "Customer not found"}), 404
    if not data.get("items"): return jsonify({"error": "At least one item required"}), 400
    try:
        inv = Invoice(organization_id=org_id, customer_id=customer.id, created_by_id=actor,
                      invoice_number=_num(org_id),
                      invoice_date=date.fromisoformat(data["invoice_date"]),
                      due_date=date.fromisoformat(data["due_date"]),
                      place_of_supply=data.get("place_of_supply"),
                      notes=data.get("notes"), terms_and_conditions=data.get("terms_and_conditions"),
                      status=data.get("status","draft"))
        db.session.add(inv); db.session.flush()
        for it in data["items"]:
            db.session.add(InvoiceItem(invoice_id=inv.id, description=it["description"],
                hsn_sac_code=it.get("hsn_sac_code"), quantity=Decimal(str(it["quantity"])),
                unit=it.get("unit"), unit_price=Decimal(str(it["unit_price"])),
                discount_percent=Decimal(str(it.get("discount_percent",0))),
                gst_rate=Decimal(str(it["gst_rate"])), amount=Decimal("0"), total=Decimal("0")))
        db.session.flush()
        _calc(inv, Organization.query.get(org_id))
        db.session.commit()
        log_action(actor, org_id, "CREATE", "Invoice", inv.id, new_data={"invoice_number": inv.invoice_number})
        return jsonify({"message": "Invoice created", "invoice": _detail(inv)}), 201
    except Exception as e:
        db.session.rollback(); current_app.logger.error(f"Invoice create: {e}")
        return jsonify({"error": str(e)}), 500

@invoices_bp.get("/<iid>")
@jwt_required()
@require_permission("invoices","read")
def get_invoice(iid):
    inv = Invoice.query.filter_by(id=iid, organization_id=get_current_org_id(), is_deleted=False).first_or_404()
    return jsonify({"invoice": _detail(inv)}), 200

@invoices_bp.put("/<iid>")
@jwt_required()
@require_permission("invoices","write")
def update_invoice(iid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    inv = Invoice.query.filter_by(id=iid, organization_id=org_id, is_deleted=False).first_or_404()
    if inv.status in ("paid","cancelled"): return jsonify({"error": f"Cannot edit {inv.status} invoice"}), 422
    data = request.get_json(silent=True) or {}
    if "due_date" in data: inv.due_date = date.fromisoformat(data["due_date"])
    if "notes" in data: inv.notes = data["notes"]
    if "status" in data: inv.status = data["status"]
    if "items" in data:
        InvoiceItem.query.filter_by(invoice_id=inv.id).delete()
        for it in data["items"]:
            db.session.add(InvoiceItem(invoice_id=inv.id, description=it["description"],
                quantity=Decimal(str(it["quantity"])), unit_price=Decimal(str(it["unit_price"])),
                discount_percent=Decimal(str(it.get("discount_percent",0))),
                gst_rate=Decimal(str(it["gst_rate"])), amount=Decimal("0"), total=Decimal("0")))
    _calc(inv, Organization.query.get(org_id))
    db.session.commit(); log_action(actor, org_id, "UPDATE", "Invoice", inv.id)
    return jsonify({"message": "Updated", "invoice": _detail(inv)}), 200

@invoices_bp.delete("/<iid>")
@jwt_required()
@require_permission("invoices","delete")
def delete_invoice(iid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    inv = Invoice.query.filter_by(id=iid, organization_id=org_id, is_deleted=False).first_or_404()
    if inv.status == "paid": return jsonify({"error": "Cannot delete paid invoice"}), 422
    inv.is_deleted = True; inv.status = "cancelled"; db.session.commit()
    log_action(actor, org_id, "DELETE", "Invoice", inv.id)
    return jsonify({"message": "Deleted"}), 200

@invoices_bp.get("/<iid>/pdf")
@jwt_required()
@require_permission("invoices","read")
def download_pdf(iid):
    inv = Invoice.query.filter_by(id=iid, organization_id=get_current_org_id(), is_deleted=False).first_or_404()
    try:
        from app.services.invoice_service import generate_invoice_pdf
        from io import BytesIO
        return send_file(BytesIO(generate_invoice_pdf(inv)), mimetype="application/pdf",
                         as_attachment=True, download_name=f"Invoice-{inv.invoice_number}.pdf")
    except Exception as e:
        return jsonify({"error": "PDF generation failed"}), 500

@invoices_bp.post("/<iid>/email")
@jwt_required()
@require_permission("invoices","write")
def email_invoice(iid):
    org_id = get_current_org_id()
    inv = Invoice.query.filter_by(id=iid, organization_id=org_id, is_deleted=False).first_or_404()
    data = request.get_json(silent=True) or {}
    recipient = data.get("email") or inv.customer.email
    if not recipient: return jsonify({"error": "No recipient email"}), 400
    from app.services.invoice_service import send_invoice_email
    send_invoice_email.delay(inv.id, recipient, data.get("message"))
    if inv.status == "draft": inv.status = "sent"; db.session.commit()
    return jsonify({"message": f"Emailed to {recipient}"}), 200

@invoices_bp.post("/<iid>/payments")
@jwt_required()
@require_permission("invoices","write")
def record_payment(iid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    inv = Invoice.query.filter_by(id=iid, organization_id=org_id, is_deleted=False).first_or_404()
    data = request.get_json(silent=True) or {}
    amount = Decimal(str(data.get("amount",0)))
    if amount <= 0: return jsonify({"error": "Amount must be positive"}), 400
    if amount > inv.outstanding_amount: return jsonify({"error": "Exceeds outstanding amount"}), 422
    p = Payment(invoice_id=inv.id, recorded_by_id=actor, amount=amount,
                payment_date=date.fromisoformat(data["payment_date"]),
                payment_mode=data.get("payment_mode","bank_transfer"),
                reference_number=data.get("reference_number"), notes=data.get("notes"))
    db.session.add(p)
    inv.paid_amount += amount
    inv.outstanding_amount = inv.total_amount - inv.paid_amount
    inv.status = "paid" if inv.outstanding_amount <= 0 else "partially_paid"
    db.session.commit()
    return jsonify({"message": "Payment recorded", "payment_id": p.id}), 201

def _summary(i):
    return {"id": i.id,"invoice_number": i.invoice_number,
            "invoice_date": i.invoice_date.isoformat(),"due_date": i.due_date.isoformat(),
            "customer_name": i.customer.name if i.customer else None,
            "total_amount": str(i.total_amount),"paid_amount": str(i.paid_amount),
            "outstanding_amount": str(i.outstanding_amount),"status": i.status}

def _detail(i):
    return {**_summary(i), "customer_id": i.customer_id,"subtotal": str(i.subtotal),
            "discount_amount": str(i.discount_amount),"cgst_amount": str(i.cgst_amount),
            "sgst_amount": str(i.sgst_amount),"igst_amount": str(i.igst_amount),
            "place_of_supply": i.place_of_supply,"notes": i.notes,
            "terms_and_conditions": i.terms_and_conditions,"pdf_url": i.pdf_url,
            "items": [{"id": it.id,"description": it.description,"hsn_sac_code": it.hsn_sac_code,
                        "quantity": str(it.quantity),"unit": it.unit,"unit_price": str(it.unit_price),
                        "discount_percent": str(it.discount_percent),"gst_rate": str(it.gst_rate),
                        "amount": str(it.amount),"tax_amount": str(it.tax_amount),"total": str(it.total)}
                       for it in i.items],
            "payments": [{"id": p.id,"amount": str(p.amount),
                           "payment_date": p.payment_date.isoformat(),"payment_mode": p.payment_mode,
                           "reference_number": p.reference_number} for p in i.payments],
            "created_at": i.created_at.isoformat()}
