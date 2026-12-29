import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { History, Upload, Download, Save, Eye, EyeOff, Trash2, ArrowLeft, Plus, CheckCircle, AlertCircle, ExternalLink } from 'lucide-react';
import {
  pastElectionsApi, type PastElectionSummary, type PastElectionType, type PastPlacementReport,
  type PastPresidentialRow, type PastElectionInput,
} from '../lib/api';
import { KNOWN_ZAMBIAN_ELECTIONS, TYPE_LABELS, electionId } from '../data/pastElections';

const A = '#00712B';
const card: React.CSSProperties = { backgroundColor: '#007A30', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 16 };
const input: React.CSSProperties = { background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', borderRadius: 10, padding: '8px 12px', fontSize: '0.85rem', width: '100%' };
const label: React.CSSProperties = { color: 'rgba(255,255,255,0.88)', fontSize: '0.72rem', letterSpacing: '0.06em', marginBottom: 4, display: 'block' };
const H = { fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em', color: '#fff' };

// ─── File parsing (CSV or Excel) ─────────────────────────────────────────────

const ALIASES: Record<string, string[]> = {
  candidate: ['candidate', 'candidate name', 'name', 'candidates', 'full name'],
  party: ['party', 'political party', 'party name', 'affiliation', 'party affiliation'],
  votes: ['votes', 'votes received', 'total votes', 'valid votes', 'vote', 'votes obtained', 'no. of votes'],
  province: ['province'],
  district: ['district'],
  constituency: ['constituency', 'constituency name'],
  ward: ['ward', 'ward name'],
  station: ['polling station', 'station', 'polling_station', 'polling station name', 'pollingstation'],
  stationCode: ['station code', 'polling station code', 'ps code', 'code'],
  winner: ['winner', 'elected', 'status', 'result'],
  registered: ['registered', 'registered voters', 'total registered voters'],
  rejected: ['rejected', 'rejected ballots', 'rejected ballot papers'],
};

function mapHeaders(row: Record<string, unknown>) {
  const out: Record<string, string> = {};
  for (const [rawKey, val] of Object.entries(row)) {
    const k = rawKey.trim().toLowerCase().replace(/\s+/g, ' ');
    const field = Object.keys(ALIASES).find(f => ALIASES[f].includes(k));
    if (field) out[field] = String(val ?? '').trim();
  }
  return out;
}

async function readSheet(file: File): Promise<Record<string, string>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: false });
  return rows.map(mapHeaders).filter(r => Object.values(r).some(Boolean));
}

const toNum = (v: string) => Number(String(v || '').replace(/[,\s]/g, '')) || 0;

// ─── Races ───────────────────────────────────────────────────────────────────

type Kind = 'presidential' | 'parliamentary' | 'mayoral' | 'councillor';
type UploadRow = PastPresidentialRow & { winner?: string };

const KINDS: { key: Kind; title: string; required: string[]; template: string; help: string }[] = [
  {
    key: 'presidential', title: 'PRESIDENTIAL RESULTS',
    required: ['candidate', 'votes'],
    template: 'candidate,party,votes,province,district,constituency,ward,polling station,station code,registered,rejected',
    help: 'One row per candidate per area. Fill as many location levels as you have (province → polling station); the results page drills down to the lowest one. Optional registered / rejected columns give turnout.',
  },
  {
    key: 'parliamentary', title: 'NATIONAL ASSEMBLY (MP) RESULTS',
    required: ['constituency', 'candidate', 'votes'],
    template: 'province,district,constituency,candidate,party,votes,winner,registered,rejected',
    help: 'One row per candidate per constituency. The winner is worked out from the votes; put "yes" in the winner column for seats won unopposed.',
  },
  {
    key: 'mayoral', title: 'MAYOR / COUNCIL CHAIRPERSON RESULTS',
    required: ['district', 'candidate', 'votes'],
    template: 'province,district,candidate,party,votes,winner,registered,rejected',
    help: 'One row per candidate per district council (city/municipal mayor or council chairperson). Use "yes" in the winner column for unopposed seats.',
  },
  {
    key: 'councillor', title: 'WARD COUNCILLOR RESULTS',
    required: ['ward', 'candidate', 'votes'],
    template: 'province,district,constituency,ward,candidate,party,votes,winner,registered,rejected',
    help: 'One row per candidate per ward. Include the constituency (or district) so wards with the same name in different areas are told apart. Use "yes" in the winner column for unopposed wards.',
  },
];
const KIND_LABEL: Record<Kind, string> = { presidential: 'Presidential', parliamentary: 'MP', mayoral: 'Mayoral', councillor: 'Councillor' };

