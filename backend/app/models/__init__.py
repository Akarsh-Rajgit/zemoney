"""ZeMoney – All Database Models"""
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import (Boolean, Column, DateTime, Enum, ForeignKey,
                        Integer, JSON, Numeric, String, Text, Date, Index)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app import db

def now_utc(): return datetime.now(timezone.utc)
def gen_uuid(): return str(uuid.uuid4())

class TimestampMixin:
    created_at = Column(DateTime(timezone=True), default=now_utc, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=now_utc, onupdate=now_utc)

class SoftDeleteMixin:
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    is_deleted = Column(Boolean, default=False, nullable=False)

class Role(db.Model, TimestampMixin):
    __tablename__ = "roles"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    name = Column(String(50), unique=True, nullable=False)
    display_name = Column(String(100), nullable=False)
    permissions = Column(JSON, nullable=False, default=dict)
    users = relationship("User", back_populates="role", lazy="dynamic")

class Organization(db.Model, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "organizations"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    name = Column(String(200), nullable=False)
    gstin = Column(String(15), nullable=True)
    pan = Column(String(10), nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    pincode = Column(String(10), nullable=True)
    phone = Column(String(15), nullable=True)
    email = Column(String(200), nullable=True)
    logo_url = Column(String(500), nullable=True)
    currency = Column(String(3), default="INR", nullable=False)
    users = relationship("User", back_populates="organization", lazy="dynamic")
    customers = relationship("Customer", back_populates="organization", lazy="dynamic")
    vendors = relationship("Vendor", back_populates="organization", lazy="dynamic")
    invoices = relationship("Invoice", back_populates="organization", lazy="dynamic")
    purchase_orders = relationship("PurchaseOrder", back_populates="organization", lazy="dynamic")

class User(db.Model, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "users"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    organization_id = Column(UUID(as_uuid=False), ForeignKey("organizations.id"), nullable=False)
    role_id = Column(UUID(as_uuid=False), ForeignKey("roles.id"), nullable=False)
    name = Column(String(200), nullable=False)
    email = Column(String(200), nullable=False)
    password_hash = Column(String(256), nullable=False)
    phone = Column(String(15), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    last_login = Column(DateTime(timezone=True), nullable=True)
    reset_token = Column(String(100), nullable=True)
    reset_token_expires = Column(DateTime(timezone=True), nullable=True)
    organization = relationship("Organization", back_populates="users")
    role = relationship("Role", back_populates="users")
    notifications = relationship("Notification", back_populates="user", lazy="dynamic")
    audit_logs = relationship("AuditLog", back_populates="user", lazy="dynamic")
    __table_args__ = (Index("ix_users_email_org", "email", "organization_id", unique=True),)

class Customer(db.Model, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "customers"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    organization_id = Column(UUID(as_uuid=False), ForeignKey("organizations.id"), nullable=False)
    name = Column(String(200), nullable=False)
    email = Column(String(200), nullable=True)
    phone = Column(String(15), nullable=True)
    gstin = Column(String(15), nullable=True)
    pan = Column(String(10), nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    pincode = Column(String(10), nullable=True)
    customer_type = Column(Enum("b2b", "b2c", name="customer_type_enum"), default="b2b")
    credit_limit = Column(Numeric(14, 2), default=Decimal("0.00"))
    outstanding_balance = Column(Numeric(14, 2), default=Decimal("0.00"))
    notes = Column(Text, nullable=True)
    organization = relationship("Organization", back_populates="customers")
    invoices = relationship("Invoice", back_populates="customer", lazy="dynamic")

class Vendor(db.Model, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "vendors"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    organization_id = Column(UUID(as_uuid=False), ForeignKey("organizations.id"), nullable=False)
    name = Column(String(200), nullable=False)
    email = Column(String(200), nullable=True)
    phone = Column(String(15), nullable=True)
    gstin = Column(String(15), nullable=True)
    pan = Column(String(10), nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    pincode = Column(String(10), nullable=True)
    bank_name = Column(String(200), nullable=True)
    bank_account_number = Column(String(30), nullable=True)
    bank_ifsc = Column(String(15), nullable=True)
    payment_terms = Column(Integer, default=30)
    notes = Column(Text, nullable=True)
    organization = relationship("Organization", back_populates="vendors")
    purchase_orders = relationship("PurchaseOrder", back_populates="vendor", lazy="dynamic")

INVOICE_STATUSES = ["draft","sent","partially_paid","paid","overdue","cancelled"]

class Invoice(db.Model, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "invoices"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    organization_id = Column(UUID(as_uuid=False), ForeignKey("organizations.id"), nullable=False)
    customer_id = Column(UUID(as_uuid=False), ForeignKey("customers.id"), nullable=False)
    created_by_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=True)
    invoice_number = Column(String(30), nullable=False)
    invoice_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=False)
    place_of_supply = Column(String(50), nullable=True)
    subtotal = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    discount_amount = Column(Numeric(14, 2), default=Decimal("0.00"))
    cgst_amount = Column(Numeric(14, 2), default=Decimal("0.00"))
    sgst_amount = Column(Numeric(14, 2), default=Decimal("0.00"))
    igst_amount = Column(Numeric(14, 2), default=Decimal("0.00"))
    total_amount = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    paid_amount = Column(Numeric(14, 2), default=Decimal("0.00"))
    outstanding_amount = Column(Numeric(14, 2), default=Decimal("0.00"))
    status = Column(Enum(*INVOICE_STATUSES, name="invoice_status_enum"), default="draft", nullable=False)
    notes = Column(Text, nullable=True)
    terms_and_conditions = Column(Text, nullable=True)
    pdf_url = Column(String(500), nullable=True)
    organization = relationship("Organization", back_populates="invoices")
    customer = relationship("Customer", back_populates="invoices")
    items = relationship("InvoiceItem", back_populates="invoice", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="invoice", lazy="dynamic")
    __table_args__ = (
        Index("ix_invoices_org_number", "organization_id", "invoice_number", unique=True),
        Index("ix_invoices_org_status", "organization_id", "status"),
    )

class InvoiceItem(db.Model):
    __tablename__ = "invoice_items"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    invoice_id = Column(UUID(as_uuid=False), ForeignKey("invoices.id"), nullable=False)
    description = Column(String(500), nullable=False)
    hsn_sac_code = Column(String(20), nullable=True)
    quantity = Column(Numeric(10, 3), nullable=False)
    unit = Column(String(20), nullable=True)
    unit_price = Column(Numeric(14, 2), nullable=False)
    discount_percent = Column(Numeric(5, 2), default=Decimal("0.00"))
    gst_rate = Column(Numeric(5, 2), nullable=False)
    cgst_rate = Column(Numeric(5, 2), default=Decimal("0.00"))
    sgst_rate = Column(Numeric(5, 2), default=Decimal("0.00"))
    igst_rate = Column(Numeric(5, 2), default=Decimal("0.00"))
    amount = Column(Numeric(14, 2), nullable=False)
    tax_amount = Column(Numeric(14, 2), default=Decimal("0.00"))
    total = Column(Numeric(14, 2), nullable=False)
    invoice = relationship("Invoice", back_populates="items")

PO_STATUSES = ["draft","pending_approval","approved","rejected","ordered","received","cancelled"]

class PurchaseOrder(db.Model, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "purchase_orders"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    organization_id = Column(UUID(as_uuid=False), ForeignKey("organizations.id"), nullable=False)
    vendor_id = Column(UUID(as_uuid=False), ForeignKey("vendors.id"), nullable=False)
    created_by_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=True)
    approved_by_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=True)
    po_number = Column(String(30), nullable=False)
    po_date = Column(Date, nullable=False)
    expected_delivery_date = Column(Date, nullable=True)
    subtotal = Column(Numeric(14, 2), default=Decimal("0.00"))
    tax_amount = Column(Numeric(14, 2), default=Decimal("0.00"))
    total_amount = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    status = Column(Enum(*PO_STATUSES, name="po_status_enum"), default="draft", nullable=False)
    rejection_reason = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    organization = relationship("Organization", back_populates="purchase_orders")
    vendor = relationship("Vendor", back_populates="purchase_orders")
    items = relationship("POItem", back_populates="purchase_order", cascade="all, delete-orphan")
    __table_args__ = (Index("ix_po_org_number", "organization_id", "po_number", unique=True),)

class POItem(db.Model):
    __tablename__ = "po_items"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    po_id = Column(UUID(as_uuid=False), ForeignKey("purchase_orders.id"), nullable=False)
    description = Column(String(500), nullable=False)
    quantity = Column(Numeric(10, 3), nullable=False)
    unit = Column(String(20), nullable=True)
    unit_price = Column(Numeric(14, 2), nullable=False)
    gst_rate = Column(Numeric(5, 2), default=Decimal("0.00"))
    amount = Column(Numeric(14, 2), nullable=False)
    purchase_order = relationship("PurchaseOrder", back_populates="items")

PAYMENT_MODES = ["cash","bank_transfer","upi","cheque","card","other"]

class Payment(db.Model, TimestampMixin):
    __tablename__ = "payments"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    invoice_id = Column(UUID(as_uuid=False), ForeignKey("invoices.id"), nullable=False)
    recorded_by_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=True)
    amount = Column(Numeric(14, 2), nullable=False)
    payment_date = Column(Date, nullable=False)
    payment_mode = Column(Enum(*PAYMENT_MODES, name="payment_mode_enum"), nullable=False, default="bank_transfer")
    reference_number = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    invoice = relationship("Invoice", back_populates="payments")

class Notification(db.Model, TimestampMixin):
    __tablename__ = "notifications"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    type = Column(String(50), nullable=False)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    link = Column(String(300), nullable=True)
    is_read = Column(Boolean, default=False, nullable=False)
    read_at = Column(DateTime(timezone=True), nullable=True)
    user = relationship("User", back_populates="notifications")

class AuditLog(db.Model, TimestampMixin):
    __tablename__ = "audit_logs"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=True)
    organization_id = Column(UUID(as_uuid=False), nullable=True)
    action = Column(String(50), nullable=False)
    resource = Column(String(50), nullable=False)
    resource_id = Column(String(50), nullable=True)
    old_data = Column(JSON, nullable=True)
    new_data = Column(JSON, nullable=True)
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(300), nullable=True)
    user = relationship("User", back_populates="audit_logs")
