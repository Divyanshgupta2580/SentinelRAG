import time
import uuid
from dataclasses import dataclass
from typing import Any

import httpx

from app.config import get_settings
from app.core.rate_limit import prune_rate_limiter
from app.db.pool import get_conn

APPROVED_PRUNE_MODELS = {
    "gemini/gemini-3.5-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini/gemini-2.5-flash-lite",
    "gemini-2.5-flash-lite",
}


@dataclass
class PruneResult:
    content: str
    provider_mode: str  # "prune" | "local_dev" | "error"
    model: str
    latency_ms: int
    prompt_tokens: int | None = None
    completion_tokens: int | None = None
    total_tokens: int | None = None
    cache_hit: bool | None = None
    tokens_saved: int | None = None
    request_id: str | None = None
    error_code: str | None = None


def _record_telemetry(
    workspace_id: str | None,
    feature_id: str,
    result: PruneResult,
) -> None:
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO prune_telemetry (
                        id, workspace_id, feature_id, model, status, latency_ms,
                        prompt_tokens, completion_tokens, total_tokens,
                        cache_hit, tokens_saved, error_code, request_id
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        str(uuid.uuid4()),
                        workspace_id,
                        feature_id,
                        result.model,
                        result.provider_mode,
                        result.latency_ms,
                        result.prompt_tokens,
                        result.completion_tokens,
                        result.total_tokens,
                        result.cache_hit,
                        result.tokens_saved,
                        result.error_code,
                        result.request_id,
                    ),
                )
            conn.commit()
    except Exception:
        # Never fail a user request solely because telemetry logging failed
        pass


class PRUNEClient:
    """PRUNE API adapter aligned with JEEVIKA's verified provider contract."""

    def __init__(self) -> None:
        self.settings = get_settings()

    def is_configured(self) -> bool:
        return bool(self.settings.prune_api_key.strip())

    def chat_completion(
        self,
        messages: list[dict[str, str]],
        *,
        workspace_id: str | None = None,
        feature_id: str = "sentinelrag-copilot",
        max_tokens: int = 700,
        temperature: float = 0.1,
        uncached: bool = False,
        record_telemetry: bool = True,
    ) -> PruneResult:
        start = time.perf_counter()
        model = self.settings.prune_model.strip() or "gemini/gemini-3.5-flash-lite"
        req_id = str(uuid.uuid4())

        if not self.is_configured():
            res = PruneResult(
                content="",
                provider_mode="local_dev",
                model="local-extractive-fallback",
                latency_ms=int((time.perf_counter() - start) * 1000),
                request_id=req_id,
                error_code="PRUNE_NOT_CONFIGURED",
            )
            if record_telemetry:
                _record_telemetry(workspace_id, feature_id, res)
            return res

        if not prune_rate_limiter.allow("prune_global", self.settings.prune_rpm_limit):
            res = PruneResult(
                content="",
                provider_mode="error",
                model=model,
                latency_ms=int((time.perf_counter() - start) * 1000),
                request_id=req_id,
                error_code="RATE_LIMITED_LOCAL",
            )
            if record_telemetry:
                _record_telemetry(workspace_id, feature_id, res)
            return res

        base_url = self.settings.prune_base_url.rstrip("/")
        url = f"{base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.settings.prune_api_key}",
            "Content-Type": "application/json",
            "X-Prune-Feature-Id": feature_id,
        }
        if uncached:
            headers["X-Prune-Cache"] = "off"

        payload: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        if "3.5" in model:
            payload["reasoning_effort"] = "minimal"

        last_err = "UNKNOWN_ERROR"
        for attempt in range(self.settings.prune_max_retries + 1):
            try:
                with httpx.Client(timeout=self.settings.prune_timeout_seconds) as client:
                    resp = client.post(url, headers=headers, json=payload)

                if resp.status_code == 429:
                    last_err = "UPSTREAM_RATE_LIMIT"
                    if attempt < self.settings.prune_max_retries:
                        time.sleep(0.5 * (attempt + 1))
                        continue
                    break
                if resp.status_code >= 500:
                    last_err = f"UPSTREAM_{resp.status_code}"
                    if attempt < self.settings.prune_max_retries:
                        time.sleep(0.4 * (attempt + 1))
                        continue
                    break
                if resp.status_code >= 400:
                    last_err = f"CLIENT_ERROR_{resp.status_code}"
                    break

                data = resp.json()
                content = ""
                choices = data.get("choices") or []
                if choices and isinstance(choices[0], dict):
                    msg = choices[0].get("message") or {}
                    content = str(msg.get("content") or "").strip()
                elif data.get("candidates"):
                    candidates = data.get("candidates") or []
                    if candidates and isinstance(candidates[0], dict):
                        parts = (candidates[0].get("content") or {}).get("parts") or []
                        content = "".join(str(p.get("text") or "") for p in parts if isinstance(p, dict)).strip()

                usage = data.get("usage") or {}
                usage_meta = data.get("usageMetadata") or {}
                prompt_tokens = usage.get("prompt_tokens") if usage else usage_meta.get("promptTokenCount")
                completion_tokens = usage.get("completion_tokens") if usage else usage_meta.get("candidatesTokenCount")
                total_tokens = usage.get("total_tokens") if usage else usage_meta.get("totalTokenCount")

                prune_meta = data.get("prune_metadata") or {}
                res = PruneResult(
                    content=content,
                    provider_mode="prune",
                    model=str(data.get("model") or data.get("modelVersion") or model),
                    latency_ms=int((time.perf_counter() - start) * 1000),
                    prompt_tokens=prompt_tokens,
                    completion_tokens=completion_tokens,
                    total_tokens=total_tokens,
                    cache_hit=prune_meta.get("cache_hit"),
                    tokens_saved=prune_meta.get("tokens_saved"),
                    request_id=str(data.get("id") or data.get("responseId") or req_id),
                )
                if record_telemetry:
                    _record_telemetry(workspace_id, feature_id, res)
                return res
            except httpx.TimeoutException:
                last_err = "TIMEOUT"
            except httpx.RequestError:
                last_err = "NETWORK_ERROR"
            except Exception:
                last_err = "PARSE_ERROR"

        res = PruneResult(
            content="",
            provider_mode="error",
            model=model,
            latency_ms=int((time.perf_counter() - start) * 1000),
            request_id=req_id,
            error_code=last_err,
        )
        if record_telemetry:
            _record_telemetry(workspace_id, feature_id, res)
        return res
