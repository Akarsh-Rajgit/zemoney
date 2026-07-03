from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db, bcrypt
from app.models import User, Role
from app.middleware.rbac import require_roles, get_current_org_id
from app.utils.validators import validate_email, validate_password
from app.utils.audit import log_action

users_bp = Blueprint("users", __name__)

@users_bp.get("/")
@jwt_required()
@require_roles("admin")
def list_users():
    org_id = get_current_org_id()
    users = User.query.filter_by(organization_id=org_id, is_deleted=False).all()
    return jsonify({"users": [_u(u) for u in users]}), 200

@users_bp.post("/")
@jwt_required()
@require_roles("admin")
def create_user():
    org_id = get_current_org_id(); actor = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    for f in ["name","email","password","role"]:
        if not data.get(f): return jsonify({"error": f"Missing: {f}"}), 400
    if not validate_email(data["email"]): return jsonify({"error": "Invalid email"}), 400
    if not validate_password(data["password"]): return jsonify({"error": "Password too weak"}), 400
    if User.query.filter_by(email=data["email"].lower(), organization_id=org_id).first():
        return jsonify({"error": "Email already exists"}), 409
    role = Role.query.filter_by(name=data["role"]).first()
    if not role: return jsonify({"error": "Invalid role"}), 400
    user = User(organization_id=org_id, role_id=role.id, name=data["name"],
                email=data["email"].lower(),
                password_hash=bcrypt.generate_password_hash(data["password"]).decode(),
                phone=data.get("phone"))
    db.session.add(user); db.session.commit()
    log_action(actor, org_id, "CREATE", "User", user.id)
    return jsonify({"message": "User created", "user": _u(user)}), 201

@users_bp.put("/<user_id>")
@jwt_required()
@require_roles("admin")
def update_user(user_id):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    user = User.query.filter_by(id=user_id, organization_id=org_id, is_deleted=False).first_or_404()
    data = request.get_json(silent=True) or {}
    for f in ["name","phone"]:
        if f in data: setattr(user, f, data[f])
    if "is_active" in data: user.is_active = bool(data["is_active"])
    if "role" in data:
        role = Role.query.filter_by(name=data["role"]).first()
        if not role: return jsonify({"error": "Invalid role"}), 400
        user.role_id = role.id
    db.session.commit(); log_action(actor, org_id, "UPDATE", "User", user.id)
    return jsonify({"message": "Updated", "user": _u(user)}), 200

@users_bp.delete("/<user_id>")
@jwt_required()
@require_roles("admin")
def delete_user(user_id):
    org_id = get_current_org_id(); actor = get_jwt_identity()
    if user_id == actor: return jsonify({"error": "Cannot delete yourself"}), 422
    user = User.query.filter_by(id=user_id, organization_id=org_id, is_deleted=False).first_or_404()
    user.is_deleted = True; user.is_active = False
    db.session.commit(); log_action(actor, org_id, "DELETE", "User", user.id)
    return jsonify({"message": "Deleted"}), 200

def _u(u):
    return {"id": u.id, "name": u.name, "email": u.email, "phone": u.phone,
            "role": u.role.name, "role_display": u.role.display_name,
            "is_active": u.is_active,
            "last_login": u.last_login.isoformat() if u.last_login else None,
            "created_at": u.created_at.isoformat()}
