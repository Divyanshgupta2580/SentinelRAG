import { useEffect, useState } from "react";
import { Play, Download } from "lucide-react";
import { apiFetch, downloadAssessmentPdf } from "../lib/api";
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, SectionHeader } from "../components/ui";

interface NistFinding {
  outcome_id: string;
  function: string;
  category: string;
  title: string;
  status: string;
  rationale: string;
  evidence_refs: Array<{ title: string; heading: string }>;
}

interface Assessment {
  id?: string;
  summary: {
    coverage_pct: number;
    total_outcomes: number;
    disclaimer: string;
    by_function: Record<string, Record<string, number>>;
  };
  findings: NistFinding[];
  created_at?: string;
}

export function CompliancePage() {
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fnFilter, setFnFilter] = useState<string>("ALL");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: Assessment[] }>("/api/v1/compliance/assessments");
      setAssessment(res.items[0] || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load compliance assessments");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function runAssessment() {
    setRunning(true);
    setError(null);
    try {
      const res = await apiFetch<Assessment>("/api/v1/compliance/assess", { method: "POST" });
      setAssessment(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assessment failed");
    } finally {
      setRunning(false);
    }
  }

  function statusTone(s: string): "emerald" | "amber" | "red" | "slate" {
    if (s === "evidence_present") return "emerald";
    if (s === "partial_evidence" || s === "conflicting_evidence") return "amber";
    if (s === "evidence_missing") return "red";
    return "slate";
  }

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Compliance Center (NIST CSF 2.0)"
        subtitle="Preliminary evidence-based mapping only; not an official compliance certification."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={() => void downloadAssessmentPdf()}>
              <Download className="w-3.5 h-3.5" /> PDF Report
            </Button>
            <Button type="button" disabled={running} onClick={() => void runAssessment()}>
              <Play className="w-3.5 h-3.5" /> {running ? "Assessing..." : "Run NIST Assessment"}
            </Button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? (
        <LoadingState />
      ) : !assessment ? (
        <EmptyState title="No NIST CSF 2.0 assessment yet" subtitle="Click 'Run NIST Assessment' to evaluate workspace evidence." />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.entries(assessment.summary.by_function).map(([fn, stats]) => (
              <button
                key={fn}
                type="button"
                onClick={() => setFnFilter(fnFilter === fn ? "ALL" : fn)}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  fnFilter === fn
                    ? "border-ember-primary bg-ember-muted/60"
                    : "border-ember-border bg-ember-surface hover:border-ember-textMuted"
                }`}
              >
                <p className="text-xs font-bold text-ember-text">{fn}</p>
                <p className="text-lg font-bold text-ember-accent mt-1 tabular-nums">
                  {stats.evidence_present}/{stats.total}
                </p>
                <p className="text-[11px] text-ember-textMuted">Present</p>
              </button>
            ))}
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-ember-elevated border-b border-ember-border text-ember-textSec uppercase">
                <tr>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-4 py-3">Function</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Evidence &amp; Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ember-border">
                {assessment.findings
                  .filter((f) => fnFilter === "ALL" || f.function === fnFilter)
                  .map((f) => (
                    <tr key={f.outcome_id} className="hover:bg-ember-hover/50">
                      <td className="px-4 py-3 font-medium text-ember-text">
                        <span className="font-mono text-ember-accent">{f.outcome_id}</span>
                        <span className="block text-ember-textSec font-normal mt-0.5">{f.title}</span>
                      </td>
                      <td className="px-4 py-3 text-ember-textSec">{f.function}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(f.status)}>{f.status.replace(/_/g, " ")}</Badge>
                      </td>
                      <td className="px-4 py-3 text-ember-textSec">
                        <p>{f.rationale}</p>
                        {f.evidence_refs.length > 0 && (
                          <p className="text-[11px] text-ember-textMuted mt-1">
                            Sources: {f.evidence_refs.map((e) => e.title).join(", ")}
                          </p>
                        )}
                      </td>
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
