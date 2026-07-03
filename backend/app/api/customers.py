from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models import Customer, Invoice
from app.middleware.rbac import require_permission, get_current_org_id
from app.utils.validators import validate_email, validate_gstin
from app.utils.audit import log_action

customers_bp = Blueprint("customers", __name__)

@customers_bp.get("/")
@jwt_required()
@require_permission("customers","read")
def list_customers():
    org_id = get_current_org_id()
    page = request.args.get("page",1,type=int)
    per_page = min(request.args.get("per_page",20,type=int),100)
    search = request.args.get("search","").strip()
    q = Customer.query.filter_by(organization_id=org_id, is_deleted=False)
    if search:
        q = q.filter(db.or_(Customer.name.ilike(f"%{search}%"),
                             Customer.email.ilike(f"%{search}%"),
                             Customer.gstin.ilike(f"%{search}%")))
    p = q.order_by(Customer.name).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({"customers": [_c(c) for c in p.items],
                    "pagination": {"total": p.total,"pages": p.pages,"page": page,"per_page": per_page}}), 200

@customers_bp.post("/")
@jwt_required()
@require_permission("customers","write")
def create_customer():
    org_id = get_current_org_id(); actor = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    if not data.get("name"): return jsonify({"error": "Name required"}), 400
    if data.get("email") and not validate_email(data["email"]): return jsonify({"error": "Invalid email"}), 400
    if data.get("gstin") and not validate_gstin(data["gstin"]): return jsonify({"error": "Invalid GSTIN"}), 400
    c = Customer(organization_id=org_id, name=data["name"].strip(),
                 email=data.get("email","").lower() or None,
                 phone=data.get("phone"), gstin=(data.get("gstin") or "").upper() or None,
                 pan=(data.get("pan") or "").upper() or None,
                 address=data.get("address"), city=data.get("city"),
                 state=data.get("state"), pincode=data.get("pincode"),
                 customer_type=data.get("customer_type","b2b"),
                 credit_limit=data.get("credit_limit",0), notes=data.get("notes"))
    db.session.add(c); db.session.commit()
    log_action(actor, org_id, "CREATE", "Customer", c.id)
    return jsonify({"message": "Customer created", "customer": _c(c)}), 201

@customers_bp.get("/<cid>")
@jwt_required()
@require_permission("customers","read")
def get_customer(cid):
    c = Customer.query.filter_by(id=cid, organization_id=get_current_org_id(), is_deleted=False).first_or_404()
    return jsonify({"customer": _c(c)}), 200

@customers_bp.put("/<cid>")
@jwt_required()
@require_permission("customers","write")
def update_customer(cid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    c = Customer.query.filter_by(id=cid, organization_id=org_id, is_deleted=False).first_or_404()
    data = request.get_json(silent=True) or {}
    for f in ["name","email","phone","gstin","pan","address","city","state","pincode","customer_type","credit_limit","notes"]:
        if f in data: setattr(c, f, data[f])
    db.session.commit(); log_action(actor, org_id, "UPDATE", "Customer", c.id)
    return jsonify({"message": "Updated", "customer": _c(c)}), 200

@customers_bp.delete("/<cid>")
@jwt_required()
@require_permission("customers","delete")
def delete_customer(cid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    c = Customer.query.filter_by(id=cid, organization_id=org_id, is_deleted=False).first_or_404()
    c.is_deleted = True; db.session.commit()
    log_action(actor, org_id, "DELETE", "Customer", c.id)
    return jsonify({"message": "Deleted"}), 200

@customers_bp.get("/<cid>/invoices")
@jwt_required()
@require_permission("customers","read")
def customer_invoices(cid):
    org_id = get_current_org_id()
    c = Customer.query.filter_by(id=cid, organization_id=org_id, is_deleted=False).first_or_404()
    invs = Invoice.query.filter_by(customer_id=c.id, is_deleted=False).order_by(Invoice.invoice_date.desc()).limit(50).all()
    return jsonify({"customer": {"id": c.id,"name": c.name},
                    "invoices": [{"id": i.id,"invoice_number": i.invoice_number,
                                  "invoice_date": i.invoice_date.isoformat(),
                                  "total_amount": str(i.total_amount),
                                  "outstanding_amount": str(i.outstanding_amount),
                                  "status": i.status} for i in invs]}), 200

def _c(c):
    return {"id": c.id,"name": c.name,"email": c.email,"phone": c.phone,
            "gstin": c.gstin,"pan": c.pan,"address": c.address,"city": c.city,
            "state": c.state,"pincode": c.pincode,"customer_type": c.customer_type,
            "credit_limit": str(c.credit_limit),"outstanding_balance": str(c.outstanding_balance),
            "notes": c.notes,"created_at": c.created_at.isoformat()}
