from decimal import Decimal
from datetime import date, datetime, timezone
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models import PurchaseOrder, POItem, Vendor
from app.middleware.rbac import require_permission, get_current_org_id
from app.utils.audit import log_action

po_bp = Blueprint("purchase_orders", __name__)

def _po_num(org_id):
    today = date.today(); fy = today.year if today.month >= 4 else today.year - 1
    prefix = f"PO-{fy}-"
    count = PurchaseOrder.query.filter(PurchaseOrder.organization_id==org_id, PurchaseOrder.po_number.like(f"{prefix}%")).count()
    return f"{prefix}{str(count+1).zfill(4)}"

@po_bp.get("/")
@jwt_required()
@require_permission("purchase_orders","read")
def list_pos():
    org_id = get_current_org_id()
    page = request.args.get("page",1,type=int); per_page = min(request.args.get("per_page",20,type=int),100)
    q = PurchaseOrder.query.filter_by(organization_id=org_id, is_deleted=False)
    if request.args.get("status"): q = q.filter(PurchaseOrder.status==request.args["status"])
    if request.args.get("search"):
        s = request.args["search"]
        q = q.join(Vendor).filter(db.or_(PurchaseOrder.po_number.ilike(f"%{s}%"), Vendor.name.ilike(f"%{s}%")))
    p = q.order_by(PurchaseOrder.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({"purchase_orders": [_summary(po) for po in p.items],
                    "pagination": {"total": p.total,"pages": p.pages,"page": page,"per_page": per_page}}), 200

@po_bp.post("/")
@jwt_required()
@require_permission("purchase_orders","write")
def create_po():
    org_id = get_current_org_id(); actor = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    vendor = Vendor.query.filter_by(id=data.get("vendor_id"), organization_id=org_id, is_deleted=False).first()
    if not vendor: return jsonify({"error": "Vendor not found"}), 404
    if not data.get("items"): return jsonify({"error": "At least one item required"}), 400
    try:
        po = PurchaseOrder(organization_id=org_id, vendor_id=vendor.id, created_by_id=actor,
                           po_number=_po_num(org_id), po_date=date.fromisoformat(data["po_date"]),
                           expected_delivery_date=date.fromisoformat(data["expected_delivery_date"]) if data.get("expected_delivery_date") else None,
                           notes=data.get("notes"), status="draft")
        db.session.add(po); db.session.flush()
        sub = tax = Decimal("0")
        for it in data["items"]:
            qty = Decimal(str(it["quantity"])); price = Decimal(str(it["unit_price"]))
            gst = Decimal(str(it.get("gst_rate",0))); amt = qty * price
            db.session.add(POItem(po_id=po.id, description=it["description"], quantity=qty,
                                   unit=it.get("unit"), unit_price=price, gst_rate=gst, amount=amt))
            sub += amt; tax += amt * gst / 100
        po.subtotal = sub; po.tax_amount = tax; po.total_amount = sub + tax
        db.session.commit()
        log_action(actor, org_id, "CREATE", "PurchaseOrder", po.id)
        return jsonify({"message": "PO created", "purchase_order": _detail(po)}), 201
    except Exception as e:
        db.session.rollback(); return jsonify({"error": str(e)}), 500

@po_bp.get("/<pid>")
@jwt_required()
@require_permission("purchase_orders","read")
def get_po(pid):
    po = PurchaseOrder.query.filter_by(id=pid, organization_id=get_current_org_id(), is_deleted=False).first_or_404()
    return jsonify({"purchase_order": _detail(po)}), 200

@po_bp.post("/<pid>/submit")
@jwt_required()
@require_permission("purchase_orders","write")
def submit_po(pid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    po = PurchaseOrder.query.filter_by(id=pid, organization_id=org_id, is_deleted=False).first_or_404()
    if po.status != "draft": return jsonify({"error": "Only draft POs can be submitted"}), 422
    po.status = "pending_approval"; db.session.commit()
    log_action(actor, org_id, "SUBMIT", "PurchaseOrder", po.id)
    return jsonify({"message": "Submitted for approval"}), 200

@po_bp.post("/<pid>/approve")
@jwt_required()
@require_permission("purchase_orders","approve")
def approve_po(pid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    po = PurchaseOrder.query.filter_by(id=pid, organization_id=org_id, is_deleted=False).first_or_404()
    if po.status != "pending_approval": return jsonify({"error": "Only pending POs can be approved"}), 422
    po.status = "approved"; po.approved_by_id = actor; po.approved_at = datetime.now(timezone.utc)
    db.session.commit(); log_action(actor, org_id, "APPROVE", "PurchaseOrder", po.id)
    return jsonify({"message": "Approved"}), 200

@po_bp.post("/<pid>/reject")
@jwt_required()
@require_permission("purchase_orders","approve")
def reject_po(pid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    po = PurchaseOrder.query.filter_by(id=pid, organization_id=org_id, is_deleted=False).first_or_404()
    if po.status != "pending_approval": return jsonify({"error": "Only pending POs can be rejected"}), 422
    data = request.get_json(silent=True) or {}
    po.status = "rejected"; po.rejection_reason = data.get("reason","No reason provided")
    db.session.commit(); log_action(actor, org_id, "REJECT", "PurchaseOrder", po.id)
    return jsonify({"message": "Rejected"}), 200

@po_bp.delete("/<pid>")
@jwt_required()
@require_permission("purchase_orders","delete")
def delete_po(pid):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    po = PurchaseOrder.query.filter_by(id=pid, organization_id=org_id, is_deleted=False).first_or_404()
    if po.status in ("approved","ordered","received"): return jsonify({"error": f"Cannot delete {po.status} PO"}), 422
    po.is_deleted = True; po.status = "cancelled"; db.session.commit()
    log_action(actor, org_id, "DELETE", "PurchaseOrder", po.id)
    return jsonify({"message": "Deleted"}), 200

def _summary(po):
    return {"id": po.id,"po_number": po.po_number,"po_date": po.po_date.isoformat(),
            "vendor_name": po.vendor.name if po.vendor else None,
            "total_amount": str(po.total_amount),"status": po.status,"created_at": po.created_at.isoformat()}

def _detail(po):
    return {**_summary(po), "vendor_id": po.vendor_id,"subtotal": str(po.subtotal),
            "tax_amount": str(po.tax_amount),"notes": po.notes,"rejection_reason": po.rejection_reason,
            "approved_at": po.approved_at.isoformat() if po.approved_at else None,
            "expected_delivery_date": po.expected_delivery_date.isoformat() if po.expected_delivery_date else None,
            "items": [{"id": it.id,"description": it.description,"quantity": str(it.quantity),
                        "unit": it.unit,"unit_price": str(it.unit_price),"gst_rate": str(it.gst_rate),
                        "amount": str(it.amount)} for it in po.items]}
