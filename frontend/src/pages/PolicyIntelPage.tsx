import { useEffect, useState } from "react";
import { GitCompare } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { DocumentItem } from "../types";
import { Badge, Card, ErrorState, LoadingState } from "../components/ui";

interface PolicyDiffResult {
  comparison_id?: string;
  summary: string;
  added_count: number;
  removed_count: number;
  added_lines: string[];
  removed_lines: string[];
  conflicts: string[];
  outdated_references: Array<{ document: string; issue: string }>;
}

export function PolicyIntelPage() {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [docA, setDocA] = useState("");
  const [docB, setDocB] = useState("");
  const [result, setResult] = useState<PolicyDiffResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const res = await apiFetch<{ items: DocumentItem[] }>("/api/v1/documents?limit=50");
        setDocs(res.items);
        if (res.items.length >= 2) {
          setDocA(res.items[0].id);
          setDocB(res.items[1].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load documents");
      } finally {
        setLoading(false);
      }
    }
    void init();
  }, []);

  async function runCompare() {
    if (!docA || !docB) return;
    setComparing(true);
    setError(null);
    try {
      const res = await apiFetch<PolicyDiffResult>("/api/v1/policies/compare", {
        method: "POST",
        body: JSON.stringify({ doc_a_id: docA, doc_b_id: docB }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed");
    } finally {
      setComparing(false);
    }
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Policy Intelligence</h2>
        <p className="text-xs text-slate-500">Deterministic policy version diff, conflict detection, and outdated reference audit.</p>
      </div>

      {error && <ErrorState message={error} />}

      <Card className="p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-slate-700 mb-1">Baseline Document (A)</label>
          <select value={docA} onChange={(e) => setDocA(e.target.value)} className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg">
            {docs.map((d) => (
              <option key={d.id} value={d.id}>{d.title} (v{d.current_version})</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-slate-700 mb-1">Target Document (B)</label>
          <select value={docB} onChange={(e) => setDocB(e.target.value)} className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg">
            {docs.map((d) => (
              <option key={d.id} value={d.id}>{d.title} (v{d.current_version})</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={comparing || !docA || !docB}
          onClick={() => void runCompare()}
          className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          <GitCompare className="w-3.5 h-3.5" /> {comparing ? "Comparing..." : "Compare Policies"}
        </button>
      </Card>

      {result && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="emerald">+{result.added_count} Added</Badge>
            <Badge tone="red">-{result.removed_count} Removed</Badge>
            <Badge tone={result.conflicts.length > 0 ? "amber" : "slate"}>{result.conflicts.length} Conflicts</Badge>
            <Badge tone={result.outdated_references.length > 0 ? "amber" : "slate"}>
              {result.outdated_references.length} Outdated Refs
            </Badge>
          </div>
          <p className="text-sm text-slate-800">{result.summary}</p>

          {result.outdated_references.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-semibold">Outdated Security References:</p>
              {result.outdated_references.map((o, idx) => (
                <p key={idx}>&bull; <strong>{o.document}:</strong> {o.issue}</p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-red-50/50 border border-red-200 space-y-1">
              <p className="font-semibold text-red-800">Removed Lines</p>
              {result.removed_lines.length === 0 ? <p className="text-slate-500">None</p> : result.removed_lines.map((l, i) => <p key={i} className="text-red-700">- {l}</p>)}
            </div>
            <div className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200 space-y-1">
              <p className="font-semibold text-emerald-800">Added Lines</p>
              {result.added_lines.length === 0 ? <p className="text-slate-500">None</p> : result.added_lines.map((l, i) => <p key={i} className="text-emerald-700">+ {l}</p>)}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
