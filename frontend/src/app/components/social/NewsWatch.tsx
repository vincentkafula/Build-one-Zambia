import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Plus, RefreshCw } from 'lucide-react';
import { Btn, Card, Dialog, Empty, Field, field, GREEN, Loading, RED, social, useAct, when } from './kit';

interface Story { id: string; title: string; link: string; text: string; source: string; at: string; topic: string; label: string; released?: string; official: boolean; promise: { id: string; quote: string; page: number } | null }
interface Feed { id: string; name: string; url: string; official: boolean; off?: boolean; last?: string; ok?: boolean; message?: string }
interface Status { sources: Feed[]; labels: Record<string, string>; total: number; figures: string | null; figuresError: string | null }
const TONE: Record<string, string> = { official: GREEN, report: '#1d4ed8', allegation: '#b91c1c', complaint: '#b45309', opinion: '#6b7280' };

export function NewsWatch() {
  const [f, setF] = useState({ topic: '', label: '', search: '', page: 1 });
  const [data, setData] = useState<{ total: number; pages: number; items: Story[]; status: Status; topics: Record<string, string> } | null>(null);
  const [edit, setEdit] = useState<Partial<Feed> | null>(null);
  const { act, busy, shown } = useAct();
  const load = useCallback(() => social<NonNullable<typeof data>>('GET', `/news?${new URLSearchParams({ ...f, page: String(f.page) })}`).then(setData).catch(() => {}), [f]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  if (!data) return <Loading />;
  const s = data.status;
  return (
    <div className="space-y-5">
      {shown}
      <Card title="News about Zambia" action={<Btn small outline busy={busy === 'r'} onClick={() => act('r', async () => { await social('POST', '/news/refresh'); await load(); return 'The news was read.'; })}><RefreshCw className="w-4 h-4" />Read now</Btn>}>
        <p className="text-sm text-gray-700 mb-4">The website reads these sources every two hours and sorts the stories by subject. A newspaper report is not a fact we have checked, so it goes out only after you press "Use in a post".</p>
        <div className="flex flex-wrap gap-2 mb-4">
          <input aria-label="Search" placeholder="Search" className={`${field} !w-52`} value={f.search} onChange={e => setF({ ...f, search: e.target.value, page: 1 })} />
          <select aria-label="Subject" className={`${field} !w-auto`} value={f.topic} onChange={e => setF({ ...f, topic: e.target.value, page: 1 })}><option value="">Every subject</option>{Object.entries(data.topics).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select aria-label="Type" className={`${field} !w-auto`} value={f.label} onChange={e => setF({ ...f, label: e.target.value, page: 1 })}><option value="">Every type</option>{Object.entries(s.labels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </div>
        {!data.items.length ? <Empty>No stories yet. Press "Read now".</Empty> : <ul className="divide-y divide-gray-100">{data.items.map(i => (
          <li key={i.id} className="py-3 text-sm text-gray-900 flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1 basis-72"><a href={i.link} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{i.title} <ExternalLink className="w-3 h-3 inline" /></a><p className="text-xs text-gray-600 mt-0.5"><strong style={{ color: TONE[i.label] }}>{s.labels[i.label]}</strong> · {i.source} · {when(i.at)} · {data.topics[i.topic]}</p>{i.promise && <p className="text-xs text-gray-700 mt-1">Perhaps about this promise (page {i.promise.page}): "{i.promise.quote}"</p>}</div>
            {i.released ? <span className="text-xs font-semibold" style={{ color: GREEN }}>In the library</span> : <Btn small outline busy={busy === i.id} onClick={() => { if (window.confirm(`Have you read the story at ${i.source}? It will be posted as "Reported by ${i.source}" with its link.`)) act(i.id, async () => { await social('POST', `/news/${i.id}/release`); await load(); return 'It is in the content library and goes out soon.'; }); }}>Use in a post</Btn>}
          </li>))}</ul>}
        {data.pages > 1 && <div className="flex items-center justify-between mt-4 text-sm text-gray-800"><Btn small outline disabled={f.page < 2} onClick={() => setF({ ...f, page: f.page - 1 })}>Back</Btn>Page {f.page} of {data.pages}<Btn small outline disabled={f.page >= data.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</Btn></div>}
      </Card>
      <Card title="Sources" action={<Btn small outline onClick={() => setEdit({})}><Plus className="w-4 h-4" />Add a source</Btn>}>
        <ul className="divide-y divide-gray-100">{s.sources.map(x => <li key={x.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-900"><span className="min-w-0"><strong>{x.name}</strong>{x.official && <span className="text-xs font-semibold" style={{ color: GREEN }}> Official, may go out directly</span>}{x.off && <span className="text-xs text-gray-600"> Switched off</span>}<span className="block text-xs break-all" style={{ color: x.ok === false ? RED : '#4b5563' }}>{x.last ? `${when(x.last)}: ${x.message}` : 'Not read yet'}</span></span><Btn small outline onClick={() => setEdit(x)}>Change</Btn></li>)}
          <li className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-900"><span><strong>World Bank figures</strong><span className="text-xs font-semibold" style={{ color: GREEN }}> Official, may go out directly</span><span className="block text-xs text-gray-600">{s.figures ? `Read ${when(s.figures)}${s.figuresError ? `. Some could not be read: ${s.figuresError}` : ''}` : 'Not read yet'}. Growth, prices, electricity, water, health, schools and more, once a week.</span></span><Btn small outline busy={busy === 'wb'} onClick={() => act('wb', async () => { const r = await social<{ changed: number }>('POST', '/news/figures'); await load(); return `${r.changed} figures are new or changed.`; })}>Read now</Btn></li></ul>
        <p className="text-xs text-gray-700 mt-3">ZamStats, the Bank of Zambia, Parliament and the Auditor General offer no news feed we could find. Read their reports yourself and add what matters as a message or in the promise tracker, with the link.</p>
      </Card>
      {edit && <Dialog title={edit.id ? 'Change the source' : 'Add a source'} onClose={() => setEdit(null)}><div className="space-y-4">{shown}
        <Field label="Name"><input className={field} value={edit.name || ''} onChange={e => setEdit({ ...edit, name: e.target.value })} /></Field><Field label="Address of the news feed (RSS)" hint="Often the website address with /feed at the end."><input type="url" placeholder="https://" className={field} value={edit.url || ''} onChange={e => setEdit({ ...edit, url: e.target.value })} /></Field>
        <label className="flex items-start gap-2 text-sm text-gray-900"><input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0" checked={!!edit.official} onChange={e => setEdit({ ...edit, official: e.target.checked })} /><span><strong>Official source</strong><span className="block text-xs text-gray-700">Its news goes out without anyone reading it. Only for ministries, agencies and the like, never for newspapers.</span></span></label>
        <label className="flex items-center gap-2 text-sm text-gray-900"><input type="checkbox" className="w-4 h-4" checked={!!edit.off} onChange={e => setEdit({ ...edit, off: e.target.checked })} />Switch this source off</label>
        <div className="flex justify-between">{edit.id ? <Btn outline color={RED} onClick={() => { if (window.confirm('Remove this source?')) act('rm', async () => { await social('DELETE', `/news/sources/${edit.id}`); setEdit(null); await load(); }); }}>Remove</Btn> : <span />}<Btn busy={busy === 'src'} onClick={() => act('src', async () => { await social('POST', '/news/sources', edit); setEdit(null); await load(); return 'Saved.'; })}>Save</Btn></div></div></Dialog>}
    </div>
  );
}
