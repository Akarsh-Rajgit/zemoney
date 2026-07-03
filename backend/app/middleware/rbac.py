from functools import wraps
from flask import jsonify
from flask_jwt_extended import get_jwt, verify_jwt_in_request

def require_roles(*roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            if get_jwt().get("role") not in roles:
                return jsonify({"error": "Access denied", "required_roles": list(roles)}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator

def require_permission(resource, action):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            if claims.get("role") == "admin":
                return fn(*args, **kwargs)
            if action not in claims.get("permissions", {}).get(resource, []):
                return jsonify({"error": "Access denied", "missing": f"{resource}:{action}"}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator

def get_current_org_id():
    return get_jwt().get("org_id")

def get_current_role():
    return get_jwt().get("role")
