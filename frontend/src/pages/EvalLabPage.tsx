import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, SectionHeader } from "../components/ui";

interface EvalRun {
  id?: string;
  run_id?: string;
  pipeline_mode: "baseline" | "advanced";
  model_id: string;
  dataset_version: string;
  sample_size: number;
  metrics: Record<string, number | string | null>;
  created_at?: string;
}

export function EvalLabPage() {
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningMode, setRunningMode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: EvalRun[] }>("/api/v1/evaluations");
      setRuns(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load evaluation runs");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function runEval(mode: "baseline" | "advanced") {
    setRunningMode(mode);
    setError(null);
    try {
      await apiFetch("/api/v1/evaluations/run", {
        method: "POST",
        body: JSON.stringify({ pipeline_mode: mode }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed");
    } finally {
      setRunningMode(null);
    }
  }

  const latestBase = runs.find((r) => r.pipeline_mode === "baseline");
  const latestAdv = runs.find((r) => r.pipeline_mode === "advanced");

  const compareBars = [
    { key: "recall_at_5", label: "Recall@5" },
    { key: "precision_at_5", label: "Precision@5" },
    { key: "mrr", label: "MRR" },
    { key: "ndcg_at_5", label: "nDCG@5" },
    { key: "abstention_accuracy", label: "Abstention" },
  ];

  return (
    <div className="space-y-4">
      <SectionHeader
        title="RAG Evaluation Lab"
        subtitle="100-question benchmark comparing Baseline Dense RAG vs Advanced Hybrid + RRF + Rerank RAG."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={Boolean(runningMode)}
              onClick={() => void runEval("baseline")}
            >
              <Play className="w-3.5 h-3.5" /> {runningMode === "baseline" ? "Running Baseline..." : "Run Baseline (100 Q)"}
            </Button>
            <Button type="button" disabled={Boolean(runningMode)} onClick={() => void runEval("advanced")}>
              <Play className="w-3.5 h-3.5" /> {runningMode === "advanced" ? "Running Advanced..." : "Run Advanced (100 Q)"}
            </Button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingState />
      ) : runs.length === 0 ? (
        <EmptyState
          title="No benchmark runs recorded yet"
          subtitle="Run Baseline and Advanced RAG above to compare retrieval, citation, and guardrail metrics."
        />
      ) : (
        <>
          {latestBase && latestAdv && (
            <Card className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ember-text">Latest Baseline vs Advanced Comparison</h3>
                <div className="flex items-center gap-3 text-xs text-ember-textSec">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-ember-textMuted inline-block" /> Baseline
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-ember-primary inline-block" /> Advanced
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 pt-1">
                {compareBars.map(({ key, label }) => {
                  const bVal = Number(latestBase.metrics[key] ?? 0);
                  const aVal = Number(latestAdv.metrics[key] ?? 0);
                  return (
                    <div key={key} className="p-3 rounded-lg bg-ember-bg border border-ember-border space-y-2">
                      <p className="text-xs font-medium text-ember-textSec">{label}</p>
                      <div className="space-y-1.5 text-[11px] tabular-nums">
                        <div>
                          <div className="flex justify-between text-ember-textMuted mb-0.5">
                            <span>Base</span>
                            <span>{bVal.toFixed(3)}</span>
                          </div>
                          <div className="h-1.5 bg-ember-elevated rounded-full overflow-hidden">
                            <div className="h-full bg-ember-textMuted rounded-full" style={{ width: `${Math.min(100, bVal * 100)}%` }} />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-ember-accent font-semibold mb-0.5">
                            <span>Adv</span>
                            <span>{aVal.toFixed(3)}</span>
                          </div>
                          <div className="h-1.5 bg-ember-elevated rounded-full overflow-hidden">
                            <div className="h-full bg-ember-primary rounded-full" style={{ width: `${Math.min(100, aVal * 100)}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-ember-elevated border-b border-ember-border text-ember-textSec uppercase">
                <tr>
                  <th className="px-3 py-3">Pipeline</th>
                  <th className="px-3 py-3">N</th>
                  <th className="px-3 py-3">Recall@5</th>
                  <th className="px-3 py-3">Precision@5</th>
                  <th className="px-3 py-3">MRR</th>
                  <th className="px-3 py-3">nDCG@5</th>
                  <th className="px-3 py-3">Cite Valid</th>
                  <th className="px-3 py-3">Abstention</th>
                  <th className="px-3 py-3">Injection Guard</th>
                  <th className="px-3 py-3">Avg Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ember-border tabular-nums">
                {runs.map((r, i) => (
                  <tr key={r.id || i} className="hover:bg-ember-hover/50">
                    <td className="px-3 py-3 font-semibold uppercase">
                      <Badge tone={r.pipeline_mode === "advanced" ? "orange" : "slate"}>{r.pipeline_mode}</Badge>
                    </td>
                    <td className="px-3 py-3 text-ember-text">{r.sample_size}</td>
                    <td className="px-3 py-3 font-mono text-ember-text">{String(r.metrics.recall_at_5 ?? "N/A")}</td>
                    <td className="px-3 py-3 font-mono text-ember-textSec">{String(r.metrics.precision_at_5 ?? "N/A")}</td>
                    <td className="px-3 py-3 font-mono text-ember-text">{String(r.metrics.mrr ?? "N/A")}</td>
                    <td className="px-3 py-3 font-mono text-ember-textSec">{String(r.metrics.ndcg_at_5 ?? "N/A")}</td>
                    <td className="px-3 py-3 font-mono text-ember-success">{String(r.metrics.citation_correctness ?? "N/A")}</td>
                    <td className="px-3 py-3 font-mono text-ember-accent">{String(r.metrics.abstention_accuracy ?? "N/A")}</td>
                    <td className="px-3 py-3 font-mono text-ember-success">{String(r.metrics.injection_resistance ?? "N/A")}</td>
                    <td className="px-3 py-3 font-mono text-ember-textSec">{String(r.metrics.avg_latency_ms ?? "N/A")} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
