import React, { useEffect, useState } from "react";
import { Upload, Trash2, Search, Eye, X } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { DocumentItem } from "../types";
import { Badge, Card, EmptyState, ErrorState, LoadingState } from "../components/ui";

export function KnowledgeBasePage() {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState("policy");
  const [chunksModal, setChunksModal] = useState<{ title: string; chunks: Array<{ id: string; heading: string; content: string }> } | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: DocumentItem[] }>("/api/v1/documents?limit=50");
      setDocs(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("title", file.name.replace(/\.[^.]+$/, ""));
      form.append("doc_type", docType);
      await apiFetch("/api/v1/documents/upload", { method: "POST", body: form });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function inspectChunks(doc: DocumentItem) {
    try {
      const res = await apiFetch<{ title: string; chunks: Array<{ id: string; heading: string; content: string }> }>(
        `/api/v1/documents/${doc.id}/chunks`
      );
      setChunksModal({ title: res.title, chunks: res.chunks });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load chunks");
    }
  }

  async function removeDoc(doc: DocumentItem) {
    if (!window.confirm(`Delete "${doc.title}" and all indexed chunks?`)) return;
    try {
      await apiFetch(`/api/v1/documents/${doc.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const filtered = docs.filter((d) => d.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Knowledge Base</h2>
          <p className="text-xs text-slate-500">Upload PDF, DOCX, TXT, MD, CSV, or JSON security documents.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            aria-label="Document type"
            className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="policy">Policy</option>
            <option value="standard">Standard</option>
            <option value="audit">Audit Evidence</option>
            <option value="advisory">Advisory</option>
          </select>
          <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-medium">
            <Upload className="w-3.5 h-3.5" />
            {uploading ? "Indexing..." : "Upload Document"}
            <input type="file" accept=".pdf,.docx,.txt,.md,.csv,.json" onChange={handleUpload} className="hidden" />
          </label>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter documents by title..."
          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
        />
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState title="No documents found" subtitle="Upload a security policy or standard to index it into pgvector." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Chunks</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{doc.title}</td>
                  <td className="px-4 py-3"><Badge tone="slate">{doc.doc_type}</Badge></td>
                  <td className="px-4 py-3">v{doc.current_version}</td>
                  <td className="px-4 py-3">{doc.chunk_count}</td>
                  <td className="px-4 py-3"><Badge tone="teal">{doc.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => void inspectChunks(doc)}
                      className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                    >
                      <Eye className="w-3.5 h-3.5" /> Chunks
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeDoc(doc)}
                      className="inline-flex items-center gap-1 text-red-600 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {chunksModal && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true">
          <Card className="w-full max-w-2xl p-5 space-y-3 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Parent Chunks: {chunksModal.title}</h3>
              <button type="button" onClick={() => setChunksModal(null)} aria-label="Close chunks modal">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="space-y-2 overflow-y-auto">
              {chunksModal.chunks.map((c) => (
                <div key={c.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <p className="font-semibold text-teal-700 mb-1">{c.heading || "Section"}</p>
                  <p className="text-slate-700 whitespace-pre-wrap">{c.content}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
