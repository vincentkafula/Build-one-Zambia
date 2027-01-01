import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ExternalLink, Loader2, Search } from 'lucide-react';
import { API_BASE } from '../../lib/apiBase';

interface Item { id: string; docId: string; page: number; topic: string; quote: string; target: string; status: string; found?: string; sources?: { name: string; url: string }[]; date?: string; earlier: { status: string; found: string; date: string }[] }
interface Data { documents: { id: string; name: string; party?: string }[]; statuses: Record<string, string>; topics: Record<string, string>; promises: Item[] }
const OSWALD = { fontFamily: 'Oswald, sans-serif' };
const COLOUR: Record<string, string> = { unchecked: '#4b5563', fulfilled: '#007F3D', partial: '#b45309', outstanding: '#b91c1c', unverifiable: '#1d4ed8' };
const ORDER = ['outstanding', 'partial', 'unverifiable', 'fulfilled', 'unchecked'];
const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const input = 'px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-900 text-sm';

/** /promises: what a manifesto promised and what can be shown about it, with page, evidence and date. */
export default function PromisesPage() {
  const [params, setParams] = useSearchParams();
  const one = params.get('id');
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const [f, setF] = useState({ topic: '', status: '', search: '', doc: '' });
  useEffect(() => { fetch(`${API_BASE}/promises`).then(r => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setError(true)); }, []);
  const rows = useMemo(() => {
    if (!data) return [];
    if (one) return data.promises.filter(p => p.id === one);
    const q = f.search.toLowerCase();
    return data.promises.filter(p => (!f.doc || p.docId === f.doc) && (!f.topic || p.topic === f.topic) && (!f.status || p.status === f.status) && (!q || `${p.quote} ${p.found || ''}`.toLowerCase().includes(q))).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.page - b.page);
  }, [data, f, one]);
  return (
    <div style={{ backgroundColor: '#eef7f1', fontFamily: 'Open Sans, sans-serif' }}>
      <div className="px-4 py-14 text-white" style={{ backgroundColor: '#007F3D' }}><div className="max-w-5xl mx-auto"><h1 className="text-4xl sm:text-5xl font-bold" style={OSWALD}>Promise tracker</h1><p className="mt-3 max-w-2xl">They asked for five years. They got them. Here is what the UPND wrote, word for word, and what became of it. Every failure comes with its proof.</p></div></div>
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="bg-white rounded-xl p-5 text-sm text-gray-800 mb-8 border" style={{ borderColor: '#cfe5d8' }}>
          <strong>Who writes this?</strong> Build One Zambia, a political party that competes with the UPND. We say "failed" when the five years are over and the promise was not kept, and we show the proof. We also say what was kept, so that nobody can call this page a lie. Open the sources and judge for yourself. Did we get something wrong? Write to <a className="underline" style={{ color: '#007F3D' }} href="mailto:info@bozplans.org">info@bozplans.org</a> and we will correct it here.
        </div>
        {error && <p className="text-gray-800" role="alert">The list could not be loaded. Please try again later.</p>}
        {!data && !error && <Loader2 className="w-8 h-8 animate-spin mx-auto" style={{ color: '#007F3D' }} aria-label="Loading" />}
        {data && <>
          {one ? <button type="button" onClick={() => setParams({})} className="mb-5 underline font-semibold text-sm" style={{ color: '#007F3D' }}>Show all promises</button> : <>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">{ORDER.map(k => <button key={k} type="button" aria-pressed={f.status === k} onClick={() => setF({ ...f, status: f.status === k ? '' : k })} className="bg-white rounded-xl p-4 text-left border-2" style={{ borderColor: f.status === k ? COLOUR[k] : '#cfe5d8' }}><span className="block text-3xl font-bold" style={{ ...OSWALD, color: COLOUR[k] }}>{data.promises.filter(p => p.status === k).length}</span><span className="text-sm text-gray-800">{data.statuses[k]}</span></button>)}</div>
            <div className="flex flex-wrap gap-3 mb-6"><span className="relative flex-1 min-w-56"><Search className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-500" /><input aria-label="Search promises" placeholder="Search" className={`${input} w-full !pl-10`} value={f.search} onChange={e => setF({ ...f, search: e.target.value })} /></span>{data.documents.length > 1 && <select aria-label="Manifesto" className={input} value={f.doc} onChange={e => setF({ ...f, doc: e.target.value })}><option value="">Every manifesto</option>{data.documents.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}<select aria-label="Subject" className={input} value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })}><option value="">Every subject</option>{Object.entries(data.topics).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          </>}
          <p className="text-sm text-gray-700 mb-3" role="status">{rows.length} {rows.length === 1 ? 'promise' : 'promises'}</p>
          <ul className="space-y-4">{rows.map(p => { const d = data.documents.find(x => x.id === p.docId); return (
            <li key={p.id} className="bg-white rounded-xl p-5 border-l-4 shadow-sm" style={{ borderColor: COLOUR[p.status] }}>
              <p className="text-xs font-semibold text-gray-600">{data.topics[p.topic]}</p>
              <blockquote className="text-lg font-semibold text-gray-900 mt-1">"{p.quote}"</blockquote>
              <p className="text-sm text-gray-600 mt-1">{d?.name}, page {p.page}</p>
              <p className="mt-3 text-sm font-bold" style={{ color: COLOUR[p.status] }}>{data.statuses[p.status]}{p.date && <span className="font-normal text-gray-600"> · checked on {day(p.date)}</span>}</p>
              {p.found && <p className="mt-1 text-gray-800">{p.found}</p>}
              {!!p.sources?.length && <ul className="mt-2 text-sm space-y-1">{p.sources.map((s, i) => <li key={i}><a href={s.url} target="_blank" rel="noreferrer" className="underline inline-flex items-center gap-1" style={{ color: '#007F3D' }}>{s.name}<ExternalLink className="w-3 h-3 shrink-0" /></a></li>)}</ul>}
              {!!p.earlier.length && <details className="mt-3 text-sm text-gray-700"><summary className="cursor-pointer font-semibold">Earlier checks</summary><ul className="mt-2 space-y-2">{[...p.earlier].reverse().map((e, i) => <li key={i}><strong>{day(e.date)}: {data.statuses[e.status]}.</strong> {e.found}</li>)}</ul></details>}
            </li>); })}</ul>
          {!rows.length && <p className="text-gray-700">Nothing found.</p>}
        </>}
      </div>
    </div>
  );
}
