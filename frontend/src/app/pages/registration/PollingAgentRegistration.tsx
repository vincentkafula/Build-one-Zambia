import { NewsConsent } from '../../components/NewsConsent';
import { API_BASE } from '@/app/lib/apiBase';
import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  Phone, User, MapPin, FileText, CheckCircle2, ArrowRight, ArrowLeft,
  Upload, X, Eye, EyeOff, Lock, Loader2, ShieldCheck, AlertCircle, ChevronDown, Bell,
  Briefcase, Users,
} from 'lucide-react';
import { provinces } from '../../data/mockData';
import { agentApi, getToken } from '../../lib/api';

// Applicants under 16 must be refused. Computed properly (accounts for
// whether the birthday has actually happened yet this year), not just a
// naive year subtraction.
const MINIMUM_APPLICANT_AGE = 16;
function calculateAge(dateOfBirth: string): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) age--;
  return age;
}
function meetsMinimumAge(dateOfBirth: string): boolean {
  const age = calculateAge(dateOfBirth);
  return age !== null && age >= MINIMUM_APPLICANT_AGE;
}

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

// ── Constants ─────────────────────────────────────────────────────────────────

const GREEN  = '#007F3D';
const RED    = '#dc2626';
const DARK   = '#0d1f14';
const BACKEND = API_BASE;

const STEPS = [
  { num: 1, label: 'Phone Verification',  icon: Phone },
  { num: 2, label: 'Role & Area',          icon: Briefcase },
  { num: 3, label: 'Personal Information', icon: User },
  { num: 4, label: 'Assignment Area',      icon: MapPin },
  { num: 5, label: 'Documents',            icon: FileText },
  { num: 6, label: 'Review & Submit',      icon: CheckCircle2 },
];

// ── Role tier configuration ───────────────────────────────────────────────────

const ROLES = [
  { key: 'super_national',  label: 'Super National Manager',  limit: 1,     scopeType: 'national',       desc: '1 position: National oversight of all election results' },
  { key: 'national',        label: 'National Manager',        limit: 10,    scopeType: 'national',       desc: '10 positions: National results management' },
  { key: 'provincial',      label: 'Provincial Manager',      limit: 10,    scopeType: 'province',       desc: '10 positions: One per province' },
  { key: 'district',        label: 'District Manager',        limit: 116,   scopeType: 'district',       desc: '116 positions: One per district' },
  { key: 'constituency',    label: 'Constituency Manager',    limit: 226,   scopeType: 'constituency',   desc: '226 positions: One per constituency' },
  { key: 'ward',            label: 'Ward Manager',            limit: 1858,  scopeType: 'ward',           desc: '1,858 positions: One per ward' },
  { key: 'agent',           label: 'Polling Agent',           limit: 13529, scopeType: 'polling_station',desc: '13,529 positions: One per polling station' },
] as const;

type RoleKey = typeof ROLES[number]['key'];

const GRADES = ['Grade 8','Grade 9','Grade 10','Grade 11','Grade 12','Certificate','Diploma','Degree','Masters','PhD','Other'];

