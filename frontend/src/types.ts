export type Role = "administrator" | "security_analyst" | "reviewer" | "viewer";

export interface UserInfo {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  workspace_id: string;
}

export interface WorkspaceInfo {
  id: string;
  name: string;
  slug: string;
  role: Role;
}

export interface DocumentItem {
  id: string;
  title: string;
  doc_type: string;
  source_type: string;
  current_version: number;
  status: string;
  chunk_count: number;
  created_at: string;
  updated_at: string;
}

export interface Citation {
  label: string;
  child_id: string;
  parent_id: string;
  document_id: string;
  title: string;
  doc_type: string;
  heading: string;
  page_number: number | null;
  version: number;
  excerpt: string;
  rerank_score: number;
}

export interface CopilotResponse {
  answer: string;
  pipeline_mode: "baseline" | "advanced";
  abstained: boolean;
  abstention_reason: string | null;
  query_classification: string;
  citations: Citation[];
  citation_validation: {
    method: string;
    verified_citations_used?: string[];
    invalid_markers_stripped?: string[];
    all_citations_valid: boolean;
  };
  conflicts_detected: string[];
  injection_signals: string[];
  provider_mode: string;
  model: string;
  latency_ms: number;
  token_usage: Record<string, unknown>;
}
