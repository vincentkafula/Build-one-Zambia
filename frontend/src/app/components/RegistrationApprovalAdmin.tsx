import { API_BASE } from '@/app/lib/apiBase';
import { useState, useEffect, useCallback } from 'react';

// Safe fetch wrapper — handles non-JSON responses (e.g. rate limit plain text)
async function safeFetch(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    const text = await res.text();
    if (res.status === 429) throw new Error('Too many requests. Please wait a moment and try again.');
    if (!res.ok) throw new Error(text || `HTTP ${res.status}`);
    return { ok: res.ok, status: res.status, json: async () => ({}) };
  }
  return res;
}
import {
  CheckCircle, XCircle, Clock, ChevronDown, ChevronUp, RefreshCw,
  Copy, Eye, EyeOff, User, Users, GraduationCap, ShieldCheck,
  AlertCircle, Camera, FileText, MapPin, Phone, Mail, Calendar,
  CreditCard, Building, Search, Filter,
} from 'lucide-react';
import {
  registrationApi, RegStatus, RegStats,
  MemberReg, CoopReg, InternshipReg, AgentReg, GeneratedCredentials,
} from '../lib/api';
import { Key } from 'lucide-react';

const A    = '#16a34a';
const NAVY = '#1e2d4a';
const BASE = API_BASE;

// Get the best available auth token from any active session
function getAuthToken(): string {
  // Super admin session (stored as JSON object)
  try {
    const raw = sessionStorage.getItem('boz_super_admin_token');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.token) return parsed.token;
    }
  } catch {}
  // Election user session (raw token string)
  const t1 = sessionStorage.getItem('boz_session_token');
  if (t1) return t1;
  // Election user object
  try {
    const raw = sessionStorage.getItem('boz_election_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.token) return parsed.token;
    }
  } catch {}
  return '';
}


