import secrets
from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (create_access_token, create_refresh_token,
                                 jwt_required, get_jwt_identity, get_jwt)
from app import db, bcrypt, limiter
from app.models import User, Role, Organization
from app.utils.validators import validate_email, validate_password
from app.utils.audit import log_action

auth_bp = Blueprint("auth", __name__)

@auth_bp.post("/register")
@limiter.limit("10 per hour")
def register():
    data = request.get_json(silent=True) or {}
    for f in ["org_name","name","email","password"]:
        if not data.get(f):
            return jsonify({"error": f"Missing field: {f}"}), 400
    if not validate_email(data["email"]):
        return jsonify({"error": "Invalid email"}), 400
    if not validate_password(data["password"]):
        return jsonify({"error": "Password must be 8+ chars with a number and special character"}), 400
    if User.query.filter_by(email=data["email"].lower()).first():
        return jsonify({"error": "Email already registered"}), 409
    try:
        org = Organization(name=data["org_name"], gstin=data.get("gstin"))
        db.session.add(org); db.session.flush()
        role = Role.query.filter_by(name="admin").first()
        if not role:
            return jsonify({"error": "Run flask seed-data first"}), 500
        user = User(organization_id=org.id, role_id=role.id,
                    name=data["name"], email=data["email"].lower(),
                    password_hash=bcrypt.generate_password_hash(data["password"]).decode())
        db.session.add(user); db.session.commit()
        log_action(user.id, org.id, "CREATE", "User", user.id)
        return jsonify({"message": "Registration successful",
                        "user": {"id": user.id, "name": user.name, "email": user.email},
                        "organization": {"id": org.id, "name": org.name}}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": "Registration failed"}), 500

@auth_bp.post("/login")
@limiter.limit("20 per hour")
def login():
    data = request.get_json(silent=True) or {}
    user = User.query.filter_by(email=data.get("email","").lower(), is_deleted=False).first()
    if not user or not bcrypt.check_password_hash(user.password_hash, data.get("password","")):
        return jsonify({"error": "Invalid email or password"}), 401
    if not user.is_active:
        return jsonify({"error": "Account deactivated"}), 403
    claims = {"role": user.role.name, "org_id": user.organization_id, "permissions": user.role.permissions}
    access = create_access_token(identity=user.id, additional_claims=claims)
    refresh = create_refresh_token(identity=user.id)
    user.last_login = datetime.now(timezone.utc)
    db.session.commit()
    log_action(user.id, user.organization_id, "LOGIN", "User", user.id)
    return jsonify({
        "access_token": access, "refresh_token": refresh,
        "user": {"id": user.id, "name": user.name, "email": user.email,
                 "role": user.role.name, "permissions": user.role.permissions,
                 "organization": {"id": user.organization.id, "name": user.organization.name}},
    }), 200

@auth_bp.post("/refresh")
@jwt_required(refresh=True)
def refresh():
    user = User.query.get(get_jwt_identity())
    if not user or not user.is_active:
        return jsonify({"error": "User not found"}), 401
    claims = {"role": user.role.name, "org_id": user.organization_id, "permissions": user.role.permissions}
    return jsonify({"access_token": create_access_token(identity=user.id, additional_claims=claims)}), 200

@auth_bp.post("/logout")
@jwt_required()
def logout():
    return jsonify({"message": "Logged out"}), 200

@auth_bp.get("/me")
@jwt_required()
def me():
    user = User.query.get(get_jwt_identity())
    if not user: return jsonify({"error": "Not found"}), 404
    return jsonify({"id": user.id, "name": user.name, "email": user.email,
                    "phone": user.phone, "role": user.role.name,
                    "permissions": user.role.permissions,
                    "organization": {"id": user.organization.id, "name": user.organization.name,
                                     "gstin": user.organization.gstin}}), 200

@auth_bp.post("/forgot-password")
@limiter.limit("5 per hour")
def forgot_password():
    data = request.get_json(silent=True) or {}
    user = User.query.filter_by(email=data.get("email","").lower(), is_deleted=False).first()
    if user:
        token = secrets.token_urlsafe(32)
        user.reset_token = token
        user.reset_token_expires = datetime.now(timezone.utc) + timedelta(hours=1)
        db.session.commit()
    return jsonify({"message": "If that email exists, a reset link has been sent."}), 200

@auth_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    token, pwd = data.get("token",""), data.get("password","")
    if not validate_password(pwd):
        return jsonify({"error": "Password does not meet requirements"}), 400
    user = User.query.filter_by(reset_token=token, is_deleted=False).first()
    if not user or not user.reset_token_expires or user.reset_token_expires < datetime.now(timezone.utc):
        return jsonify({"error": "Invalid or expired token"}), 400
    user.password_hash = bcrypt.generate_password_hash(pwd).decode()
    user.reset_token = None; user.reset_token_expires = None
    db.session.commit()
    return jsonify({"message": "Password reset successful"}), 200
