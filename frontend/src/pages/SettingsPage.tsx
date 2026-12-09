import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { Alert, Badge, Button, Card, ErrorState, LoadingState, SectionHeader, Select } from "../components/ui";

interface SettingsData {
  workspace_name: string;
  workspace_slug: string;
  preferences: { default_rag_mode?: "baseline" | "advanced" };
  providers: {
    prune_configured: boolean;
    prune_model: string;
    generation_type?: string;
    embedding_provider: string;
    embedding_model: string;
    embedding_type?: string;
    reranker_provider: string;
    reranker_model: string;
    reranker_type?: string;
  };
}

export function SettingsPage() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [mode, setMode] = useState<"baseline" | "advanced">("advanced");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch<SettingsData>("/api/v1/settings");
      setData(res);
      setMode(res.preferences.default_rag_mode || "advanced");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save() {
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      await apiFetch("/api/v1/settings", {
        method: "PATCH",
        body: JSON.stringify({ default_rag_mode: mode }),
      });
      setMsg("Workspace preferences saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update settings (Administrator role required)");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState />;
  if (!data) return <ErrorState message={error || "Unavailable"} onRetry={load} />;

  return (
    <div className="space-y-4 max-w-2xl">
      <SectionHeader
        title="Workspace Settings"
        subtitle="Manage authorised workspace preferences and inspect provider status (secrets are never exposed)."
      />

      {error && <ErrorState message={error} />}
      {msg && <Alert tone="success">{msg}</Alert>}

      <Card className="p-5 space-y-4">
        <div>
          <p className="text-xs text-ember-textMuted">Active Workspace</p>
          <p className="text-sm font-bold text-ember-text mt-0.5">
            {data.workspace_name} ({data.workspace_slug})
          </p>
        </div>
        <div>
          <label htmlFor="default-rag-mode" className="block text-xs font-medium text-ember-textSec mb-1.5">
            Default RAG Pipeline Mode
          </label>
          <Select
            id="default-rag-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as "baseline" | "advanced")}
          >
            <option value="advanced">Advanced Hybrid + RRF + Rerank</option>
            <option value="baseline">Baseline Dense Vector</option>
          </Select>
        </div>
        <Button type="button" disabled={saving} onClick={() => void save()}>
          {saving ? "Saving..." : "Save Preferences"}
        </Button>
      </Card>

      <Card className="p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold text-ember-text">Provider Configuration &amp; Capabilities</h3>
        <div className="flex flex-wrap justify-between items-center gap-2 py-2 border-b border-ember-border">
          <span className="text-ember-textSec">Primary LLM (PRUNE)</span>
          <div className="flex items-center gap-2">
            <Badge tone={data.providers.prune_configured ? "emerald" : "amber"}>
              {data.providers.generation_type || (data.providers.prune_configured ? "live_prune_llm" : "local_dev")}
            </Badge>
            <span className="font-mono text-ember-text">{data.providers.prune_model}</span>
          </div>
        </div>
        <div className="flex flex-wrap justify-between items-center gap-2 py-2 border-b border-ember-border">
          <span className="text-ember-textSec">Embedding Provider</span>
          <div className="flex items-center gap-2">
            <Badge tone={data.providers.embedding_provider === "local_dev" ? "info" : "emerald"}>
              {data.providers.embedding_type || data.providers.embedding_provider}
            </Badge>
            <span className="font-mono text-ember-text">{data.providers.embedding_model}</span>
          </div>
        </div>
        <div className="flex flex-wrap justify-between items-center gap-2 py-2">
          <span className="text-ember-textSec">Reranker Provider</span>
          <div className="flex items-center gap-2">
            <Badge tone={data.providers.reranker_provider === "local_dev" ? "info" : "emerald"}>
              {data.providers.reranker_type || data.providers.reranker_provider}
            </Badge>
            <span className="font-mono text-ember-text">{data.providers.reranker_model}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
