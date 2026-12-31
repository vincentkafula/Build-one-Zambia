import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search, Sparkles } from 'lucide-react';
import { AutoPosting } from './AutoPosting';
import { ContentLibrary } from './ContentLibrary';
import { NewsWatch } from './NewsWatch';
import { PromiseTracker } from './PromiseTracker';
import { MediaLibrary } from './MediaLibrary';
import { Badge, FactPicker, PostEditor } from './PostEditor';
import { api, Btn, Card, Dialog, Empty, Field, field, GREEN, Loading, Notice, OSWALD, RED, social, useAct, when, type Account, type Fact, type Media, type Overview, type Platform, type Post } from './kit';

const DesignStudio = lazy(() => import('./DesignStudio').then(m => ({ default: m.DesignStudio })));
const VideoMaker = lazy(() => import('./VideoMaker').then(m => ({ default: m.VideoMaker })));

const TABS = [['home', 'Overview'], ['posts', 'Posts'], ['calendar', 'Calendar'], ['auto', 'Automatic posting'], ['library', 'Content library'], ['promises', 'Promise tracker'], ['news', 'News watch'], ['design', 'Design studio'], ['video', 'Short videos'], ['media', 'Pictures and videos'], ['facts', 'Approved information'], ['accounts', 'Accounts and setup']] as const;
type Tab = (typeof TABS)[number][0];

export function SocialCentre() {
  const [tab, setTab] = useState<Tab>('home');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [open, setOpen] = useState<{ id: string | null; start?: Partial<Post> } | null>(null);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(() => social<Overview>('GET', '/overview').then(setOverview).catch(e => setError(e.message)), []);
  useEffect(() => { load(); }, [load, tab, open]);
  if (!overview) return error ? <Notice>{error}</Notice> : <Loading />;
  const go = (t: Tab, status = '') => { setOpen(null); setFilter(status); setTab(t); };
  const useFile = (m: Media) => { setTab('posts'); setOpen({ id: null, start: { mediaIds: [m.id], media: [m], title: m.name } }); };
  return (
    <div style={{ fontFamily: 'Open Sans, sans-serif' }}>
      <h2 className="text-2xl font-bold text-gray-900" style={OSWALD}>Social Media</h2>
      <p className="text-sm text-gray-600 mt-1 mb-5">Write, design and publish the party's posts from one place.</p>
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1" role="tablist">
        {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)} className="px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap" style={tab === k ? { backgroundColor: GREEN, color: '#fff' } : { backgroundColor: '#fff', color: GREEN, border: '1px solid #cfe5d8' }}>{l}</button>)}
      </div>
      <Suspense fallback={<Loading />}>
        {open ? <PostEditor key={open.id || 'new'} {...open} overview={overview} onBack={() => setOpen(null)} onOpen={id => setOpen({ id })} />
          : tab === 'home' ? <Home overview={overview} go={go} />
          : tab === 'posts' ? <Posts key={filter} overview={overview} first={filter} open={(id, start) => setOpen({ id, start })} />
          : tab === 'calendar' ? <Calendar overview={overview} open={id => setOpen({ id })} />
          : tab === 'auto' ? <AutoPosting overview={overview} />
          : tab === 'library' ? <ContentLibrary />
          : tab === 'promises' ? <PromiseTracker />
          : tab === 'news' ? <NewsWatch />
          : tab === 'design' ? <DesignStudio onUse={useFile} />
          : tab === 'video' ? <VideoMaker onUse={useFile} />
          : tab === 'media' ? <Card title="Pictures and videos"><MediaLibrary /></Card>
          : tab === 'facts' ? <Facts overview={overview} />
          : <Accounts overview={overview} reload={load} />}
      </Suspense>
    </div>
  );
}

