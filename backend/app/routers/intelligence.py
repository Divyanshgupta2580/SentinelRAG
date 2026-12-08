import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from app.config import get_settings
from app.db.pool import get_conn
from app.deps import AuthContext, require_perm
from app.services.compliance import run_nist_assessment
from app.services.evaluator import run_evaluation
from app.services.policy_diff import compare_policy_documents
from app.services.prune_client import PRUNEClient
from app.services.remediation_agent import generate_remediation_proposal, review_remediation_proposal
from app.services.report_pdf import generate_assessment_pdf
from app.services.vulnerability import match_workspace_vulnerabilities

router = APIRouter(prefix="/api/v1", tags=["intelligence"])


@router.get("/dashboard/overview")
def dashboard_overview(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS cnt FROM documents WHERE workspace_id = %s", (ctx.workspace_id,))
            doc_count = int(cur.fetchone()["cnt"])
            cur.execute("SELECT COUNT(*) AS cnt FROM child_chunks WHERE workspace_id = %s", (ctx.workspace_id,))
            chunk_count = int(cur.fetchone()["cnt"])
            cur.execute("SELECT COUNT(*) AS cnt FROM software_assets WHERE workspace_id = %s", (ctx.workspace_id,))
            asset_count = int(cur.fetchone()["cnt"])
            cur.execute(
                "SELECT summary_json, created_at FROM nist_assessments WHERE workspace_id = %s ORDER BY created_at DESC LIMIT 1",
                (ctx.workspace_id,),
            )
            latest_nist = cur.fetchone()
            cur.execute(
                """
                SELECT status, COUNT(*) AS cnt
                FROM remediation_proposals
                WHERE workspace_id = %s
                GROUP BY status
                """,
                (ctx.workspace_id,),
            )
            rem_counts = {r["status"]: int(r["cnt"]) for r in cur.fetchall()}
            cur.execute(
                """
                SELECT pipeline_mode, metrics_json, created_at
                FROM eval_runs
                WHERE workspace_id = %s
                ORDER BY created_at DESC
                LIMIT 2
                """,
                (ctx.workspace_id,),
            )
            latest_evals = [
                {
                    "pipeline_mode": r["pipeline_mode"],
                    "metrics": r["metrics_json"],
                    "created_at": r["created_at"].isoformat(),
                }
                for r in cur.fetchall()
            ]
            cur.execute(
                """
                SELECT COUNT(*) AS total,
                       COUNT(*) FILTER (WHERE status = 'prune') AS success_cnt,
                       COALESCE(AVG(latency_ms), 0) AS avg_latency_ms
                FROM prune_telemetry
                WHERE workspace_id = %s
                """,
                (ctx.workspace_id,),
            )
            tel = cur.fetchone()

    vuln_matches = match_workspace_vulnerabilities(ctx.workspace_id)
    return {
        "documents_count": doc_count,
        "chunks_count": chunk_count,
        "assets_count": asset_count,
        "vulnerability_matches_count": len(vuln_matches),
        "kev_matches_count": sum(1 for m in vuln_matches if m["kev_listed"]),
        "nist_coverage_pct": latest_nist["summary_json"].get("coverage_pct") if latest_nist else None,
        "nist_last_assessed_at": latest_nist["created_at"].isoformat() if latest_nist else None,
        "remediations": rem_counts,
        "latest_evaluations": latest_evals,
        "prune_summary": {
            "total_requests": int(tel["total"]),
            "successful_requests": int(tel["success_cnt"]),
            "avg_latency_ms": round(float(tel["avg_latency_ms"]), 1),
        },
    }


@router.get("/compliance/assessments")
def list_assessments(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, summary_json, findings_json, created_at FROM nist_assessments WHERE workspace_id = %s ORDER BY created_at DESC LIMIT 10",
                (ctx.workspace_id,),
            )
            items = [
                {
                    "id": str(r["id"]),
                    "summary": r["summary_json"],
                    "findings": r["findings_json"],
                    "created_at": r["created_at"].isoformat(),
                }
                for r in cur.fetchall()
            ]
    return {"items": items}


@router.post("/compliance/assess", status_code=201)
def create_assessment(ctx: AuthContext = Depends(require_perm("analyze"))) -> dict:
    return run_nist_assessment(ctx.workspace_id, ctx.user_id)


class AssetCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    vendor: str = Field(min_length=1, max_length=80)
    product: str = Field(min_length=1, max_length=80)
    version: str = Field(default="", max_length=40)
    environment: str = Field(default="production", max_length=40)
    criticality: str = Field(default="high", pattern="^(critical|high|medium|low)$")


@router.get("/vulnerabilities/assets")
def list_assets(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, name, vendor, product, version, environment, criticality, created_at FROM software_assets WHERE workspace_id = %s ORDER BY created_at DESC",
                (ctx.workspace_id,),
            )
            items = [
                {**{k: r[k] for k in ("name", "vendor", "product", "version", "environment", "criticality")}, "id": str(r["id"]), "created_at": r["created_at"].isoformat()}
                for r in cur.fetchall()
            ]
    return {"items": items}


@router.post("/vulnerabilities/assets", status_code=201)
def add_asset(body: AssetCreateRequest, ctx: AuthContext = Depends(require_perm("write"))) -> dict:
    aid = str(uuid.uuid4())
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO software_assets (id, workspace_id, name, vendor, product, version, environment, criticality)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (aid, ctx.workspace_id, body.name.strip(), body.vendor.strip(), body.product.strip(), body.version.strip(), body.environment.strip(), body.criticality),
            )
        conn.commit()
    return {"id": aid, **body.model_dump()}


