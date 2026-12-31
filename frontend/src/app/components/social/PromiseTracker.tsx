import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, Plus } from 'lucide-react';
import { API_BASE } from '../../lib/apiBase';
import { SourcesField, type Source } from './ContentLibrary';
import { Btn, Card, Dialog, Empty, Field, field, GREEN, Loading, Notice, OSWALD, RED, social, useAct } from './kit';

interface Assessment { status: string; found: string; sources: Source[]; date: string; confirmedBy: string | null }
interface Promise_ { id: string; docId: string; page: number; topic: string; quote: string; target?: string; assessment: Assessment | null; history: { status: string; found: string; date: string }[] }
interface Data { promises: Promise_[]; counts: Record<string, number>; documents: { id: string; name: string; party?: string }[]; statuses: Record<string, string>; topics: Record<string, string> }
interface Found { page: number; quote: string; topic: string; target: string; on: boolean }
export const STATUS_COLOUR: Record<string, string> = { unchecked: '#6b7280', fulfilled: '#007F3D', partial: '#b45309', outstanding: '#b91c1c', unverifiable: '#1d4ed8' };
const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function PromiseTracker() {
  const [f, setF] = useState({ topic: '', status: 'toconfirm', search: '' });
  const [data, setData] = useState<Data | null>(null);
  const [edit, setEdit] = useState<{ p: Promise_; a: Assessment } | null>(null);
  const [words, setWords] = useState<{ id?: string; quote: string; page: number | ''; topic: string; docId: string } | null>(null);
  const [doc, setDoc] = useState<{ name: string; party: string; url: string; items: Found[] } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { act, busy, shown, setNotice } = useAct();
  const load = useCallback(() => social<Data>('GET', `/promises?${new URLSearchParams(f)}`).then(d => { setData(d); if (f.status === 'toconfirm' && !d.counts.toConfirm) setF(x => ({ ...x, status: '' })); }).catch(() => {}), [f]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  if (!data) return <Loading />;
  const c = data.counts, name = (p: Promise_) => data.documents.find(d => d.id === p.docId)?.name || '';
  const confirm = (ids: string[]) => act('ok', async () => { const r = await social<{ confirmed: number }>('POST', '/promises/confirm', { ids }); await load(); return `${r.confirmed} confirmed. They now show on the website and can be posted.`; });
  const readPdf = (file: File) => act('pdf', async () => {
    const r = await fetch(`${API_BASE}/social/promises/read`, { method: 'POST', headers: { 'Content-Type': 'application/pdf', Authorization: `Bearer ${sessionStorage.getItem('boz_session_token') || ''}` }, body: file }), d = await r.json();
    if (!r.ok) throw new Error(d.error || 'This PDF could not be read.');
    if (!d.found.length) throw new Error('No sentences that look like promises were found.');
    setDoc({ name: file.name.replace(/\.pdf$/i, ''), party: '', url: '', items: d.found.map((x: Found) => ({ ...x, on: true })) });
  });
  return (
    <div className="space-y-5">
      {shown}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">{Object.entries(data.statuses).map(([k, l]) => <button key={k} type="button" onClick={() => setF({ ...f, status: k })} className="bg-white rounded-xl p-4 border text-left" style={{ borderColor: f.status === k ? STATUS_COLOUR[k] : '#cfe5d8' }}><span className="block text-2xl font-bold" style={{ ...OSWALD, color: STATUS_COLOUR[k] }}>{c[k]}</span><span className="text-xs text-gray-700">{l}</span></button>)}</div>
      {c.toConfirm > 0 && <div className="rounded-xl p-4 text-sm flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: '#fff7ed', color: '#7c2d12' }}><span><strong>{c.toConfirm} checks are prepared from public sources and wait for you.</strong> Read each one and open its sources. They are published only after you confirm them.</span><Btn small outline onClick={() => setF({ topic: '', search: '', status: 'toconfirm' })}>Show them</Btn></div>}
      {c.old > 0 && <Notice>{`${c.old} checks are older than 180 days. They are not posted any more until you check them again.`}</Notice>}
      <Card title="Promises" action={<span className="flex flex-wrap gap-2"><Btn small outline busy={busy === 'pdf'} onClick={() => input.current?.click()}><FileText className="w-4 h-4" />Read a manifesto (PDF)</Btn><Btn small outline onClick={() => setWords({ quote: '', page: '', topic: '', docId: data.documents[0]?.id || '' })}><Plus className="w-4 h-4" />Add one</Btn></span>}>
        <input ref={input} type="file" accept="application/pdf" className="hidden" onChange={e => { const x = e.target.files?.[0]; e.target.value = ''; if (x) readPdf(x); }} />
        <div className="flex flex-wrap gap-2 mb-4">
          <input aria-label="Search" placeholder="Search" className={`${field} !w-52`} value={f.search} onChange={e => setF({ ...f, search: e.target.value })} />
          <select aria-label="Subject" className={`${field} !w-auto`} value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })}><option value="">Every subject</option>{Object.entries(data.topics).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select aria-label="Result" className={`${field} !w-auto`} value={f.status} onChange={e => setF({ ...f, status: e.target.value })}><option value="">Every result</option><option value="toconfirm">Waits for you ({c.toConfirm})</option>{Object.entries(data.statuses).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </div>
        {!data.promises.length ? <Empty>Nothing found.</Empty> : <ul className="divide-y divide-gray-100">{data.promises.map(p => { const a = p.assessment; return (
          <li key={p.id} className="py-4 text-sm text-gray-900">
            <p className="font-semibold">"{p.quote}"</p>
            <p className="text-xs text-gray-600 mt-0.5">{name(p)}, page {p.page} · {data.topics[p.topic]}{p.target && ` · Target: ${p.target}`}</p>
            {a && <div className="mt-2 p-3 rounded-lg" style={{ backgroundColor: '#f3f8f5' }}><p><strong style={{ color: STATUS_COLOUR[a.status] }}>{data.statuses[a.status]}</strong> · {day(a.date)}{!a.confirmedBy && <span style={{ color: '#b45309' }}> · not confirmed yet</span>}</p><p className="mt-1">{a.found}</p><ul className="mt-1.5 text-xs">{a.sources.map((s, i) => <li key={i}><a href={s.url} target="_blank" rel="noreferrer" className="underline inline-flex items-center gap-1" style={{ color: GREEN }}>{s.name}<ExternalLink className="w-3 h-3" /></a></li>)}</ul></div>}
            <div className="flex flex-wrap gap-2 mt-2">{a && !a.confirmedBy && <Btn small busy={busy === 'ok'} onClick={() => confirm([p.id])}>I checked it, confirm</Btn>}<Btn small outline onClick={() => { setNotice(null); setEdit({ p, a: a ? { ...a, sources: [...a.sources] } : { status: 'unchecked', found: '', sources: [], date: new Date().toISOString().slice(0, 10), confirmedBy: null } }); }}>{a ? 'Change the check' : 'Check this promise'}</Btn><Btn small outline onClick={() => setWords({ id: p.id, quote: p.quote, page: p.page, topic: p.topic, docId: p.docId })}>Words and page</Btn></div>
          </li>); })}</ul>}
      </Card>
      {edit && <Dialog wide title="Check this promise" onClose={() => setEdit(null)}><div className="space-y-4">
        {shown}<p className="text-sm text-gray-900">"{edit.p.quote}" <span className="text-gray-600">(page {edit.p.page})</span></p>
        <div className="grid sm:grid-cols-2 gap-4"><Field label="Result"><select className={field} value={edit.a.status} onChange={e => setEdit({ ...edit, a: { ...edit.a, status: e.target.value } })}>{Object.entries(data.statuses).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field><Field label="Date of this check"><input type="date" className={field} value={edit.a.date} onChange={e => setEdit({ ...edit, a: { ...edit.a, date: e.target.value } })} /></Field></div>
        {edit.a.status !== 'unchecked' && <><Field label="What we found" hint="Only facts from the sources. Say also what speaks for the government."><textarea rows={5} className={field} value={edit.a.found} onChange={e => setEdit({ ...edit, a: { ...edit.a, found: e.target.value } })} /></Field><SourcesField value={edit.a.sources} onChange={sources => setEdit({ ...edit, a: { ...edit.a, sources } })} /></>}
        <p className="text-xs text-gray-700">No information found? Then choose "Cannot be verified yet", never "Not fulfilled". If you change a check that was already posted, a correction goes out by itself.</p>
        <div className="flex justify-end"><Btn busy={busy === 'as'} onClick={() => act('as', async () => { await social('POST', `/promises/${edit.p.id}/assess`, edit.a); setEdit(null); await load(); return 'Saved. It now shows on the website.'; })}>Save and publish on the website</Btn></div>
      </div></Dialog>}
      {words && <Dialog title={words.id ? 'Words and page' : 'Add a promise'} onClose={() => setWords(null)}><div className="space-y-4">{shown}
        <Field label="Exact words"><textarea rows={4} className={field} value={words.quote} onChange={e => setWords({ ...words, quote: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-4"><Field label="Page"><input type="number" min={1} className={field} value={words.page} onChange={e => setWords({ ...words, page: Number(e.target.value) || '' })} /></Field><Field label="Subject"><select className={field} value={words.topic} onChange={e => setWords({ ...words, topic: e.target.value })}><option value="">Find it for me</option>{Object.entries(data.topics).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field></div>
        {!words.id && <Field label="Document"><select className={field} value={words.docId} onChange={e => setWords({ ...words, docId: e.target.value })}>{data.documents.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>}
        <div className="flex justify-between">{words.id ? <Btn outline color={RED} onClick={() => { if (window.confirm('Delete this promise and its messages?')) act('dp', async () => { await social('DELETE', `/promises/${words.id}`); setWords(null); await load(); return 'Deleted.'; }); }}>Delete</Btn> : <span />}<Btn busy={busy === 'w'} onClick={() => act('w', async () => { await social(words.id ? 'PUT' : 'POST', words.id ? `/promises/${words.id}` : '/promises', words); setWords(null); await load(); return 'Saved.'; })}>Save</Btn></div></div></Dialog>}
      {doc && <Dialog wide title={`${doc.items.length} possible promises found`} onClose={() => setDoc(null)}><div className="space-y-4">{shown}
        <p className="text-sm text-gray-800">Untick what is not a promise and correct words that were cut. Nothing is judged yet.</p>
        <div className="grid sm:grid-cols-3 gap-3"><Field label="Name of the document"><input className={field} value={doc.name} onChange={e => setDoc({ ...doc, name: e.target.value })} /></Field><Field label="Party"><input className={field} value={doc.party} onChange={e => setDoc({ ...doc, party: e.target.value })} /></Field><Field label="Web address (optional)"><input type="url" className={field} placeholder="https://" value={doc.url} onChange={e => setDoc({ ...doc, url: e.target.value })} /></Field></div>
        <ul className="max-h-[45vh] overflow-y-auto divide-y divide-gray-100">{doc.items.map((x, i) => { const set = (y: Partial<Found>) => setDoc({ ...doc, items: doc.items.map((z, j) => (j === i ? { ...z, ...y } : z)) }); return <li key={i} className="py-2 flex gap-2 text-sm"><input type="checkbox" aria-label={`Keep ${i + 1}`} className="mt-2 w-4 h-4 shrink-0" style={{ accentColor: GREEN }} checked={x.on} onChange={e => set({ on: e.target.checked })} /><div className="flex-1 min-w-0"><textarea rows={2} aria-label={`Words ${i + 1}`} className={field} value={x.quote} onChange={e => set({ quote: e.target.value })} /><p className="text-xs text-gray-600 mt-0.5">Page {x.page} · {data.topics[x.topic]}{x.target && ` · ${x.target}`}</p></div></li>; })}</ul>
        <div className="flex justify-end"><Btn busy={busy === 'imp'} onClick={() => act('imp', async () => { const r = await social<{ added: number }>('POST', '/promises/import', { ...doc, items: doc.items.filter(x => x.on) }); setDoc(null); setF({ topic: '', status: 'unchecked', search: '' }); await load(); return `${r.added} promises were added.`; })}>Add {doc.items.filter(x => x.on).length} promises</Btn></div></div></Dialog>}
    </div>
  );
}