function downloadTemplate(kind: Kind) {
  const header = KINDS.find(k => k.key === kind)!.template;
  const blob = new Blob([header + '\n'], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `boz-${kind}-results-template.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ─── Editor ──────────────────────────────────────────────────────────────────

interface Draft {
  id?: string;
  year: string;
  type: PastElectionType;
  title: string;
  date: string;
  sourceUrl: string;
  notes: string;
  registeredVoters: string;
  totalVotesCast: string;
  rejectedBallots: string;
  turnoutPct: string;
  /** Rows loaded from a file but not yet saved, per race. */
  rows: Partial<Record<Kind, UploadRow[]>>;
  /** Rows already saved on the server, per race. */
  saved: Record<Kind, number>;
  /** "Add to existing — replace only the provinces in this file", per race. */
  merge: Partial<Record<Kind, boolean>>;
  published: boolean;
  /** 'zambia-2021' etc., or '' to use the locations in the uploaded files. */
  geography: string;
}

const noCounts = (): Record<Kind, number> => ({ presidential: 0, parliamentary: 0, mayoral: 0, councillor: 0 });

const emptyDraft = (year = '', type: PastElectionType = 'general', title = ''): Draft => ({
  year, type, title, date: '', sourceUrl: '', notes: '',
  registeredVoters: '', totalVotesCast: '', rejectedBallots: '', turnoutPct: '',
  rows: {}, saved: noCounts(), merge: {}, published: false,
  geography: Number(year) && Number(year) <= 2021 ? 'zambia-2021' : '',
});

function Editor({ initial, onBack }: { initial: Draft; onBack: () => void }) {
  const [d, setD] = useState<Draft>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [geos, setGeos] = useState<{ id: string; label: string }[]>([]);
  const [placement, setPlacement] = useState<PastPlacementReport | null>(null);
  const fileRefs = useRef<Partial<Record<Kind, HTMLInputElement | null>>>({});
  useEffect(() => { pastElectionsApi.geographies().then(r => setGeos(r.geographies)).catch(() => setGeos([])); }, []);
  const set = (patch: Partial<Draft>) => setD(prev => ({ ...prev, ...patch }));

  const handleFile = async (file: File, kind: Kind) => {
    setMsg(null);
    const cfg = KINDS.find(k => k.key === kind)!;
    try {
      const raw = await readSheet(file);
      const missing = cfg.required.filter(f => !raw.length || !(f in raw[0]));
      if (missing.length) throw new Error(`${cfg.title.toLowerCase()} file needs these columns: ${cfg.required.join(', ')} (missing: ${missing.join(', ')}). Download the template to see the layout.`);
      const parsed: UploadRow[] = raw.filter(r => cfg.required.every(f => f === 'votes' || r[f])).map(r => ({
        candidate: r.candidate, party: r.party || '', votes: toNum(r.votes),
        province: r.province || '', district: r.district || '', constituency: r.constituency || '',
        ward: r.ward || '', station: r.station || '', stationCode: (r.stationCode || '').replace(/\D/g, ''),
        registered: toNum(r.registered), rejected: toNum(r.rejected), winner: r.winner || '',
      }));
      setD(prev => ({ ...prev, rows: { ...prev.rows, [kind]: parsed } }));
      const seatField = kind === 'mayoral' ? 'district' : kind === 'councillor' ? 'ward' : kind === 'parliamentary' ? 'constituency' : null;
      const seats = seatField ? new Set(parsed.map(r => `${r.province}|${r.district}|${r.constituency}|${r[seatField as keyof UploadRow]}`)).size : null;
      setMsg({ ok: true, text: `Loaded ${parsed.length} ${KIND_LABEL[kind].toLowerCase()} rows${seats ? ` across ${seats} ${seatField === 'district' ? 'councils' : seatField + 's'}` : ''} from ${file.name}. Click Save to keep them.` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not read that file' });
    }
  };

  const presPreview = useMemo(() => {
    const rows = d.rows.presidential;
    if (!rows) return [];
    const m = new Map<string, { candidate: string; party: string; votes: number }>();
    rows.forEach(r => {
      const k = `${r.candidate}|${r.party}`;
      const cur = m.get(k) || { candidate: r.candidate, party: r.party, votes: 0 };
      cur.votes += r.votes; m.set(k, cur);
    });
    return [...m.values()].sort((a, b) => b.votes - a.votes);
  }, [d.rows.presidential]);

  const save = async (publish?: boolean) => {
    if (!d.year || Number(d.year) < 1960) { setMsg({ ok: false, text: 'Enter a valid year.' }); return; }
    setBusy(true); setMsg(null);
    try {
      const uploads: Record<string, unknown> = {};
      for (const k of KINDS) {
        const rows = d.rows[k.key];
        if (rows) { uploads[k.key] = rows; uploads[`${k.key}Mode`] = d.merge[k.key] ? 'merge' : 'replace'; }
      }
      const { election, placement: pl } = await pastElectionsApi.save({
        id: d.id, year: Number(d.year), type: d.type, title: d.title, date: d.date, sourceUrl: d.sourceUrl, notes: d.notes, geography: d.geography,
        summary: { registeredVoters: d.registeredVoters, totalVotesCast: d.totalVotesCast, rejectedBallots: d.rejectedBallots, turnoutPct: d.turnoutPct },
        ...uploads,
        ...(publish !== undefined ? { published: publish } : {}),
      } as PastElectionInput);
      set({
        id: election.id, published: election.published, rows: {}, merge: {},
        saved: {
          presidential: election.presidentialRows ?? d.saved.presidential,
          parliamentary: election.parliamentaryRows ?? d.saved.parliamentary,
          mayoral: election.mayoralRows ?? d.saved.mayoral,
          councillor: election.councillorRows ?? d.saved.councillor,
        },
      });
      setPlacement(pl);
      setMsg({ ok: true, text: election.published ? 'Saved and published — it now shows on the results pages.' : 'Saved as draft (not visible to the public yet).' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Save failed' });
    } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!d.id || !confirm(`Delete all uploaded results for ${d.title || d.year}? This cannot be undone.`)) return;
    setBusy(true);
    try { await pastElectionsApi.remove(d.id); onBack(); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Delete failed' }); setBusy(false); }
  };

  const raceReports = placement?.races ? Object.entries(placement.races) as [Kind, { unmatched: number; samples: string[]; seatsWithResults: number }][] : [];

  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-2 mb-4 text-sm" style={{ color: 'rgba(255,255,255,0.88)' }}>
        <ArrowLeft size={16} /> All previous elections
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 style={{ ...H, fontSize: '1.35rem' }}>{d.title || (d.year ? `${d.year} ${TYPE_LABELS[d.type]}` : 'New election')}</h2>
        <span className="px-3 py-1 rounded-full text-xs" style={{ background: d.published ? '#16a34a' : 'rgba(255,255,255,0.12)', color: '#fff' }}>
          {d.published ? 'PUBLISHED' : d.id ? 'DRAFT' : 'NOT SAVED'}
        </span>
      </div>

      {msg && (
        <div className="flex items-start gap-2 p-3 rounded-xl mb-4 text-sm" style={{ background: msg.ok ? 'rgba(22,163,74,0.25)' : 'rgba(220,38,38,0.25)', color: '#fff' }}>
          {msg.ok ? <CheckCircle size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />} {msg.text}
        </div>
      )}

      {/* What matched the boundaries, per race */}
      {placement && (placement.geography || raceReports.length > 0) && (
        <div className="p-3 rounded-xl mb-4 text-sm space-y-2" style={{ background: (placement.unmatched || raceReports.some(([, r]) => r.unmatched)) ? 'rgba(245,158,11,0.25)' : 'rgba(255,255,255,0.08)', color: '#fff' }}>
          {placement.geography && d.saved.presidential > 0 && (
            <div>
              <strong>Presidential:</strong>{' '}
              {placement.unmatched === 0
                ? <>all rows matched the official boundaries{placement.dataLevel ? <> (down to <strong>{placement.dataLevel === 'station' ? 'polling station' : placement.dataLevel}</strong> level)</> : null}.</>
                : <><strong>{placement.unmatched.toLocaleString()} rows</strong> did not match a place and won't show — check: {placement.samples.join('; ')}</>}
            </div>
          )}
          {raceReports.map(([race, r]) => (
            <div key={race}>
              <strong>{KIND_LABEL[race]}:</strong> results for <strong>{r.seatsWithResults}</strong> {race === 'mayoral' ? 'councils' : race === 'councillor' ? 'wards' : 'constituencies'}
              {r.unmatched === 0 ? ', all rows matched.' : <> — <strong>{r.unmatched.toLocaleString()} rows</strong> did not match a place and won't show. Check: {r.samples.join('; ')}</>}
            </div>
          ))}
        </div>
      )}

      {/* Details */}
      <div style={card} className="p-5 mb-4">
        <p style={{ ...H, fontSize: '0.85rem', marginBottom: 12, opacity: 0.7 }}>ELECTION DETAILS</p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div><span style={label}>YEAR *</span><input style={input} type="number" value={d.year} disabled={!!d.id} onChange={e => set({ year: e.target.value })} /></div>
          <div><span style={label}>TYPE</span>
            <select style={input} value={d.type} disabled={!!d.id} onChange={e => set({ type: e.target.value as PastElectionType })}>
              {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k} style={{ color: '#000' }}>{v}</option>)}
            </select>
          </div>
          <div><span style={label}>POLLING DATE</span><input style={input} type="date" value={d.date} onChange={e => set({ date: e.target.value })} /></div>
          <div><span style={label}>TITLE</span><input style={input} value={d.title} placeholder="e.g. 2021 General Election" onChange={e => set({ title: e.target.value })} /></div>
          <div className="md:col-span-4"><span style={label}>DROP-DOWN LOCATIONS (Province › District › Constituency › Ward › Polling Station)</span>
            <select style={input} value={d.geography} onChange={e => set({ geography: e.target.value })}>
              {geos.map(g => <option key={g.id} value={g.id} style={{ color: '#000' }}>{g.label}</option>)}
              <option value="" style={{ color: '#000' }}>Use only the locations in the uploaded files</option>
            </select>
          </div>
          <div className="md:col-span-2"><span style={label}>SOURCE LINK (ECZ document, gazette…)</span><input style={input} value={d.sourceUrl} placeholder="https://" onChange={e => set({ sourceUrl: e.target.value })} /></div>
          <div className="md:col-span-2"><span style={label}>NOTES (shown at the bottom of the page)</span><input style={input} value={d.notes} onChange={e => set({ notes: e.target.value })} /></div>
        </div>
      </div>

      {/* Summary */}
      <div style={card} className="p-5 mb-4">
        <p style={{ ...H, fontSize: '0.85rem', marginBottom: 12, opacity: 0.7 }}>NATIONAL SUMMARY (PRESIDENTIAL)</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div><span style={label}>REGISTERED VOTERS</span><input style={input} inputMode="numeric" value={d.registeredVoters} onChange={e => set({ registeredVoters: e.target.value })} /></div>
          <div><span style={label}>TOTAL VOTES CAST</span><input style={input} inputMode="numeric" value={d.totalVotesCast} onChange={e => set({ totalVotesCast: e.target.value })} /></div>
          <div><span style={label}>REJECTED BALLOTS</span><input style={input} inputMode="numeric" value={d.rejectedBallots} onChange={e => set({ rejectedBallots: e.target.value })} /></div>
          <div><span style={label}>TURNOUT % (blank = auto)</span><input style={input} inputMode="decimal" value={d.turnoutPct} onChange={e => set({ turnoutPct: e.target.value })} /></div>
        </div>
      </div>

      {/* Uploads — one card per race */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
        {KINDS.map(k => {
          const pending = d.rows[k.key]?.length;
          const saved = d.saved[k.key];
          return (
            <div key={k.key} style={card} className="p-5">
              <p style={{ ...H, fontSize: '0.85rem', opacity: 0.7 }}>{k.title}</p>
              <p className="mt-2 mb-2" style={{ color: 'rgba(255,255,255,0.88)', fontSize: '0.75rem', lineHeight: 1.5 }}>{k.help}</p>
              <p className="mb-3" style={{ color: 'rgba(255,255,255,0.88)', fontSize: '0.7rem' }}>Columns: {k.template.replace(/,/g, ', ')}</p>
              <p className="mb-3 text-xs" style={{ color: pending != null ? '#FCD34D' : 'rgba(255,255,255,0.75)' }}>
                {pending != null ? `${pending.toLocaleString()} rows loaded — not saved yet` : saved ? `${saved.toLocaleString()} rows saved` : 'Nothing uploaded yet'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => fileRefs.current[k.key]?.click()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm" style={{ background: '#fff', color: A, fontWeight: 600 }}>
                  <Upload size={15} /> Upload file
                </button>
                <button onClick={() => downloadTemplate(k.key)} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm"
                  style={{ border: '1px solid rgba(255,255,255,0.3)', color: '#fff' }}>
                  <Download size={15} /> Template
                </button>
              </div>
              {saved > 0 && (
                <label className="flex items-start gap-2 mt-3 text-xs cursor-pointer" style={{ color: 'rgba(255,255,255,0.88)' }}>
                  <input type="checkbox" className="mt-0.5" checked={!!d.merge[k.key]}
                    onChange={e => setD(prev => ({ ...prev, merge: { ...prev.merge, [k.key]: e.target.checked } }))} />
                  Add to what's already uploaded — only replace the provinces in this file (for uploading one province at a time)
                </label>
              )}
              <input ref={el => { fileRefs.current[k.key] = el; }} type="file" accept=".csv,.xlsx,.xls" hidden
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f, k.key); e.target.value = ''; }} />

              {k.key === 'presidential' && presPreview.length > 0 && (
                <div className="mt-4 space-y-1">
                  {presPreview.slice(0, 8).map(r => (
                    <div key={r.candidate + r.party} className="flex justify-between text-xs" style={{ color: '#fff' }}>
                      <span>{r.candidate} <span style={{ opacity: 0.6 }}>· {r.party}</span></span>
                      <span>{r.votes.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => save()} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm"
          style={{ border: '1px solid rgba(255,255,255,0.35)', color: '#fff' }}>
          <Save size={15} /> Save draft
        </button>
        <button disabled={busy} onClick={() => save(!d.published)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm"
          style={{ background: d.published ? '#b45309' : '#fff', color: d.published ? '#fff' : A, fontWeight: 600 }}>
          {d.published ? <><EyeOff size={15} /> Unpublish</> : <><Eye size={15} /> Save &amp; publish</>}
        </button>
        {d.id && d.published && (
          <a href={`/results/history/${d.id}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm"
            style={{ border: '1px solid rgba(255,255,255,0.35)', color: '#fff' }}>
            <ExternalLink size={15} /> View public page
          </a>
        )}
        {d.id && (
          <button disabled={busy} onClick={remove} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm ml-auto"
            style={{ background: 'rgba(220,38,38,0.3)', color: '#fff' }}>
            <Trash2 size={15} /> Delete
          </button>
        )}
      </div>
    </div>
  );
}

