"""ZeMoney – Email Service: scheduled due reminders via Celery Beat."""
from datetime import date, timedelta
from app import celery, db, mail


@celery.task(name="send_due_reminders")
def send_due_reminders():
    from flask_mail import Message
    from app.models import Invoice, Notification, User

    today = date.today()
    invoices = Invoice.query.filter(
        Invoice.is_deleted == False,
        Invoice.status.in_(["sent", "partially_paid"]),
        Invoice.due_date <= today + timedelta(days=3),
    ).all()

    for inv in invoices:
        days_left = (inv.due_date - today).days
        is_overdue = days_left < 0
        if is_overdue and inv.status != "overdue":
            inv.status = "overdue"
            db.session.add(inv)

        if inv.customer.email:
            try:
                subj = (f"OVERDUE: Invoice {inv.invoice_number}"
                        if is_overdue
                        else f"Reminder: Invoice {inv.invoice_number} due in {days_left} days")
                msg = Message(subject=subj, recipients=[inv.customer.email])
                msg.body = (
                    f"Dear {inv.customer.name},\n\n"
                    f"Invoice {inv.invoice_number} for ₹{inv.outstanding_amount} is "
                    f"{'overdue' if is_overdue else f'due on {inv.due_date}'}.\n\n"
                    f"Please arrange payment at the earliest.\n\nRegards,\n{inv.organization.name}"
                )
                mail.send(msg)
            except Exception:
                pass

        users = User.query.filter_by(
            organization_id=inv.organization_id, is_active=True, is_deleted=False
        ).all()
        for user in users:
            exists = Notification.query.filter_by(
                user_id=user.id, link=f"/invoices/{inv.id}", is_read=False
            ).first()
            if not exists:
                db.session.add(Notification(
                    user_id=user.id,
                    type="invoice_overdue" if is_overdue else "invoice_due",
                    title=f"Invoice {'Overdue' if is_overdue else 'Due Soon'}",
                    message=(f"Invoice {inv.invoice_number} – ₹{inv.outstanding_amount} outstanding"
                             f" ({'overdue' if is_overdue else f'due {inv.due_date}'})"),
                    link=f"/invoices/{inv.id}",
                ))

    db.session.commit()