function Home({ overview: o, go }: { overview: Overview; go: (t: Tab, status?: string) => void }) {
  const c = o.counts, broken = o.accounts.filter(a => a.problem);
  const tiles: [string, number, Tab, string][] = [['Drafts', (c.draft || 0) + (c.rejected || 0), 'posts', 'draft,rejected'], ...(o.settings.approval === 'none' ? [] : [['Waiting for approval', c.review || 0, 'posts', 'review'], ['Approved, not planned', c.approved || 0, 'posts', 'approved']] as [string, number, Tab, string][]), ['Planned', c.scheduled || 0, 'posts', 'scheduled'], ['Published', c.published || 0, 'posts', 'published'], ['Needs attention', (c.problem || 0) + (c.publishing || 0), 'posts', 'problem,publishing']];
  const steps: [boolean, string, Tab][] = [[o.accounts.some(a => a.platform === 'facebook'), 'Connect the Facebook Page', 'accounts'], [o.accounts.some(a => a.platform === 'facebook' && a.selected), 'Choose which Page posts go to', 'accounts'], [o.auto, 'Turn on automatic posting', 'auto'], [o.setup.ai, 'Connect the writing assistant (not needed, costs money)', 'accounts']];
  return (
    <div className="space-y-5">
      {broken.map(a => <Notice key={a.id}>{a.name}: {a.problem}</Notice>)}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {tiles.map(([l, n, t, s]) => <button key={l} type="button" onClick={() => go(t, s)} className="bg-white rounded-xl p-4 border text-left" style={{ borderColor: '#cfe5d8' }}><span className="block text-3xl font-bold" style={{ ...OSWALD, color: l === 'Needs attention' && n ? RED : GREEN }}>{n}</span><span className="text-sm text-gray-700">{l}</span></button>)}
      </div>
      {steps.some(([done]) => !done) && <Card title="Getting started"><ul className="space-y-2">{steps.map(([done, l, t]) => <li key={l} className="flex items-center justify-between gap-3 text-sm text-gray-900"><span className={done ? 'text-gray-500' : ''}>{l}</span>{done ? <span className="font-semibold" style={{ color: GREEN }}>Done</span> : <Btn small outline onClick={() => go(t)}>Open</Btn>}</li>)}</ul></Card>}
    </div>
  );
}

