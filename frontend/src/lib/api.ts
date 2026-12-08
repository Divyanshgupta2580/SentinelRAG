const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  return sessionStorage.getItem("sentinelrag_token");
}

export function setStoredToken(token: string | null): void {
  if (token) sessionStorage.setItem("sentinelrag_token", token);
  else sessionStorage.removeItem("sentinelrag_token");
}

export function getStoredWorkspace(): string | null {
  return sessionStorage.getItem("sentinelrag_workspace");
}

export function setStoredWorkspace(wsId: string | null): void {
  if (wsId) sessionStorage.setItem("sentinelrag_workspace", wsId);
  else sessionStorage.removeItem("sentinelrag_workspace");
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const ws = getStoredWorkspace();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (ws) headers.set("X-Workspace-Id", ws);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const resp = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!resp.ok) {
    let code = `HTTP_${resp.status}`;
    let msg = resp.statusText || "Request failed";
    try {
      const errBody = await resp.json();
      if (errBody?.error) {
        code = errBody.error.code || code;
        msg = errBody.error.message || msg;
      }
    } catch {
      // ignore json parse error
    }
    throw new ApiError(resp.status, code, msg);
  }
  return (await resp.json()) as T;
}

export async function downloadAssessmentPdf(): Promise<void> {
  const token = getStoredToken();
  const ws = getStoredWorkspace();
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (ws) headers.set("X-Workspace-Id", ws);

  const resp = await fetch(`${API_BASE}/api/v1/reports/assessment.pdf`, { headers });
  if (!resp.ok) throw new ApiError(resp.status, "PDF_ERROR", "Failed to generate assessment PDF");
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sentinelrag-assessment-report.pdf";
  a.click();
  URL.revokeObjectURL(url);
}