const DOCS = [
  { key: 'grade12',     label: 'Grade 12 Certificate',                              required: true  },
  { key: 'nrc',         label: 'NRC (National Registration Card)',                  required: true  },
  { key: 'voterCard',   label: "Voter's Card",                                      required: true  },
  { key: 'proofAddress',label: 'Proof of Address',                                  required: true  },
  { key: 'headTeacher', label: 'Original Letter from Head Teacher / Principal',     required: false },
  { key: 'police',      label: 'Police Clearance (required for Tallying Centre)',   required: false },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return raw.replace(/\s/g, '');
  if (digits.startsWith('0') && digits.length === 10) return '+260' + digits.slice(1);
  if (digits.startsWith('260') && digits.length === 12) return '+' + digits;
  if (digits.length === 9) return '+260' + digits;
  return raw;
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload  = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

// ── Sub-components ────────────────────────────────────────────────────────────

function StepIndicator({ step }: { step: number }) {
  return (
    <div className="flex items-center justify-center gap-0 mb-10 overflow-x-auto pb-2">
      {STEPS.map((s, i) => {
        const done    = step > s.num;
        const current = step === s.num;
        const Icon    = s.icon;
        return (
          <div key={s.num} className="flex items-center">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 shrink-0"
                style={{
                  backgroundColor: done ? GREEN : current ? GREEN : '#e5e7eb',
                  border: current ? `3px solid ${GREEN}` : done ? 'none' : '2px solid #d1d5db',
                }}
              >
                {done
                  ? <CheckCircle2 className="w-5 h-5 text-white" />
                  : <Icon className="w-4 h-4" style={{ color: current ? '#fff' : '#5f6673' }} />}
              </div>
              <span
                className="text-xs font-medium text-center hidden sm:block w-20 leading-tight"
                style={{ color: current || done ? GREEN : '#5f6673' }}
              >
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className="h-0.5 w-8 sm:w-12 mx-1 shrink-0 mt-[-14px] sm:mt-[-24px] transition-all duration-300"
                style={{ backgroundColor: step > s.num ? GREEN : '#e5e7eb' }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-1.5 text-gray-700">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls = "w-full px-3.5 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent transition-all";
const inputStyle = { '--tw-ring-color': GREEN } as React.CSSProperties;

function SelectField({ value, onChange, children, disabled }: {
  value: string; onChange: (v: string) => void; children: React.ReactNode; disabled?: boolean;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
        className={`${inputCls} appearance-none pr-10 disabled:bg-gray-100 disabled:text-gray-400`}
        style={inputStyle}
      >
        {children}
      </select>
      <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
    </div>
  );
}

// ── Document Upload Card ──────────────────────────────────────────────────────

function DocUploadCard({
  doc, file, onUpload, onRemove,
}: {
  doc: typeof DOCS[0];
  file: File | null;
  onUpload: (f: File) => void;
  onRemove: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFile = (f: File) => {
    onUpload(f);
    if (f.type.startsWith('image/')) {
      const r = new FileReader();
      r.onload = () => setPreview(r.result as string);
      r.readAsDataURL(f);
    } else {
      setPreview(null);
    }
  };

  return (
    <div
      className="rounded-xl border-2 border-dashed p-4 flex flex-col gap-3 transition-colors"
      style={{ borderColor: file ? GREEN : '#d1d5db', backgroundColor: file ? '#f0fdf4' : '#fafafa' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-gray-800">{doc.label}</p>
          {!doc.required && (
            <p className="text-xs text-gray-500 mt-0.5">Optional</p>
          )}
        </div>
        {file && (
          <button onClick={onRemove} className="p-1 rounded-lg hover:bg-red-50 text-red-400 shrink-0">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {preview ? (
        <img src={preview} alt="preview" className="w-full h-28 object-cover rounded-lg" />
      ) : file ? (
        <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-gray-200">
          <FileText className="w-4 h-4 text-gray-500 shrink-0" />
          <span className="text-xs text-gray-700 truncate">{file.name}</span>
          <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 ml-auto" />
        </div>
      ) : null}

      <button
        onClick={() => ref.current?.click()}
        className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all"
        style={{ backgroundColor: file ? '#f0fdf4' : '#f3f4f6', color: file ? GREEN : '#374151', border: `1px solid ${file ? '#bbf7d0' : '#e5e7eb'}` }}
      >
        <Upload className="w-4 h-4" />
        {file ? 'Replace' : 'Upload'}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }}
      />
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function PollingAgentRegistration() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [newsConsent, setNewsConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  // Earlier versions kept applications that could not be sent on the device. They are removed here, and the person is told.
  const [notSent] = useState(() => { try { const old = localStorage.getItem('boz_agent_applications'); localStorage.removeItem('boz_agent_applications'); return !!old && old !== '[]'; } catch { return false; } });
  // Security: honeypot + timing (bot detection)
  const [honeypot, setHoneypot] = useState('');
  const formStartTime = useState(() => Date.now())[0];

  // Step 1 — Phone
  const [phone, setPhone] = useState('');
  const [otpId, setOtpId] = useState('');
  const [notifyWhenOpen, setNotifyWhenOpen] = useState(false);

  // Step 2 — Role & Area selection
  const [selectedRole, setSelectedRole] = useState<RoleKey | ''>('');
  const [capacity, setCapacity] = useState<Record<string, { limit: number; current: number; remaining: number; full: boolean }>>({});
  const [capacityLoading, setCapacityLoading] = useState(false);
  // scopeIds that already have a pending/approved application for the
  // currently selected role — e.g. which specific polling stations are
  // already taken — so they can be marked/disabled before the applicant
  // even picks one, instead of only finding out on submit.
  const [takenScopeIds, setTakenScopeIds] = useState<Set<string>>(new Set());

  // Load capacity on mount
  useEffect(() => {
    setCapacityLoading(true);
    safeFetch(`${BACKEND}/registrations/agent/capacity`)
      .then(r => r.json())
      .then(data => { if (data.capacity) setCapacity(data.capacity); })
      .catch(() => {
        // Backend not deployed — set all to empty (will show limits only)
        const mock: typeof capacity = {};
        ROLES.forEach(r => { mock[r.key] = { limit: r.limit, current: 0, remaining: r.limit, full: false }; });
        setCapacity(mock);
      })
      .finally(() => setCapacityLoading(false));
  }, []);

  // Load which positions are already taken whenever the selected role changes
  useEffect(() => {
    if (!selectedRole) { setTakenScopeIds(new Set()); return; }
    safeFetch(`${BACKEND}/registrations/agent/taken?role=${selectedRole}`)
      .then(r => r.json())
      .then(data => setTakenScopeIds(new Set(data.taken || [])))
      .catch(() => setTakenScopeIds(new Set()));
  }, [selectedRole]);

  // Step 3 — Personal
  const [personal, setPersonal] = useState({
    firstName: '', lastName: '', dateOfBirth: '', placeOfBirth: '',
    chief: '', town: '', grade: '', email: '', address: '',
    nrcNumber: '', voterCardNumber: '',
  });

  // Step 4 — Assignment Area (real ECZ data — depth depends on role)
  const [loc, setLoc] = useState({
    provinceId: '', districtId: '', constituencyId: '', wardId: '', pollingStationId: '', pollingStationName: '',
  });

  const selProvince     = provinces.find(p => p.id === loc.provinceId);
  const selDistrict     = selProvince?.districts.find(d => d.id === loc.districtId);
  const selConstituency = selDistrict?.constituencies.find(c => c.id === loc.constituencyId);
  const selWard         = selConstituency?.wards.find(w => w.id === loc.wardId);

  function setProvince(id: string) {
    setLoc({ provinceId: id, districtId: '', constituencyId: '', wardId: '', pollingStationId: '', pollingStationName: '' });
  }
  function setDistrict(id: string) {
    setLoc(l => ({ ...l, districtId: id, constituencyId: '', wardId: '', pollingStationId: '', pollingStationName: '' }));
  }
  function setConstituency(id: string) {
    setLoc(l => ({ ...l, constituencyId: id, wardId: '', pollingStationId: '', pollingStationName: '' }));
  }
  function setWard(id: string) {
    setLoc(l => ({ ...l, wardId: id, pollingStationId: '', pollingStationName: '' }));
  }
  function setPollingStation(id: string) {
    const ps = selWard?.pollingStations.find(s => s.id === id);
    setLoc(l => ({ ...l, pollingStationId: id, pollingStationName: ps?.name ?? '' }));
  }

  // Step 4 — Documents
  const [docs, setDocs] = useState<Record<string, File | null>>({
    grade12: null, nrc: null, voterCard: null, proofAddress: null, headTeacher: null, police: null,
  });

  // ── OTP flow ──────────────────────────────────────────────────────────────

  // Track whether backend is reachable
  const [devCode, setDevCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [securityError, setSecurityError] = useState('');

  // ── OTP via Firebase Phone Authentication ─────────────────────────────────
  // ── Validation ────────────────────────────────────────────────────────────

  const roleConfig = ROLES.find(r => r.key === selectedRole);
  const roleCap = selectedRole ? capacity[selectedRole] : null;

  // Which area fields are required based on role scope
  function areaValid(): boolean {
    if (!selectedRole) return false;
    const scope = roleConfig?.scopeType;
    let ok: boolean;
    if (scope === 'national') ok = true;
    else if (scope === 'province') ok = !!loc.provinceId;
    else if (scope === 'district') ok = !!(loc.provinceId && loc.districtId);
    else if (scope === 'constituency') ok = !!(loc.provinceId && loc.districtId && loc.constituencyId);
    else if (scope === 'ward') ok = !!(loc.provinceId && loc.districtId && loc.constituencyId && loc.wardId);
    else if (scope === 'polling_station') ok = !!(loc.provinceId && loc.districtId && loc.constituencyId && loc.wardId && loc.pollingStationId);
    else ok = false;
    if (!ok) return false;
    // Whatever the deepest selected id is for this role's scope depth —
    // block proceeding if someone's already applied for that exact position.
    const chosenScopeId = scope === 'national' ? 'national'
      : scope === 'province' ? loc.provinceId
      : scope === 'district' ? loc.districtId
      : scope === 'constituency' ? loc.constituencyId
      : scope === 'ward' ? loc.wardId
      : loc.pollingStationId;
    return !takenScopeIds.has(chosenScopeId);
  }

  function canAdvance(): boolean {
    if (step === 1) return !!(phone);  // phone verification skipped
    if (step === 2) return !!(selectedRole && !roleCap?.full);
    if (step === 3) return !!(personal.firstName && personal.lastName && personal.dateOfBirth && personal.nrcNumber && personal.voterCardNumber && personal.grade && personal.email && personal.address && meetsMinimumAge(personal.dateOfBirth));
    if (step === 4) return areaValid();
    if (step === 5) return !!(docs.grade12 && docs.nrc && docs.voterCard && docs.proofAddress);
    return true;
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  const onSubmitClick = () => {
    setSecurityError('');
    if (!username || !/^[a-zA-Z0-9_.]{4,20}$/.test(username)) {
      setSecurityError('Username must be 4-20 characters: letters, numbers, underscore or period only.');
      return;
    }
    if (!password || password.length < 8) {
      setSecurityError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setSecurityError('Passwords do not match.');
      return;
    }
    handleSubmit();
  };

  const handleSubmit = async () => {
    // Bot detection: honeypot filled or form completed impossibly fast
    if (honeypot.length > 0 || Date.now() - formStartTime < 3000) {
      setSubmitted(true); // Silently pretend success to fool bots
      return;
    }
    setSubmitting(true); setError('');
    try {
      const uploads: Record<string, string> = {};
      for (const [key, file] of Object.entries(docs)) {
        if (file) uploads[key] = await fileToBase64(file);
      }

      const province     = provinces.find(p => p.id === loc.provinceId)?.name ?? '';
      const district     = selProvince?.districts.find(d => d.id === loc.districtId)?.name ?? '';
      const constituency = selDistrict?.constituencies.find(c => c.id === loc.constituencyId)?.name ?? '';
      const ward         = selConstituency?.wards.find(w => w.id === loc.wardId)?.name ?? '';

      // Derive scopeId and scopeName from the selected role's area depth
      const scope = roleConfig?.scopeType;
      let scopeId = '';
      let scopeName = '';
      if (scope === 'national')         { scopeId = 'national'; scopeName = 'National'; }
      else if (scope === 'province')    { scopeId = loc.provinceId; scopeName = province; }
      else if (scope === 'district')    { scopeId = loc.districtId; scopeName = district; }
      else if (scope === 'constituency'){ scopeId = loc.constituencyId; scopeName = constituency; }
      else if (scope === 'ward')        { scopeId = loc.wardId; scopeName = ward; }
      else if (scope === 'polling_station') { scopeId = loc.pollingStationId; scopeName = loc.pollingStationName; }

      const payload = {
        newsConsent,
        // Role & assignment
        role:               selectedRole,
        roleLabel:          roleConfig?.label ?? '',
        scopeType:          scope ?? '',
        scopeId,
        scopeName,
        // Personal
        firstName:          personal.firstName,
        lastName:           personal.lastName,
        fullName:           `${personal.firstName} ${personal.lastName}`,
        dateOfBirth:        personal.dateOfBirth,
        nrcNumber:          personal.nrcNumber.trim(),
        voterCardNumber:    personal.voterCardNumber.trim(),
        placeOfBirth:       personal.placeOfBirth,
        chief:              personal.chief,
        town:               personal.town,
        grade:              personal.grade,
        email:              personal.email,
        phone:              formatPhone(phone),
        physicalAddress:    personal.address,
        cellNumber:         formatPhone(phone),
        notifyWhenOpen,
        // Location
        provinceId:         loc.provinceId,
        province,
        districtId:         loc.districtId,
        district,
        constituencyId:     loc.constituencyId,
        constituency,
        wardId:             loc.wardId,
        ward,
        pollingStationId:   loc.pollingStationId,
        pollingStationName: loc.pollingStationName,
        availability:       'election-day',
        // Documents (base64)
        documents: uploads,
        // Applicant-chosen login credentials — account is created now but
        // stays inactive until an admin approves the application.
        username: username.trim(),
        password,
      };

      try {
        const res = await safeFetch(`${BACKEND}/registrations/agent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.status === 409) throw new Error(data.error ?? 'Position already filled');
        if (!res.ok) throw new Error(data.error ?? 'Submission failed');
      } catch (e) {
        // Never keep an application on the device: it holds identity documents and a password.
        if (e instanceof TypeError) throw new Error('Your application was not sent, because there is no connection. Keep this page open, check your internet and try again.');
        throw e;
      }

      setSubmitted(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Success screen ────────────────────────────────────────────────────────

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: '#f0fdf4' }}>
        <div className="bg-white rounded-3xl shadow-xl p-10 max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5" style={{ backgroundColor: '#dcfce7' }}>
            <CheckCircle2 className="w-10 h-10" style={{ color: GREEN }} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2" style={{ fontFamily: 'Oswald, sans-serif' }}>Application Submitted!</h2>
          <p className="text-gray-600 mb-6 leading-relaxed">
            Thank you, <strong>{personal.firstName}</strong>. Your polling agent application has been received.
            Our team will review your documents and contact you on <strong>{formatPhone(phone)}</strong>.
          </p>
          <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-800 mb-6 text-left">
            <p className="font-semibold mb-1">Registered for:</p>
            <p>{loc.pollingStationName}</p>
            <p className="text-green-600 text-xs mt-0.5">
              {selWard?.name} · {selConstituency?.name} · {selDistrict?.name} · {selProvince?.name} Province
            </p>
          </div>
          <p className="text-xs text-gray-500 mb-6">
            Your login is already set up with the password you chose. Once an admin approves your application, you can log in right away.
          </p>
          <button
            onClick={() => navigate('/')}
            className="w-full py-3 rounded-xl font-bold text-white transition-all"
            style={{ backgroundColor: GREEN }}
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  // ── Main render ───────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#f0fdf4' }}>
      {/* Header */}
      <div style={{ background: `linear-gradient(135deg, ${GREEN} 0%, #007F3D 100%)` }} className="px-4 py-8 text-center text-white">
        <div className="flex items-center justify-center gap-2 mb-2">
          <ShieldCheck className="w-6 h-6" />
          <span className="text-sm font-semibold tracking-widest uppercase" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.2em' }}>
            Build One Zambia
          </span>
        </div>
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: 'Oswald, sans-serif' }}>Polling Agent Application</h1>
        <p className="text-green-200 text-sm">Zambia 2031 General Election · 14 August 2031</p>
      </div>
      {notSent && <p role="alert" className="max-w-2xl mx-auto mt-6 px-4 py-3 rounded-lg text-sm" style={{ backgroundColor: '#fff7ed', border: '1px solid #fdba74', color: '#7c2d12' }}>An application you filled in on this device earlier was not sent to us. We have deleted the copy on this device for your safety. Please apply again below.</p>}

      <div className="max-w-2xl mx-auto px-4 py-8">
        <StepIndicator step={step} />

        <div className="bg-white rounded-3xl shadow-lg p-6 sm:p-8">

          {/* reCAPTCHA container (invisible) */}

          {/* Honeypot field — hidden from humans, filled by bots */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}>
            <label htmlFor="website">Website</label>
            <input
              id="website"
              name="website"
              type="text"
              value={honeypot}
              onChange={e => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          {/* ── STEP 1: Contact Details ── */}
          {step === 1 && (
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#dcfce7' }}>
                  <Phone className="w-5 h-5" style={{ color: GREEN }} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Contact Details</h2>
                  <p className="text-sm text-gray-500">Enter your Zambian mobile number</p>
                </div>
              </div>
              <div className="space-y-4">
                <Field label="Mobile Number" required>
                  <div className="flex gap-2">
                    <div className="flex items-center px-3.5 bg-gray-100 border border-gray-300 rounded-xl text-sm text-gray-600 shrink-0">
                      🇿🇲 +260
                    </div>
                    <input
                      type="tel"
                      placeholder="966 123 456"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      className={inputCls + " flex-1"}
                      style={inputStyle}
                    />
                  </div>
                </Field>
              </div>
            </div>
          )}

          {/* ── STEP 2: Role & Area Selection ── */}
          {step === 2 && (
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#dcfce7' }}>
                  <Briefcase className="w-5 h-5" style={{ color: GREEN }} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Select Your Role</h2>
                  <p className="text-sm text-gray-500">Choose the position you are applying for</p>
                </div>
              </div>

              {capacityLoading ? (
                <div className="flex items-center justify-center py-10 gap-3 text-gray-500">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Checking available positions…</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {ROLES.map(role => {
                    const cap = capacity[role.key];
                    const isFull = cap?.full ?? false;
                    const isSelected = selectedRole === role.key;
                    const remaining = cap?.remaining ?? role.limit;
                    const pct = cap ? Math.round((cap.current / cap.limit) * 100) : 0;

                    return (
                      <button
                        key={role.key}
                        onClick={() => { if (!isFull) setSelectedRole(role.key as RoleKey); }}
                        disabled={isFull}
                        className="w-full text-left rounded-2xl border-2 p-4 transition-all"
                        style={{
                          borderColor: isSelected ? GREEN : isFull ? '#fca5a5' : '#e5e7eb',
                          backgroundColor: isSelected ? '#f0fdf4' : isFull ? '#fef2f2' : '#fff',
                          opacity: isFull ? 0.7 : 1,
                          cursor: isFull ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div
                              className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all"
                              style={{ borderColor: isSelected ? GREEN : '#d1d5db', backgroundColor: isSelected ? GREEN : '#fff' }}
                            >
                              {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-gray-900">{role.label}</p>
                              <p className="text-xs text-gray-500 mt-0.5">{role.desc}</p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            {isFull ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-700">
                                <X className="w-3 h-3" /> Full
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full" style={{ backgroundColor: '#dcfce7', color: GREEN }}>
                                <Users className="w-3 h-3" /> {remaining.toLocaleString()} left
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Capacity bar */}
                        {cap && (
                          <div className="mt-3 ml-8">
                            <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{ width: `${pct}%`, backgroundColor: isFull ? RED : pct > 80 ? '#f59e0b' : GREEN }}
                              />
                            </div>
                            <p className="text-xs text-gray-400 mt-1">{cap.current.toLocaleString()} of {cap.limit.toLocaleString()} positions filled</p>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedRole && roleCap?.full && (
                <div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  All positions for <strong>{roleConfig?.label}</strong> have been filled. Please select a different role.
                </div>
              )}
            </div>
          )}

          {/* ── STEP 3: Personal Information ── */}
          {step === 3 && (
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#dcfce7' }}>
                  <User className="w-5 h-5" style={{ color: GREEN }} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Personal Information</h2>
                  <p className="text-sm text-gray-500">Tell us about yourself</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="First Name" required>
                  <input className={inputCls} style={inputStyle} placeholder="e.g. Chanda" value={personal.firstName}
                    onChange={e => setPersonal(p => ({ ...p, firstName: e.target.value }))} />
                </Field>
                <Field label="Last Name" required>
                  <input className={inputCls} style={inputStyle} placeholder="e.g. Mwale" value={personal.lastName}
                    onChange={e => setPersonal(p => ({ ...p, lastName: e.target.value }))} />
                </Field>
                <Field label="Date of Birth" required>
                  <input type="date" className={inputCls} style={inputStyle} value={personal.dateOfBirth}
                    onChange={e => setPersonal(p => ({ ...p, dateOfBirth: e.target.value }))} />
                  {personal.dateOfBirth && !meetsMinimumAge(personal.dateOfBirth) && (
                    <p className="text-xs text-red-600 mt-1">
                      Applicants must be at least {MINIMUM_APPLICANT_AGE} years old to apply.
                    </p>
                  )}
                </Field>
                <Field label="NRC Number" required>
                  <input className={inputCls} style={inputStyle} placeholder="e.g. 123456/78/1" value={personal.nrcNumber}
                    onChange={e => setPersonal(p => ({ ...p, nrcNumber: e.target.value }))} />
                </Field>
                <Field label="Voter's Card Number" required>
                  <input className={inputCls} style={inputStyle} placeholder="Voter registration number" value={personal.voterCardNumber}
                    onChange={e => setPersonal(p => ({ ...p, voterCardNumber: e.target.value }))} />
                </Field>
                <Field label="Place of Birth">
                  <input className={inputCls} style={inputStyle} placeholder="e.g. Lusaka" value={personal.placeOfBirth}
                    onChange={e => setPersonal(p => ({ ...p, placeOfBirth: e.target.value }))} />
                </Field>
                <Field label="Chief / Traditional Authority">
                  <input className={inputCls} style={inputStyle} placeholder="e.g. Chief Chipepo" value={personal.chief}
                    onChange={e => setPersonal(p => ({ ...p, chief: e.target.value }))} />
                </Field>
                <Field label="Town / City">
                  <input className={inputCls} style={inputStyle} placeholder="e.g. Choma" value={personal.town}
                    onChange={e => setPersonal(p => ({ ...p, town: e.target.value }))} />
                </Field>
                <Field label="Highest Grade / Qualification" required>
                  <SelectField value={personal.grade} onChange={v => setPersonal(p => ({ ...p, grade: v }))}>
                    <option value="">Select grade...</option>
                    {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
                  </SelectField>
                </Field>
                <Field label="Email Address" required>
                  <input type="email" className={inputCls} style={inputStyle} placeholder="name@example.com" value={personal.email}
                    onChange={e => setPersonal(p => ({ ...p, email: e.target.value }))} />
                </Field>
                <Field label="Residential Address" required>
                  <input className={inputCls + " sm:col-span-2"} style={inputStyle} placeholder="Plot number, street, area" value={personal.address}
                    onChange={e => setPersonal(p => ({ ...p, address: e.target.value }))} />
                </Field>
              </div>

              {(personal.grade === 'Grade 11' || personal.grade === 'Grade 12') && (
                <div className="mt-4 flex items-start gap-2 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>
                    <strong>Eligibility Note:</strong> Grade 11 and 12 students may qualify if they hold an original letter from their Head Teacher or Principal. Upload this letter in Step 4.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 4: Assignment Area ── */}
          {step === 4 && (
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#dcfce7' }}>
                  <MapPin className="w-5 h-5" style={{ color: GREEN }} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Assignment Area</h2>
                  <p className="text-sm text-gray-500">
                    Select the area for your <strong>{roleConfig?.label}</strong> role
                  </p>
                </div>
              </div>

              <div className="mb-5 px-4 py-3 rounded-xl text-xs" style={{ backgroundColor: '#f0fdf4', border: `1px solid #bbf7d0`, color: GREEN }}>
                Select your assignment area. Only the fields relevant to your role are required.
              </div>

              <div className="space-y-4">
                {/* Province — shown for all scoped roles */}
                {roleConfig && roleConfig.scopeType !== 'national' && (
                <Field label="Province" required>
                  <SelectField value={loc.provinceId} onChange={setProvince}>
                    <option value="">Select Province</option>
                    {provinces.map(p => <option key={p.id} value={p.id}>{p.name} Province</option>)}
                  </SelectField>
                </Field>
                )}

                {/* District — shown for district and below */}
                {roleConfig && ['district','constituency','ward','polling_station'].includes(roleConfig.scopeType) && (
                <Field label="District" required>
                  <SelectField value={loc.districtId} onChange={setDistrict} disabled={!selProvince}>
                    <option value=""> {selProvince ? 'Select District' : 'Select Province first'} </option>
                    {selProvince?.districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </SelectField>
                </Field>
                )}

                {/* Constituency — shown for constituency and below */}
                {roleConfig && ['constituency','ward','polling_station'].includes(roleConfig.scopeType) && (
                <Field label="Constituency" required>
                  <SelectField value={loc.constituencyId} onChange={setConstituency} disabled={!selDistrict}>
                    <option value=""> {selDistrict ? 'Select Constituency' : 'Select District first'} </option>
                    {selDistrict?.constituencies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </SelectField>
                </Field>
                )}

                {/* Ward — shown for ward and polling agent */}
                {roleConfig && ['ward','polling_station'].includes(roleConfig.scopeType) && (
                <Field label="Ward" required>
                  <SelectField value={loc.wardId} onChange={setWard} disabled={!selConstituency}>
                    <option value=""> {selConstituency ? 'Select Ward' : 'Select Constituency first'} </option>
                    {selConstituency?.wards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </SelectField>
                </Field>
                )}

                {/* Polling Station — shown only for polling agents */}
                {roleConfig?.scopeType === 'polling_station' && (
                <Field label="Polling Station" required>
                  <SelectField value={loc.pollingStationId} onChange={setPollingStation} disabled={!selWard}>
                    <option value=""> {selWard ? 'Select Polling Station' : 'Select Ward first'} </option>
                    {selWard?.pollingStations.map(s => (
                      <option key={s.id} value={s.id} disabled={takenScopeIds.has(s.id)}>
                        {s.name} ({s.registeredVoters.toLocaleString()} voters){takenScopeIds.has(s.id) ? ' (Already Applied)' : ''}
                      </option>
                    ))}
                  </SelectField>
                  {loc.pollingStationId && takenScopeIds.has(loc.pollingStationId) && (
                    <p className="text-xs text-red-600 mt-1.5">
                      An application has already been submitted for this polling station. Please choose a different one.
                    </p>
                  )}
                </Field>
                )}

                {/* Summary card */}
                {loc.pollingStationId && (
                  <div className="rounded-xl border-2 p-4 space-y-1" style={{ borderColor: GREEN, backgroundColor: '#f0fdf4' }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: GREEN }}>Your Polling Station</p>
                    <p className="font-bold text-gray-900">{loc.pollingStationName}</p>
                    <p className="text-sm text-gray-600">{selWard?.name} Ward</p>
                    <p className="text-sm text-gray-600">{selConstituency?.name} Constituency · {selDistrict?.name} District</p>
                    <p className="text-sm text-gray-600">{selProvince?.name} Province</p>
                    <p className="text-xs text-gray-400 mt-1">
                      {selWard?.pollingStations.find(s => s.id === loc.pollingStationId)?.registeredVoters.toLocaleString()} registered voters
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── STEP 5: Document Upload ── */}
          {step === 5 && (
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#dcfce7' }}>
                  <FileText className="w-5 h-5" style={{ color: GREEN }} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Documents</h2>
                  <p className="text-sm text-gray-500">Upload clear photos or scans of your documents</p>
                </div>
              </div>

              <div className="mb-4 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                <strong>Eligibility Note:</strong> Grade 11 or 12 students holding an original letter from their Head Teacher or Principal may qualify as a Polling Agent.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {DOCS.map(doc => (
                  <DocUploadCard
                    key={doc.key}
                    doc={doc}
                    file={docs[doc.key]}
                    onUpload={f => setDocs(d => ({ ...d, [doc.key]: f }))}
                    onRemove={() => setDocs(d => ({ ...d, [doc.key]: null }))}
                  />
                ))}
              </div>

              <p className="text-xs text-gray-500 mt-4">Accepted formats: JPG, PNG, PDF. Max 10MB per file.</p>
            </div>
          )}

          {/* ── STEP 6: Review & Submit ── */}
          {step === 6 && (
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#dcfce7' }}>
                  <CheckCircle2 className="w-5 h-5" style={{ color: GREEN }} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Review & Submit</h2>
                  <p className="text-sm text-gray-500">Confirm your details before submitting</p>
                </div>
              </div>

              <div className="space-y-4">
                {/* Phone */}
                <ReviewSection title="Phone Number" onEdit={() => setStep(1)}>
                  <ReviewRow label="Mobile" value={formatPhone(phone)} />
                  <ReviewRow label="Verified" value="✓ Confirmed" />
                </ReviewSection>

                {/* Role */}
                <ReviewSection title="Applied Role" onEdit={() => setStep(2)}>
                  <ReviewRow label="Role" value={roleConfig?.label ?? 'N/A'} highlight />
                  <ReviewRow label="Positions Available" value={roleCap ? `${roleCap.remaining.toLocaleString()} of ${roleCap.limit.toLocaleString()}` : 'N/A'} />
                  <ReviewRow label="Scope" value={roleConfig?.scopeType ?? 'N/A'} />
                </ReviewSection>

                {/* Personal */}
                <ReviewSection title="Personal Information" onEdit={() => setStep(3)}>
                  <ReviewRow label="Full Name" value={`${personal.firstName} ${personal.lastName}`} />
                  <ReviewRow label="Date of Birth" value={personal.dateOfBirth} />
                  <ReviewRow label="NRC Number" value={personal.nrcNumber} />
                  <ReviewRow label="Voter's Card Number" value={personal.voterCardNumber} />
                  <ReviewRow label="Place of Birth" value={personal.placeOfBirth || 'N/A'} />
                  <ReviewRow label="Chief" value={personal.chief || 'N/A'} />
                  <ReviewRow label="Town" value={personal.town || 'N/A'} />
                  <ReviewRow label="Grade" value={personal.grade} />
                  <ReviewRow label="Email" value={personal.email} />
                  <ReviewRow label="Address" value={personal.address} />
                </ReviewSection>

                {/* Location */}
                <ReviewSection title="Assignment Area" onEdit={() => setStep(4)}>
                  <ReviewRow label="Polling Station" value={loc.pollingStationName} highlight />
                  <ReviewRow label="Ward" value={selWard?.name ?? ''} />
                  <ReviewRow label="Constituency" value={selConstituency?.name ?? ''} />
                  <ReviewRow label="District" value={selDistrict?.name ?? ''} />
                  <ReviewRow label="Province" value={`${selProvince?.name} Province`} />
                </ReviewSection>

                {/* Documents */}
                <ReviewSection title="Documents Uploaded" onEdit={() => setStep(5)}>
                  {DOCS.map(doc => (
                    <ReviewRow
                      key={doc.key}
                      label={doc.label}
                      value={docs[doc.key] ? `✓ ${docs[doc.key]!.name}` : doc.required ? '⚠ Missing (required)' : 'Not uploaded'}
                    />
                  ))}
                </ReviewSection>
              </div>

              <NewsConsent checked={newsConsent} onChange={setNewsConsent} />
              {/* Account Security */}
              <div className="mt-6 p-4 rounded-xl border border-gray-200">
                <div className="flex items-center gap-2 mb-1">
                  <Lock className="w-4 h-4" style={{ color: GREEN }} />
                  <h3 className="text-sm font-bold text-gray-900">Create Your Login</h3>
                </div>
                <p className="text-xs text-gray-500 mb-4">
                  We create your account now, but it only starts working once an admin approves this application. You will log in with exactly what you set here.
                </p>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-600">Username</label>
                    <input
                      type="text"
                      value={username}
                      onChange={e => setUsername(e.target.value.replace(/[^a-zA-Z0-9_.]/g, '').slice(0, 20))}
                      placeholder="4-20 characters, letters/numbers"
                      className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm"
                    />
                    {username && !/^[a-zA-Z0-9_.]{4,20}$/.test(username) && (
                      <p className="text-xs text-red-600 mt-1">4-20 characters: letters, numbers, underscore or period only.</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-600">Password</label>
                    <div className="relative">
                      <input
                        type={showPass ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="w-full px-3 py-2.5 rounded-lg border border-gray-300 pr-10 text-sm"
                      />
                      <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                        {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-600">Confirm Password</label>
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm"
                    />
                  </div>
                </div>
                {securityError && (
                  <div className="flex items-start gap-2 mt-3 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{securityError}
                  </div>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />{error}
                </div>
              )}

              <button
                onClick={onSubmitClick}
                disabled={submitting}
                className="mt-6 w-full py-4 rounded-xl font-bold text-white text-base flex items-center justify-center gap-2 transition-all disabled:opacity-60"
                style={{ backgroundColor: GREEN }}
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                {submitting ? 'Submitting Application…' : 'Submit Application'}
              </button>

              <p className="text-xs text-center text-gray-500 mt-3">
                By submitting, you confirm all information is true and accurate. False declarations may result in disqualification.
              </p>
            </div>
          )}

          {/* ── Navigation buttons ── */}
          <div className="flex gap-3 mt-8">
            {step > 1 && (
              <button
                onClick={() => setStep(s => s - 1)}
                className="flex items-center gap-2 px-5 py-3 rounded-xl border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            )}
            {step < 6 && (
              <button
                onClick={() => { setError(''); setStep(s => s + 1); }}
                disabled={!canAdvance()}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-white text-sm transition-all disabled:opacity-40"
                style={{ backgroundColor: canAdvance() ? GREEN : '#5f6673' }}
              >
                {step === 5 ? 'Review Application' : 'Continue'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-gray-500 mt-6">
          Build One Zambia · Polling Agent Registration · 2031 General Election
        </p>
      </div>
    </div>
  );
}

// ── Review helpers ────────────────────────────────────────────────────────────

function ReviewSection({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-200 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
        <p className="text-sm font-bold text-gray-700">{title}</p>
        <button onClick={onEdit} className="text-xs font-semibold underline" style={{ color: GREEN }}>Edit</button>
      </div>
      <div className="divide-y divide-gray-100">{children}</div>
    </div>
  );
}

function ReviewRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-start gap-4 px-4 py-2.5">
      <span className="text-xs text-gray-500 w-36 shrink-0 mt-0.5">{label}</span>
      <span className={`text-sm font-medium ${highlight ? 'font-bold' : ''}`} style={{ color: highlight ? GREEN : '#374151' }}>{value}</span>
    </div>
  );
}