function Posts({ overview: o, first, open }: { overview: Overview; first: string; open: (id: string | null, start?: Partial<Post>) => void }) {
  const [f, setF] = useState({ status: first, category: '', platform: '', language: '', search: '', page: 1 });
  const [data, setData] = useState<{ total: number; pages: number; posts: Post[] } | null>(null);
  const [dialog, setDialog] = useState<'' | 'write' | 'product'>('');
  const load = useCallback(() => social<{ total: number; pages: number; posts: Post[] }>('GET', `/posts?${new URLSearchParams(Object.entries(f).map(([k, v]) => [k, String(v)]))}`).then(setData).catch(() => setData({ total: 0, pages: 0, posts: [] })), [f]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const pickOf = (k: 'status' | 'category' | 'platform' | 'language', label: string, list: [string, string][]) => <select aria-label={label} className={`${field} !w-auto`} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value, page: 1 })}><option value="">{label}</option>{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2"><Btn onClick={() => open(null)}><Plus className="w-4 h-4" />New post</Btn><Btn color={RED} onClick={() => setDialog('write')}><Sparkles className="w-4 h-4" />Write drafts for me</Btn><Btn outline onClick={() => setDialog('product')}>Advertise a shop product</Btn></div>
      <div className="flex flex-wrap gap-2">
        <span className="relative flex-1 min-w-[180px]"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" /><input aria-label="Search posts" className={`${field} !pl-9`} placeholder="Search posts" value={f.search} onChange={e => setF({ ...f, search: e.target.value, page: 1 })} /></span>
        {pickOf('status', 'All posts', [['draft,rejected', 'Drafts'], ['review', 'Waiting for approval'], ['approved', 'Approved'], ['scheduled', 'Planned'], ['problem,publishing', 'Needs attention'], ['published', 'Published'], ['archived', 'Archive']])}
        {pickOf('category', 'Every kind', Object.entries(o.categories))}
        {pickOf('platform', 'Every platform', Object.entries(o.platforms).map(([k, v]) => [k, v.label]))}
        {pickOf('language', 'Every language', Object.entries(o.languages))}
      </div>
      {!data ? <Loading /> : !data.posts.length ? <Card><Empty>No posts here yet.</Empty></Card> : (
        <ul className="space-y-2">
          {data.posts.map(p => (
            <li key={p.id}><button type="button" onClick={() => open(p.id)} className="w-full text-left bg-white rounded-xl border p-3 flex gap-3 items-center" style={{ borderColor: '#cfe5d8' }}>
              {p.cover ? (p.cover.mime.startsWith('video/') ? <span className="w-14 h-14 rounded-lg bg-gray-100 grid place-items-center text-[11px] font-semibold text-gray-600 shrink-0">VIDEO</span> : <img src={p.cover.url.replace(/^https?:\/\/[^/]+/, '')} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" onError={e => { const i = e.currentTarget; if (i.src !== p.cover!.url) i.src = p.cover!.url; }} />) : <span className="w-14 h-14 rounded-lg shrink-0" style={{ backgroundColor: '#dcefe3' }} />}
              <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><strong className="text-sm text-gray-900 break-words">{p.title}</strong><Badge status={p.status} />{p.byAi && <span className="text-[11px] font-semibold text-gray-600">Assistant</span>}</span><span className="block text-xs text-gray-700 truncate mt-0.5">{p.texts[p.platforms[0]] || 'No text yet'}</span><span className="block text-xs text-gray-600 mt-0.5">{p.platforms.map(x => o.platforms[x].label).join(', ')} · {when(p.publishedAt || p.scheduledAt || p.updatedAt)}</span></span>
            </button></li>
          ))}
        </ul>
      )}
      {data && data.pages > 1 && <div className="flex items-center justify-center gap-3 text-sm text-gray-700"><Btn small outline disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Newer</Btn>Page {f.page} of {data.pages}<Btn small outline disabled={f.page >= data.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Older</Btn></div>}
      {dialog === 'write' && <Write overview={o} onClose={() => setDialog('')} onDone={() => { setDialog(''); setF({ ...f, status: 'draft,rejected', page: 1 }); load(); }} />}
      {dialog === 'product' && <ProductPicker onClose={() => setDialog('')} onDone={id => open(id)} />}
    </div>
  );
}

function Write({ overview: o, onClose, onDone }: { overview: Overview; onClose: () => void; onDone: () => void }) {
  const [m, setM] = useState({ topic: '', category: 'policy', count: 3, notes: '', platforms: ['facebook', 'instagram', 'threads'] as Platform[], factIds: [] as string[] });
  const { act, busy, shown } = useAct();
  return (
    <Dialog wide title="Write drafts for me" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-gray-700">The assistant uses only information you approved. Every text becomes a draft. Used today: {o.ai.used} of {o.ai.limit}.</p>
        {!o.setup.ai && <Notice>The writing assistant is not connected yet. See Accounts and setup.</Notice>}
        <Field label="Topic"><input className={field} value={m.topic} onChange={e => setM({ ...m, topic: e.target.value })} placeholder="How cooperatives will get tractors" /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Kind"><select className={field} value={m.category} onChange={e => setM({ ...m, category: e.target.value })}>{Object.entries(o.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="How many drafts (up to 10)"><input type="number" min={1} max={10} className={field} value={m.count} onChange={e => setM({ ...m, count: Number(e.target.value) })} /></Field>
        </div>
        <div className="flex flex-wrap gap-3">{(Object.keys(o.platforms) as Platform[]).map(p => <label key={p} className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" className="w-4 h-4" style={{ accentColor: GREEN }} checked={m.platforms.includes(p)} onChange={e => setM({ ...m, platforms: e.target.checked ? [...m.platforms, p] : m.platforms.filter(x => x !== p) })} />{o.platforms[p].label}</label>)}</div>
        <Field label="Wishes (optional)"><input className={field} value={m.notes} onChange={e => setM({ ...m, notes: e.target.value })} placeholder="Short, for young farmers" /></Field>
        <details><summary className="text-sm font-semibold cursor-pointer" style={{ color: GREEN }}>Choose the information myself ({m.factIds.length} chosen)</summary><div className="mt-3"><FactPicker picked={m.factIds} onPick={f => setM({ ...m, factIds: m.factIds.includes(f.id) ? m.factIds.filter(x => x !== f.id) : [...m.factIds, f.id] })} /></div></details>
        {shown}
        <div className="flex justify-end"><Btn color={RED} busy={busy === 'w'} disabled={!o.setup.ai || !m.topic.trim() || !m.platforms.length} onClick={() => act('w', async () => { await social('POST', '/posts/generate', m); onDone(); })}>{busy ? 'Writing, this can take a minute' : 'Write the drafts'}</Btn></div>
      </div>
    </Dialog>
  );
}

function ProductPicker({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const [list, setList] = useState<{ name: string; slug: string; price: number; stock: number | null }[] | null>(null);
  const { act, busy, shown } = useAct();
  useEffect(() => { api<{ products: NonNullable<typeof list> }>('GET', '/shop/stock/admin').then(r => setList(r.products)).catch(() => setList([])); }, []);
  return <Dialog title="Advertise a shop product" onClose={onClose}><p className="text-sm text-gray-700 mb-3">The draft gets today's price and a link to the product. Then add a real photo of it.</p>{shown}{!list ? <Loading /> : <ul className="max-h-[55vh] overflow-y-auto divide-y divide-gray-100">{list.map(p => <li key={p.slug} className="flex items-center justify-between gap-3 py-2"><span className="text-sm text-gray-900">{p.name}<span className="block text-xs text-gray-600">K{p.price}{p.stock !== null && `, ${p.stock} in stock`}</span></span><Btn small outline busy={busy === p.slug} disabled={p.stock === 0} onClick={() => act(p.slug, async () => { const r = await social<{ post: Post }>('POST', '/posts/product', { slug: p.slug }); onDone(r.post.id); })}>{p.stock === 0 ? 'Sold out' : 'Choose'}</Btn></li>)}</ul>}</Dialog>;
}

function Calendar({ overview: o, open }: { overview: Overview; open: (id: string) => void }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [posts, setPosts] = useState<Post[]>([]);
  const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  useEffect(() => { social<{ posts: Post[] }>('GET', `/posts?status=scheduled,publishing,published,problem&from=${month.toISOString()}&to=${new Date(month.getFullYear(), month.getMonth() + 1, 1).toISOString()}`).then(r => setPosts(r.posts)).catch(() => {}); }, [month]);
  const dayOf = (p: Post) => new Date(p.publishedAt || p.scheduledAt || 0);
  const lead = (month.getDay() + 6) % 7, days = new Date(next.getTime() - 1).getDate(), today = new Date().toDateString();
  const item = (p: Post) => <button key={p.id} type="button" onClick={() => open(p.id)} title={p.title} className="block w-full text-left text-xs rounded px-1.5 py-1 mb-1 truncate text-white" style={{ backgroundColor: p.status === 'problem' ? RED : p.status === 'published' ? GREEN : '#6d28d9' }}>{dayOf(p).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} {p.title}</button>;
  return (
    <Card title={month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} action={<span className="flex gap-2"><Btn small outline aria-label="Month before" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="w-4 h-4" /></Btn><Btn small outline aria-label="Next month" onClick={() => setMonth(next)}><ChevronRight className="w-4 h-4" /></Btn></span>}>
      <p className="text-xs text-gray-600 mb-3">Purple is planned, green is published, red needs attention. Times are on your device's clock.</p>
      <div className="hidden md:grid grid-cols-7 gap-px rounded-lg overflow-hidden" style={{ backgroundColor: '#cfe5d8' }}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="text-xs font-semibold text-center py-2 bg-white text-gray-700">{d}</div>)}
        {Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => { const n = i - lead + 1, inside = n > 0 && n <= days, date = new Date(month.getFullYear(), month.getMonth(), n); return <div key={i} className="min-h-[96px] p-1.5 min-w-0" style={{ backgroundColor: inside ? '#fff' : '#f3f8f5' }}>{inside && <><span className="text-xs font-semibold" style={date.toDateString() === today ? { color: '#fff', backgroundColor: RED, borderRadius: 99, padding: '1px 6px' } : { color: '#374151' }}>{n}</span><div className="mt-1">{posts.filter(p => dayOf(p).getDate() === n).sort((a, b) => +dayOf(a) - +dayOf(b)).map(item)}</div></>}</div>; })}
      </div>
      <div className="md:hidden">{[...posts].sort((a, b) => +dayOf(a) - +dayOf(b)).map(p => <div key={p.id}><p className="text-xs font-semibold text-gray-700 mt-2 mb-1">{dayOf(p).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</p>{item(p)}</div>)}</div>
      {!posts.length && <Empty>Nothing in this month.</Empty>}
      <span className="sr-only">{Object.values(o.platforms).length} platforms</span>
    </Card>
  );
}

function Facts({ overview: o }: { overview: Overview }) {
  const [list, setList] = useState<Fact[] | null>(null);
  const [status, setStatus] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [edit, setEdit] = useState<Partial<Fact> | null>(null);
  const { act, busy, shown } = useAct();
  const load = useCallback(() => social<{ facts: Fact[] }>('GET', `/facts?status=${status}`).then(r => { setList(r.facts); setPicked([]); }).catch(() => setList([])), [status]);
  useEffect(() => { load(); }, [load]);
  const approve = (ids: string[]) => act('ok', async () => { const r = await social<{ approved: number }>('POST', '/facts/approve', { ids }); await load(); return `${r.approved} approved.`; });
  return (
    <Card title="Approved information" action={<span className="flex flex-wrap gap-2"><Btn small outline busy={busy === 'imp'} onClick={() => act('imp', async () => { const r = await social<{ added: number }>('POST', '/facts/import'); await load(); return r.added ? `${r.added} texts copied from the website. Read them and approve what is right.` : 'Everything on the website is already here.'; })}>Copy from our website</Btn><Btn small onClick={() => setEdit({ category: 'policy' })}><Plus className="w-4 h-4" />Add</Btn></span>}>
      <p className="text-sm text-gray-700 mb-4">The writing assistant and the assistant on the website may use only what is approved here. Prices, stock, events and contact details are read live from the website. For a party document, paste the text you want to use.</p>
      {shown}
      <div className="flex flex-wrap items-center gap-2 mb-3"><select aria-label="Show" className={`${field} !w-auto`} value={status} onChange={e => setStatus(e.target.value)}><option value="">All</option><option value="waiting">Waiting for approval</option><option value="approved">Approved</option></select>{!!picked.length && <Btn small busy={busy === 'ok'} onClick={() => approve(picked)}>Approve {picked.length}</Btn>}</div>
      {!list ? <Loading /> : !list.length ? <Empty>Nothing here yet. Start with "Copy from our website".</Empty> : (
        <ul className="divide-y divide-gray-100">{list.map(f => (
          <li key={f.id} className="py-3 flex gap-3 items-start">
            {f.status === 'waiting' ? <input type="checkbox" aria-label={`Choose ${f.title}`} className="mt-1 w-4 h-4 shrink-0" style={{ accentColor: GREEN }} checked={picked.includes(f.id)} onChange={e => setPicked(e.target.checked ? [...picked, f.id] : picked.filter(x => x !== f.id))} /> : <span className="w-4 shrink-0" />}
            <details className="min-w-0 flex-1"><summary className="cursor-pointer text-sm text-gray-900"><strong>{f.title}</strong> <span className="text-xs font-semibold" style={{ color: f.status === 'approved' ? GREEN : '#b45309' }}>{f.status === 'approved' ? `Approved by ${f.approvedBy}` : 'Waiting'}</span><span className="block text-xs text-gray-600 ml-4">{o.categories[f.category || 'policy']} · {f.source}</span></summary><p className="text-sm text-gray-800 whitespace-pre-line mt-2">{f.text}</p><span className="flex flex-wrap gap-2 mt-3">{f.status === 'waiting' && <Btn small onClick={() => approve([f.id])}>Approve</Btn>}<Btn small outline onClick={() => setEdit(f)}>Change</Btn><Btn small outline color={RED} onClick={() => { if (window.confirm(`Delete "${f.title}"?`)) act('d', async () => { await social('DELETE', `/facts/${f.id}`); await load(); return 'Deleted.'; }); }}>Delete</Btn></span></details>
          </li>
        ))}</ul>
      )}
      {edit && <Dialog wide title={edit.id ? 'Change information' : 'Add information'} onClose={() => setEdit(null)}><div className="space-y-4"><Field label="Title"><input className={field} value={edit.title || ''} onChange={e => setEdit({ ...edit, title: e.target.value })} /></Field><Field label="Kind"><select className={field} value={edit.category} onChange={e => setEdit({ ...edit, category: e.target.value })}>{Object.entries(o.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field><Field label="Information" hint="Write only what is true and official."><textarea rows={10} className={field} value={edit.text || ''} onChange={e => setEdit({ ...edit, text: e.target.value })} /></Field><Field label="Where it comes from (web address, optional)"><input className={field} placeholder="https://" value={edit.url || ''} onChange={e => setEdit({ ...edit, url: e.target.value })} /></Field>{shown}<div className="flex justify-end"><Btn busy={busy === 's'} onClick={() => act('s', async () => { await social(edit.id ? 'PUT' : 'POST', edit.id ? `/facts/${edit.id}` : '/facts', edit); setEdit(null); await load(); return 'Saved. It counts after approval.'; })}>Save</Btn></div></div></Dialog>}
    </Card>
  );
}

function Accounts({ overview: o, reload }: { overview: Overview; reload: () => void }) {
  const { act, busy, shown } = useAct();
  const connect = (p: 'meta' | 'threads') => act(p, async () => { const r = await social<{ url: string }>('POST', `/connect/${p}`); window.location.href = r.url; });
  const row = (a: Account) => (
    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm text-gray-900">
      <span><strong>{o.platforms[a.platform].label}</strong> {a.name}<span className="block text-xs" style={{ color: a.problem ? RED : '#4b5563' }}>{a.problem || `Connected ${when(a.connectedAt)}`}</span></span>
      <span className="flex gap-2">{a.selected ? <span className="text-xs font-semibold self-center" style={{ color: GREEN }}>Used for posts</span> : <Btn small outline onClick={() => act('sel', async () => { await social('POST', '/accounts/select', { id: a.id }); reload(); return `${a.name} is now used.`; })}>Use this one</Btn>}<Btn small outline color={RED} onClick={() => { if (window.confirm(`Disconnect ${a.name}? Planned posts for it will not go out.`)) act('dis', async () => { await social('POST', '/accounts/disconnect', { id: a.id }); reload(); return 'Disconnected.'; }); }}>Disconnect</Btn></span>
    </li>
  );
  const state = (ok: boolean, name: string, missing: string) => <li className="flex items-start justify-between gap-3 py-2.5 text-sm text-gray-900"><span><strong>{name}</strong>{!ok && <span className="block text-xs text-gray-700">{missing}</span>}</span><span className="text-xs font-semibold whitespace-nowrap" style={{ color: ok ? GREEN : '#b45309' }}>{ok ? 'Ready' : 'Not set up'}</span></li>;
  return (
    <div className="space-y-5">
      {shown}
      <Card title="Connected accounts">
        {o.accounts.length ? <ul className="divide-y divide-gray-100">{o.accounts.map(row)}</ul> : <Empty>No account is connected yet.</Empty>}
        <div className="flex flex-wrap gap-2 mt-4"><Btn busy={busy === 'meta'} disabled={!o.setup.meta || !o.setup.vault} onClick={() => connect('meta')}>Connect Facebook and Instagram</Btn><Btn busy={busy === 'threads'} disabled={!o.setup.threads || !o.setup.vault} onClick={() => connect('threads')}>Connect Threads</Btn></div>
      </Card>
      <Card title="What still has to be set up">
        <ul className="divide-y divide-gray-100">
          {state(o.setup.vault, 'Safe storage for account access', 'Add SECRETS_KEY (a long random text) to the Backend service in Railway.')}
          {state(o.setup.meta, 'Facebook and Instagram', `Make an app at developers.facebook.com, add META_APP_ID and META_APP_SECRET in Railway, and enter this return address in the app: ${o.setup.metaCallback}. Connect with a Facebook account that is an administrator of the app and of the Page, and switch the app to Live, or only you will see the posts.`)}
          {state(o.setup.threads, 'Threads', `Make a Threads app at developers.facebook.com, add THREADS_APP_ID and THREADS_APP_SECRET, and enter this return address: ${o.setup.threadsCallback}`)}
          {state(o.setup.ai, 'Writing assistant', 'Make a key at console.anthropic.com and add it as ANTHROPIC_API_KEY. It costs money for each text.')}
        </ul>
        <div className="mt-4 p-4 rounded-lg text-sm" style={{ backgroundColor: '#fff7ed', color: '#7c2d12' }}><p><strong>WhatsApp:</strong> its rules do not let political parties use the WhatsApp Business Platform, so it cannot be connected. The assistant on your website does the same work: see Website Messages.</p><p className="mt-2"><strong>TikTok:</strong> it does not accept posting tools made for a team's own accounts. Posts are prepared here and you post them in the TikTok app.</p>{o.later && ['x', 'youtube'].map(k => <p key={k} className="mt-2"><strong>{o.later[k].label}:</strong> {o.later[k].why}</p>)}</div>
      </Card>
      <Card title="Who must approve a post?">
        <div className="space-y-2">{([['none', 'No approval', 'You can publish your own posts at once. Needed for automatic posting.'], ['one', 'One approval', 'Every post is read and approved before it goes out.'], ['two', 'A second person', 'The one who wrote a post cannot approve it. For two or more administrators.']] as const).map(([k, l, t]) => <label key={k} className="flex items-start gap-2 text-sm text-gray-900"><input type="radio" name="approval" className="mt-0.5 w-4 h-4 shrink-0" style={{ accentColor: GREEN }} checked={o.settings.approval === k} onChange={() => act('set', async () => { await social('PUT', '/settings', { approval: k }); reload(); return 'Saved.'; })} /><span><strong>{l}</strong><span className="block text-xs text-gray-700">{t}</span></span></label>)}</div>
      </Card>
    </div>
  );
}
