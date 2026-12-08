import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { Badge, Card, ErrorState, LoadingState } from "../components/ui";

interface SettingsData {
  workspace_name: string;
  workspace_slug: string;
  preferences: { default_rag_mode?: "baseline" | "advanced" };
  providers: {
    prune_configured: boolean;
    prune_model: string;
    embedding_provider: string;
    embedding_model: string;
    reranker_provider: string;
    reranker_model: string;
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
      <div>
        <h2 className="text-xl font-bold text-slate-900">Workspace Settings</h2>
        <p className="text-xs text-slate-500">Manage authorised workspace preferences and inspect provider status (secrets are never exposed).</p>
      </div>

      {error && <ErrorState message={error} />}
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{msg}</div>}

      <Card className="p-5 space-y-4">
        <div>
          <p className="text-xs text-slate-500">Active Workspace</p>
          <p className="text-sm font-bold text-slate-900">{data.workspace_name} ({data.workspace_slug})</p>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Default RAG Pipeline Mode</label>
          <select value={mode} onChange={(e) => setMode(e.target.value as "baseline" | "advanced")} className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg">
            <option value="advanced">Advanced Hybrid + RRF + Rerank</option>
            <option value="baseline">Baseline Dense Vector</option>
          </select>
        </div>
        <button type="button" disabled={saving} onClick={() => void save()} className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-medium disabled:opacity-60">
          {saving ? "Saving..." : "Save Preferences"}
        </button>
      </Card>

      <Card className="p-5 space-y-2.5 text-xs">
        <h3 className="text-sm font-semibold text-slate-900">Provider Configuration</h3>
        <div className="flex justify-between py-1 border-b border-slate-100">
          <span className="text-slate-600">Primary LLM (PRUNE)</span>
          <Badge tone={data.providers.prune_configured ? "teal" : "amber"}>{data.providers.prune_model}</Badge>
        </div>
        <div className="flex justify-between py-1 border-b border-slate-100">
          <span className="text-slate-600">Embedding Provider</span>
          <span className="font-mono text-slate-800">{data.providers.embedding_provider} ({data.providers.embedding_model})</span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-slate-600">Reranker Provider</span>
          <span className="font-mono text-slate-800">{data.providers.reranker_provider} ({data.providers.reranker_model})</span>
        </div>
      </Card>
    </div>
  );
}
