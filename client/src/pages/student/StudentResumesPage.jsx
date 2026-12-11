import React, { useEffect, useRef, useState } from 'react';
import { FileText, Upload, Star, Trash2, Download, Eye, Sparkles } from 'lucide-react';
import { apiRequest, downloadAuthorizedFile, fetchAuthorizedBlobUrl } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { DashboardShell } from '../../components/Layout.jsx';
import { ConfirmModal, EmptyState, ErrorState, LoadingState, Modal } from '../../components/Common.jsx';

export default function StudentResumesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [isDefault, setIsDefault] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [previewResume, setPreviewResume] = useState(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef(null);

  const load = () => {
    setLoading(true);
    setError('');
    apiRequest('/student/resumes')
      .then((d) => setResumes(d.resumes || []))
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    let active = true;
    let objectUrl = '';

    if (!previewResume || previewResume.mimeType !== 'application/pdf' || !user?._id) {
      setPreviewBlobUrl('');
      setPreviewLoading(false);
      return;
    }

    setPreviewLoading(true);
    fetchAuthorizedBlobUrl(`/student/resumes/${user._id}/${previewResume._id}/download?preview=true`)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setPreviewBlobUrl(url);
      })
      .catch((err) => {
        if (active) showToast(err.message, 'error');
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      setPreviewBlobUrl('');
    };
  }, [previewResume, user?._id]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return showToast('Please choose a PDF, DOC, or DOCX file.', 'error');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('resume', file);
      fd.append('title', title || file.name);
      fd.append('isDefault', String(isDefault));
      const res = await apiRequest('/student/resumes', { method: 'POST', body: fd, isFormData: true });
      setResumes(res.resumes || []);
      setTitle('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      showToast(`Uploaded! AI Resume Score: ${res.analysis?.score}/100`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const setDefault = async (resumeId) => {
    try {
      const res = await apiRequest(`/student/resumes/${resumeId}`, { method: 'PATCH', body: { isDefault: true } });
      setResumes(res.resumes || []);
      showToast('Default resume updated.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const renameResume = async (resumeId, currentTitle) => {
    const nextTitle = window.prompt('Enter updated resume title:', currentTitle);
    if (!nextTitle || nextTitle.trim() === currentTitle) return;
    try {
      const res = await apiRequest(`/student/resumes/${resumeId}`, { method: 'PATCH', body: { title: nextTitle.trim() } });
      setResumes(res.resumes || []);
      showToast('Resume title updated.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const confirmDeleteResume = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiRequest(`/student/resumes/${deleteTarget._id}`, { method: 'DELETE' });
      setResumes(res.resumes || []);
      setDeleteTarget(null);
      showToast('Resume deleted.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardShell
      role="student"
      title="Resume Management"
      subtitle="Upload multiple tailored resumes, preview extracted skills, and select your default resume."
    >
      <form onSubmit={handleUpload} className="card mb-6 p-6">
        <h2 className="text-base font-bold text-slate-900">Upload New Resume (PDF, DOC, DOCX up to 5MB)</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="resume-title" className="sr-only">Resume Title</label>
            <input
              id="resume-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resume Title (e.g. Full-Stack Resume 2026)"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="resume-file" className="sr-only">Resume File</label>
            <input
              id="resume-file"
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="input-field py-2"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
              Set Default
            </label>
            <button type="submit" disabled={uploading} className="btn-primary">
              <Upload className="h-4 w-4" /> {uploading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <LoadingState label="Loading resumes..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resumes uploaded yet"
          description="Upload your first resume above to unlock AI skill extraction and 1-click job applications."
        />
      ) : (
        <div className="space-y-4">
          {resumes.map((r) => (
            <div key={r._id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-bold text-slate-900">{r.title}</h3>
                  {r.isDefault && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      Default
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    <Sparkles className="h-3 w-3" /> AI Score: {r.aiScore}/100
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {r.originalName} • {(r.sizeBytes / 1024).toFixed(1)} KB • Uploaded {new Date(r.uploadedAt).toLocaleDateString()}
                </p>
                {r.extractedSkills?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {r.extractedSkills.slice(0, 8).map((s) => (
                      <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!r.isDefault && (
                  <button onClick={() => setDefault(r._id)} className="btn-secondary py-1.5 text-xs">
                    <Star className="h-3.5 w-3.5" /> Make Default
                  </button>
                )}
                <button onClick={() => renameResume(r._id, r.title)} className="btn-secondary py-1.5 text-xs">
                  Rename
                </button>
                <button onClick={() => setPreviewResume(r)} className="btn-secondary py-1.5 text-xs">
                  <Eye className="h-3.5 w-3.5" /> Preview
                </button>
                <button
                  onClick={() => downloadAuthorizedFile(`/student/resumes/${user._id}/${r._id}/download`, r.originalName)}
                  className="btn-secondary py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                <button onClick={() => setDeleteTarget(r)} aria-label={`Delete ${r.title}`} className="btn-secondary py-1.5 text-xs text-rose-600 hover:bg-rose-50">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(previewResume)} onClose={() => setPreviewResume(null)} title={previewResume?.title || 'Resume Preview'} maxWidth="max-w-3xl">
        {previewResume && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">{previewResume.aiSummary}</p>
            {previewResume.mimeType === 'application/pdf' ? (
              previewLoading ? (
                <div className="flex h-[60vh] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                  Loading secure resume preview...
                </div>
              ) : previewBlobUrl ? (
                <iframe
                  title="Resume PDF Preview"
                  src={previewBlobUrl}
                  className="h-[60vh] w-full rounded-xl border border-slate-200"
                />
              ) : (
                <div className="flex h-[60vh] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                  Unable to render PDF preview. Use Download to open locally.
                </div>
              )
            ) : (
              <pre className="max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
                {previewResume.extractedText || 'Preview text unavailable for this file. Use Download to open locally.'}
              </pre>
            )}
          </div>
        )}
      </Modal>
      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteResume}
        title="Delete Resume"
        message={`Delete "${deleteTarget?.title || 'this resume'}"? This cannot be undone.`}
        confirmLabel="Delete Resume"
        danger
        busy={deleting}
      />
    </DashboardShell>
  );
}
