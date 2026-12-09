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
  ChevronRight,
} from "lucide-react";
import { apiFetch, getStoredToken, setStoredToken, setStoredWorkspace } from "./lib/api";
import type { UserInfo, WorkspaceInfo } from "./types";
import { SentinelLogo } from "./components/ui";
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

const NAV_GROUPS = [
  {
    group: "Operations",
    items: [
      { id: "dashboard", label: "Command Center", icon: LayoutDashboard },
      { id: "copilot", label: "AI Copilot", icon: MessageSquare },
      { id: "knowledge", label: "Knowledge Base", icon: FolderOpen },
    ],
  },
  {
    group: "Intelligence",
    items: [
      { id: "compliance", label: "Compliance Center", icon: ShieldCheck },
      { id: "vulnerabilities", label: "Vulnerability Radar", icon: Radar },
      { id: "policies", label: "Policy Intelligence", icon: GitCompare },
      { id: "remediations", label: "Remediations", icon: Wrench },
    ],
  },
  {
    group: "Assurance & Admin",
    items: [
      { id: "evaluations", label: "RAG Eval Lab", icon: FlaskConical },
      { id: "governance", label: "Audit & PRUNE", icon: ScrollText },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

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

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  function logout() {
    setStoredToken(null);
    setStoredWorkspace(null);
    setUser(null);
    setWorkspaces([]);
    setActiveTab("dashboard");
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-ember-bg flex items-center justify-center text-sm text-ember-textSec">
        Restoring SentinelRAG session...
      </div>
    );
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
  const currentNav = ALL_NAV_ITEMS.find((i) => i.id === activeTab);

  return (
    <div className="min-h-screen bg-ember-bg text-ember-text flex flex-col md:flex-row overflow-x-hidden">
      {/* Mobile Header */}
      <header className="md:hidden bg-ember-sidebar border-b border-ember-border px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2.5 font-bold text-sm text-ember-text">
          <SentinelLogo size={24} />
          <span>SentinelRAG</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle navigation"
          aria-expanded={mobileMenuOpen}
          className="p-2 rounded-lg text-ember-textSec hover:text-ember-text hover:bg-ember-hover"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/65 z-30 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? "fixed inset-y-0 left-0 z-40 flex" : "hidden"
        } md:sticky md:top-0 md:h-screen md:flex w-64 bg-ember-sidebar border-r border-ember-border flex-shrink-0 flex-col justify-between p-4 overflow-y-auto`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1.5 py-1">
            <div className="flex items-center gap-2.5">
              <SentinelLogo size={28} />
              <div>
                <h1 className="text-base font-bold text-ember-text leading-none tracking-tight">SentinelRAG</h1>
                <p className="text-[10px] text-ember-accent mt-1 font-medium tracking-wide uppercase">
                  Security Intelligence
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="md:hidden p-1.5 rounded-lg text-ember-textMuted hover:text-ember-text hover:bg-ember-hover"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 py-2.5 rounded-xl bg-ember-surface border border-ember-border text-xs">
            <p className="text-ember-textMuted text-[10px] uppercase tracking-wider font-semibold">Workspace</p>
            <p className="font-semibold text-ember-text truncate mt-0.5">{activeWs?.name || user.workspace_id}</p>
            <p className="text-[11px] text-ember-accent capitalize mt-0.5 font-medium">
              {user.role.replace("_", " ")}
            </p>
          </div>

          <nav className="space-y-4" aria-label="Primary navigation">
            {NAV_GROUPS.map((grp) => (
              <div key={grp.group} className="space-y-1">
                <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-ember-textMuted">
                  {grp.group}
                </p>
                {grp.items.map((item) => {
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
                      aria-current={active ? "page" : undefined}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-150 ${
                        active
                          ? "bg-ember-muted text-ember-accent border-l-2 border-ember-primary"
                          : "text-ember-textSec hover:bg-ember-hover hover:text-ember-text"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? "text-ember-primary" : ""}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="pt-4 mt-6 border-t border-ember-border">
          <p className="text-xs text-ember-textMuted px-2 truncate" title={user.email}>
            {user.email}
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-2 w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ember-textSec hover:bg-ember-hover hover:text-ember-text transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="hidden md:flex items-center justify-between px-8 py-3 border-b border-ember-border bg-ember-sidebar/60 text-xs text-ember-textSec">
          <div className="flex items-center gap-1.5">
            <span>SentinelRAG</span>
            <ChevronRight className="w-3.5 h-3.5 text-ember-textMuted" />
            <span className="text-ember-text font-medium">{currentNav?.label || "Command Center"}</span>
          </div>
          <span className="text-[11px] text-ember-textMuted">
            Verified Evidence &bull; Accountable Decisions
          </span>
        </div>

        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto">
          <div key={activeTab} className="animate-page-enter">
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
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
