import json
import uuid
from typing import TypedDict

from langgraph.graph import END, StateGraph

from app.db.pool import get_conn
from app.services.prune_client import PRUNEClient
from app.services.rag_engine import run_rag_query


class RemediationState(TypedDict):
    workspace_id: str
    user_id: str | None
    finding: str
    title: str
    evidence_citations: list[dict]
    priority: str
    proposed_action: str
    rationale: str
    responsible_role: str
    dependencies: list[str]
    evidence_valid: bool


def _node_retrieve_evidence(state: RemediationState) -> dict:
    rag = run_rag_query(
        workspace_id=state["workspace_id"],
        user_id=state["user_id"],
        query=state["finding"],
        mode="advanced",
        use_llm=False,
    )
    return {"evidence_citations": rag.citations[:3]}


def _node_classify_risk(state: RemediationState) -> dict:
    txt = state["finding"].lower()
    if any(k in txt for k in ("critical", "kev", "rce", "10.0", "9.", "unauthenticated", "mfa missing")):
        priority = "critical"
        role = "Security Operations Lead"
    elif any(k in txt for k in ("high", "cvss", "8.", "encryption", "tls", "privilege")):
        priority = "high"
        role = "Platform Security Engineer"
    elif any(k in txt for k in ("medium", "policy", "logging", "review")):
        priority = "medium"
        role = "GRC Security Analyst"
    else:
        priority = "low"
        role = "IT Systems Administrator"
    return {"priority": priority, "responsible_role": role}


def _node_draft_proposal(state: RemediationState) -> dict:
    cites = state["evidence_citations"]
    cite_labels = ", ".join(f"[{c['label']}] {c['title']}" for c in cites) or "No internal document citations matched"
    proposed_action = (
        f"1. Scope affected systems or policy controls related to: {state['finding']}.\n"
        f"2. Apply corrective configuration or patch verification in staging before production rollout.\n"
        f"3. Record verification evidence and update control documentation."
    )
    rationale = f"Prioritized as '{state['priority']}' based on risk indicators and workspace evidence ({cite_labels})."

    prune = PRUNEClient()
    if prune.is_configured():
        res = prune.chat_completion(
            [
                {
                    "role": "system",
                    "content": "Draft a concise, defensive remediation action plan (3 bullet steps) for human review. Never propose offensive actions or autonomous execution.",
                },
                {
                    "role": "user",
                    "content": f"Finding: {state['finding']}\nPriority: {state['priority']}\nEvidence: {cite_labels}",
                },
            ],
            workspace_id=state["workspace_id"],
            feature_id="remediation-proposal",
            max_tokens=260,
        )
        if res.provider_mode == "prune" and res.content:
            proposed_action = res.content

    return {
        "proposed_action": proposed_action,
        "rationale": rationale,
        "dependencies": ["Change Advisory Board approval", "Staging validation"],
    }


def _node_validate_evidence(state: RemediationState) -> dict:
    return {"evidence_valid": len(state["proposed_action"].strip()) > 20}


def _build_graph():
    builder = StateGraph(RemediationState)
    builder.add_node("retrieve_evidence", _node_retrieve_evidence)
    builder.add_node("classify_risk", _node_classify_risk)
    builder.add_node("draft_proposal", _node_draft_proposal)
    builder.add_node("validate_evidence", _node_validate_evidence)

    builder.set_entry_point("retrieve_evidence")
    builder.add_edge("retrieve_evidence", "classify_risk")
    builder.add_edge("classify_risk", "draft_proposal")
    builder.add_edge("draft_proposal", "validate_evidence")
    builder.add_edge("validate_evidence", END)
    return builder.compile()


_REMEDIATION_GRAPH = _build_graph()


def generate_remediation_proposal(workspace_id: str, user_id: str | None, title: str, finding: str) -> dict:
    """Execute bounded LangGraph workflow and persist proposal in pending_review state."""
    final_state = _REMEDIATION_GRAPH.invoke(
        {
            "workspace_id": workspace_id,
            "user_id": user_id,
            "title": title,
            "finding": finding,
            "evidence_citations": [],
            "priority": "medium",
            "proposed_action": "",
            "rationale": "",
            "responsible_role": "Security Analyst",
            "dependencies": [],
            "evidence_valid": False,
        }
    )

    proposal_id = str(uuid.uuid4())
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO remediation_proposals (
                    id, workspace_id, title, finding, supporting_evidence_json,
                    proposed_action, priority, rationale, responsible_role,
                    dependencies_json, status, created_by
                ) VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s, %s, %s::jsonb, 'pending_review', %s)
                RETURNING id, workspace_id, title, finding, supporting_evidence_json,
                          proposed_action, priority, rationale, responsible_role,
                          dependencies_json, status, reviewer_notes, created_at
                """,
                (
                    proposal_id,
                    workspace_id,
                    title,
                    finding,
                    json.dumps(final_state["evidence_citations"]),
                    final_state["proposed_action"],
                    final_state["priority"],
                    final_state["rationale"],
                    final_state["responsible_role"],
                    json.dumps(final_state["dependencies"]),
                    user_id,
                ),
            )
            row = cur.fetchone()
            cur.execute(
                """
                INSERT INTO audit_logs (id, workspace_id, user_id, action, resource_type, resource_id, status, details_json)
                VALUES (%s, %s, %s, 'remediation_proposed', 'remediation', %s, 'success', %s::jsonb)
                """,
                (str(uuid.uuid4()), workspace_id, user_id, proposal_id, json.dumps({"priority": final_state["priority"]})),
            )
        conn.commit()
    return dict(row)


def review_remediation_proposal(
    workspace_id: str,
    proposal_id: str,
    reviewer_id: str,
    decision: str,
    notes: str = "",
) -> dict:
    if decision not in ("approved", "rejected", "revised"):
        raise ValueError("Decision must be approved, rejected, or revised")
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE remediation_proposals
                SET status = %s, reviewer_notes = %s, reviewed_by = %s, reviewed_at = NOW()
                WHERE id = %s AND workspace_id = %s
                RETURNING id, workspace_id, title, finding, supporting_evidence_json,
                          proposed_action, priority, rationale, responsible_role,
                          dependencies_json, status, reviewer_notes, created_at, reviewed_at
                """,
                (decision, notes, reviewer_id, proposal_id, workspace_id),
            )
            row = cur.fetchone()
            if not row:
                raise LookupError("Remediation proposal not found in workspace")
            cur.execute(
                """
                INSERT INTO audit_logs (id, workspace_id, user_id, action, resource_type, resource_id, status, details_json)
                VALUES (%s, %s, %s, %s, 'remediation', %s, 'success', %s::jsonb)
                """,
                (str(uuid.uuid4()), workspace_id, reviewer_id, f"remediation_{decision}", proposal_id, json.dumps({"notes": notes[:200]})),
            )
        conn.commit()
    return dict(row)
