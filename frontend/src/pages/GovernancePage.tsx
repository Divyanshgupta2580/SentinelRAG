import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { Badge, Card, ErrorState, LoadingState, SectionHeader } from "../components/ui";

interface AuditItem {
  id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  status: string;
  created_at: string;
}

interface PruneTelemetry {
  configured: boolean;
  model: string;
  estimated_cost_usd: string;
  summary: {
    total_requests: number;
    successful_requests: number;
    failed_requests: number;
    fallback_requests: number;
    avg_latency_ms: number;
    total_tokens: number;
    cache_hits: number;
    cache_misses: number;
    rate_limit_events: number;
  };
  recent: Array<{
    id: string;
    feature_id: string;
    model: string;
    status: string;
    latency_ms: number;
    error_code: string | null;
    created_at: string;
  }>;
}

export function GovernancePage() {
  const [audits, setAudits] = useState<AuditItem[]>([]);
  const [prune, setPrune] = useState<PruneTelemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [aRes, pRes] = await Promise.all([
        apiFetch<{ items: AuditItem[] }>("/api/v1/governance/audit?limit=30"),
        apiFetch<PruneTelemetry>("/api/v1/governance/prune-telemetry"),
      ]);
      setAudits(aRes.items);
      setPrune(pRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load governance data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Audit & Governance + PRUNE Monitor"
        subtitle="Immutable workspace audit trail and live PRUNE gateway telemetry."
      />

      {prune && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ember-text">PRUNE Telemetry ({prune.model})</h3>
            <div className="flex gap-2">
              <Badge tone={prune.configured ? "emerald" : "amber"}>
                {prune.configured ? "Live PRUNE Configured" : "Local Dev Mode"}
              </Badge>
              <Badge tone="slate">Est. Cost: {prune.estimated_cost_usd}</Badge>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            <div className="p-3 rounded-lg bg-ember-bg border border-ember-border">
              <span className="text-ember-textMuted block">Total Requests</span>
              <strong className="text-lg text-ember-text mt-0.5 block">{prune.summary.total_requests}</strong>
            </div>
            <div className="p-3 rounded-lg bg-ember-bg border border-ember-border">
              <span className="text-ember-textMuted block">Success / Failed</span>
              <strong className="text-lg text-ember-text mt-0.5 block">
                <span className="text-ember-success">{prune.summary.successful_requests}</span> /{" "}
                <span className={prune.summary.failed_requests > 0 ? "text-ember-danger" : "text-ember-textSec"}>
                  {prune.summary.failed_requests}
                </span>
              </strong>
            </div>
            <div className="p-3 rounded-lg bg-ember-bg border border-ember-border">
              <span className="text-ember-textMuted block">Avg Latency</span>
              <strong className="text-lg text-ember-text mt-0.5 block">{prune.summary.avg_latency_ms} ms</strong>
            </div>
            <div className="p-3 rounded-lg bg-ember-bg border border-ember-border">
              <span className="text-ember-textMuted block">Cache Hits / Tokens</span>
              <strong className="text-lg text-ember-accent mt-0.5 block">
                {prune.summary.cache_hits} / {prune.summary.total_tokens}
              </strong>
            </div>
          </div>
        </Card>
      )}

      <Card className="overflow-x-auto">
        <div className="px-4 py-3 border-b border-ember-border bg-ember-elevated">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ember-textSec">Recent Audit Events</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-ember-elevated/60 border-b border-ember-border text-ember-textSec uppercase">
            <tr>
              <th className="px-4 py-2.5">Action</th>
              <th className="px-4 py-2.5">Resource</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ember-border">
            {audits.map((a) => (
              <tr key={a.id} className="hover:bg-ember-hover/50">
                <td className="px-4 py-2.5 font-mono font-medium text-ember-text">{a.action}</td>
                <td className="px-4 py-2.5 text-ember-textSec">
                  {a.resource_type} ({a.resource_id.slice(0, 12)})
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={a.status === "success" ? "emerald" : "red"}>{a.status}</Badge>
                </td>
                <td className="px-4 py-2.5 text-ember-textMuted tabular-nums">
                  {new Date(a.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
