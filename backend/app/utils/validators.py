import re

_EMAIL_RE = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")
_GSTIN_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$")
_PAN_RE   = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]{1}$")

def validate_email(email):
    return bool(_EMAIL_RE.match(email or ""))

def validate_password(password):
    if not password or len(password) < 8: return False
    if not re.search(r"\d", password): return False
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>_\-]", password): return False
    return True

def validate_gstin(gstin):
    return bool(_GSTIN_RE.match((gstin or "").upper()))

def validate_pan(pan):
    return bool(_PAN_RE.match((pan or "").upper()))
