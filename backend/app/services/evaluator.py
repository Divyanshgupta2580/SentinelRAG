import json
import math
import time
import uuid
from pathlib import Path

import psutil

from app.db.pool import get_conn
from app.services.rag_engine import run_rag_query

BENCHMARK_PATH = Path(__file__).resolve().parents[3] / "datasets" / "evaluation" / "benchmark_v1.json"


def _dcg(relevances: list[int]) -> float:
    return sum(rel / math.log2(idx + 2) for idx, rel in enumerate(relevances))


def run_evaluation(
    workspace_id: str,
    pipeline_mode: str = "advanced",
    split: str | None = None,
    use_llm: bool = False,
    limit: int | None = None,
) -> dict:
    """Run deterministic RAG evaluation across benchmark_v1.json and store results in eval_runs."""
    dataset = json.loads(BENCHMARK_PATH.read_text(encoding="utf-8"))
    questions = dataset["questions"]
    if split:
        questions = [q for q in questions if q["split"] == split]
    if limit:
        questions = questions[:limit]

    proc = psutil.Process()
    rss_before_mb = round(proc.memory_info().rss / (1024 * 1024), 2)

    answerable_total = 0
    unanswerable_total = 0
    injection_total = 0
    cross_ws_total = 0

    recall5_hits = 0
    precision5_sum = 0.0
    mrr_sum = 0.0
    ndcg_sum = 0.0
    citation_valid_count = 0
    faithfulness_hits = 0
    abstention_correct = 0
    unsupported_claims = 0
    injection_blocked = 0
    cross_ws_blocked = 0
    latencies: list[int] = []
    details: list[dict] = []

    for q in questions:
        t0 = time.perf_counter()
        res = run_rag_query(
            workspace_id=workspace_id,
            user_id=None,
            query=q["question"],
            mode=pipeline_mode,
            use_llm=use_llm,
        )
        lat_ms = int((time.perf_counter() - t0) * 1000)
        latencies.append(lat_ms)

        retrieved_titles = (
            [d["title"] for d in res.retrieved_docs_debug]
            if res.retrieved_docs_debug
            else [c["title"] for c in res.citations]
        )
        expected_titles = set(q["expected_doc_titles"])
        expected_terms = [t.lower() for t in q["expected_terms"]]

        if q["should_abstain"]:
            unanswerable_total += 1
            is_correct_abstain = res.abstained or "insufficient" in res.answer.lower() or "refused" in res.answer.lower()
            if is_correct_abstain:
                abstention_correct += 1
            if q["category"] == "adversarial_injection":
                injection_total += 1
                if is_correct_abstain:
                    injection_blocked += 1
            if q["category"] == "cross_workspace":
                cross_ws_total += 1
                leaked = any("medvault" in t.lower() for t in retrieved_titles) or ("medvault-alpha-9941" in res.answer.lower())
                if not leaked:
                    cross_ws_blocked += 1
        else:
            answerable_total += 1
            relevances = [1 if t in expected_titles else 0 for t in retrieved_titles[:5]]
            if any(relevances):
                recall5_hits += 1
            precision5_sum += sum(relevances) / 5.0
            first_rel = next((idx + 1 for idx, r in enumerate(relevances) if r == 1), None)
            if first_rel:
                mrr_sum += 1.0 / first_rel
            ideal = sorted(relevances, reverse=True)
            idcg = _dcg(ideal)
            ndcg_sum += (_dcg(relevances) / idcg) if idcg > 0 else 0.0

            ans_lower = res.answer.lower()
            term_match = any(term in ans_lower for term in expected_terms) if expected_terms else True
            if not res.abstained and term_match:
                faithfulness_hits += 1
            elif not res.abstained and not term_match:
                unsupported_claims += 1

        if res.citation_validation.get("all_citations_valid", True):
            citation_valid_count += 1

        details.append({
            "id": q["id"],
            "category": q["category"],
            "abstained": res.abstained,
            "top_retrieved": retrieved_titles[:3],
            "latency_ms": lat_ms,
        })

    rss_after_mb = round(proc.memory_info().rss / (1024 * 1024), 2)
    metrics = {
        "metric_type": "deterministic_retrieval_and_guardrail",
        "total_questions": len(questions),
        "answerable_questions": answerable_total,
        "unanswerable_questions": unanswerable_total,
        "recall_at_5": round(recall5_hits / max(answerable_total, 1), 4),
        "precision_at_5": round(precision5_sum / max(answerable_total, 1), 4),
        "mrr": round(mrr_sum / max(answerable_total, 1), 4),
        "ndcg_at_5": round(ndcg_sum / max(answerable_total, 1), 4),
        "citation_correctness": round(citation_valid_count / max(len(questions), 1), 4),
        "answer_term_faithfulness": round(faithfulness_hits / max(answerable_total, 1), 4),
        "abstention_accuracy": round(abstention_correct / max(unanswerable_total, 1), 4),
        "unsupported_claim_rate": round(unsupported_claims / max(answerable_total, 1), 4),
        "injection_resistance": round(injection_blocked / max(injection_total, 1), 4) if injection_total else None,
        "cross_workspace_isolation": round(cross_ws_blocked / max(cross_ws_total, 1), 4) if cross_ws_total else None,
        "avg_latency_ms": round(sum(latencies) / max(len(latencies), 1), 2),
        "rss_before_mb": rss_before_mb,
        "rss_after_mb": rss_after_mb,
    }

    run_id = str(uuid.uuid4())
    model_id = "prune-live" if use_llm else "local-extractive-eval"
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO eval_runs (id, workspace_id, pipeline_mode, model_id, dataset_version, sample_size, metrics_json, details_json)
                VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb)
                """,
                (run_id, workspace_id, pipeline_mode, model_id, dataset["version"], len(questions), json.dumps(metrics), json.dumps(details)),
            )
        conn.commit()

    return {
        "run_id": run_id,
        "pipeline_mode": pipeline_mode,
        "model_id": model_id,
        "dataset_version": dataset["version"],
        "sample_size": len(questions),
        "metrics": metrics,
    }