async function grantLogin(type: string, id: string, username: string, password: string) {
  const token = sessionStorage.getItem('boz_session_token');
  const res = await fetch(`${BASE}/registrations/${type}/${id}/grant-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to grant login');
  return data as { success: boolean; username: string; message: string };
}


type TabKey = 'member' | 'cooperative' | 'internship' | 'agent';

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'member',      label: 'Members',     icon: <User size={15} /> },
  { key: 'cooperative', label: 'Cooperatives', icon: <Users size={15} /> },
  { key: 'internship',  label: 'Interns',      icon: <GraduationCap size={15} /> },
  { key: 'agent',       label: 'Agents',       icon: <ShieldCheck size={15} /> },
];

const STATUS_CFG: Record<RegStatus, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  pending:  { icon: <Clock size={12} />,       color: '#d97706', bg: '#fef3c7', label: 'Pending' },
  approved: { icon: <CheckCircle size={12} />, color: '#16a34a', bg: '#f0fdf4', label: 'Approved' },
  rejected: { icon: <XCircle size={12} />,     color: '#dc2626', bg: '#fef2f2', label: 'Rejected' },
};

// ── Credentials box ───────────────────────────────────────────────────────────

function CredentialBox({ creds, name }: { creds: GeneratedCredentials; name: string }) {
  const [showPass, setShowPass] = useState(false);
  const [copied, setCopied] = useState('');

  function copy(text: string, key: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(''), 2000);
    });
  }

  return (
    <div className="mt-4 rounded-xl border-2 overflow-hidden" style={{ borderColor: A }}>
      <div className="px-4 py-2 flex items-center gap-2" style={{ background: A }}>
        <CheckCircle size={14} className="text-white" />
        <span className="text-white text-xs font-semibold" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}>
          LOGIN CREDENTIALS: {name.toUpperCase()}
        </span>
      </div>
      <div className="bg-white px-5 py-4 space-y-3">
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
          <strong>Share these with the applicant securely.</strong> Password is only shown once.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-gray-200 p-3">
            <p className="text-xs text-gray-400 mb-1">Username</p>
            <div className="flex items-center justify-between gap-2">
              <code className="text-sm font-mono text-gray-900">{creds.username}</code>
              <button onClick={() => copy(creds.username, 'u')} className="shrink-0 text-xs flex items-center gap-1 px-2 py-1 rounded border" style={{ borderColor: A, color: A }}>
                <Copy size={11} /> {copied === 'u' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
          <div className="rounded-lg border border-gray-200 p-3">
            <p className="text-xs text-gray-400 mb-1">Password</p>
            <div className="flex items-center justify-between gap-2">
              <code className="text-sm font-mono text-gray-900">{showPass ? creds.password : '••••••••••'}</code>
              <div className="flex items-center gap-1">
                <button onClick={() => setShowPass(s => !s)} className="p-1.5 rounded border border-gray-300 text-gray-400">
                  {showPass ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
                <button onClick={() => copy(creds.password, 'p')} className="shrink-0 text-xs flex items-center gap-1 px-2 py-1 rounded border" style={{ borderColor: A, color: A }}>
                  <Copy size={11} /> {copied === 'p' ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="text-xs text-gray-400">
          Role: <strong className="text-gray-600">{creds.role}</strong> · Generated: {new Date(creds.generatedAt).toLocaleString()}
        </div>
        <button onClick={() => copy(`Username: ${creds.username}\nPassword: ${creds.password}\nRole: ${creds.role}`, 'all')} className="w-full text-sm py-2 rounded-lg border" style={{ borderColor: A, color: A }}>
          {copied === 'all' ? '✓ Copied all!' : 'Copy Username + Password'}
        </button>
      </div>
    </div>
  );
}

// ── Detail field ───────────────────────────────────────────────────────────────

function Field({ label, value, icon }: { label: string; value?: string | null; icon?: React.ReactNode }) {
  if (!value) return null;
  return (
    <div className="flex gap-2">
      {icon && <div className="mt-0.5 shrink-0 text-gray-400">{icon}</div>}
      <div>
        <p className="text-xs text-gray-400 mb-0.5">{label}</p>
        <p className="text-sm text-gray-800 break-words">{value}</p>
      </div>
    </div>
  );
}

// ── Selfie viewer ─────────────────────────────────────────────────────────────

function SelfieViewer({ regId, type, hasSelfie }: { regId: string; type: TabKey; hasSelfie: boolean }) {
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  async function load() {
    if (selfieUrl || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await safeFetch(`${BASE}/registrations/${type}/${regId}/selfie`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      if (!res.ok) throw new Error('Not found');
      const data = await res.json();
      setSelfieUrl(data.dataUrl);
    } catch {
      setError('Could not load selfie.');
    } finally {
      setLoading(false);
    }
  }

  if (!hasSelfie) {
    return <p className="text-xs text-gray-400 italic">No selfie submitted</p>;
  }

  return (
    <div>
      <button
        onClick={() => { setOpen(o => !o); if (!open) load(); }}
        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border"
        style={{ borderColor: '#3b82f6', color: '#3b82f6' }}
      >
        <Camera size={12} />
        {open ? 'Hide Selfie' : 'View Selfie'}
      </button>
      {open && (
        <div className="mt-3">
          {loading && <p className="text-xs text-gray-400">Loading…</p>}
          {error && <p className="text-xs text-red-500">{error}</p>}
          {selfieUrl && (
            <img
              src={selfieUrl}
              alt="Applicant selfie"
              className="w-36 h-36 object-cover rounded-xl border-2 border-gray-200"
            />
          )}
        </div>
      )}
    </div>
  );
}


// ── Document Viewer ───────────────────────────────────────────────────────────

const DOC_LABELS: Record<string, string> = {
  grade12:     'Grade 12 Certificate',
  nrc:         'NRC (National Registration Card)',
  voterCard:   "Voter's Card",
  proofAddress:'Proof of Address',
  headTeacher: 'Letter from Head Teacher',
  police:      'Police Clearance',
  idDocument:  'ID Document (NRC)',
  votersCard:  "Voter's Card",
  selfie:      'Selfie Photo',
};

/**
 * What an applicant sent is never opened as it is: only real pictures and PDFs
 * are shown. Anything else (a web page, a script, a link) could act with the
 * administrator's rights.
 */
type SafeFile = { kind: 'image' | 'pdf'; url: string };
function safeFile(value: unknown): SafeFile | null {
  const m = typeof value === 'string' ? /^data:(image\/(?:jpe?g|png|webp|gif)|application\/pdf)(?:;[^,]*)?;base64,/i.exec(value) : null;
  if (!m) return null;
  if (m[1].toLowerCase() !== 'application/pdf') return { kind: 'image', url: value as string };
  try {
    const bytes = Uint8Array.from(atob((value as string).slice(m[0].length)), c => c.charCodeAt(0));
    return { kind: 'pdf', url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })) };
  } catch { return null; }
}

function DocumentViewer({ regId, type }: { regId: string; type: TabKey }) {
  const [docs, setDocs] = useState<Record<string, string>>({});
  const [meta, setMeta] = useState<Record<string, { name: string; size: number } | null>>({});
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ key: string; file: SafeFile | null } | null>(null);
  const closePreview = () => { if (preview?.file?.kind === 'pdf') URL.revokeObjectURL(preview.file.url); setPreview(null); };

  async function load() {
    if (loaded || loading) return;
    setLoading(true); setError('');
    try {
      const res = await fetch(`${BASE}/registrations/${type}/${regId}/documents`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const data = await res.json();
      if (!res.ok) {
        // 404 means registration not in current server memory (submitted before restart)
        // Show "no documents" instead of error
        if (res.status === 404) {
          setDocs({});
          setLoaded(true); setLoading(false);
          return;
        }
        throw new Error(data.error || 'Could not load documents');
      }
      setDocs(data.documents || {});
      setMeta(data.documentsMeta || {});
      setLoaded(true);
    } catch (e: unknown) {
      setError((e as Error).message || 'Failed to load documents');
    }
    setLoading(false);
  }

  const docKeys = Object.keys(docs).filter(k => docs[k]);

  return (
    <div>
      <button
        onClick={() => { setOpen(o => !o); if (!open) load(); }}
        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border"
        style={{ borderColor: '#7c3aed', color: '#7c3aed' }}
      >
        <FileText size={12} />
        {open ? 'Hide Documents' : `View Documents${loaded && docKeys.length > 0 ? ` (${docKeys.length})` : ''}`}
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {loading && <p className="text-xs text-gray-400">Loading documents…</p>}
          {error && <p className="text-xs text-red-500">{error}</p>}
          {loaded && docKeys.length === 0 && (
            <div className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg p-3">
              ⚠ No documents found. The applicant may not have uploaded any, or they were submitted before the current server deployment.
            </div>
          )}
          {loaded && docKeys.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {docKeys.map(key => {
                const url = docs[key];
                const label = DOC_LABELS[key] || key;
                const isPdf = /^data:application\/pdf[;,]/i.test(String(url));
                const isImage = /^data:image\/(jpe?g|png|webp|gif)[;,]/i.test(String(url));
                return (
                  <div
                    key={key}
                    className="relative rounded-xl border border-gray-200 overflow-hidden bg-gray-50 cursor-pointer hover:border-purple-400 transition-colors"
                    onClick={() => setPreview({ key, file: safeFile(url) })}
                  >
                    {isImage ? (
                      <img src={url} alt={label} className="w-full h-24 object-cover" />
                    ) : (
                      <div className="w-full h-24 flex flex-col items-center justify-center gap-1">
                        <FileText size={24} style={{ color: '#7c3aed' }} />
                        <span className="text-xs text-gray-500">{isPdf ? 'PDF' : 'Not a picture or PDF'}</span>
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-2 py-1">
                      <p className="text-white text-xs truncate">{label}</p>
                    </div>
                    <div className="absolute top-1 right-1">
                      <span className="text-xs bg-white/90 px-1.5 py-0.5 rounded text-gray-600">Click to view</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Full-screen preview modal */}
      {preview && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80"
          onClick={closePreview}
        >
          <div
            className="relative max-w-3xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <p className="font-semibold text-gray-800">{DOC_LABELS[preview.key] || preview.key}</p>
              <div className="flex items-center gap-2">
                {preview.file && <a
                  href={preview.file.url}
                  download={`${preview.key}.${preview.file.kind === 'pdf' ? 'pdf' : 'jpg'}`}
                  className="text-xs px-3 py-1.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100"
                  onClick={e => e.stopPropagation()}
                >
                  Download
                </a>}
                <button
                  onClick={closePreview}
                  className="text-xs px-3 py-1.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200"
                >
                  Close ✕
                </button>
              </div>
            </div>
            {!preview.file ? (
              <p className="p-8 text-sm text-gray-700">This file is not a picture or a PDF, so it was not opened for your safety. Ask the applicant to send it again as a photo or a PDF.</p>
            ) : preview.file.kind === 'image' ? (
              <img src={preview.file.url} alt={preview.key} className="w-full max-h-[75vh] object-contain" />
            ) : (
              <iframe src={preview.file.url} className="w-[90vw] max-w-3xl h-[75vh]" title={preview.key} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Member detail panel ────────────────────────────────────────────────────────

/** Opens WhatsApp with a ready message. A person reads it and sends it. Only for people who allowed it. */
function WhatsAppAnswer({ reg }: { reg: MemberReg }) {
  const r = reg as unknown as { whatsappConsentAt?: string | null; applicationRef?: string; membershipNumber?: string; status?: string; phone?: string; source?: string };
  if (!r.source || !r.applicationRef) return null;
  if (!r.whatsappConsentAt || !r.phone) return <p className="text-sm text-gray-600">Came through: {r.source}. This person did not allow messages on WhatsApp. Please call instead.</p>;
  const hello = `Hello ${reg.fullName}, this is the party office of Build One Zambia about your application ${r.applicationRef}. `;
  const text = r.status === 'approved' ? `${hello}Your membership is approved.${r.membershipNumber ? ` Your membership number is ${r.membershipNumber}.` : ''} To get your membership card, open https://www.bozplans.org/join, choose "Main menu" and then "My application".`
    : r.status === 'rejected' ? `${hello}We could not approve it. Please answer here if you would like to know why.`
      : `${hello}We have received it and are reviewing it. We will tell you when there is an answer.`;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href={`https://wa.me/${r.phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ backgroundColor: '#007F3D' }}><Phone size={14} />Write on WhatsApp</a>
      <span className="text-sm text-gray-600">Came through: {r.source}. WhatsApp opens with a ready message. You send it yourself.</span>
    </div>
  );
}

function MemberDetail({ reg }: { reg: MemberReg }) {
  const docsMeta = (reg as unknown as { documentsMeta?: Record<string, { name: string; size: number } | null> }).documentsMeta;
  const documentsUploaded = (reg as unknown as { documentsUploaded?: boolean }).documentsUploaded;
  return (
    <div className="space-y-5">
      <WhatsAppAnswer reg={reg} />
      {/* Personal */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Personal Information</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Full Name" value={reg.fullName} icon={<User size={13} />} />
          <Field label="Phone" value={reg.phone} icon={<Phone size={13} />} />
          <Field label="Email" value={reg.email} icon={<Mail size={13} />} />
          <Field label="Date of Birth" value={(reg as unknown as { dateOfBirth?: string }).dateOfBirth} icon={<Calendar size={13} />} />
          <Field label="Gender" value={(reg as unknown as { gender?: string }).gender} icon={<User size={13} />} />
          <Field label="NRC Number" value={reg.nrcId} icon={<CreditCard size={13} />} />
          <Field label="Voter Card Number" value={reg.voterNumber} icon={<CreditCard size={13} />} />
          <Field label="Membership Type" value={reg.membershipType} />
          <Field label="Physical Address" value={reg.address} icon={<MapPin size={13} />} />
        </div>
      </div>

      {/* Location */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Location</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Field label="Province" value={reg.province} />
          <Field label="District" value={reg.district} />
          <Field label="Constituency" value={reg.constituency} />
          <Field label="Ward" value={reg.ward} />
          <Field label="Polling Station" value={(reg as unknown as { pollingStation?: string }).pollingStation} />
        </div>
      </div>

      {/* Documents */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Uploaded Documents</p>
        <DocumentViewer regId={reg.id} type="member" />
      </div>

      {/* Selfie */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Identity Selfie</p>
        <SelfieViewer regId={reg.id} type="member" hasSelfie={!!(reg as unknown as { hasSelfie?: boolean }).hasSelfie} />
      </div>
    </div>
  );
}

// ── Cooperative detail panel ───────────────────────────────────────────────────

function CoopDetail({ reg }: { reg: CoopReg }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Cooperative Details</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Cooperative Name" value={reg.cooperativeName} icon={<Building size={13} />} />
          <Field label="Sector" value={reg.sector} />
          <Field label="Registration Number" value={reg.registrationNumber} icon={<CreditCard size={13} />} />
          <Field label="Chairperson" value={reg.chairpersonName} icon={<User size={13} />} />
          <Field label="Phone" value={reg.phone} icon={<Phone size={13} />} />
          <Field label="Email" value={reg.email} icon={<Mail size={13} />} />
          <Field label="District" value={reg.district} icon={<MapPin size={13} />} />
          <Field label="Province" value={reg.province} />
          <Field label="Members" value={reg.numberOfMembers ? String(reg.numberOfMembers) : undefined} icon={<Users size={13} />} />
          <Field label="Address" value={reg.address} />
        </div>
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Documents</p>
          <DocumentViewer regId={reg.id} type="cooperative" />
        </div>
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Selfie</p>
          <SelfieViewer regId={reg.id} type="cooperative" hasSelfie={!!(reg as unknown as { hasSelfie?: boolean }).hasSelfie} />
        </div>
      </div>
    </div>
  );
}

// ── Internship detail panel ────────────────────────────────────────────────────

function InternDetail({ reg }: { reg: InternshipReg }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Applicant Details</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Full Name" value={reg.fullName} icon={<User size={13} />} />
          <Field label="Phone" value={reg.phone} icon={<Phone size={13} />} />
          <Field label="Email" value={reg.email} icon={<Mail size={13} />} />
          <Field label="University" value={reg.university} icon={<Building size={13} />} />
          <Field label="Year of Study" value={reg.yearOfStudy ? `Year ${reg.yearOfStudy}` : undefined} />
          <Field label="Program" value={reg.program} />
          <Field label="Membership Number" value={reg.membershipNumber} icon={<CreditCard size={13} />} />
        </div>
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Documents</p>
          <DocumentViewer regId={reg.id} type="internship" />
        </div>
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Selfie</p>
          <SelfieViewer regId={reg.id} type="internship" hasSelfie={!!(reg as unknown as { hasSelfie?: boolean }).hasSelfie} />
        </div>
      </div>
    </div>
  );
}

// ── Agent detail panel ────────────────────────────────────────────────────────

function AgentDetail({ reg }: { reg: AgentReg }) {
  return (
    <div className="space-y-4">
      {reg.accountCreationFailed && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <strong>Account creation failed at submission time:</strong> {reg.accountCreationError || 'Unknown error'}. This applicant has no login account yet. Use "Grant Login" below to create one manually once approved.
        </div>
      )}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Agent Details</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Full Name" value={reg.fullName} icon={<User size={13} />} />
          <Field label="Phone" value={reg.phone} icon={<Phone size={13} />} />
          <Field label="Email" value={reg.email} icon={<Mail size={13} />} />
          <Field label="NRC Number" value={reg.nrcId} icon={<CreditCard size={13} />} />
          <Field label="Position Applied For" value={reg.roleLabel || reg.role} icon={<CreditCard size={13} />} />
          <Field label="Assigned Area" value={reg.scopeName} icon={<MapPin size={13} />} />
          {reg.pollingStation && <Field label="Polling Station" value={reg.pollingStation} icon={<MapPin size={13} />} />}
          {reg.ward && <Field label="Ward" value={reg.ward} />}
          {reg.constituency && <Field label="Constituency" value={reg.constituency} />}
          {reg.district && <Field label="District" value={reg.district} />}
          <Field label="Province" value={reg.province} />
          <Field label="Membership Number" value={reg.membershipNumber} icon={<CreditCard size={13} />} />
        </div>
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Documents</p>
          <DocumentViewer regId={reg.id} type="agent" />
        </div>
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Selfie</p>
          <SelfieViewer regId={reg.id} type="agent" hasSelfie={!!(reg as unknown as { hasSelfie?: boolean }).hasSelfie} />
        </div>
      </div>
    </div>
  );
}

// ── Registration row ──────────────────────────────────────────────────────────

type AnyReg = (MemberReg | CoopReg | InternshipReg | AgentReg) & { loginGranted?: boolean; username?: string; loginGrantedAt?: string };

// ── Grant Login Section ───────────────────────────────────────────────────────

function GrantLoginSection({
  reg, type, onCredentials,
}: {
  reg: AnyReg;
  type: TabKey;
  onCredentials: (c: GeneratedCredentials) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const hasLogin = !!(reg as Record<string, unknown>).loginGranted;
  const existingUsername = (reg as Record<string, unknown>).username as string | undefined;

  async function handleGrant() {
    setLoading(true); setError('');
    try {
      const res = await registrationApi.grantLogin(type, reg.id);
      if (res.credentials) onCredentials(res.credentials);
    } catch (e: unknown) {
      setError((e as Error).message || 'Failed to grant login');
    }
    setLoading(false);
  }

  if (hasLogin && existingUsername) {
    return (
      <div className="p-4 rounded-xl bg-green-50 border border-green-200 space-y-2">
        <div className="flex items-center gap-2 text-green-800 text-sm font-semibold">
          <CheckCircle size={14} /> Login already granted
        </div>
        <p className="text-xs text-green-700">Username: <code className="font-mono bg-white px-1 rounded border border-green-200">{existingUsername}</code></p>
        <button
          onClick={handleGrant}
          disabled={loading}
          className="text-xs px-3 py-1.5 rounded-lg border border-green-400 text-green-700 hover:bg-green-100"
        >
          {loading ? 'Regenerating…' : 'Regenerate Credentials'}
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 space-y-3">
      <div className="flex items-start gap-3">
        <Key size={16} className="shrink-0 mt-0.5" style={{ color: '#d97706' }} />
        <div>
          <p className="text-sm font-semibold text-amber-800">Login Not Yet Granted</p>
          <p className="text-xs text-amber-700 mt-0.5">
            This application is approved. Click below to generate login credentials for this applicant.
          </p>
        </div>
      </div>
      {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded p-2">{error}</p>}
      <button
        onClick={handleGrant}
        disabled={loading}
        className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-50 transition-opacity"
        style={{ background: '#d97706' }}
      >
        <Key size={14} />
        {loading ? 'Generating Credentials…' : 'Grant Login Access'}
      </button>
    </div>
  );
}


function RegRow({
  reg,
  type,
  onDecision,
}: {
  reg: AnyReg;
  type: TabKey;
  onDecision: (id: string, status: RegStatus, notes: string, username?: string, password?: string) => Promise<GeneratedCredentials | null>;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [acting, setActing] = useState(false);
  const [freshCreds, setFreshCreds] = useState<GeneratedCredentials | null>(null);
  const [actionMsg, setActionMsg] = useState('');
  const [showGrantLogin, setShowGrantLogin] = useState(false);
  const [grantUsername, setGrantUsername] = useState('');
  const [grantPassword, setGrantPassword] = useState('');
  const [grantMsg, setGrantMsg] = useState('');
  const [granting, setGranting] = useState(false);
  const cfg = STATUS_CFG[reg.status];

  const displayName =
    type === 'cooperative' ? (reg as CoopReg).cooperativeName : (reg as MemberReg).fullName;

  const subLine =
    type === 'member'       ? `${(reg as MemberReg).membershipType || 'Standard'} · ${(reg as MemberReg).province || ''}`
    : type === 'cooperative'  ? `${(reg as CoopReg).sector || ''} · ${(reg as CoopReg).district || ''}`
    : type === 'internship'   ? `${(reg as InternshipReg).university || ''} · Yr ${(reg as InternshipReg).yearOfStudy || '?'}`
    : `${(reg as AgentReg).roleLabel || 'Polling Agent'} · ${(reg as AgentReg).scopeName || (reg as AgentReg).pollingStation || ''}`;

  const hasSelfie = !!(reg as unknown as { hasSelfie?: boolean }).hasSelfie;

  async function decide(status: RegStatus) {
    setActing(true); setActionMsg('');
    const creds = await onDecision(reg.id, status, note);
    if (creds) setFreshCreds(creds);
    if (status === 'approved') {
      // Applicants now choose their own username and password at
      // application time — approving just switches their existing
      // (inactive) account on and emails them a confirmation. Nothing is
      // generated or shown here anymore for the normal case. Grant
      // Login only ever needs manual use now for a genuine legacy
      // record with no self-chosen username at all.
      const existingUsername = (reg as AgentReg).username;
      if (existingUsername) {
        setActionMsg(`Approved. ${existingUsername} has been emailed their login confirmation.`);
      } else {
        const rawName = (reg as any).fullName || (reg as any).name || (reg as any).cooperativeName || '';
        const autoUser = rawName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16) || ('user' + Date.now().toString().slice(-5));
        const autoPass = Math.random().toString(36).slice(2, 7).toUpperCase() + Math.floor(Math.random() * 90 + 10) + '!';
        setGrantUsername(autoUser); setGrantPassword(autoPass); setShowGrantLogin(true);
        setActionMsg('Approved. This is an older record with no self-chosen username. Use "Grant Login" below to create one, and the new credentials will be emailed to the applicant.');
      }
    } else {
      setActionMsg('Application rejected.');
    }
    setActing(false);
  }

  async function handleGrantLogin() {
    if (!grantUsername || !grantPassword) { setGrantMsg('Username and password required'); return; }
    setGranting(true); setGrantMsg('');
    try {
      await grantLogin(type, reg.id, grantUsername, grantPassword);
      setFreshCreds({ username: grantUsername, password: grantPassword, generatedAt: new Date().toISOString() });
      setGrantMsg('Login granted successfully'); setShowGrantLogin(false);
    } catch (e) { setGrantMsg(e instanceof Error ? e.message : 'Failed'); }
    finally { setGranting(false); }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      {/* Row header */}
      <button
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full font-semibold shrink-0" style={{ color: cfg.color, background: cfg.bg }}>
            {cfg.icon} {cfg.label}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 truncate">{displayName}</p>
            <p className="text-xs text-gray-400 truncate">{subLine}</p>
          </div>
          {hasSelfie && (
            <span className="hidden sm:flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-200 shrink-0">
              <Camera size={10} /> Photo
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-3">
          <span className="text-xs text-gray-400">{new Date(reg.submittedAt || (reg as unknown as { createdAt: string }).createdAt).toLocaleDateString('en-GB')}</span>
          {open ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
        </div>
      </button>

      {/* Expanded panel */}
      {open && (
        <div className="border-t border-gray-100 px-5 py-5 space-y-5" style={{ background: '#fafafa' }}>

          {/* Type-specific detail */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            {type === 'member'      && <MemberDetail reg={reg as MemberReg} />}
            {type === 'cooperative' && <CoopDetail   reg={reg as CoopReg} />}
            {type === 'internship'  && <InternDetail  reg={reg as InternshipReg} />}
            {type === 'agent'       && <AgentDetail   reg={reg as AgentReg} />}
          </div>

          {/* Admin note on record */}
          {reg.notes && (
            <div className="p-3 rounded-lg text-xs bg-blue-50 border border-blue-200 text-blue-800">
              <strong>Admin note:</strong> {reg.notes}
            </div>
          )}

          {/* Review meta */}
          {reg.reviewedBy && (
            <p className="text-xs text-gray-400">
              Reviewed by <strong className="text-gray-600">{reg.reviewedBy}</strong>
              {reg.reviewedAt && <> on {new Date(reg.reviewedAt).toLocaleString()}</>}
            </p>
          )}

          {/* Action feedback */}
          {actionMsg && (
            <div className="p-3 rounded-lg text-xs" style={{ background: freshCreds ? '#f0fdf4' : '#fef2f2', color: freshCreds ? '#007F3D' : '#dc2626', border: `1px solid ${freshCreds ? '#bbf7d0' : '#fecaca'}` }}>
              {actionMsg}
            </div>
          )}

          {/* Fresh credentials */}
          {freshCreds && <CredentialBox creds={freshCreds} name={displayName} />}

          {/* Decision controls — only while pending */}
          {reg.status === 'pending' && !freshCreds && (
            <div className="pt-1 space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Admin note (optional)</label>
                <textarea
                  rows={2}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none"
                  placeholder="Reason for approval / rejection…"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                />
              </div>
              <div className="flex gap-3 flex-wrap">
                <button
                  disabled={acting}
                  onClick={() => decide('approved')}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-50 transition-opacity"
                  style={{ background: '#16a34a' }}
                >
                  <CheckCircle size={15} />
                  {acting ? 'Processing…' : 'Approve & Generate Credentials'}
                </button>
                <button
                  disabled={acting}
                  onClick={() => decide('rejected')}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-50 transition-opacity"
                  style={{ background: '#dc2626' }}
                >
                  <XCircle size={15} />
                  {acting ? 'Processing…' : 'Reject Application'}
                </button>
              </div>
            </div>
          )}

          {/* Grant Login panel */}
          {reg.status === 'approved' && !freshCreds && (
            <div className="space-y-2">
              <div className="p-3 rounded-lg text-xs text-green-800 bg-green-50 border border-green-200">
                ✓ Application approved.
                {(reg as any).loginCreated
                  ? ` Login granted. Username: ${(reg as any).username}`
                  : ' Grant login credentials to activate the account.'}
              </div>
              {!(reg as any).loginCreated && (
                <button onClick={() => setShowGrantLogin(v => !v)}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-xs font-semibold"
                  style={{ background: '#0ea5e9' }}>
                  Grant Login Credentials
                </button>
              )}
            </div>
          )}

          {showGrantLogin && (
            <div className="mt-3 p-4 rounded-xl border border-blue-200 bg-blue-50 space-y-3">
              <p className="text-xs font-semibold text-blue-800">Grant Login: applicant uses these to sign in</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-blue-700 mb-1 font-medium">USERNAME</label>
                  <input value={grantUsername} onChange={e => setGrantUsername(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-blue-200 text-xs bg-white" placeholder="username" />
                </div>
                <div>
                  <label className="block text-xs text-blue-700 mb-1 font-medium">TEMP PASSWORD</label>
                  <input value={grantPassword} onChange={e => setGrantPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-blue-200 text-xs bg-white font-mono" placeholder="password" />
                </div>
              </div>
              {grantMsg && <p className="text-xs" style={{ color: grantMsg.includes('success') ? '#16a34a' : '#dc2626' }}>{grantMsg}</p>}
              <div className="flex gap-2">
                <button onClick={handleGrantLogin} disabled={granting}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-50"
                  style={{ background: '#16a34a' }}>
                  {granting ? 'Granting...' : 'Grant & Activate Account'}
                </button>
                <button onClick={() => setShowGrantLogin(false)}
                  className="px-4 py-2 rounded-lg text-xs text-gray-600 border border-gray-200">Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Stat card ─────────────────────────────────────────────────────────────────

function StatCard({ label, pending, approved, rejected, total, active }: {
  label: string; pending: number; approved: number; rejected: number; total: number; active: boolean;
}) {
  return (
    <div className="bg-white rounded-xl p-4 border transition-all" style={{ borderColor: active ? A : '#e5e7eb', boxShadow: active ? `0 0 0 2px ${A}30` : 'none' }}>
      <p className="text-xs text-gray-500 font-medium mb-3">{label}</p>
      <p className="text-3xl font-bold mb-2" style={{ color: NAVY }}>{total}</p>
      <div className="flex gap-3 text-xs">
        <span className="text-amber-600 font-medium">{pending} pending</span>
        <span className="text-green-600">✓ {approved}</span>
        <span className="text-red-500">✗ {rejected}</span>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function RegistrationApprovalAdmin() {
  const [activeTab, setActiveTab] = useState<TabKey>('member');
  const [statusFilter, setStatusFilter] = useState<RegStatus | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [stats, setStats] = useState<RegStats | null>(null);
  const [records, setRecords] = useState<AnyReg[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setMsg('');
    try {
      const sf = statusFilter === 'all' ? undefined : statusFilter;
      const [sr, rr] = await Promise.all([
        registrationApi.getStats(),
        activeTab === 'member'      ? registrationApi.listMembers(sf)
        : activeTab === 'cooperative' ? registrationApi.listCoops(sf)
        : activeTab === 'internship'  ? registrationApi.listInterns(sf)
        : registrationApi.listAgents(sf),
      ]);
      if (sr.success) setStats(sr.stats);
      const list = (rr as { registrations?: AnyReg[]; applications?: AnyReg[] }).registrations
               || (rr as { registrations?: AnyReg[]; applications?: AnyReg[] }).applications
               || [];
      setRecords(list);
    } catch {
      setMsg('Could not load registrations. Please check your admin session.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, statusFilter]);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleDecision(id: string, status: RegStatus, notes: string, username?: string, password?: string): Promise<GeneratedCredentials | null> {
    try {
      let res: { credentials?: GeneratedCredentials | null } = {};
      if (activeTab === 'member')           res = await registrationApi.approveMember(id, status, notes);
      else if (activeTab === 'cooperative') res = await registrationApi.approveCoop(id, status, notes);
      else if (activeTab === 'internship')  res = await registrationApi.approveIntern(id, status, notes);
      else                                  res = await registrationApi.approveAgent(id, status, notes);
      if (status === 'approved' && username && password) {
        try { await grantLogin(activeTab, id, username, password); } catch {}
      }
      setMsg(status === 'approved' ? '✓ Approved. Applicant notified by email.' : '✗ Registration rejected.');
      await loadData();
      return res.credentials || null;
    } catch {
      setMsg('Failed to process decision. Please try again.');
      return null;
    }
  }

  // Client-side search filter
  const filtered = records.filter(r => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const name = (r as MemberReg).fullName || (r as CoopReg).cooperativeName || '';
    const phone = (r as MemberReg).phone || '';
    const email = (r as MemberReg).email || '';
    return name.toLowerCase().includes(q) || phone.includes(q) || email.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold" style={{ fontFamily: 'Oswald, sans-serif', color: NAVY, letterSpacing: '0.04em' }}>
            REGISTRATION APPROVALS
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Review applications, approve registrations, and issue login credentials.
          </p>
        </div>
        <button onClick={loadData} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm border border-gray-300 hover:bg-gray-50 transition-colors">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Alert */}
      {msg && (
        <div className="p-3 rounded-lg text-sm flex items-center gap-2" style={{ background: msg.startsWith('✓') ? '#f0fdf4' : msg.startsWith('✗') ? '#fef2f2' : '#eff6ff', color: msg.startsWith('✓') ? '#007F3D' : msg.startsWith('✗') ? '#dc2626' : '#1d4ed8', border: `1px solid ${msg.startsWith('✓') ? '#bbf7d0' : msg.startsWith('✗') ? '#fecaca' : '#bfdbfe'}` }}>
          <AlertCircle size={14} /> {msg}
        </div>
      )}

      {/* Stats grid */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {TABS.map(t => (
            <div key={t.key} onClick={() => setActiveTab(t.key)} className="cursor-pointer">
              <StatCard
                label={t.label}
                active={activeTab === t.key}
                {...stats[t.key]}
              />
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap border-b border-gray-200 pb-1">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-t-lg text-sm font-medium transition-colors"
            style={{
              background: activeTab === t.key ? A : 'transparent',
              color: activeTab === t.key ? '#fff' : '#6b7280',
              borderBottom: activeTab === t.key ? `2px solid ${A}` : '2px solid transparent',
            }}
          >
            {t.icon} {t.label}
            {stats && stats[t.key].pending > 0 && (
              <span className="ml-1 text-xs rounded-full px-1.5 py-0.5 font-bold" style={{ background: activeTab === t.key ? 'rgba(255,255,255,0.3)' : '#fef3c7', color: activeTab === t.key ? '#fff' : '#92400e' }}>
                {stats[t.key].pending}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Filters row */}
      <div className="flex gap-3 flex-wrap items-center">
        {/* Status filter */}
        <div className="flex gap-1 items-center">
          <Filter size={13} className="text-gray-400" />
          {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors"
              style={{
                background: statusFilter === f ? '#007F3D' : '#fff',
                color: statusFilter === f ? '#fff' : '#6b7280',
                borderColor: statusFilter === f ? NAVY : '#d1d5db',
              }}
            >
              {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative ml-auto">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, phone, email…"
            className="pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm w-60"
          />
        </div>
      </div>

      {/* Records list */}
      {loading ? (
        <div className="text-center py-12">
          <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-gray-300" />
          <p className="text-sm text-gray-400">Loading registrations…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <CheckCircle className="w-12 h-12 mx-auto mb-3 text-gray-200" />
          <p className="text-sm font-medium text-gray-400">
            {search ? `No results for "${search}"` : `No ${statusFilter === 'all' ? '' : statusFilter + ' '}${activeTab} registrations.`}
          </p>
          {statusFilter !== 'all' && !search && (
            <button onClick={() => setStatusFilter('all')} className="mt-3 text-xs underline text-gray-400">Show all</button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-gray-400">{filtered.length} record{filtered.length !== 1 ? 's' : ''}</p>
          {filtered.map(r => (
            <RegRow key={r.id} reg={r} type={activeTab} onDecision={handleDecision} />
          ))}
        </div>
      )}
    </div>
  );
}


export { RegistrationApprovalAdmin as default };