@router.delete("/vulnerabilities/assets/{asset_id}")
def delete_asset(asset_id: str, ctx: AuthContext = Depends(require_perm("write"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM software_assets WHERE id = %s AND workspace_id = %s RETURNING id", (asset_id, ctx.workspace_id))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Asset not found"})
        conn.commit()
    return {"deleted": True, "asset_id": asset_id}


@router.get("/vulnerabilities/matches")
def get_vuln_matches(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    matches = match_workspace_vulnerabilities(ctx.workspace_id)
    return {"total": len(matches), "items": matches}


class PolicyCompareRequest(BaseModel):
    doc_a_id: str
    doc_b_id: str


@router.get("/policies/comparisons")
def list_policy_comparisons(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, diff_json, summary_text, created_at FROM policy_comparisons WHERE workspace_id = %s ORDER BY created_at DESC LIMIT 15",
                (ctx.workspace_id,),
            )
            items = [
                {"id": str(r["id"]), "summary": r["summary_text"], **r["diff_json"], "created_at": r["created_at"].isoformat()}
                for r in cur.fetchall()
            ]
    return {"items": items}


@router.post("/policies/compare", status_code=201)
def compare_policies(body: PolicyCompareRequest, ctx: AuthContext = Depends(require_perm("analyze"))) -> dict:
    try:
        return compare_policy_documents(ctx.workspace_id, ctx.user_id, body.doc_a_id, body.doc_b_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": str(exc)}) from exc


class RemediationProposeRequest(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    finding: str = Field(min_length=5, max_length=2000)


class RemediationReviewRequest(BaseModel):
    decision: str = Field(pattern="^(approved|rejected|revised)$")
    notes: str = Field(default="", max_length=1000)


@router.get("/remediations")
def list_remediations(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, title, finding, supporting_evidence_json, proposed_action,
                       priority, rationale, responsible_role, dependencies_json,
                       status, reviewer_notes, created_at, reviewed_at
                FROM remediation_proposals
                WHERE workspace_id = %s
                ORDER BY created_at DESC
                """,
                (ctx.workspace_id,),
            )
            items = [
                {
                    "id": str(r["id"]),
                    "title": r["title"],
                    "finding": r["finding"],
                    "supporting_evidence": r["supporting_evidence_json"],
                    "proposed_action": r["proposed_action"],
                    "priority": r["priority"],
                    "rationale": r["rationale"],
                    "responsible_role": r["responsible_role"],
                    "dependencies": r["dependencies_json"],
                    "status": r["status"],
                    "reviewer_notes": r["reviewer_notes"],
                    "created_at": r["created_at"].isoformat(),
                    "reviewed_at": r["reviewed_at"].isoformat() if r["reviewed_at"] else None,
                }
                for r in cur.fetchall()
            ]
    return {"items": items}


@router.post("/remediations/propose", status_code=201)
def propose_remediation(body: RemediationProposeRequest, ctx: AuthContext = Depends(require_perm("analyze"))) -> dict:
    row = generate_remediation_proposal(ctx.workspace_id, ctx.user_id, body.title.strip(), body.finding.strip())
    return {
        "id": str(row["id"]),
        "title": row["title"],
        "finding": row["finding"],
        "supporting_evidence": row["supporting_evidence_json"],
        "proposed_action": row["proposed_action"],
        "priority": row["priority"],
        "rationale": row["rationale"],
        "responsible_role": row["responsible_role"],
        "dependencies": row["dependencies_json"],
        "status": row["status"],
        "reviewer_notes": row["reviewer_notes"],
        "created_at": row["created_at"].isoformat(),
    }


@router.post("/remediations/{proposal_id}/review")
def review_remediation(
    proposal_id: str,
    body: RemediationReviewRequest,
    ctx: AuthContext = Depends(require_perm("review")),
) -> dict:
    try:
        row = review_remediation_proposal(ctx.workspace_id, proposal_id, ctx.user_id, body.decision, body.notes)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": str(exc)}) from exc
    return {
        "id": str(row["id"]),
        "status": row["status"],
        "reviewer_notes": row["reviewer_notes"],
        "reviewed_at": row["reviewed_at"].isoformat() if row["reviewed_at"] else None,
    }


class EvalRunRequest(BaseModel):
    pipeline_mode: str = Field(default="advanced", pattern="^(baseline|advanced)$")
    split: str | None = Field(default=None, pattern="^(tuning|held_out)$")
    limit: int | None = Field(default=None, ge=5, le=100)


@router.get("/evaluations")
def list_evaluations(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, pipeline_mode, model_id, dataset_version, sample_size, metrics_json, created_at FROM eval_runs WHERE workspace_id = %s ORDER BY created_at DESC LIMIT 20",
                (ctx.workspace_id,),
            )
            items = [
                {
                    "id": str(r["id"]),
                    "pipeline_mode": r["pipeline_mode"],
                    "model_id": r["model_id"],
                    "dataset_version": r["dataset_version"],
                    "sample_size": r["sample_size"],
                    "metrics": r["metrics_json"],
                    "created_at": r["created_at"].isoformat(),
                }
                for r in cur.fetchall()
            ]
    return {"items": items}


@router.post("/evaluations/run", status_code=201)
def trigger_evaluation(body: EvalRunRequest, ctx: AuthContext = Depends(require_perm("analyze"))) -> dict:
    return run_evaluation(ctx.workspace_id, pipeline_mode=body.pipeline_mode, split=body.split, use_llm=False, limit=body.limit)


@router.get("/governance/audit")
def get_audit_logs(limit: int = 50, ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    limit = max(1, min(limit, 200))
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, action, resource_type, resource_id, status, details_json, created_at
                FROM audit_logs
                WHERE workspace_id = %s
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (ctx.workspace_id, limit),
            )
            items = [
                {
                    "id": str(r["id"]),
                    "action": r["action"],
                    "resource_type": r["resource_type"],
                    "resource_id": r["resource_id"],
                    "status": r["status"],
                    "details": r["details_json"],
                    "created_at": r["created_at"].isoformat(),
                }
                for r in cur.fetchall()
            ]
    return {"items": items}


@router.get("/governance/prune-telemetry")
def get_prune_telemetry(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    COUNT(*) AS total_requests,
                    COUNT(*) FILTER (WHERE status = 'prune') AS successful_requests,
                    COUNT(*) FILTER (WHERE status = 'error') AS failed_requests,
                    COUNT(*) FILTER (WHERE status = 'local_dev') AS fallback_requests,
                    COALESCE(AVG(latency_ms), 0) AS avg_latency_ms,
                    COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens,
                    COALESCE(SUM(completion_tokens), 0) AS completion_tokens,
                    COALESCE(SUM(total_tokens), 0) AS total_tokens,
                    COUNT(*) FILTER (WHERE cache_hit = TRUE) AS cache_hits,
                    COUNT(*) FILTER (WHERE cache_hit = FALSE) AS cache_misses,
                    COUNT(*) FILTER (WHERE error_code LIKE '%%RATE_LIMIT%%') AS rate_limit_events
                FROM prune_telemetry
                WHERE workspace_id = %s
                """,
                (ctx.workspace_id,),
            )
            agg = cur.fetchone()
            cur.execute(
                """
                SELECT id, feature_id, model, status, latency_ms, total_tokens, cache_hit, error_code, created_at
                FROM prune_telemetry
                WHERE workspace_id = %s
                ORDER BY created_at DESC
                LIMIT 25
                """,
                (ctx.workspace_id,),
            )
            recent = [
                {
                    "id": str(r["id"]),
                    "feature_id": r["feature_id"],
                    "model": r["model"],
                    "status": r["status"],
                    "latency_ms": r["latency_ms"],
                    "total_tokens": r["total_tokens"],
                    "cache_hit": r["cache_hit"],
                    "error_code": r["error_code"],
                    "created_at": r["created_at"].isoformat(),
                }
                for r in cur.fetchall()
            ]

    prune = PRUNEClient()
    return {
        "configured": prune.is_configured(),
        "model": get_settings().prune_model,
        "estimated_cost_usd": "Unavailable",
        "summary": {
            "total_requests": int(agg["total_requests"]),
            "successful_requests": int(agg["successful_requests"]),
            "failed_requests": int(agg["failed_requests"]),
            "fallback_requests": int(agg["fallback_requests"]),
            "avg_latency_ms": round(float(agg["avg_latency_ms"]), 1),
            "prompt_tokens": int(agg["prompt_tokens"]),
            "completion_tokens": int(agg["completion_tokens"]),
            "total_tokens": int(agg["total_tokens"]),
            "cache_hits": int(agg["cache_hits"]),
            "cache_misses": int(agg["cache_misses"]),
            "rate_limit_events": int(agg["rate_limit_events"]),
        },
        "recent": recent,
    }


@router.get("/reports/assessment.pdf")
def download_assessment_pdf(ctx: AuthContext = Depends(require_perm("read"))) -> Response:
    pdf_bytes = generate_assessment_pdf(ctx.workspace_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="sentinelrag-assessment-report.pdf"'},
    )


class SettingsUpdateRequest(BaseModel):
    default_rag_mode: str = Field(pattern="^(baseline|advanced)$")


@router.get("/settings")
def get_workspace_settings(ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    s = get_settings()
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT name, slug, settings_json FROM workspaces WHERE id = %s", (ctx.workspace_id,))
            ws = cur.fetchone()
    return {
        "workspace_name": ws["name"] if ws else "",
        "workspace_slug": ws["slug"] if ws else "",
        "preferences": ws["settings_json"] if ws else {},
        "providers": {
            "prune_configured": bool(s.prune_api_key.strip()),
            "prune_model": s.prune_model,
            "generation_type": "live_prune_llm" if bool(s.prune_api_key.strip()) else "extractive_local_fallback",
            "embedding_provider": s.embedding_provider,
            "embedding_model": s.embedding_model,
            "embedding_type": "neural_semantic_remote" if s.embedding_provider in ("cloudflare", "openai_compat") else "deterministic_local_hash",
            "reranker_provider": s.reranker_provider,
            "reranker_model": s.reranker_model,
            "reranker_type": "cross_encoder_remote" if s.reranker_provider == "cloudflare" else "lexical_cross_score",
        },
    }


@router.patch("/settings")
def update_workspace_settings(body: SettingsUpdateRequest, ctx: AuthContext = Depends(require_perm("admin"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE workspaces SET settings_json = settings_json || %s::jsonb WHERE id = %s RETURNING settings_json",
                (json.dumps({"default_rag_mode": body.default_rag_mode}), ctx.workspace_id),
            )
            row = cur.fetchone()
        conn.commit()
    return {"preferences": row["settings_json"] if row else {}}
