import hashlib
import math
import re
from typing import Sequence

import httpx

from app.config import get_settings

TOKEN_RE = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}")


def _hash_embed_single(text: str, dim: int = 384) -> list[float]:
    """Deterministic lightweight 384-d unit vector using word, identifier, and trigram hashing."""
    vec = [0.0] * dim
    tokens = TOKEN_RE.findall(text.lower())
    if not tokens:
        return vec

    for tok in tokens:
        # Boost exact security identifiers (CVE, NIST, CWE, ISO)
        weight = 2.5 if any(p in tok for p in ("cve-", "cwe-", "gv.", "id.", "pr.", "de.", "rs.", "rc.")) else 1.0
        h1 = int.from_bytes(hashlib.blake2b(tok.encode("utf-8"), digest_size=8).digest(), "little")
        idx1 = h1 % dim
        sign1 = 1.0 if (h1 >> 63) == 0 else -1.0
        vec[idx1] += sign1 * weight

        # Character 3-grams for fuzzy/morphological similarity
        if len(tok) >= 4:
            for i in range(len(tok) - 2):
                tri = tok[i : i + 3]
                h2 = int.from_bytes(hashlib.blake2b(tri.encode("utf-8"), digest_size=8).digest(), "little")
                idx2 = h2 % dim
                sign2 = 1.0 if (h2 >> 63) == 0 else -1.0
                vec[idx2] += sign2 * 0.35

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [round(v / norm, 6) for v in vec]
    return vec


class EmbeddingService:
    """Remote BGE-compatible embedding service with explicit local_dev fallback."""

    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def active_mode(self) -> str:
        provider = self.settings.embedding_provider
        if provider == "cloudflare" and self.settings.cloudflare_account_id and self.settings.cloudflare_api_token:
            return "cloudflare"
        if provider == "openai_compat" and self.settings.embedding_api_base and self.settings.embedding_api_key:
            return "openai_compat"
        return "local_dev"

    def embed_texts(self, texts: Sequence[str], batch_size: int = 32) -> tuple[list[list[float]], str]:
        if not texts:
            return [], self.active_mode
        mode = self.active_mode
        if mode == "cloudflare":
            try:
                return self._embed_cloudflare(texts, batch_size), "cloudflare"
            except Exception:
                pass
        elif mode == "openai_compat":
            try:
                return self._embed_openai_compat(texts, batch_size), "openai_compat"
            except Exception:
                pass

        return [_hash_embed_single(t, self.settings.embedding_dim) for t in texts], "local_dev"

    def _embed_cloudflare(self, texts: Sequence[str], batch_size: int) -> list[list[float]]:
        url = (
            f"https://api.cloudflare.com/client/v4/accounts/"
            f"{self.settings.cloudflare_account_id}/ai/run/@cf/baai/{self.settings.embedding_model}"
        )
        headers = {"Authorization": f"Bearer {self.settings.cloudflare_api_token}"}
        out: list[list[float]] = []
        with httpx.Client(timeout=15.0) as client:
            for i in range(0, len(texts), batch_size):
                batch = list(texts[i : i + batch_size])
                resp = client.post(url, headers=headers, json={"text": batch})
                resp.raise_for_status()
                data = resp.json()
                vectors = data.get("result", {}).get("data", [])
                if len(vectors) != len(batch):
                    raise ValueError("Cloudflare embedding count mismatch")
                out.extend(vectors)
        return out

    def _embed_openai_compat(self, texts: Sequence[str], batch_size: int) -> list[list[float]]:
        url = f"{self.settings.embedding_api_base.rstrip('/')}/embeddings"
        headers = {"Authorization": f"Bearer {self.settings.embedding_api_key}"}
        out: list[list[float]] = []
        with httpx.Client(timeout=15.0) as client:
            for i in range(0, len(texts), batch_size):
                batch = list(texts[i : i + batch_size])
                resp = client.post(url, headers=headers, json={"model": self.settings.embedding_model, "input": batch})
                resp.raise_for_status()
                items = resp.json().get("data", [])
                items.sort(key=lambda x: x["index"])
                out.extend([item["embedding"] for item in items])
        return out


class RerankerService:
    """Cross-encoder reranker supporting Cloudflare Workers AI or lightweight local_dev scoring."""

    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def active_mode(self) -> str:
        if (
            self.settings.reranker_provider == "cloudflare"
            and self.settings.cloudflare_account_id
            and self.settings.cloudflare_api_token
        ):
            return "cloudflare"
        return "local_dev"

    def rerank(self, query: str, passages: list[dict], top_k: int = 8) -> tuple[list[dict], str]:
        if not passages:
            return [], self.active_mode
        if self.active_mode == "cloudflare":
            try:
                return self._rerank_cloudflare(query, passages, top_k), "cloudflare"
            except Exception:
                pass
        return self._rerank_local(query, passages, top_k), "local_dev"

    def _rerank_cloudflare(self, query: str, passages: list[dict], top_k: int) -> list[dict]:
        url = (
            f"https://api.cloudflare.com/client/v4/accounts/"
            f"{self.settings.cloudflare_account_id}/ai/run/@cf/baai/{self.settings.reranker_model}"
        )
        headers = {"Authorization": f"Bearer {self.settings.cloudflare_api_token}"}
        contexts = [{"text": p["content"][:1500]} for p in passages]
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(url, headers=headers, json={"query": query, "contexts": contexts})
            resp.raise_for_status()
            results = resp.json().get("result", {}).get("response", [])
        scored = []
        for item in results:
            idx = item["id"]
            if 0 <= idx < len(passages):
                p = dict(passages[idx])
                p["rerank_score"] = float(item.get("score", 0.0))
                scored.append(p)
        scored.sort(key=lambda x: x["rerank_score"], reverse=True)
        return scored[:top_k]

    def _rerank_local(self, query: str, passages: list[dict], top_k: int) -> list[dict]:
        q_tokens = set(TOKEN_RE.findall(query.lower()))
        q_lower = query.lower().strip()
        scored = []
        for p in passages:
            text_lower = p["content"].lower()
            p_tokens = set(TOKEN_RE.findall(text_lower))
            overlap = len(q_tokens & p_tokens) / max(len(q_tokens), 1)
            exact_phrase_bonus = 0.25 if len(q_lower) >= 6 and q_lower in text_lower else 0.0
            # Exact identifier match bonus (CVE-..., PR.AA-01, etc.)
            id_bonus = 0.0
            for tok in q_tokens:
                if ("cve-" in tok or "." in tok or "-" in tok) and tok in text_lower:
                    id_bonus += 0.2
            rrf_prior = float(p.get("rrf_score", 0.0))
            score = round(0.55 * overlap + exact_phrase_bonus + min(id_bonus, 0.4) + 0.35 * min(rrf_prior * 10, 1.0), 4)
            item = dict(p)
            item["rerank_score"] = score
            scored.append(item)
        scored.sort(key=lambda x: x["rerank_score"], reverse=True)
        return scored[:top_k]
