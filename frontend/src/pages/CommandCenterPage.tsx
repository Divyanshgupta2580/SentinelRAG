import { useEffect, useState } from "react";
import { Activity, FileText, ShieldAlert, CheckCircle2, Download, Sparkles } from "lucide-react";
import { apiFetch, downloadAssessmentPdf } from "../lib/api";
import { Badge, Card, ErrorState, LoadingState } from "../components/ui";

interface OverviewData {
  documents_count: number;
  chunks_count: number;
  assets_count: number;
  vulnerability_matches_count: number;
  kev_matches_count: number;
  nist_coverage_pct: number | null;
  nist_last_assessed_at: string | null;
  remediations: Record<string, number>;
  latest_evaluations: Array<{
    pipeline_mode: string;
    metrics: Record<string, number | string | null>;
    created_at: string;
  }>;
  prune_summary: {
    total_requests: number;
    successful_requests: number;
    avg_latency_ms: number;
  };
}

export function CommandCenterPage({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<OverviewData>("/api/v1/dashboard/overview");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingState label="Loading security command center..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const pendingRem = data.remediations["pending_review"] || 0;
  const approvedRem = data.remediations["approved"] || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Security Command Center</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Live workspace metrics derived from PostgreSQL, pgvector, and recorded evaluation runs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void downloadAssessmentPdf()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          Export Assessment PDF
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Indexed Documents</span>
            <FileText className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{data.documents_count}</p>
          <p className="text-xs text-slate-500 mt-1">{data.chunks_count} vector-indexed child chunks</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>NIST CSF 2.0 Coverage</span>
            <CheckCircle2 className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {data.nist_coverage_pct !== null ? `${data.nist_coverage_pct}%` : "Not Assessed"}
          </p>
          <p className="text-xs text-slate-500 mt-1">Preliminary evidence mapping</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Vulnerability Matches</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{data.vulnerability_matches_count}</p>
          <p className="text-xs text-slate-500 mt-1">
            <span className={data.kev_matches_count > 0 ? "text-red-600 font-medium" : ""}>
              {data.kev_matches_count} CISA KEV listed
            </span>{" "}
            across {data.assets_count} assets
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Remediation Queue</span>
            <Activity className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{pendingRem} Pending</p>
          <p className="text-xs text-slate-500 mt-1">{approvedRem} human-approved plans</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600" />
              Guided Synthetic Demonstration Workflow
            </h3>
            <Badge tone="teal">Synthetic Data</Badge>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Explore ApexCloud FinTech&apos;s pre-seeded security policies, Q4 infrastructure audit, and asset inventory:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {[
              ["Ask Copilot (CVE-2024-6387)", "copilot"],
              ["Run NIST CSF 2.0 Assessment", "compliance"],
              ["Inspect KEV Vulnerability Matches", "vulnerabilities"],
              ["Compare Policy v1 vs v2", "policies"],
              ["Review LangGraph Remediations", "remediations"],
              ["Run 100-Q RAG Benchmark", "evaluations"],
            ].map(([label, tab]) => (
              <button
                key={tab}
                type="button"
                onClick={() => onNavigate(tab)}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 text-xs font-medium text-slate-700"
              >
                {label} &rarr;
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent RAG Evaluation Runs</h3>
            <button
              type="button"
              onClick={() => onNavigate("evaluations")}
              className="text-xs text-teal-700 font-medium hover:underline"
            >
              Open Lab
            </button>
          </div>
          {data.latest_evaluations.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              No evaluation runs recorded yet. Open the RAG Evaluation Lab to benchmark Baseline vs Advanced RAG.
            </p>
          ) : (
            <div className="space-y-2">
              {data.latest_evaluations.map((ev, i) => (
                <div key={i} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold uppercase text-slate-800">{ev.pipeline_mode} RAG</span>
                    <span className="block text-slate-500">Recall@5: {String(ev.metrics.recall_at_5 ?? "N/A")} | MRR: {String(ev.metrics.mrr ?? "N/A")}</span>
                  </div>
                  <Badge tone="teal">Abstention: {String(ev.metrics.abstention_accuracy ?? "N/A")}</Badge>
                </div>
              ))}
            </div>
          )}
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex justify-between">
            <span>PRUNE Requests Logged: {data.prune_summary.total_requests}</span>
            <span>Avg Latency: {data.prune_summary.avg_latency_ms} ms</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