// ─── List ────────────────────────────────────────────────────────────────────

export function PastElectionsAdmin() {
  const [saved, setSaved] = useState<PastElectionSummary[]>([]);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    pastElectionsApi.listAll()
      .then(({ elections }) => { setSaved(elections); setError(''); })
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const open = async (id: string | null, fallback: Draft) => {
    if (!id || !saved.some(s => s.id === id)) { setEditing(fallback); return; }
    try {
      const { election: r } = await pastElectionsApi.getRaw(id);
      setEditing({
        id: r.id, year: String(r.year), type: r.type, title: r.title, date: r.date, sourceUrl: r.sourceUrl, notes: r.notes,
        registeredVoters: r.summary?.registeredVoters ? String(r.summary.registeredVoters) : '',
        totalVotesCast: r.summary?.totalVotesCast ? String(r.summary.totalVotesCast) : '',
        rejectedBallots: r.summary?.rejectedBallots ? String(r.summary.rejectedBallots) : '',
        turnoutPct: r.summary?.turnoutPct != null ? String(r.summary.turnoutPct) : '',
        rows: {}, merge: {}, published: r.published,
        saved: { presidential: r.presidential.length, parliamentary: r.parliamentary.length, mayoral: r.mayoral?.length || 0, councillor: r.councillor?.length || 0 },
        geography: r.geography !== undefined ? (r.geography || '') : (r.year <= 2021 ? 'zambia-2021' : ''),
      });
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not open'); }
  };

  if (editing) return <Editor initial={editing} onBack={() => { setEditing(null); load(); }} />;

  const byId = new Map(saved.map(s => [s.id, s]));
  const knownIds = new Set(KNOWN_ZAMBIAN_ELECTIONS.map(k => electionId(k.year, k.type)));
  const rows = [
    ...KNOWN_ZAMBIAN_ELECTIONS.map(k => ({ id: electionId(k.year, k.type), year: k.year, type: k.type, title: k.title, s: byId.get(electionId(k.year, k.type)) })),
    ...saved.filter(s => !knownIds.has(s.id)).map(s => ({ id: s.id, year: s.year, type: s.type, title: s.title, s })),
  ].sort((a, b) => b.year - a.year);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h2 className="flex items-center gap-2" style={{ ...H, fontSize: '1.4rem' }}><History size={20} /> Previous Elections</h2>
          <p style={{ color: 'rgba(255,255,255,0.88)', fontSize: '0.8rem', marginTop: 4 }}>
            Upload official ECZ results for past elections. Published ones appear on the results home page.
          </p>
        </div>
        <button onClick={() => setEditing(emptyDraft())} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm" style={{ background: '#fff', color: A, fontWeight: 600 }}>
          <Plus size={15} /> Add another election
        </button>
      </div>

      {error && <p className="mb-3 text-sm" style={{ color: '#FCA5A5' }}>{error}</p>}
      {loading && <p style={{ color: 'rgba(255,255,255,0.88)' }}>Loading…</p>}

      <div style={card} className="overflow-hidden">
        {rows.map((r, i) => (
          <button key={r.id} onClick={() => open(r.s ? r.id : null, emptyDraft(String(r.year), r.type, r.title))}
            className="w-full flex items-center gap-4 px-5 py-3 text-left hover:bg-white/5 transition-colors"
            style={{ borderTop: i ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
            <span style={{ ...H, fontSize: '1.3rem', width: 56 }}>{r.year}</span>
            <span className="flex-1 min-w-0">
              <span style={{ color: '#fff', fontSize: '0.88rem' }}>{r.title}</span>
              <span className="block" style={{ color: 'rgba(255,255,255,0.88)', fontSize: '0.72rem' }}>
                {r.s
                  ? [r.s.hasPresidential && 'Presidential', r.s.hasParliamentary && 'MPs', r.s.hasMayoral && 'Mayors', r.s.hasCouncillor && 'Councillors'].filter(Boolean).join(' · ') || 'Details only'
                  : 'No results uploaded'}
              </span>
            </span>
            <span className="px-2.5 py-1 rounded-full text-[10px]" style={{
              background: r.s?.published ? '#16a34a' : r.s ? 'rgba(245,158,11,0.35)' : 'rgba(255,255,255,0.1)', color: '#fff', letterSpacing: '0.06em',
            }}>
              {r.s?.published ? 'PUBLISHED' : r.s ? 'DRAFT' : 'EMPTY'}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
