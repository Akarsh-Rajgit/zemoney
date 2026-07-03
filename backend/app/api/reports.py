from datetime import date
from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required
from app.middleware.rbac import require_permission, get_current_org_id
from app.services.report_service import build_sales_report, build_purchase_report, build_gst_report, export_to_excel, export_to_pdf

reports_bp = Blueprint("reports", __name__)

def _dates():
    today = date.today()
    from_date = date.fromisoformat(request.args.get("from_date", today.replace(day=1).isoformat()))
    to_date = date.fromisoformat(request.args.get("to_date", today.isoformat()))
    return from_date, to_date

@reports_bp.get("/sales")
@jwt_required()
@require_permission("reports","read")
def sales():
    return jsonify(build_sales_report(get_current_org_id(), *_dates())), 200

@reports_bp.get("/purchases")
@jwt_required()
@require_permission("reports","read")
def purchases():
    return jsonify(build_purchase_report(get_current_org_id(), *_dates())), 200

@reports_bp.get("/gst")
@jwt_required()
@require_permission("reports","read")
def gst():
    return jsonify(build_gst_report(get_current_org_id(), *_dates())), 200

@reports_bp.get("/sales/export/excel")
@jwt_required()
@require_permission("reports","read")
def sales_excel():
    fd, td = _dates(); data = build_sales_report(get_current_org_id(), fd, td)
    return send_file(export_to_excel(data["invoices"], "Sales Report"),
                     mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                     as_attachment=True, download_name=f"sales_{fd}_{td}.xlsx")

@reports_bp.get("/purchases/export/excel")
@jwt_required()
@require_permission("reports","read")
def purchases_excel():
    fd, td = _dates(); data = build_purchase_report(get_current_org_id(), fd, td)
    return send_file(export_to_excel(data["purchase_orders"], "Purchase Report"),
                     mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                     as_attachment=True, download_name=f"purchases_{fd}_{td}.xlsx")

@reports_bp.get("/gst/export/excel")
@jwt_required()
@require_permission("reports","read")
def gst_excel():
    fd, td = _dates(); data = build_gst_report(get_current_org_id(), fd, td)
    return send_file(export_to_excel(data["items"], "GST Report"),
                     mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                     as_attachment=True, download_name=f"gst_{fd}_{td}.xlsx")

@reports_bp.get("/sales/export/pdf")
@jwt_required()
@require_permission("reports","read")
def sales_pdf():
    fd, td = _dates(); data = build_sales_report(get_current_org_id(), fd, td)
    return send_file(export_to_pdf(data, "Sales Report", fd, td),
                     mimetype="application/pdf", as_attachment=True, download_name=f"sales_{fd}_{td}.pdf")
