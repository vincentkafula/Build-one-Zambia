import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Plus, Upload } from 'lucide-react';
import { API_BASE } from '../../lib/apiBase';
import { Btn, Card, Dialog, Empty, Field, field, GREEN, Loading, RED, social, useAct, when } from './kit';

export interface Source { name: string; url: string }
interface Item { id: string; kind: string; topic: string; status: 'ready' | 'held' | 'paused'; title: string; body: string; link: string; sources: Source[]; reason: string; date: string | null; used: number; lastUsed: string | null }
interface Data { total: number; pages: number; items: Item[]; stats: { total: number; fresh: number; ready: number; held: number; paused: number; kinds: Record<string, number>; topics: Record<string, number> }; kinds: Record<string, string>; topics: Record<string, string>; repeatDays: number }
const LOOK = { ready: ['May go out', GREEN], held: ['Held', '#b45309'], paused: ['Paused', '#6b7280'] } as const;

export function SourcesField({ value, onChange }: { value: Source[]; onChange: (s: Source[]) => void }) {
  const list = value.length ? value : [{ name: '', url: '' }];
  return <div><p className="text-sm font-semibold text-gray-800 mb-1.5">Where it comes from</p><div className="space-y-2">{list.map((s, i) => <div key={i} className="grid sm:grid-cols-2 gap-2"><input aria-label={`Source ${i + 1}`} placeholder="Name of the source" className={field} value={s.name} onChange={e => onChange(list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /><input aria-label={`Address ${i + 1}`} type="url" placeholder="https://" className={field} value={s.url} onChange={e => onChange(list.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} /></div>)}</div>{list.length < 8 && <Btn small outline className="mt-2" onClick={() => onChange([...list, { name: '', url: '' }])}><Plus className="w-4 h-4" />Add a source</Btn>}</div>;
}

/** Every message the website may publish by itself. */
export function ContentLibrary() {
  const [f, setF] = useState({ kind: '', topic: '', status: '', search: '', page: 1 });
  const [data, setData] = useState<Data | null>(null);
  const [edit, setEdit] = useState<Partial<Item> | null>(null);
  const [file, setFile] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { act, busy, shown } = useAct();
  const load = useCallback(() => social<Data>('GET', `/library?${new URLSearchParams({ ...f, page: String(f.page) })}`).then(setData).catch(() => {}), [f]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  if (!data) return <Loading />;
  const change = (i: Item, status: string) => act(i.id, async () => { await social('POST', '/library/status', { ids: [i.id], status }); await load(); });
  const read = (csv: File) => act('csv', async () => {
    const r = await fetch(`${API_BASE}/social/library/import`, { method: 'POST', headers: { 'Content-Type': 'text/csv', Authorization: `Bearer ${sessionStorage.getItem('boz_session_token') || ''}` }, body: csv }), d = await r.json();
    if (!r.ok) throw new Error(d.error || 'This file could not be read.');
    setFile(false); await load();
    return `${d.added.toLocaleString('en-GB')} of ${d.total.toLocaleString('en-GB')} messages were added. ${d.same + d.alike} were already there or nearly the same, ${d.short} were too short.`;
  });
  const s = data.stats;
  return (
    <Card title="Content library" action={<span className="flex flex-wrap gap-2"><Btn small outline onClick={() => setFile(true)}><Upload className="w-4 h-4" />Add many</Btn><Btn small onClick={() => setEdit({ sources: [] })}><Plus className="w-4 h-4" />Add a message</Btn></span>}>
      {shown}
      <p className="text-sm text-gray-700 mb-4">{s.total.toLocaleString('en-GB')} messages: {s.fresh.toLocaleString('en-GB')} new and allowed to go out, {s.held} held for you, {s.paused} paused. A message comes back after {data.repeatDays} days at the earliest. Text without a source never goes out.</p>
      <div className="flex flex-wrap gap-2 mb-4">
        <input aria-label="Search" placeholder="Search" className={`${field} !w-52`} value={f.search} onChange={e => setF({ ...f, search: e.target.value, page: 1 })} />
        <select aria-label="Kind" className={`${field} !w-auto`} value={f.kind} onChange={e => setF({ ...f, kind: e.target.value, page: 1 })}><option value="">Every kind</option>{Object.entries(data.kinds).map(([k, l]) => <option key={k} value={k}>{l} ({s.kinds[k] || 0})</option>)}</select>
        <select aria-label="Subject" className={`${field} !w-auto`} value={f.topic} onChange={e => setF({ ...f, topic: e.target.value, page: 1 })}><option value="">Every subject</option>{Object.entries(data.topics).map(([k, l]) => <option key={k} value={k}>{l} ({s.topics[k] || 0})</option>)}</select>
        <select aria-label="State" className={`${field} !w-auto`} value={f.status} onChange={e => setF({ ...f, status: e.target.value, page: 1 })}><option value="">Every state</option>{Object.entries(LOOK).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      {!data.items.length ? <Empty>Nothing found.</Empty> : <ul className="divide-y divide-gray-100">{data.items.map(i => (
        <li key={i.id} className="py-3 text-sm text-gray-900">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <details className="min-w-0 flex-1 basis-72"><summary className="cursor-pointer font-semibold break-words">{i.title}</summary><p className="whitespace-pre-line mt-2 text-gray-800">{i.body}</p>{i.link && <p className="text-xs break-all mt-1 text-gray-600">{i.link}</p>}<p className="text-xs text-gray-700 mt-2">Source: {i.sources.map((x, n) => <span key={n}>{n > 0 && '; '}{x.url ? <a href={x.url} target="_blank" rel="noreferrer" className="underline" style={{ color: GREEN }}>{x.name}</a> : x.name}</span>)}{!i.sources.length && 'none'}</p></details>
            <span className="flex flex-wrap gap-1.5">{i.status !== 'ready' && <Btn small busy={busy === i.id} onClick={() => change(i, 'ready')}>Allow</Btn>}{i.status === 'ready' && <Btn small outline busy={busy === i.id} onClick={() => change(i, 'paused')}>Pause</Btn>}<Btn small outline onClick={() => setEdit(i)}>Change</Btn></span>
          </div>
          <p className="text-xs mt-1 text-gray-600"><strong style={{ color: LOOK[i.status][1] }}>{LOOK[i.status][0]}</strong> · {data.kinds[i.kind]} · {data.topics[i.topic]}{i.date && ` · only on ${i.date}`}{i.used > 0 && ` · used ${i.used} times, last ${when(i.lastUsed)}`}{i.status === 'held' && i.reason && ` · ${i.reason}`}</p>
        </li>
      ))}</ul>}
      {data.pages > 1 && <div className="flex items-center justify-between mt-4 text-sm text-gray-800"><Btn small outline disabled={f.page < 2} onClick={() => setF({ ...f, page: f.page - 1 })}>Back</Btn>Page {f.page.toLocaleString('en-GB')} of {data.pages.toLocaleString('en-GB')}<Btn small outline disabled={f.page >= data.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</Btn></div>}
      {edit && <Dialog wide title={edit.id ? 'Change the message' : 'Add a message'} onClose={() => setEdit(null)}><div className="space-y-4">
        {shown}
        <div className="grid sm:grid-cols-2 gap-4"><Field label="Name (only for you)"><input className={field} value={edit.title || ''} onChange={e => setEdit({ ...edit, title: e.target.value })} /></Field><Field label="Subject"><select className={field} value={edit.topic || ''} onChange={e => setEdit({ ...edit, topic: e.target.value })}><option value="">Find it for me</option>{Object.entries(data.topics).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field></div>
        <Field label="Message"><textarea rows={8} className={field} value={edit.body || ''} onChange={e => setEdit({ ...edit, body: e.target.value })} /></Field>
        <Field label="Link (optional)"><input type="url" placeholder="https://" className={field} value={edit.link || ''} onChange={e => setEdit({ ...edit, link: e.target.value })} /></Field>
        <SourcesField value={edit.sources || []} onChange={sources => setEdit({ ...edit, sources })} />
        <div className="flex flex-wrap justify-between gap-2">{edit.id ? <Btn outline color={RED} onClick={() => { if (window.confirm('Delete this message?')) act('del', async () => { await social('DELETE', `/library/${edit.id}`); setEdit(null); await load(); return 'Deleted.'; }); }}>Delete</Btn> : <span />}<Btn busy={busy === 'save'} onClick={() => act('save', async () => { await social(edit.id ? 'PUT' : 'POST', edit.id ? `/library/${edit.id}` : '/library', edit); setEdit(null); await load(); return 'Saved.'; })}>Save</Btn></div>
      </div></Dialog>}
      {file && <Dialog title="Add many messages" onClose={() => setFile(false)}><div className="space-y-3 text-sm text-gray-800">{shown}<p>Save your list in Excel or Google Sheets as a CSV file. The first line names the columns: <strong>title, text, topic, date, link, source, source_url</strong>. A date like 2027-12-25 means: only on that day. Only "text" is needed, but a message without a source stays held.</p><p>Up to 100,000 messages in one file. Repeats and near repeats are left out.</p>
        <a className="underline font-semibold inline-flex items-center gap-1" style={{ color: GREEN }} download="messages-example.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent('title,text,topic,date,link,source,source_url\nMaize harvest,"Write your message here. Use only facts you can prove.",Agriculture and food security,,https://www.bozplans.org/campaign,Name of the source,https://\n')}`}>Download an example<ExternalLink className="w-3 h-3" /></a>
        <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={e => { const x = e.target.files?.[0]; e.target.value = ''; if (x) read(x); }} /><div className="flex justify-end"><Btn busy={busy === 'csv'} onClick={() => input.current?.click()}>Choose the CSV file</Btn></div></div></Dialog>}
    </Card>
  );
}
