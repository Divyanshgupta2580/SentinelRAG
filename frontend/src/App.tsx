import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  MessageSquare,
  FolderOpen,
  ShieldCheck,
  Radar,
  GitCompare,
  Wrench,
  FlaskConical,
  ScrollText,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { apiFetch, getStoredToken, setStoredToken, setStoredWorkspace } from "./lib/api";
import type { UserInfo, WorkspaceInfo } from "./types";
import { AuthPage } from "./pages/AuthPage";
import { CommandCenterPage } from "./pages/CommandCenterPage";
import { CopilotPage } from "./pages/CopilotPage";
import { KnowledgeBasePage } from "./pages/KnowledgeBasePage";
import { CompliancePage } from "./pages/CompliancePage";
import { VulnerabilityPage } from "./pages/VulnerabilityPage";
import { PolicyIntelPage } from "./pages/PolicyIntelPage";
import { RemediationPage } from "./pages/RemediationPage";
import { EvalLabPage } from "./pages/EvalLabPage";
import { GovernancePage } from "./pages/GovernancePage";
import { SettingsPage } from "./pages/SettingsPage";

const NAV_ITEMS = [
  { id: "dashboard", label: "Command Center", icon: LayoutDashboard },
  { id: "copilot", label: "AI Copilot", icon: MessageSquare },
  { id: "knowledge", label: "Knowledge Base", icon: FolderOpen },
  { id: "compliance", label: "Compliance Center", icon: ShieldCheck },
  { id: "vulnerabilities", label: "Vulnerability Radar", icon: Radar },
  { id: "policies", label: "Policy Intelligence", icon: GitCompare },
  { id: "remediations", label: "Remediations", icon: Wrench },
  { id: "evaluations", label: "RAG Eval Lab", icon: FlaskConical },
  { id: "governance", label: "Audit & PRUNE", icon: ScrollText },
  { id: "settings", label: "Settings", icon: Settings },
];

export function App() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceInfo[]>([]);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    async function restore() {
      const tok = getStoredToken();
      if (!tok) {
        setCheckingSession(false);
        return;
      }
      try {
        const res = await apiFetch<{ user: UserInfo; workspaces: WorkspaceInfo[] }>("/api/v1/auth/me");
        setUser(res.user);
        setWorkspaces(res.workspaces);
      } catch {
        setStoredToken(null);
      } finally {
        setCheckingSession(false);
      }
    }
    void restore();
  }, []);

  function logout() {
    setStoredToken(null);
    setStoredWorkspace(null);
    setUser(null);
    setWorkspaces([]);
    setActiveTab("dashboard");
  }

  if (checkingSession) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading SentinelRAG...</div>;
  }

  if (!user) {
    return (
      <AuthPage
        onAuthenticated={(u, ws) => {
          setUser(u);
          setWorkspaces(ws);
        }}
      />
    );
  }

  const activeWs = workspaces.find((w) => w.id === user.workspace_id);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden bg-navy-900 text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm">
          <ShieldCheck className="w-5 h-5 text-teal-400" />
          SentinelRAG
        </div>
        <button type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle navigation">
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? "block" : "hidden"
        } md:block w-full md:w-64 bg-navy-900 text-slate-200 flex-shrink-0 flex flex-col justify-between p-4`}
      >
        <div>
          <div className="hidden md:flex items-center gap-2.5 px-2 py-2 mb-4">
            <ShieldCheck className="w-6 h-6 text-teal-400" />
            <div>
              <h1 className="text-base font-bold text-white leading-none">SentinelRAG</h1>
              <p className="text-[10px] text-slate-400 mt-0.5">Verified Security Intel</p>
            </div>
          </div>

          <div className="px-2.5 py-2 mb-4 rounded-lg bg-navy-800 border border-slate-700 text-xs">
            <p className="text-slate-400 text-[10px] uppercase">Workspace</p>
            <p className="font-medium text-white truncate">{activeWs?.name || user.workspace_id}</p>
            <p className="text-[11px] text-teal-400 capitalize mt-0.5">{user.role.replace("_", " ")}</p>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                    active ? "bg-teal-600 text-white" : "text-slate-300 hover:bg-navy-800 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 mt-6 border-t border-slate-800">
          <p className="text-xs text-slate-400 px-2 truncate">{user.email}</p>
          <button
            type="button"
            onClick={logout}
            className="mt-2 w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-navy-800 hover:text-white"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto overflow-y-auto">
        {activeTab === "dashboard" && <CommandCenterPage onNavigate={setActiveTab} />}
        {activeTab === "copilot" && <CopilotPage />}
        {activeTab === "knowledge" && <KnowledgeBasePage />}
        {activeTab === "compliance" && <CompliancePage />}
        {activeTab === "vulnerabilities" && <VulnerabilityPage />}
        {activeTab === "policies" && <PolicyIntelPage />}
        {activeTab === "remediations" && <RemediationPage />}
        {activeTab === "evaluations" && <EvalLabPage />}
        {activeTab === "governance" && <GovernancePage />}
        {activeTab === "settings" && <SettingsPage />}
      </main>
    </div>
  );
}

export default App;
