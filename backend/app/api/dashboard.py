from datetime import date, timedelta
from decimal import Decimal
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from sqlalchemy import func, extract
from app import db
from app.models import Invoice, PurchaseOrder, Customer, Vendor, Payment
from app.middleware.rbac import get_current_org_id

dashboard_bp = Blueprint("dashboard", __name__)

@dashboard_bp.get("/summary")
@jwt_required()
def summary():
    org_id = get_current_org_id(); today = date.today(); month_start = today.replace(day=1)
    monthly_revenue = db.session.query(func.coalesce(func.sum(Invoice.paid_amount),0)).filter(
        Invoice.organization_id==org_id, Invoice.is_deleted==False,
        Invoice.invoice_date>=month_start, Invoice.status.in_(["paid","partially_paid"])).scalar() or 0
    outstanding = db.session.query(func.coalesce(func.sum(Invoice.outstanding_amount),0)).filter(
        Invoice.organization_id==org_id, Invoice.is_deleted==False,
        Invoice.status.in_(["sent","partially_paid","overdue"])).scalar() or 0
    overdue_count = Invoice.query.filter(Invoice.organization_id==org_id, Invoice.is_deleted==False,
        Invoice.status.in_(["sent","partially_paid"]), Invoice.due_date<today).count()
    return jsonify({
        "monthly_revenue": str(monthly_revenue), "outstanding_amount": str(outstanding),
        "overdue_invoices": overdue_count,
        "pending_purchase_orders": PurchaseOrder.query.filter_by(organization_id=org_id, status="pending_approval", is_deleted=False).count(),
        "customer_count": Customer.query.filter_by(organization_id=org_id, is_deleted=False).count(),
        "vendor_count": Vendor.query.filter_by(organization_id=org_id, is_deleted=False).count(),
        "invoices_this_month": Invoice.query.filter(Invoice.organization_id==org_id, Invoice.is_deleted==False, Invoice.invoice_date>=month_start).count(),
        "as_of": today.isoformat(),
    }), 200

@dashboard_bp.get("/monthly-revenue")
@jwt_required()
def monthly_revenue():
    org_id = get_current_org_id(); today = date.today()
    rows = db.session.query(
        extract("year", Invoice.invoice_date).label("year"),
        extract("month", Invoice.invoice_date).label("month"),
        func.coalesce(func.sum(Invoice.paid_amount),0).label("revenue"),
        func.coalesce(func.sum(Invoice.total_amount),0).label("invoiced"),
    ).filter(Invoice.organization_id==org_id, Invoice.is_deleted==False,
             Invoice.invoice_date>=(today-timedelta(days=365)), Invoice.status!="cancelled"
    ).group_by("year","month").order_by("year","month").all()
    return jsonify({"data": [{"year": int(r.year),"month": int(r.month),
                               "revenue": str(r.revenue),"invoiced": str(r.invoiced)} for r in rows]}), 200

@dashboard_bp.get("/invoice-status-breakdown")
@jwt_required()
def invoice_breakdown():
    org_id = get_current_org_id()
    rows = db.session.query(Invoice.status, func.count(Invoice.id).label("count"),
                             func.coalesce(func.sum(Invoice.total_amount),0).label("total")
    ).filter(Invoice.organization_id==org_id, Invoice.is_deleted==False).group_by(Invoice.status).all()
    return jsonify({"data": [{"status": r.status,"count": r.count,"total": str(r.total)} for r in rows]}), 200

@dashboard_bp.get("/top-customers")
@jwt_required()
def top_customers():
    org_id = get_current_org_id()
    rows = db.session.query(Customer.id, Customer.name,
        func.count(Invoice.id).label("invoice_count"),
        func.coalesce(func.sum(Invoice.total_amount),0).label("total_invoiced"),
        func.coalesce(func.sum(Invoice.outstanding_amount),0).label("outstanding"),
    ).join(Invoice, Invoice.customer_id==Customer.id).filter(
        Customer.organization_id==org_id, Customer.is_deleted==False,
        Invoice.is_deleted==False, Invoice.status!="cancelled"
    ).group_by(Customer.id, Customer.name).order_by(func.sum(Invoice.total_amount).desc()).limit(5).all()
    return jsonify({"data": [{"customer_id": r.id,"name": r.name,"invoice_count": r.invoice_count,
                               "total_invoiced": str(r.total_invoiced),"outstanding": str(r.outstanding)} for r in rows]}), 200

@dashboard_bp.get("/upcoming-dues")
@jwt_required()
def upcoming_dues():
    org_id = get_current_org_id(); today = date.today(); next_week = today + timedelta(days=7)
    invoices = Invoice.query.filter(Invoice.organization_id==org_id, Invoice.is_deleted==False,
        Invoice.status.in_(["sent","partially_paid"]), Invoice.due_date.between(today, next_week)
    ).order_by(Invoice.due_date.asc()).limit(10).all()
    return jsonify({"data": [{"id": i.id,"invoice_number": i.invoice_number,"customer_name": i.customer.name,
                               "due_date": i.due_date.isoformat(),"outstanding_amount": str(i.outstanding_amount),
                               "days_until_due": (i.due_date-today).days} for i in invoices]}), 200
