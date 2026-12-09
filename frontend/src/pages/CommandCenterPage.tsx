import { useEffect, useState } from "react";
import { Activity, FileText, ShieldAlert, CheckCircle2, Download, Sparkles, ArrowRight } from "lucide-react";
import { apiFetch, downloadAssessmentPdf } from "../lib/api";
import { Badge, Button, Card, ErrorState, LoadingState, MetricCard, SectionHeader } from "../components/ui";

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
  const coveragePct = data.nist_coverage_pct ?? 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Security Command Center"
        subtitle="Live workspace telemetry derived from PostgreSQL, pgvector, and recorded evaluation runs."
        actions={
          <Button type="button" onClick={() => void downloadAssessmentPdf()}>
            <Download className="w-3.5 h-3.5" />
            Export Assessment PDF
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Indexed Documents"
          value={data.documents_count}
          subtext={`${data.chunks_count} vector-indexed child chunks`}
          icon={<FileText className="w-4 h-4" />}
          accentTone="orange"
        />
        <MetricCard
          label="NIST CSF 2.0 Coverage"
          value={data.nist_coverage_pct !== null ? `${data.nist_coverage_pct}%` : "Not Assessed"}
          subtext={
            <div className="space-y-1.5 mt-1">
              <span>Preliminary evidence mapping</span>
              {data.nist_coverage_pct !== null && (
                <div className="w-full h-1.5 rounded-full bg-ember-bg overflow-hidden">
                  <div
                    className="h-full bg-ember-primary rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, coveragePct))}%` }}
                  />
                </div>
              )}
            </div>
          }
          icon={<CheckCircle2 className="w-4 h-4" />}
          accentTone="success"
        />
        <MetricCard
          label="Vulnerability Matches"
          value={data.vulnerability_matches_count}
          subtext={
            <>
              <span className={data.kev_matches_count > 0 ? "text-ember-danger font-semibold" : ""}>
                {data.kev_matches_count} CISA KEV listed
              </span>{" "}
              across {data.assets_count} assets
            </>
          }
          icon={<ShieldAlert className="w-4 h-4" />}
          accentTone={data.kev_matches_count > 0 ? "danger" : "warning"}
        />
        <MetricCard
          label="Remediation Queue"
          value={`${pendingRem} Pending`}
          subtext={`${approvedRem} human-approved plans`}
          icon={<Activity className="w-4 h-4" />}
          accentTone="info"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ember-text flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-ember-primary" />
              Guided Synthetic Demonstration Workflow
            </h3>
            <Badge tone="orange">Synthetic Data</Badge>
          </div>
          <p className="text-xs text-ember-textSec leading-relaxed">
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
                className="text-left px-3 py-2.5 rounded-lg bg-ember-bg border border-ember-border hover:border-ember-primary hover:bg-ember-elevated text-xs font-medium text-ember-text flex items-center justify-between gap-2 transition-colors"
              >
                <span>{label}</span>
                <ArrowRight className="w-3.5 h-3.5 text-ember-primary shrink-0" />
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ember-text">Recent RAG Evaluation Runs</h3>
            <button
              type="button"
              onClick={() => onNavigate("evaluations")}
              className="text-xs text-ember-accent font-medium hover:underline"
            >
              Open Lab
            </button>
          </div>
          {data.latest_evaluations.length === 0 ? (
            <p className="text-xs text-ember-textSec py-4">
              No evaluation runs recorded yet. Open the RAG Evaluation Lab to benchmark Baseline vs Advanced RAG.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.latest_evaluations.map((ev, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg bg-ember-bg border border-ember-border flex items-center justify-between text-xs gap-2"
                >
                  <div>
                    <span className="font-semibold uppercase text-ember-text">{ev.pipeline_mode} RAG</span>
                    <span className="block text-ember-textSec tabular-nums mt-0.5">
                      Recall@5: {String(ev.metrics.recall_at_5 ?? "N/A")} | MRR: {String(ev.metrics.mrr ?? "N/A")}
                    </span>
                  </div>
                  <Badge tone="orange">Abstention: {String(ev.metrics.abstention_accuracy ?? "N/A")}</Badge>
                </div>
              ))}
            </div>
          )}
          <div className="pt-3 border-t border-ember-border text-xs text-ember-textSec flex justify-between tabular-nums">
            <span>PRUNE Requests Logged: {data.prune_summary.total_requests}</span>
            <span>Avg Latency: {data.prune_summary.avg_latency_ms} ms</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
