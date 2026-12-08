from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import get_settings
from app.core.rate_limit import api_rate_limiter
from app.core.security import decode_access_token, require_permission
from app.db.pool import get_conn

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class AuthContext:
    user_id: str
    email: str
    full_name: str
    workspace_id: str
    role: str


def get_auth_context(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    x_workspace_id: str | None = Header(default=None),
) -> AuthContext:
    settings = get_settings()
    client_ip = request.client.host if request.client else "unknown"
    if not api_rate_limiter.allow(f"ip:{client_ip}", settings.rate_limit_rpm):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "RATE_LIMITED", "message": "API rate limit exceeded. Try again shortly."},
        )

    if not creds or not creds.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Missing bearer token"},
        )

    payload = decode_access_token(creds.credentials)
    user_id = str(payload.get("sub") or "")
    target_ws = x_workspace_id or str(payload.get("workspace_id") or "")
    if not user_id or not target_ws:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Invalid token claims"},
        )

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT u.id, u.email, u.full_name, u.is_active, wm.role, wm.workspace_id
                FROM users u
                JOIN workspace_members wm ON wm.user_id = u.id
                WHERE u.id = %s AND wm.workspace_id = %s
                """,
                (user_id, target_ws),
            )
            row = cur.fetchone()

    if not row or not row["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "WORKSPACE_ACCESS_DENIED", "message": "User is not an active member of this workspace"},
        )

    return AuthContext(
        user_id=str(row["id"]),
        email=row["email"],
        full_name=row["full_name"],
        workspace_id=str(row["workspace_id"]),
        role=row["role"],
    )


def require_perm(permission: str):
    def _dep(ctx: AuthContext = Depends(get_auth_context)) -> AuthContext:
        require_permission(ctx.role, permission)
        return ctx

    return _dep
