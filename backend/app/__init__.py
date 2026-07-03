"""ZeMoney – Flask Application Factory"""
import logging
import os
from flask import Flask, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_mail import Mail
from flask_bcrypt import Bcrypt
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from celery import Celery

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()
mail = Mail()
bcrypt = Bcrypt()
limiter = Limiter(key_func=get_remote_address)
celery = Celery(__name__)


def create_app(config_name=None):
    app = Flask(__name__)
    config_name = config_name or os.getenv("FLASK_ENV", "development")
    from app.config import config_map
    app.config.from_object(config_map[config_name])

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    mail.init_app(app)
    bcrypt.init_app(app)
    limiter.init_app(app)

    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
         supports_credentials=True)

    celery.conf.update(
        broker_url=app.config["CELERY_BROKER_URL"],
        result_backend=app.config["CELERY_RESULT_BACKEND"],
        task_serializer="json", accept_content=["json"],
        timezone="Asia/Kolkata", enable_utc=True,
    )

    class ContextTask(celery.Task):
        def __call__(self, *args, **kwargs):
            with app.app_context():
                return self.run(*args, **kwargs)
    celery.Task = ContextTask

    from app.api.auth import auth_bp
    from app.api.users import users_bp
    from app.api.customers import customers_bp
    from app.api.vendors import vendors_bp
    from app.api.invoices import invoices_bp
    from app.api.purchase_orders import po_bp
    from app.api.dashboard import dashboard_bp
    from app.api.reports import reports_bp
    from app.api.notifications import notifications_bp

    P = "/api/v1"
    app.register_blueprint(auth_bp,          url_prefix=f"{P}/auth")
    app.register_blueprint(users_bp,         url_prefix=f"{P}/users")
    app.register_blueprint(customers_bp,     url_prefix=f"{P}/customers")
    app.register_blueprint(vendors_bp,       url_prefix=f"{P}/vendors")
    app.register_blueprint(invoices_bp,      url_prefix=f"{P}/invoices")
    app.register_blueprint(po_bp,            url_prefix=f"{P}/purchase-orders")
    app.register_blueprint(dashboard_bp,     url_prefix=f"{P}/dashboard")
    app.register_blueprint(reports_bp,       url_prefix=f"{P}/reports")
    app.register_blueprint(notifications_bp, url_prefix=f"{P}/notifications")

    @app.route(f"{P}/health")
    def health():
        return jsonify({"status": "ok", "version": "1.0.0"})

    @jwt.expired_token_loader
    def expired_token(h, p):
        return jsonify({"error": "Token expired", "code": "TOKEN_EXPIRED"}), 401

    @jwt.invalid_token_loader
    def invalid_token(e):
        return jsonify({"error": "Invalid token"}), 401

    @jwt.unauthorized_loader
    def missing_token(e):
        return jsonify({"error": "Authorization required"}), 401

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Not found"}), 404

    @app.errorhandler(500)
    def server_error(e):
        db.session.rollback()
        return jsonify({"error": "Internal server error"}), 500

    logging.basicConfig(level=getattr(logging, app.config.get("LOG_LEVEL", "INFO")),
                        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")

    from app.commands import register_commands
    register_commands(app)
    return app
