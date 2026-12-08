import React, { useEffect, useState } from "react";
import { Check, X as XIcon, Wand2 } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Badge, Card, EmptyState, ErrorState, LoadingState } from "../components/ui";

interface Proposal {
  id: string;
  title: string;
  finding: string;
  proposed_action: string;
  priority: string;
  rationale: string;
  responsible_role: string;
  status: string;
  reviewer_notes: string;
  created_at: string;
}

export function RemediationPage() {
  const [items, setItems] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [finding, setFinding] = useState("");
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: Proposal[] }>("/api/v1/remediations");
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load remediations");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function propose(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await apiFetch("/api/v1/remediations/propose", {
        method: "POST",
        body: JSON.stringify({ title, finding }),
      });
      setTitle("");
      setFinding("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Proposal failed");
    } finally {
      setCreating(false);
    }
  }

  async function review(id: string, decision: "approved" | "rejected") {
    try {
      await apiFetch(`/api/v1/remediations/${id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, notes: `Reviewed via UI (${decision})` }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review failed (requires Reviewer or Admin role)");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Remediation Workspace</h2>
        <p className="text-xs text-slate-500">Bounded LangGraph remediation proposals requiring explicit human review and approval.</p>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      <Card className="p-4">
        <form onSubmit={propose} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Remediation Title (e.g. Upgrade runc 1.1.11)" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <input required value={finding} onChange={(e) => setFinding(e.target.value)} placeholder="Security Finding (e.g. Critical CISA KEV CVE-2024-21626)" className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          </div>
          <button type="submit" disabled={creating} className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60">
            <Wand2 className="w-3.5 h-3.5" /> {creating ? "Running LangGraph Agent..." : "Generate Remediation Proposal"}
          </button>
        </form>
      </Card>

      {loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState title="No remediation proposals yet" subtitle="Generate a proposal above to test the human-in-the-loop workflow." />
      ) : (
        <div className="space-y-3">
          {items.map((p) => (
            <Card key={p.id} className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{p.title}</h3>
                  <Badge tone={p.priority === "critical" ? "red" : p.priority === "high" ? "amber" : "slate"}>{p.priority}</Badge>
                  <Badge tone={p.status === "approved" ? "emerald" : p.status === "rejected" ? "red" : "teal"}>
                    {p.status.replace(/_/g, " ")}
                  </Badge>
                </div>
                <span className="text-xs text-slate-500">Owner: {p.responsible_role}</span>
              </div>
              <p className="text-xs text-slate-600"><strong>Finding:</strong> {p.finding}</p>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap">
                {p.proposed_action}
              </div>
              <p className="text-xs text-slate-500">{p.rationale}</p>
              {p.status === "pending_review" && (
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => void review(p.id, "approved")} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button type="button" onClick={() => void review(p.id, "rejected")} className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium inline-flex items-center gap-1">
                    <XIcon className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
