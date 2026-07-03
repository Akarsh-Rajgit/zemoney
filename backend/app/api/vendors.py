from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models import Vendor
from app.middleware.rbac import require_permission, get_current_org_id
from app.utils.validators import validate_email, validate_gstin
from app.utils.audit import log_action

vendors_bp = Blueprint("vendors", __name__)

@vendors_bp.get("/")
@jwt_required()
@require_permission("vendors","read")
def list_vendors():
    org_id = get_current_org_id()
    page = request.args.get("page",1,type=int)
    per_page = min(request.args.get("per_page",20,type=int),100)
    search = request.args.get("search","").strip()
    q = Vendor.query.filter_by(organization_id=org_id, is_deleted=False)
    if search:
        q = q.filter(db.or_(Vendor.name.ilike(f"%{search}%"), Vendor.email.ilike(f"%{search}%"), Vendor.gstin.ilike(f"%{search}%")))
    p = q.order_by(Vendor.name).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({"vendors": [_v(v) for v in p.items],
                    "pagination": {"total": p.total,"pages": p.pages,"page": page,"per_page": per_page}}), 200

@vendors_bp.post("/")
@jwt_required()
@require_permission("vendors","write")
def create_vendor():
    org_id = get_current_org_id(); actor = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    if not data.get("name"): return jsonify({"error": "Name required"}), 400
    if data.get("email") and not validate_email(data["email"]): return jsonify({"error": "Invalid email"}), 400
    if data.get("gstin") and not validate_gstin(data["gstin"]): return jsonify({"error": "Invalid GSTIN"}), 400
    v = Vendor(organization_id=org_id, name=data["name"].strip(),
               email=data.get("email","").lower() or None,
               phone=data.get("phone"), gstin=(data.get("gstin") or "").upper() or None,
               pan=(data.get("pan") or "").upper() or None,
               address=data.get("address"), city=data.get("city"),
               state=data.get("state"), pincode=data.get("pincode"),
               bank_name=data.get("bank_name"), bank_account_number=data.get("bank_account_number"),
               bank_ifsc=data.get("bank_ifsc"), payment_terms=data.get("payment_terms",30),
               notes=data.get("notes"))
    db.session.add(v); db.session.commit()
    log_action(actor, org_id, "CREATE", "Vendor", v.id)
    return jsonify({"message": "Vendor created", "vendor": _v(v)}), 201

@vendors_bp.get("/<vid>")
@jwt_required()
@require_permission("vendors","read")
def get_vendor(vid):
    v = Vendor.query.filter_by(id=vid, organization_id=get_current_org_id(), is_deleted=False).first_or_404()
    return jsonify({"vendor": _v(v)}), 200

@vendors_bp.put("/<vid>")
@jwt_required()
@require_permission("vendors","write")
def update_vendor(vid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    v = Vendor.query.filter_by(id=vid, organization_id=org_id, is_deleted=False).first_or_404()
    data = request.get_json(silent=True) or {}
    for f in ["name","email","phone","gstin","pan","address","city","state","pincode","bank_name","bank_account_number","bank_ifsc","payment_terms","notes"]:
        if f in data: setattr(v, f, data[f])
    db.session.commit(); log_action(actor, org_id, "UPDATE", "Vendor", v.id)
    return jsonify({"message": "Updated", "vendor": _v(v)}), 200

@vendors_bp.delete("/<vid>")
@jwt_required()
@require_permission("vendors","delete")
def delete_vendor(vid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    v = Vendor.query.filter_by(id=vid, organization_id=org_id, is_deleted=False).first_or_404()
    v.is_deleted = True; db.session.commit()
    log_action(actor, org_id, "DELETE", "Vendor", v.id)
    return jsonify({"message": "Deleted"}), 200

def _v(v):
    return {"id": v.id,"name": v.name,"email": v.email,"phone": v.phone,
            "gstin": v.gstin,"pan": v.pan,"address": v.address,"city": v.city,
            "state": v.state,"pincode": v.pincode,"bank_name": v.bank_name,
            "bank_account_number": v.bank_account_number,"bank_ifsc": v.bank_ifsc,
            "payment_terms": v.payment_terms,"notes": v.notes,"created_at": v.created_at.isoformat()}
