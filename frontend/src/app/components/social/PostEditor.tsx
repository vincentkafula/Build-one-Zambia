import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Copy, ExternalLink, Image as ImageIcon, Languages, Send, Trash2, X } from 'lucide-react';
import { MediaLibrary } from './MediaLibrary';
import { Btn, Card, Dialog, Field, field, GREEN, Loading, mediaSrc, Notice, OSWALD, RED, social, Thumb, useAct, when, type Fact, type Media, type Overview, type Platform, type Post } from './kit';

export const STATUS: Record<Post['status'], [string, string]> = {
  draft: ['Draft', '#4b5563'], review: ['Waiting for approval', '#b45309'], approved: ['Approved', '#0f766e'], scheduled: ['Planned', '#6d28d9'], publishing: ['Being published', '#1d4ed8'],
  published: ['Published', GREEN], problem: ['Needs attention', RED], rejected: ['Sent back', '#9a3412'], archived: ['Archive', '#6b7280'],
};
export const Badge = ({ status }: { status: Post['status'] }) => <span className="text-xs font-bold px-2 py-0.5 rounded-full text-white whitespace-nowrap" style={{ backgroundColor: STATUS[status][1] }}>{STATUS[status][0]}</span>;
export const NEW: Partial<Post> = { title: '', category: 'policy', platforms: ['facebook', 'instagram', 'threads'], texts: { facebook: '', instagram: '', threads: '', tiktok: '' }, mediaIds: [], link: '', format: 'feed', language: 'en', factIds: [], media: [], facts: [] };
type Edit = Pick<Post, 'title' | 'category' | 'platforms' | 'texts' | 'mediaIds' | 'link' | 'format' | 'language' | 'factIds'>;
const pick = (p: Partial<Post>) => ({ title: p.title, category: p.category, platforms: p.platforms, texts: p.texts, mediaIds: p.mediaIds, link: p.link, format: p.format, language: p.language, factIds: p.factIds }) as Edit;
const ALL: Platform[] = ['facebook', 'instagram', 'threads', 'tiktok'];

