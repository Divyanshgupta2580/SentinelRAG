import React, { useState } from "react";
import { ShieldCheck, Lock } from "lucide-react";
import { apiFetch, setStoredToken, setStoredWorkspace } from "../lib/api";
import type { UserInfo, WorkspaceInfo } from "../types";
import { Card } from "../components/ui";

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
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-navy-900 text-teal-400 mb-3">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">SentinelRAG</h1>
          <p className="text-xs text-slate-600 mt-1">Security Intelligence. Verified Evidence. Accountable Decisions.</p>
        </div>

        <Card className="p-6">
          <div className="flex border-b border-slate-200 mb-5">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 pb-2.5 text-sm font-medium border-b-2 ${
                mode === "login" ? "border-teal-600 text-teal-700" : "border-transparent text-slate-500"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 pb-2.5 text-sm font-medium border-b-2 ${
                mode === "register" ? "border-teal-600 text-teal-700" : "border-transparent text-slate-500"
              }`}
            >
              Create Workspace
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    placeholder="Alex Rivera"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Workspace Name</label>
                  <input
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    placeholder="Acme Security Ops"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-700 mb-1">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-navy-900 hover:bg-navy-800 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              {loading ? "Authenticating..." : mode === "login" ? "Sign In to Workspace" : "Register & Create Workspace"}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200">
            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-2">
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
                  className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 text-xs text-slate-700"
                >
                  <span className="font-medium">{label}</span>
                  <span className="block text-[10px] text-slate-500 truncate">{demoEmail}</span>
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
