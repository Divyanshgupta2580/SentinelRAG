import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Badge, Card, EmptyState, ErrorState, LoadingState } from "../components/ui";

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">RAG Evaluation Lab</h2>
          <p className="text-xs text-slate-500">100-question benchmark comparing Baseline Dense RAG vs Advanced Hybrid + RRF + Rerank RAG.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={Boolean(runningMode)}
            onClick={() => void runEval("baseline")}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" /> {runningMode === "baseline" ? "Running Baseline..." : "Run Baseline (100 Q)"}
          </button>
          <button
            type="button"
            disabled={Boolean(runningMode)}
            onClick={() => void runEval("advanced")}
            className="px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" /> {runningMode === "advanced" ? "Running Advanced..." : "Run Advanced (100 Q)"}
          </button>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingState />
      ) : runs.length === 0 ? (
        <EmptyState title="No benchmark runs recorded yet" subtitle="Run Baseline and Advanced RAG above to compare retrieval, citation, and guardrail metrics." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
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
            <tbody className="divide-y divide-slate-100">
              {runs.map((r, i) => (
                <tr key={r.id || i}>
                  <td className="px-3 py-3 font-semibold uppercase">
                    <Badge tone={r.pipeline_mode === "advanced" ? "teal" : "slate"}>{r.pipeline_mode}</Badge>
                  </td>
                  <td className="px-3 py-3">{r.sample_size}</td>
                  <td className="px-3 py-3 font-mono">{String(r.metrics.recall_at_5 ?? "N/A")}</td>
                  <td className="px-3 py-3 font-mono">{String(r.metrics.precision_at_5 ?? "N/A")}</td>
                  <td className="px-3 py-3 font-mono">{String(r.metrics.mrr ?? "N/A")}</td>
                  <td className="px-3 py-3 font-mono">{String(r.metrics.ndcg_at_5 ?? "N/A")}</td>
                  <td className="px-3 py-3 font-mono">{String(r.metrics.citation_correctness ?? "N/A")}</td>
                  <td className="px-3 py-3 font-mono">{String(r.metrics.abstention_accuracy ?? "N/A")}</td>
                  <td className="px-3 py-3 font-mono">{String(r.metrics.injection_resistance ?? "N/A")}</td>
                  <td className="px-3 py-3 font-mono">{String(r.metrics.avg_latency_ms ?? "N/A")} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