export function PostEditor({ id, overview, onBack, onOpen, start }: { id: string | null; overview: Overview; onBack: () => void; onOpen: (id: string) => void; start?: Partial<Post> }) {
  const [post, setPost] = useState<Post | null>(null);
  const [m, setM] = useState<Edit>(pick({ ...NEW, ...start }));
  const [files, setFiles] = useState<Media[]>(start?.media || []);
  const [facts, setFacts] = useState<Fact[]>([]);
  const [same, setSame] = useState(true);
  const [show, setShow] = useState<Platform>('facebook');
  const [dialog, setDialog] = useState<'' | 'media' | 'facts' | 'approve' | 'plan' | 'translate'>('');
  const [dirty, setDirty] = useState(false);
  const [form, setForm] = useState({ note: '', checked: false, spoken: false, at: '', lang: 'bem' });
  const { act, busy, shown, setNotice } = useAct();

  const take = useCallback((p: Post) => { setPost(p); setM(pick(p)); setFiles(p.media || []); setFacts(p.facts || []); setDirty(false); const t = p.platforms.map(x => p.texts[x]); setSame(t.every(x => x === t[0])); setShow(s => (p.platforms.includes(s) ? s : p.platforms[0] || 'facebook')); }, []);
  useEffect(() => { if (id) social<{ post: Post }>('GET', `/posts/${id}`).then(r => take(r.post)).catch(e => setNotice({ ok: false, text: e.message })); }, [id, take, setNotice]);
  const live = !dirty && (post?.status === 'publishing' || (post?.status === 'scheduled' && Date.parse(post.scheduledAt || '') < Date.now() + 5000));
  useEffect(() => { if (!live || !post) return; const t = setInterval(() => social<{ post: Post }>('GET', `/posts/${post.id}`).then(r => take(r.post)).catch(() => {}), 6000); return () => clearInterval(t); }, [live, post, take]);
  if (id && !post) return <>{shown || <Loading />}</>;

  const status = post?.status || 'draft';
  const locked = ['publishing', 'published', 'problem', 'archived'].includes(status);
  const set = (part: Partial<Edit>) => { setM(x => ({ ...x, ...part })); setDirty(true); };
  const text = (p: Platform, v: string) => set({ texts: same ? { facebook: v, instagram: v, threads: v, tiktok: v } : { ...m.texts, [p]: v } });
  const save = async () => {
    const { post: p } = await social<{ post: Post }>(post ? 'PUT' : 'POST', post ? `/posts/${post.id}` : '/posts', m);
    take(p); if (!post) onOpen(p.id);
    return p;
  };
  const step = (name: string, path: string, body: unknown, done: string) => act(name, async () => { const p = dirty || !post ? await save() : post; const r = await social<{ post: Post }>('POST', `/posts/${p.id}/${path}`, body); take(r.post); setDialog(''); return done; });
  const checks = dirty ? null : post?.checks;
  const cur = same ? m.platforms[0] || 'facebook' : show;
  const rule = overview.platforms[cur];
  const free = overview.settings.approval === 'none' && ['draft', 'rejected', 'review'].includes(status);
  const goOut = (at?: string) => step(at ? 'plan' : 'now', free ? 'release' : 'schedule', at ? { at } : {}, at ? 'It is on the calendar.' : 'Publishing has started.');
  const sure = () => window.confirm([`Publish now on ${m.platforms.map(p => overview.platforms[p].label).join(', ')}?`, ...(dirty ? [] : post?.checks?.look || [])].join('\n\n'));
  const manual = m.platforms.filter(p => !overview.platforms[p].auto);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4"><Btn outline small onClick={() => { if (!dirty || window.confirm('Leave without saving your changes?')) onBack(); }}><ArrowLeft className="w-4 h-4" />Back</Btn><Badge status={status} />{post?.byAi && <span className="text-xs font-semibold text-gray-700">Written by the assistant</span>}{post?.scheduledAt && status === 'scheduled' && <span className="text-sm text-gray-700">{when(post.scheduledAt)}</span>}</div>
      {shown}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <Card title="The post">
            <fieldset disabled={locked} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Name (only for you)"><input className={field} value={m.title} maxLength={120} onChange={e => set({ title: e.target.value })} /></Field>
                <Field label="Kind"><select className={field} value={m.category} onChange={e => set({ category: e.target.value })}>{Object.entries(overview.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              </div>
              <div><p className="text-sm font-semibold text-gray-800 mb-2">Platforms</p>
                <div className="flex flex-wrap gap-2">{ALL.map(p => { const on = m.platforms.includes(p); return <button key={p} type="button" aria-pressed={on} onClick={() => set({ platforms: on ? m.platforms.filter(x => x !== p) : [...m.platforms, p] })} className="px-3.5 py-2 rounded-lg text-sm font-semibold" style={on ? { backgroundColor: GREEN, color: '#fff', border: `1.5px solid ${GREEN}` } : { backgroundColor: '#fff', color: '#374151', border: '1.5px solid #d1d5db' }}>{overview.platforms[p].label}</button>; })}</div>
                {!!manual.length && <p className="text-xs text-gray-600 mt-2">TikTok is posted by hand: we prepare the text and the file, and remind you when it is time. Use a file without the party logo, because TikTok does not allow added logos on shared posts.</p>}
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" className="w-4 h-4" style={{ accentColor: GREEN }} checked={same} onChange={e => { setSame(e.target.checked); if (e.target.checked) { const v = m.texts[show] || ''; set({ texts: { facebook: v, instagram: v, threads: v, tiktok: v } }); } }} />Same text everywhere</label>
              {!same && <div className="flex flex-wrap gap-1.5">{m.platforms.map(p => <button key={p} type="button" onClick={() => setShow(p)} className="px-3 py-1.5 rounded-md text-xs font-semibold" style={show === p ? { backgroundColor: '#dcefe3', color: '#14532d' } : { color: '#4b5563' }}>{overview.platforms[p].label}</button>)}</div>}
              <Field label="Text" hint={`${(m.texts[cur] || '').length} characters. ${same ? m.platforms.map(p => `${overview.platforms[p].label} allows ${overview.platforms[p].max}`).join(', ') : `${rule.label} allows ${rule.max}`}.`}><textarea rows={9} className={field} value={m.texts[cur] || ''} onChange={e => text(cur, e.target.value)} /></Field>
              <Field label="Link (optional)"><input type="url" className={field} placeholder="https://" value={m.link} onChange={e => set({ link: e.target.value })} /></Field>
              <div>
                <p className="text-sm font-semibold text-gray-800 mb-2">Pictures or video</p>
                <div className="flex flex-wrap gap-2">
                  {files.map(f => <span key={f.id} className="relative"><Thumb m={f} className="w-20 h-20 rounded-lg" />{!locked && <button type="button" aria-label={`Remove ${f.name}`} onClick={() => { setFiles(files.filter(x => x.id !== f.id)); set({ mediaIds: m.mediaIds.filter(x => x !== f.id) }); }} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white border border-gray-300 grid place-items-center"><X className="w-3.5 h-3.5" /></button>}</span>)}
                  {!locked && <button type="button" onClick={() => setDialog('media')} className="w-20 h-20 rounded-lg grid place-items-center text-xs font-semibold" style={{ border: `2px dashed ${GREEN}`, color: GREEN }}><span className="grid place-items-center gap-1"><ImageIcon className="w-5 h-5" />Choose</span></button>}
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Shown as"><select className={field} value={m.format} onChange={e => set({ format: e.target.value as Post['format'] })}><option value="feed">Normal post or reel</option><option value="story">Story (24 hours)</option></select></Field>
                <Field label="Language"><select className={field} value={m.language} onChange={e => set({ language: e.target.value })}>{Object.entries(overview.languages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800 mb-1">Approved information behind this post</p>
                <p className="text-xs text-gray-600 mb-2">The numbers in your text are compared with it.</p>
                {facts.map(f => <div key={f.id} className="flex items-start justify-between gap-2 text-sm text-gray-800 py-1"><details className="min-w-0"><summary className="cursor-pointer">{f.title}</summary><p className="text-xs text-gray-700 whitespace-pre-line mt-1">{f.text}</p></details>{!locked && <button type="button" aria-label={`Remove ${f.title}`} onClick={() => { setFacts(facts.filter(x => x.id !== f.id)); set({ factIds: m.factIds.filter(x => x !== f.id) }); }}><X className="w-4 h-4 text-gray-500" /></button>}</div>)}
                {!locked && <Btn outline small onClick={() => setDialog('facts')}>Link information</Btn>}
              </div>
            </fieldset>
          </Card>
        </div>

        <div className="space-y-5 min-w-0">
          <Card title="Next step">
            {checks && !!checks.stop.length && <div className="space-y-2 mb-4">{checks.stop.map(s => <Notice key={s}>{s}</Notice>)}</div>}
            {checks && !!checks.look.length && <ul className="mb-4 space-y-1.5 text-sm p-3 rounded-lg" style={{ backgroundColor: '#fff7ed', color: '#7c2d12' }}>{checks.look.map(s => <li key={s}>{s}</li>)}</ul>}
            {dirty && post && <p className="text-sm text-gray-700 mb-3">You have changes that are not saved.{['approved', 'scheduled'].includes(status) && ' Saving them takes the post back to a draft.'}</p>}
            {post?.targets && status !== 'approved' && (
              <ul className="space-y-3 mb-4">
                {(Object.entries(post.targets) as [Platform, Target_][]).map(([p, t]) => (
                  <li key={p} className="text-sm text-gray-900 border-b border-gray-100 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2"><strong>{overview.platforms[p].label}</strong><span style={{ color: t.status === 'published' ? GREEN : ['failed', 'unsure'].includes(t.status) ? RED : '#4b5563' }}>{{ waiting: 'Waiting', published: 'Published', failed: 'Not published', unsure: 'Please check', byhand: 'Post by hand' }[t.status]}</span></div>
                    {t.error && <p className="text-xs mt-1" style={{ color: '#9a3412' }}>{t.error}</p>}
                    {t.url && <a href={t.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline mt-1" style={{ color: GREEN }}>Open the post<ExternalLink className="w-3 h-3" /></a>}
                    {t.numbers && <p className="text-xs text-gray-700 mt-1">{Object.entries(t.numbers).filter(([, v]) => v != null).map(([k, v]) => `${v} ${k}`).join(' · ') || 'No numbers from the platform yet'}</p>}
                    {['byhand', 'failed', 'unsure'].includes(t.status) && status !== 'scheduled' && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {t.status === 'byhand' && <Btn small outline onClick={() => act('copy', async () => { await navigator.clipboard.writeText([post.texts[p], post.link].filter(Boolean).join('\n\n')); return 'Text copied.'; })}><Copy className="w-3.5 h-3.5" />Copy text</Btn>}
                        {t.status === 'byhand' && files.map(f => <a key={f.id} href={mediaSrc(f)} download={f.name} target="_blank" rel="noreferrer" className="text-xs font-semibold underline self-center" style={{ color: GREEN }}>Download {f.name}</a>)}
                        <Btn small onClick={() => step('mark', 'mark', { platform: p, posted: true, url: window.prompt('Paste the address of the post (optional)') || '' }, 'Marked as posted.')}>I posted it</Btn>
                        {t.status !== 'byhand' && <Btn small outline color={RED} onClick={() => { if (window.confirm('First look at the account. Is the post really not there?')) step('mark', 'mark', { platform: p, posted: false }, 'Trying again.'); }}>Try again</Btn>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              {!locked && (dirty || !post) && <Btn busy={busy === 'save'} onClick={() => act('save', async () => { await save(); return 'Saved.'; })}>Save</Btn>}
              {free && <><Btn color={RED} busy={busy === 'now'} onClick={() => { if (sure()) goOut(); }}><Send className="w-4 h-4" />Publish now</Btn><Btn outline onClick={() => setDialog('plan')}>Plan for later</Btn></>}
              {!free && ['draft', 'rejected'].includes(status) && <Btn color={RED} busy={busy === 'submit'} onClick={() => step('submit', 'submit', {}, 'Sent for approval.')}><Send className="w-4 h-4" />Send for approval</Btn>}
              {!free && status === 'review' && !dirty && <Btn color={RED} onClick={() => { setForm({ ...form, note: '', checked: false, spoken: false }); setNotice(null); setDialog('approve'); }}>Read and decide</Btn>}
              {status === 'approved' && !dirty && <><Btn color={RED} busy={busy === 'now'} onClick={() => { if (sure()) goOut(); }}>Publish now</Btn><Btn outline onClick={() => setDialog('plan')}>Plan for later</Btn></>}
              {status === 'scheduled' && !dirty && <Btn outline onClick={() => step('un', 'unschedule', {}, 'Taken off the calendar.')}>Take off the calendar</Btn>}
              {post && m.language === 'en' && !dirty && <Btn outline onClick={() => setDialog('translate')}><Languages className="w-4 h-4" />Translate</Btn>}
              {post && <Btn outline onClick={() => act('copy2', async () => { const r = await social<{ post: Post }>('POST', '/posts', { ...m, title: `${m.title} (copy)` }); onOpen(r.post.id); return 'Copied to a new draft.'; })}><Copy className="w-4 h-4" />Copy</Btn>}
              {post && ['draft', 'review', 'rejected'].includes(status) && <Btn outline color={RED} onClick={() => { if (window.confirm('Delete this draft?')) act('del', async () => { await social('DELETE', `/posts/${post.id}`); onBack(); }); }}><Trash2 className="w-4 h-4" />Delete</Btn>}
              {['published', 'problem', 'approved'].includes(status) && <Btn outline onClick={() => step('arch', 'archive', {}, 'Moved to the archive.')}>Archive</Btn>}
            </div>
          </Card>

          <Card title="How it will look" action={<div className="flex flex-wrap gap-1">{m.platforms.map(p => <button key={p} type="button" onClick={() => setShow(p)} aria-pressed={show === p} className="px-2.5 py-1 rounded-md text-xs font-semibold" style={show === p ? { backgroundColor: '#dcefe3', color: '#14532d' } : { color: '#4b5563' }}>{overview.platforms[p].label}</button>)}</div>}>
            <Preview platform={show} text={m.texts[show] || ''} link={m.link} files={files} story={m.format === 'story'} name={overview.accounts.find(a => a.platform === show && a.selected)?.name || 'Build One Zambia'} />
          </Card>

          {!!post?.history?.length && <Card title="History"><ol className="space-y-2 text-sm text-gray-800">{[...post.history].reverse().map((h, i) => <li key={i}><span className="text-xs text-gray-600">{when(h.at)} · {h.by}</span><br />{h.what}{h.note && `: ${h.note}`}</li>)}</ol></Card>}
        </div>
      </div>

      {dialog === 'media' && <Dialog wide title="Choose pictures or a video" onClose={() => setDialog('')}><MediaLibrary picked={m.mediaIds} onPick={f => { setFiles(l => (l.some(x => x.id === f.id) ? l.filter(x => x.id !== f.id) : [...l, f])); setM(x => ({ ...x, mediaIds: x.mediaIds.includes(f.id) ? x.mediaIds.filter(i => i !== f.id) : [...x.mediaIds, f.id] })); setDirty(true); }} /><div className="flex justify-end mt-4"><Btn onClick={() => setDialog('')}>Done</Btn></div></Dialog>}
      {dialog === 'facts' && <Dialog wide title="Link approved information" onClose={() => setDialog('')}><FactPicker picked={m.factIds} onPick={f => { const on = m.factIds.includes(f.id); setFacts(on ? facts.filter(x => x.id !== f.id) : [...facts, f]); set({ factIds: on ? m.factIds.filter(x => x !== f.id) : [...m.factIds, f.id] }); }} /></Dialog>}
      {dialog === 'approve' && post && (
        <Dialog title="Approve this post?" onClose={() => setDialog('')}>
          <div className="text-sm text-gray-800 p-3 rounded-lg bg-gray-50 max-h-72 overflow-y-auto space-y-3">{(same ? post.platforms.slice(0, 1) : post.platforms).map(p => <p key={p} className="whitespace-pre-line break-words">{!same && <strong className="block">{overview.platforms[p].label}</strong>}{post.texts[p]}</p>)}{post.link && <p className="break-all">{post.link}</p>}<div className="flex flex-wrap gap-2">{files.map(f => <Thumb key={f.id} m={f} className="w-24 h-24 rounded-lg" />)}</div></div>
          {!!post.checks?.look.length && <ul className="mt-3 space-y-1.5 text-sm p-3 rounded-lg" style={{ backgroundColor: '#fff7ed', color: '#7c2d12' }}>{post.checks.look.map(s => <li key={s}>{s}</li>)}</ul>}
          <label className="flex items-start gap-2 mt-4 text-sm text-gray-800"><input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0" checked={form.checked} onChange={e => setForm({ ...form, checked: e.target.checked })} />I read the whole post on every platform. The facts are true, the pictures are real or clearly illustrations, and we may use them.</label>
          {post.language !== 'en' && <label className="flex items-start gap-2 mt-3 text-sm text-gray-800"><input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0" checked={form.spoken} onChange={e => setForm({ ...form, spoken: e.target.checked })} />Someone who speaks {overview.languages[post.language]} well has read it.</label>}
          <div className="mt-4"><Field label="Note (needed when you send it back)"><input className={field} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></Field></div>
          {shown && <div className="mt-3">{shown}</div>}
          <div className="flex flex-wrap justify-end gap-2 mt-5"><Btn outline color={RED} disabled={!form.note.trim()} onClick={() => step('no', 'decide', { approve: false, note: form.note }, 'Sent back to the writer.')}>Send back</Btn><Btn busy={busy === 'yes'} disabled={!form.checked || (post.language !== 'en' && !form.spoken)} onClick={() => step('yes', 'decide', { approve: true, note: form.note, checked: true, languageChecked: form.spoken }, 'Approved. You can publish it now or plan it.')}>Approve</Btn></div>
        </Dialog>
      )}
      {dialog === 'plan' && <Dialog title="Plan for later" onClose={() => setDialog('')}><Field label="Date and time (on your device's clock)"><input type="datetime-local" className={field} value={form.at} onChange={e => setForm({ ...form, at: e.target.value })} /></Field>{shown && <div className="mt-3">{shown}</div>}<div className="flex justify-end mt-5"><Btn disabled={!form.at} busy={busy === 'plan'} onClick={() => goOut(new Date(form.at).toISOString())}>Plan it</Btn></div></Dialog>}
      {dialog === 'translate' && post && <Dialog title="Translate" onClose={() => setDialog('')}><p className="text-sm text-gray-700 mb-4">You get a new draft in the other language. Automatic translation into Zambian languages can be wrong, so a good speaker must read it before it can be approved.</p><Field label="Language"><select className={field} value={form.lang} onChange={e => setForm({ ...form, lang: e.target.value })}>{Object.entries(overview.languages).filter(([k]) => k !== 'en').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>{shown && <div className="mt-3">{shown}</div>}<div className="flex justify-end mt-5"><Btn busy={busy === 'tr'} disabled={!overview.setup.ai} onClick={() => act('tr', async () => { const r = await social<{ post: Post }>('POST', `/posts/${post.id}/translate`, { language: form.lang }); setDialog(''); onOpen(r.post.id); return 'Translated to a new draft.'; })}>Translate</Btn></div>{!overview.setup.ai && <p className="text-xs text-gray-600 mt-2">The writing assistant is not connected yet. See Accounts and setup.</p>}</Dialog>}
    </div>
  );
}
type Target_ = NonNullable<NonNullable<Post['targets']>[Platform]>;

export function FactPicker({ picked, onPick }: { picked: string[]; onPick: (f: Fact) => void }) {
  const [list, setList] = useState<Fact[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => { social<{ facts: Fact[]; live: Fact[] }>('GET', '/facts?status=approved').then(r => setList([...r.facts, ...r.live])).catch(() => setList([])); }, []);
  if (!list) return <Loading />;
  const rows = list.filter(f => `${f.title} ${f.text}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div><input aria-label="Search information" className={`${field} mb-3`} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
      <ul className="max-h-[55vh] overflow-y-auto divide-y divide-gray-100">{rows.map(f => <li key={f.id}><label className="flex items-start gap-3 py-2.5 cursor-pointer"><input type="checkbox" className="mt-1 w-4 h-4 shrink-0" style={{ accentColor: GREEN }} checked={picked.includes(f.id)} onChange={() => onPick(f)} /><span className="min-w-0"><span className="block text-sm font-semibold text-gray-900">{f.title}</span><span className="block text-xs text-gray-700 line-clamp-2">{f.text}</span></span></label></li>)}</ul>
      {!rows.length && <p className="text-sm text-gray-600 py-6 text-center">Nothing found.</p>}
    </div>
  );
}

function Preview({ platform, text, link, files, story, name }: { platform: Platform; text: string; link: string; files: Media[]; story: boolean; name: string }) {
  const [i, setI] = useState(0);
  const f = files[Math.min(i, files.length - 1)];
  const picture = f && (f.mime.startsWith('video/') ? <video src={mediaSrc(f)} controls playsInline className="w-full h-full object-contain bg-gray-100" /> : <img src={mediaSrc(f)} alt={f.name} className={`w-full h-full ${story || platform === 'tiktok' ? 'object-contain' : 'object-cover'} bg-gray-100`} />);
  const body = <p className="text-sm text-gray-900 whitespace-pre-line break-words px-3 py-2">{text || 'Your text appears here.'}{link && !text.includes(link) && <><br /><br /><span style={{ color: '#1d4ed8' }}>{link}</span></>}</p>;
  const head = <div className="flex items-center gap-2 px-3 py-2.5"><img src="/logo-boz.png" alt="" className="w-9 h-9 rounded-full" /><span className="text-sm font-semibold text-gray-900 truncate">{name}</span></div>;
  const tall = story || platform === 'tiktok';
  return (
    <div className="mx-auto rounded-xl border border-gray-200 overflow-hidden bg-white" style={{ maxWidth: tall ? 280 : 420 }}>
      {head}
      {platform !== 'instagram' && !tall && body}
      {f && <div className={tall ? 'aspect-[9/16]' : platform === 'instagram' ? 'aspect-square' : 'aspect-[4/3]'}>{picture}</div>}
      {files.length > 1 && !story && <div className="flex justify-center gap-1.5 py-2">{files.map((x, n) => <button key={x.id} type="button" aria-label={`Picture ${n + 1}`} onClick={() => setI(n)} className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: n === i ? GREEN : '#d1d5db' }} />)}</div>}
      {(platform === 'instagram' || platform === 'tiktok') && !story && body}
      <p className="px-3 py-2 text-[11px] text-gray-600 border-t border-gray-100" style={OSWALD}>PREVIEW. THE REAL POST CAN LOOK A LITTLE DIFFERENT.</p>
    </div>
  );
}
