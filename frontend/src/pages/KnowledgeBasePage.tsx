import React, { useEffect, useState } from "react";
import { Upload, Trash2, Search, Eye } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { DocumentItem } from "../types";
import { Badge, Card, EmptyState, ErrorState, Input, LoadingState, Modal, SectionHeader, Select } from "../components/ui";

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
      <SectionHeader
        title="Knowledge Base"
        subtitle="Upload PDF, DOCX, TXT, MD, CSV, or JSON security documents."
        actions={
          <>
            <Select value={docType} onChange={(e) => setDocType(e.target.value)} aria-label="Document type">
              <option value="policy">Policy</option>
              <option value="standard">Standard</option>
              <option value="audit">Audit Evidence</option>
              <option value="advisory">Advisory</option>
            </Select>
            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ember-primary hover:bg-ember-primaryHover text-[#0B0D10] text-xs font-semibold transition-colors">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? "Indexing..." : "Upload Document"}
              <input type="file" accept=".pdf,.docx,.txt,.md,.csv,.json" onChange={handleUpload} className="hidden" />
            </label>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}

      <div className="relative">
        <Search className="w-4 h-4 text-ember-textMuted absolute left-3 top-2.5" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter documents by title..."
          className="pl-9 bg-ember-surface"
        />
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState title="No documents found" subtitle="Upload a security policy or standard to index it into pgvector." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ember-elevated border-b border-ember-border text-ember-textSec uppercase">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Chunks</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ember-border">
              {filtered.map((doc) => (
                <tr key={doc.id} className="hover:bg-ember-hover/60 transition-colors">
                  <td className="px-4 py-3 font-medium text-ember-text">{doc.title}</td>
                  <td className="px-4 py-3"><Badge tone="slate">{doc.doc_type}</Badge></td>
                  <td className="px-4 py-3 tabular-nums text-ember-textSec">v{doc.current_version}</td>
                  <td className="px-4 py-3 tabular-nums text-ember-textSec">{doc.chunk_count}</td>
                  <td className="px-4 py-3"><Badge tone="emerald">{doc.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void inspectChunks(doc)}
                      className="inline-flex items-center gap-1 text-ember-accent hover:underline"
                    >
                      <Eye className="w-3.5 h-3.5" /> Chunks
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeDoc(doc)}
                      className="inline-flex items-center gap-1 text-ember-danger hover:underline"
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
        <Modal
          title={`Parent Chunks: ${chunksModal.title}`}
          onClose={() => setChunksModal(null)}
          closeLabel="Close chunks modal"
        >
          <div className="space-y-2.5">
            {chunksModal.chunks.map((c) => (
              <div key={c.id} className="p-3 rounded-lg bg-ember-bg border border-ember-border text-xs">
                <p className="font-semibold text-ember-accent mb-1">{c.heading || "Section"}</p>
                <p className="text-ember-textSec whitespace-pre-wrap leading-relaxed">{c.content}</p>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
