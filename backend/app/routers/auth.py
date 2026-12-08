import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import create_access_token, hash_password, verify_password
from app.db.pool import get_conn
from app.deps import AuthContext, get_auth_context

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    password: str = Field(min_length=6, max_length=200)


class RegisterRequest(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    password: str = Field(min_length=8, max_length=200)
    full_name: str = Field(min_length=2, max_length=120)
    workspace_name: str = Field(default="My Security Workspace", min_length=2, max_length=120)


@router.post("/login")
def login(body: LoginRequest) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id, email, password_hash, full_name, is_active FROM users WHERE email = %s", (body.email.lower().strip(),))
            user = cur.fetchone()
            if not user or not user["is_active"] or not verify_password(body.password, user["password_hash"]):
                cur.execute(
                    """
                    INSERT INTO audit_logs (id, action, resource_type, resource_id, status, details_json)
                    VALUES (%s, 'login_failed', 'auth', %s, 'denied', '{}'::jsonb)
                    """,
                    (str(uuid.uuid4()), body.email.lower().strip()),
                )
                conn.commit()
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail={"code": "INVALID_CREDENTIALS", "message": "Invalid email or password"},
                )

            cur.execute(
                """
                SELECT w.id AS workspace_id, w.name, w.slug, wm.role
                FROM workspace_members wm
                JOIN workspaces w ON w.id = wm.workspace_id
                WHERE wm.user_id = %s
                ORDER BY w.created_at ASC
                """,
                (user["id"],),
            )
            memberships = list(cur.fetchall())
            if not memberships:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail={"code": "NO_WORKSPACE", "message": "No workspace assigned to this user"},
                )

            primary = memberships[0]
            cur.execute(
                """
                INSERT INTO audit_logs (id, workspace_id, user_id, action, resource_type, resource_id, status, details_json)
                VALUES (%s, %s, %s, 'login_success', 'auth', %s, 'success', %s::jsonb)
                """,
                (str(uuid.uuid4()), primary["workspace_id"], user["id"], str(user["id"]), json.dumps({"role": primary["role"]})),
            )
        conn.commit()

    token = create_access_token({
        "sub": str(user["id"]),
        "email": user["email"],
        "workspace_id": str(primary["workspace_id"]),
        "role": primary["role"],
    })
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": str(user["id"]),
            "email": user["email"],
            "full_name": user["full_name"],
            "role": primary["role"],
            "workspace_id": str(primary["workspace_id"]),
        },
        "workspaces": [
            {"id": str(m["workspace_id"]), "name": m["name"], "slug": m["slug"], "role": m["role"]}
            for m in memberships
        ],
    }


@router.post("/register", status_code=201)
def register(body: RegisterRequest) -> dict:
    email = body.email.lower().strip()
    uid = str(uuid.uuid4())
    ws_id = str(uuid.uuid4())
    slug = f"ws-{uid[:8]}"
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM users WHERE email = %s", (email,))
            if cur.fetchone():
                raise HTTPException(status_code=409, detail={"code": "EMAIL_EXISTS", "message": "Email already registered"})
            cur.execute(
                "INSERT INTO users (id, email, password_hash, full_name) VALUES (%s, %s, %s, %s)",
                (uid, email, hash_password(body.password), body.full_name.strip()),
            )
            cur.execute(
                "INSERT INTO workspaces (id, name, slug) VALUES (%s, %s, %s)",
                (ws_id, body.workspace_name.strip(), slug),
            )
            cur.execute(
                "INSERT INTO workspace_members (workspace_id, user_id, role) VALUES (%s, %s, 'administrator')",
                (ws_id, uid),
            )
        conn.commit()

    token = create_access_token({"sub": uid, "email": email, "workspace_id": ws_id, "role": "administrator"})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": uid, "email": email, "full_name": body.full_name.strip(), "role": "administrator", "workspace_id": ws_id},
        "workspaces": [{"id": ws_id, "name": body.workspace_name.strip(), "slug": slug, "role": "administrator"}],
    }


@router.get("/me")
def me(ctx: AuthContext = Depends(get_auth_context)) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT w.id, w.name, w.slug, wm.role
                FROM workspace_members wm
                JOIN workspaces w ON w.id = wm.workspace_id
                WHERE wm.user_id = %s
                """,
                (ctx.user_id,),
            )
            workspaces = [
                {"id": str(r["id"]), "name": r["name"], "slug": r["slug"], "role": r["role"]}
                for r in cur.fetchall()
            ]
    return {
        "user": {
            "id": ctx.user_id,
            "email": ctx.email,
            "full_name": ctx.full_name,
            "workspace_id": ctx.workspace_id,
            "role": ctx.role,
        },
        "workspaces": workspaces,
    }
