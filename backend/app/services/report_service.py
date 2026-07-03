from datetime import date
from decimal import Decimal
from io import BytesIO
from sqlalchemy import func
from app import db
from app.models import Invoice, InvoiceItem, PurchaseOrder

def build_sales_report(org_id, from_date, to_date):
    invs = Invoice.query.filter(Invoice.organization_id==org_id, Invoice.is_deleted==False,
        Invoice.status!="cancelled", Invoice.invoice_date.between(from_date, to_date)).order_by(Invoice.invoice_date).all()
    rows = [{"invoice_number": i.invoice_number,"invoice_date": i.invoice_date.isoformat(),
              "due_date": i.due_date.isoformat(),"customer_name": i.customer.name,
              "customer_gstin": i.customer.gstin or "","subtotal": str(i.subtotal),
              "cgst": str(i.cgst_amount),"sgst": str(i.sgst_amount),"igst": str(i.igst_amount),
              "total": str(i.total_amount),"paid": str(i.paid_amount),
              "outstanding": str(i.outstanding_amount),"status": i.status} for i in invs]
    return {"from_date": from_date.isoformat(),"to_date": to_date.isoformat(),"invoices": rows,
            "summary": {"total_invoiced": str(sum(i.total_amount for i in invs)),
                         "total_paid": str(sum(i.paid_amount for i in invs)),
                         "total_outstanding": str(sum(i.outstanding_amount for i in invs)),
                         "invoice_count": len(invs)}}

def build_purchase_report(org_id, from_date, to_date):
    pos = PurchaseOrder.query.filter(PurchaseOrder.organization_id==org_id, PurchaseOrder.is_deleted==False,
        PurchaseOrder.status!="cancelled", PurchaseOrder.po_date.between(from_date, to_date)).order_by(PurchaseOrder.po_date).all()
    rows = [{"po_number": p.po_number,"po_date": p.po_date.isoformat(),"vendor_name": p.vendor.name,
              "vendor_gstin": p.vendor.gstin or "","subtotal": str(p.subtotal),
              "tax_amount": str(p.tax_amount),"total_amount": str(p.total_amount),"status": p.status} for p in pos]
    return {"from_date": from_date.isoformat(),"to_date": to_date.isoformat(),"purchase_orders": rows,
            "summary": {"total_spend": str(sum(p.total_amount for p in pos)),"po_count": len(pos)}}

def build_gst_report(org_id, from_date, to_date):
    rows_q = db.session.query(InvoiceItem.hsn_sac_code, InvoiceItem.gst_rate,
        func.sum(InvoiceItem.amount).label("taxable"), func.sum(InvoiceItem.tax_amount).label("tax"),
    ).join(Invoice).filter(Invoice.organization_id==org_id, Invoice.is_deleted==False,
        Invoice.status!="cancelled", Invoice.invoice_date.between(from_date, to_date)
    ).group_by(InvoiceItem.hsn_sac_code, InvoiceItem.gst_rate).all()
    items = [{"hsn_sac_code": r.hsn_sac_code or "—","gst_rate": str(r.gst_rate),
               "taxable_value": str(r.taxable),"tax_amount": str(r.tax)} for r in rows_q]
    return {"from_date": from_date.isoformat(),"to_date": to_date.isoformat(),"items": items,
            "summary": {"total_taxable": str(sum(Decimal(i["taxable_value"]) for i in items)),
                         "total_tax": str(sum(Decimal(i["tax_amount"]) for i in items))}}

def export_to_excel(rows, title="Report"):
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = title[:31]
    if not rows:
        ws.append(["No data"]); buf = BytesIO(); wb.save(buf); buf.seek(0); return buf
    hf = PatternFill("solid", fgColor="1565C0"); hfont = Font(bold=True, color="FFFFFF")
    headers = list(rows[0].keys())
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=h.replace("_"," ").title())
        cell.fill = hf; cell.font = hfont; cell.alignment = Alignment(horizontal="center")
    for row in rows:
        ws.append([row.get(h,"") for h in headers])
    for col in ws.columns:
        ws.column_dimensions[col[0].column_letter].width = min(max(len(str(c.value or "")) for c in col)+4, 40)
    buf = BytesIO(); wb.save(buf); buf.seek(0); return buf

def export_to_pdf(data, title, from_date, to_date):
    from weasyprint import HTML
    from jinja2 import Environment
    rows_key = next((k for k in data if isinstance(data[k], list)), None)
    rows = data.get(rows_key, [])
    cols = list(rows[0].keys()) if rows else []
    html = Environment().from_string("""<!DOCTYPE html><html><head><meta charset="UTF-8">
<style>@page{size:A4 landscape;margin:15mm}body{font-family:sans-serif;font-size:10pt}
h2{color:#1565C0}table{width:100%;border-collapse:collapse}
th{background:#1565C0;color:#fff;padding:6px 8px;text-align:left}
td{padding:5px 8px;border-bottom:1px solid #e0e0e0}tr:nth-child(even) td{background:#F5F7FA}
</style></head><body><h2>{{title}}</h2><p style="color:#666;font-size:9pt">{{from_date}} to {{to_date}}</p>
<table><thead><tr>{% for c in cols %}<th>{{c.replace("_"," ").title()}}</th>{% endfor %}</tr></thead>
<tbody>{% for r in rows %}<tr>{% for c in cols %}<td>{{r.get(c,"")}}</td>{% endfor %}</tr>{% endfor %}</tbody>
</table>{% if summary %}<div style="margin-top:14px;font-size:10pt">
{% for k,v in summary.items() %}<b>{{k.replace("_"," ").title()}}:</b> {{v}} &nbsp; {% endfor %}
</div>{% endif %}</body></html>""").render(title=title, from_date=from_date, to_date=to_date,
        cols=cols, rows=rows, summary=data.get("summary"))
    buf = BytesIO(HTML(string=html).write_pdf()); buf.seek(0); return buf
