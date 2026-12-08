import { useState } from "react";
import { Send, BookOpen, AlertTriangle, ShieldAlert, X } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { Citation, CopilotResponse } from "../types";
import { Badge, Card } from "../components/ui";

interface Turn {
  query: string;
  response: CopilotResponse;
}

export function CopilotPage() {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"advanced" | "baseline">("advanced");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);

  const samplePrompts = [
    "Which asset is tracked for CVE-2024-6387 and what is its CVSS score?",
    "Compare MFA requirements in Policy v1 vs Policy v2.",
    "Is MFA optional for staging dashboards or mandatory with zero exemptions?",
    "What is ApexCloud's annual cyber insurance deductible?",
  ];

  async function submitQuery(textToSend?: string) {
    const q = (textToSend ?? query).trim();
    if (!q || loading) return;
    setLoading(true);
    setError(null);
    try {
      const history = turns.slice(-2).flatMap((t) => [
        { role: "user", content: t.query },
        { role: "assistant", content: t.response.answer },
      ]);
      const res = await apiFetch<CopilotResponse>("/api/v1/copilot/query", {
        method: "POST",
        body: JSON.stringify({ query: q, mode, history }),
      });
      setTurns((prev) => [...prev, { query: q, response: res }]);
      if (!textToSend) setQuery("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">AI Security Copilot</h2>
          <p className="text-xs text-slate-500">Evidence-backed answers with deterministic citation validation &amp; abstention.</p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {(["advanced", "baseline"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1 rounded-md text-xs font-medium capitalize ${
                mode === m ? "bg-navy-900 text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {m} RAG
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {samplePrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => void submitQuery(p)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-teal-600 text-slate-700"
          >
            {p}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700" role="alert">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {turns.map((turn, idx) => (
          <Card key={idx} className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <p className="text-sm font-semibold text-slate-900">{turn.query}</p>
              <div className="flex items-center gap-1.5 shrink-0">
                <Badge tone="slate">{turn.response.pipeline_mode}</Badge>
                <Badge tone={turn.response.abstained ? "amber" : "teal"}>
                  {turn.response.abstained ? "Abstained" : `${turn.response.citations.length} Citations`}
                </Badge>
                <Badge tone="slate">{turn.response.latency_ms} ms</Badge>
              </div>
            </div>

            {turn.response.conflicts_detected.length > 0 && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <span className="font-semibold">Policy Conflict Detected: </span>
                  {turn.response.conflicts_detected.join(" ")}
                </div>
              </div>
            )}

            {turn.response.injection_signals.length > 0 && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Untrusted directive patterns were neutralized inside retrieved passages.</span>
              </div>
            )}

            <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{turn.response.answer}</div>

            {turn.response.citations.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Verified Source Citations (Click to inspect passage)
                </p>
                <div className="flex flex-wrap gap-2">
                  {turn.response.citations.map((c) => (
                    <button
                      key={c.child_id}
                      type="button"
                      onClick={() => setActiveCitation(c)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-500 text-xs text-slate-700"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-teal-600" />
                      <span className="font-semibold">[{c.label}]</span>
                      <span className="truncate max-w-[200px]">{c.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuery();
        }}
        className="flex gap-2"
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask a security, policy, CVE, or NIST CSF question..."
          aria-label="Copilot security question"
          className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          {loading ? "Analyzing..." : "Ask"}
        </button>
      </form>

      {activeCitation && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true">
          <Card className="w-full max-w-lg p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge tone="teal">[{activeCitation.label}] Verified Source</Badge>
                <h3 className="text-base font-bold text-slate-900 mt-1">{activeCitation.title}</h3>
                <p className="text-xs text-slate-500">
                  Version {activeCitation.version} &bull; Section: {activeCitation.heading || "N/A"} &bull; Page:{" "}
                  {activeCitation.page_number ?? "N/A"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCitation(null)}
                aria-label="Close citation drawer"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
              {activeCitation.excerpt}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
