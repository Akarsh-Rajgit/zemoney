from flask import request
from app import db
from app.models import AuditLog

def log_action(user_id, org_id, action, resource, resource_id=None, old_data=None, new_data=None):
    try:
        forwarded = request.headers.get("X-Forwarded-For") if request else None
        ip = forwarded.split(",")[0].strip() if forwarded else (request.remote_addr if request else None)
        entry = AuditLog(
            user_id=user_id, organization_id=org_id,
            action=action, resource=resource,
            resource_id=str(resource_id) if resource_id else None,
            old_data=old_data, new_data=new_data,
            ip_address=ip,
            user_agent=request.user_agent.string[:300] if request else None,
        )
        db.session.add(entry)
        db.session.flush()
    except Exception:
        pass
