import React, { useState } from "react";
import { Lock, ShieldCheck, FileSearch, Cpu } from "lucide-react";
import { apiFetch, setStoredToken, setStoredWorkspace } from "../lib/api";
import type { UserInfo, WorkspaceInfo } from "../types";
import { Alert, Button, Card, Input, SentinelLogo } from "../components/ui";

interface AuthPageProps {
  onAuthenticated: (user: UserInfo, workspaces: WorkspaceInfo[]) => void;
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("analyst@apexcloud.demo");
  const [password, setPassword] = useState("SentinelDemo!2026");
  const [fullName, setFullName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/v1/auth/login" : "/api/v1/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { email, password, full_name: fullName, workspace_name: workspaceName || "Security Workspace" };
      const res = await apiFetch<{ access_token: string; user: UserInfo; workspaces: WorkspaceInfo[] }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setStoredToken(res.access_token);
      setStoredWorkspace(res.user.workspace_id);
      onAuthenticated(res.user, res.workspaces);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setMode("login");
    setEmail(demoEmail);
    setPassword("SentinelDemo!2026");
  }

  return (
    <div className="min-h-screen bg-ember-bg text-ember-text flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Branded Left Panel */}
        <div className="lg:col-span-6 rounded-2xl bg-ember-sidebar border border-ember-border p-6 md:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <SentinelLogo size={36} />
              <div>
                <h1 className="text-2xl font-bold text-ember-text tracking-tight">SentinelRAG</h1>
                <p className="text-xs text-ember-accent font-medium">
                  Security Intelligence. Verified Evidence. Accountable Decisions.
                </p>
              </div>
            </div>
            <p className="text-sm text-ember-textSec leading-relaxed pt-2">
              Enterprise cyber resilience and NIST CSF 2.0 compliance intelligence powered by workspace-isolated
              hybrid retrieval, deterministic CVE/KEV matching, and human-supervised remediation workflows.
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                icon: ShieldCheck,
                title: "Strict Workspace Isolation & RBAC",
                desc: "Every retrieval, assessment, and audit record is enforced at the database query boundary.",
              },
              {
                icon: FileSearch,
                title: "Citation-Validated Hybrid RAG",
                desc: "pgvector + BM25 + RRF with source inspection and explicit abstention when evidence is missing.",
              },
              {
                icon: Cpu,
                title: "Accountable Human-in-the-Loop AI",
                desc: "LangGraph remediation proposals require explicit reviewer approval before action.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="p-3.5 rounded-xl bg-ember-surface border border-ember-border flex gap-3">
                  <Icon className="w-4 h-4 text-ember-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-ember-text">{item.title}</p>
                    <p className="text-xs text-ember-textSec mt-0.5">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-ember-textMuted">
            Note: Free-tier backend services may take a few seconds on cold start.
          </p>
        </div>

        {/* Auth Form Panel */}
        <Card className="lg:col-span-6 p-6 md:p-8 flex flex-col justify-center">
          <div className="flex border-b border-ember-border mb-5">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 pb-2.5 text-sm font-medium border-b-2 transition-colors ${
                mode === "login"
                  ? "border-ember-primary text-ember-accent"
                  : "border-transparent text-ember-textSec hover:text-ember-text"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 pb-2.5 text-sm font-medium border-b-2 transition-colors ${
                mode === "register"
                  ? "border-ember-primary text-ember-accent"
                  : "border-transparent text-ember-textSec hover:text-ember-text"
              }`}
            >
              Create Workspace
            </button>
          </div>

          {error && (
            <div className="mb-4" role="alert">
              <Alert tone="danger">{error}</Alert>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label htmlFor="full-name" className="block text-xs font-medium text-ember-textSec mb-1.5">
                    Full Name
                  </label>
                  <Input
                    id="full-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                  />
                </div>
                <div>
                  <label htmlFor="ws-name" className="block text-xs font-medium text-ember-textSec mb-1.5">
                    Workspace Name
                  </label>
                  <Input
                    id="ws-name"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Acme Security Ops"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-medium text-ember-textSec mb-1.5">
                Email Address
              </label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-ember-textSec mb-1.5">
                Password
              </label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full py-2.5 text-sm">
              <Lock className="w-4 h-4" />
              {loading
                ? "Authenticating (waking server if idle)..."
                : mode === "login"
                ? "Sign In to Workspace"
                : "Register & Create Workspace"}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-ember-border">
            <p className="text-[11px] font-semibold text-ember-textMuted uppercase tracking-wider mb-2.5">
              Synthetic Demo Accounts (ApexCloud FinTech)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["Analyst", "analyst@apexcloud.demo"],
                ["Reviewer", "reviewer@apexcloud.demo"],
                ["Admin", "admin@apexcloud.demo"],
                ["Viewer", "viewer@apexcloud.demo"],
              ].map(([label, demoEmail]) => (
                <button
                  key={demoEmail}
                  type="button"
                  onClick={() => fillDemo(demoEmail)}
                  className="text-left px-3 py-2 rounded-lg bg-ember-bg border border-ember-border hover:border-ember-primary hover:bg-ember-elevated text-xs transition-colors"
                >
                  <span className="font-semibold text-ember-text">{label}</span>
                  <span className="block text-[11px] text-ember-textMuted truncate">{demoEmail}</span>
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
