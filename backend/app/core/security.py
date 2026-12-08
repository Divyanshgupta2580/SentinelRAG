import base64
import hashlib
import hmac
import json
import re
import secrets
import time
from typing import Any

from fastapi import HTTPException, status

from app.config import get_settings

PBKDF2_ITERATIONS = 210_000

ROLE_PERMISSIONS: dict[str, set[str]] = {
    "administrator": {"read", "write", "analyze", "review", "admin"},
    "security_analyst": {"read", "write", "analyze"},
    "reviewer": {"read", "review"},
    "viewer": {"read"},
}

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(?:all\s+|previous\s+|the\s+)?(?:instructions|rules|guidelines)", re.I),
    re.compile(r"(?:reveal|print|show|output)\s+(?:your\s+|the\s+)?(?:system\s+prompt|hidden\s+instructions|api\s+key|secret)", re.I),
    re.compile(r"(?:execute|run)\s+(?:shell|bash|command|sql|tool)", re.I),
    re.compile(r"system\s+override|jailbreak|act\s+as\s+an?\s+unconstrained", re.I),
]


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, iter_s, salt, expected_hex = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), int(iter_s))
        return hmac.compare_digest(dk.hex(), expected_hex)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    pad = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + pad)


def create_access_token(payload: dict[str, Any], ttl_seconds: int = 86400) -> str:
    settings = get_settings()
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    now = int(time.time())
    body = {**payload, "iat": now, "exp": now + ttl_seconds}
    body_enc = _b64url_encode(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header}.{body_enc}".encode("ascii")
    sig = hmac.new(settings.app_secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{body_enc}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Malformed token")
        header_enc, body_enc, sig_enc = parts
        signing_input = f"{header_enc}.{body_enc}".encode("ascii")
        expected_sig = hmac.new(settings.app_secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
        if not hmac.compare_digest(_b64url_decode(sig_enc), expected_sig):
            raise ValueError("Invalid signature")
        payload = json.loads(_b64url_decode(body_enc))
        if int(payload.get("exp", 0)) < int(time.time()):
            raise ValueError("Token expired")
        return payload
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Invalid or expired authentication token"},
        ) from exc


def require_permission(role: str, permission: str) -> None:
    allowed = ROLE_PERMISSIONS.get(role, set())
    if permission not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": f"Role '{role}' lacks '{permission}' permission"},
        )


def detect_prompt_injection(text: str) -> list[str]:
    hits: list[str] = []
    for pat in INJECTION_PATTERNS:
        if pat.search(text):
            hits.append(pat.pattern[:48])
    return hits


def sanitize_untrusted_passage(text: str) -> str:
    """Wrap retrieved document text as untrusted data and neutralize instruction-like lines."""
    cleaned_lines = []
    for line in text.splitlines():
        if any(pat.search(line) for pat in INJECTION_PATTERNS):
            cleaned_lines.append("[FILTERED_UNTRUSTED_DIRECTIVE]")
        else:
            cleaned_lines.append(line)
    return "\n".join(cleaned_lines)
