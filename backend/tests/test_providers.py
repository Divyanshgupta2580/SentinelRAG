from unittest.mock import MagicMock, patch

import httpx

from app.services.embeddings import EmbeddingService, RerankerService
from app.services.prune_client import PRUNEClient


def test_prune_gemini_native_response_format():
    client = PRUNEClient()
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {
        "responseId": "resp-gem-1",
        "modelVersion": "gemini-3.5-flash-lite",
        "candidates": [{"content": {"parts": [{"text": "PRUNE_LIVE_OK"}]}}],
        "usageMetadata": {"promptTokenCount": 42, "candidatesTokenCount": 6, "totalTokenCount": 48},
        "prune_metadata": {"cache_hit": True, "tokens_saved": 30},
    }
    with patch.object(client.settings, "prune_api_key", "test-key"), patch("httpx.Client.post", return_value=mock_resp):
        res = client.chat_completion([{"role": "user", "content": "hi"}], record_telemetry=False)
    assert res.provider_mode == "prune"
    assert res.content == "PRUNE_LIVE_OK"
    assert res.model == "gemini-3.5-flash-lite"
    assert res.prompt_tokens == 42
    assert res.total_tokens == 48
    assert res.cache_hit is True


def test_prune_401_does_not_retry():
    client = PRUNEClient()
    mock_resp = MagicMock()
    mock_resp.status_code = 401
    with patch.object(client.settings, "prune_api_key", "revoked-key"), patch("httpx.Client.post", return_value=mock_resp) as m_post:
        res = client.chat_completion([{"role": "user", "content": "hi"}], record_telemetry=False)
    assert res.provider_mode == "error"
    assert res.error_code == "CLIENT_ERROR_401"
    assert m_post.call_count == 1


def test_prune_429_retries_bounded_and_timeout_handled():
    client = PRUNEClient()
    mock_429 = MagicMock()
    mock_429.status_code = 429
    with (
        patch.object(client.settings, "prune_api_key", "test-key"),
        patch.object(client.settings, "prune_max_retries", 1),
        patch("httpx.Client.post", return_value=mock_429) as m_post,
    ):
        res = client.chat_completion([{"role": "user", "content": "hi"}], record_telemetry=False)
    assert res.error_code == "UPSTREAM_RATE_LIMIT"
    assert m_post.call_count == 2

    with (
        patch.object(client.settings, "prune_api_key", "test-key"),
        patch.object(client.settings, "prune_max_retries", 0),
        patch("httpx.Client.post", side_effect=httpx.TimeoutException("timed out")),
    ):
        res2 = client.chat_completion([{"role": "user", "content": "hi"}], record_telemetry=False)
    assert res2.error_code == "TIMEOUT"


def test_cloudflare_remote_embedding_and_reranker_contracts():
    emb = EmbeddingService()
    mock_emb_resp = MagicMock()
    mock_emb_resp.json.return_value = {"result": {"data": [[0.1] * 384, [0.2] * 384]}}
    mock_emb_resp.raise_for_status = MagicMock()

    with (
        patch.object(emb.settings, "embedding_provider", "cloudflare"),
        patch.object(emb.settings, "cloudflare_account_id", "acct-123"),
        patch.object(emb.settings, "cloudflare_api_token", "cf-tok"),
        patch("httpx.Client.post", return_value=mock_emb_resp),
    ):
        vecs, mode = emb.embed_texts(["a", "b"])
    assert mode == "cloudflare"
    assert len(vecs) == 2

    # Outage gracefully falls back to deterministic local_dev
    with (
        patch.object(emb.settings, "embedding_provider", "cloudflare"),
        patch.object(emb.settings, "cloudflare_account_id", "acct-123"),
        patch.object(emb.settings, "cloudflare_api_token", "cf-tok"),
        patch("httpx.Client.post", side_effect=httpx.ConnectError("network down")),
    ):
        vecs2, mode2 = emb.embed_texts(["a"])
    assert mode2 == "local_dev"
    assert len(vecs2[0]) == 384

    rr = RerankerService()
    mock_rr_resp = MagicMock()
    mock_rr_resp.json.return_value = {"result": {"response": [{"id": 1, "score": 0.92}, {"id": 0, "score": 0.41}]}}
    mock_rr_resp.raise_for_status = MagicMock()
    with (
        patch.object(rr.settings, "reranker_provider", "cloudflare"),
        patch.object(rr.settings, "cloudflare_account_id", "acct-123"),
        patch.object(rr.settings, "cloudflare_api_token", "cf-tok"),
        patch("httpx.Client.post", return_value=mock_rr_resp),
    ):
        ranked, rr_mode = rr.rerank("query", [{"content": "p0"}, {"content": "p1"}], top_k=2)
    assert rr_mode == "cloudflare"
    assert ranked[0]["content"] == "p1"
