from datetime import datetime, timezone
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models import Notification

notifications_bp = Blueprint("notifications", __name__)

@notifications_bp.get("/")
@jwt_required()
def list_notifications():
    user_id = get_jwt_identity()
    notifs = Notification.query.filter_by(user_id=user_id).order_by(Notification.created_at.desc()).limit(50).all()
    return jsonify({"notifications": [_n(n) for n in notifs], "unread_count": sum(1 for n in notifs if not n.is_read)}), 200

@notifications_bp.put("/<nid>/read")
@jwt_required()
def mark_read(nid):
    n = Notification.query.filter_by(id=nid, user_id=get_jwt_identity()).first_or_404()
    n.is_read = True; n.read_at = datetime.now(timezone.utc); db.session.commit()
    return jsonify({"message": "Marked as read"}), 200

@notifications_bp.put("/read-all")
@jwt_required()
def mark_all_read():
    now = datetime.now(timezone.utc)
    Notification.query.filter_by(user_id=get_jwt_identity(), is_read=False).update({"is_read": True, "read_at": now})
    db.session.commit()
    return jsonify({"message": "All marked as read"}), 200

@notifications_bp.delete("/<nid>")
@jwt_required()
def delete_notification(nid):
    n = Notification.query.filter_by(id=nid, user_id=get_jwt_identity()).first_or_404()
    db.session.delete(n); db.session.commit()
    return jsonify({"message": "Deleted"}), 200

def _n(n):
    return {"id": n.id,"type": n.type,"title": n.title,"message": n.message,
            "link": n.link,"is_read": n.is_read,"created_at": n.created_at.isoformat()}
