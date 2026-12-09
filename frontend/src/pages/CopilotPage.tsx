import { useState } from "react";
import { Send, BookOpen, AlertTriangle, ShieldAlert } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { Citation, CopilotResponse } from "../types";
import { Alert, Badge, Button, Card, Input, Modal, SectionHeader } from "../components/ui";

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
      <SectionHeader
        title="AI Security Copilot"
        subtitle="Evidence-backed answers with deterministic citation validation & abstention."
        actions={
          <div className="inline-flex rounded-lg border border-ember-border bg-ember-surface p-1">
            {(["advanced", "baseline"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  mode === m ? "bg-ember-primary text-[#0B0D10] font-semibold" : "text-ember-textSec hover:text-ember-text"
                }`}
              >
                {m} RAG
              </button>
            ))}
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {samplePrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => void submitQuery(p)}
            className="text-xs px-3 py-1.5 rounded-lg bg-ember-surface border border-ember-border hover:border-ember-primary text-ember-textSec hover:text-ember-text transition-colors text-left"
          >
            {p}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}

      <div className="space-y-4">
        {turns.map((turn, idx) => (
          <Card key={idx} className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ember-border pb-3">
              <p className="text-sm font-semibold text-ember-text">{turn.query}</p>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <Badge tone="slate">{turn.response.pipeline_mode}</Badge>
                <Badge tone={turn.response.provider_mode === "prune" ? "emerald" : "info"}>
                  {turn.response.provider_mode === "prune" ? `PRUNE (${turn.response.model})` : turn.response.provider_mode}
                </Badge>
                <Badge tone={turn.response.abstained ? "amber" : "orange"}>
                  {turn.response.abstained ? "Abstained" : `${turn.response.citations.length} Citations`}
                </Badge>
                <Badge tone="slate">{turn.response.latency_ms} ms</Badge>
              </div>
            </div>

            {turn.response.conflicts_detected.length > 0 && (
              <Alert tone="warning">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Policy Conflict Detected: </span>
                    {turn.response.conflicts_detected.join(" ")}
                  </div>
                </div>
              </Alert>
            )}

            {turn.response.injection_signals.length > 0 && (
              <Alert tone="danger">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Untrusted directive patterns were neutralized inside retrieved passages.</span>
                </div>
              </Alert>
            )}

            <div className="text-sm text-ember-text whitespace-pre-wrap leading-relaxed">{turn.response.answer}</div>

            {turn.response.citations.length > 0 && (
              <div className="pt-3 border-t border-ember-border">
                <p className="text-[11px] font-semibold text-ember-textMuted uppercase tracking-wider mb-2">
                  Verified Source Citations (Click to inspect passage)
                </p>
                <div className="flex flex-wrap gap-2">
                  {turn.response.citations.map((c) => (
                    <button
                      key={c.child_id}
                      type="button"
                      onClick={() => setActiveCitation(c)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-ember-bg hover:bg-ember-muted border border-ember-border hover:border-ember-primary text-xs text-ember-text transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-ember-primary" />
                      <span className="font-semibold text-ember-accent">[{c.label}]</span>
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
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask a security, policy, CVE, or NIST CSF question..."
          aria-label="Copilot security question"
          className="flex-1 py-2.5 rounded-xl bg-ember-surface"
        />
        <Button type="submit" disabled={loading || !query.trim()} className="px-5 py-2.5 rounded-xl text-sm">
          <Send className="w-4 h-4" />
          {loading ? "Analyzing..." : "Ask"}
        </Button>
      </form>

      {activeCitation && (
        <Modal
          title={activeCitation.title}
          subtitle={`Version ${activeCitation.version} • Section: ${activeCitation.heading || "N/A"} • Page: ${
            activeCitation.page_number ?? "N/A"
          }`}
          badge={<Badge tone="orange">[{activeCitation.label}] Verified Source</Badge>}
          onClose={() => setActiveCitation(null)}
          closeLabel="Close citation drawer"
        >
          <div className="p-3.5 rounded-lg bg-ember-bg border border-ember-border text-xs text-ember-text whitespace-pre-wrap leading-relaxed">
            {activeCitation.excerpt}
          </div>
        </Modal>
      )}
    </div>
  );
}
