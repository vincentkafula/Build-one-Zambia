import { useCallback, useEffect, useState } from 'react';
import { OctagonX, Play, Plus, X } from 'lucide-react';
import { MediaLibrary } from './MediaLibrary';
import { Btn, Card, Dialog, Field, field, GREEN, Loading, Notice, OSWALD, RED, social, Thumb, useAct, when, type Overview, type Platform } from './kit';

interface Settings { on: boolean; source: 'library' | 'ai'; times: string[]; platforms: Platform[]; kinds: string[]; topics: string[]; categories: string[]; pictures: Record<string, string[]>; withPictures: boolean; long: number }
interface Ai { ready: boolean; provider: string | null; month: string; spent: number; texts: number; budget: number }
interface Status {
  longTimes: string[]; longLeft: number;
  settings: Settings; missing: string[]; last: { at: string; ok: boolean; text: string; note?: string } | null; information: number; connected: Platform[]; paused: { at: string; by: string; reason: string } | null;
  library: { total: number; fresh: number; held: number }; daysLeft: number; next: { at: string; title?: string } | null; today: number; published: number; problems: number; accounts: { platform: Platform; name: string; problem?: string | null }[]; kinds: Record<string, string>; topics: Record<string, string>; ai: Ai;
}
interface Videos { on: boolean; times: string[]; running: boolean; left: number; days: number; next: string | null; last: { at: string; ok: boolean; text: string } | null; videos: { slug: string; title: string; seconds: number; url: string; usedAt: string | null; held: boolean }[] }
interface SiteImage { id: string; name: string; topics: string[]; illustration: boolean }
const TWO_HOURS = Array.from({ length: 12 }, (_, i) => `${String(i * 2).padStart(2, '0')}:00`);
const FIVE = ['06:00', '10:00', '13:00', '17:00', '20:00'];
const chip = (on: boolean) => ({ backgroundColor: on ? GREEN : '#fff', color: on ? '#fff' : '#374151', border: `1.5px solid ${on ? GREEN : '#d1d5db'}` });

/** The films with a voice that go out on Facebook, two a day. */
function DailyVideos() {
  const [v, setV] = useState<Videos | null>(null);
  const [times, setTimes] = useState<string[]>([]);
  const { act, busy, shown } = useAct();
  const take = (x: Videos) => { setV(x); setTimes(x.times); };
  useEffect(() => { social<Videos>('GET', '/videos').then(take).catch(() => {}); }, []);
  if (!v) return null;
  const send = (body: object, done: string) => act('videos', async () => { take(await social<Videos>('PUT', '/videos', body)); return done; });
  const held = v.videos.filter(x => x.held).map(x => x.slug);
  return (
    <Card title="Daily videos on Facebook">
      {shown}
      <p className="text-sm text-gray-800 mb-3">{v.on ? v.next ? `Next video: ${when(v.next)}. ` : v.left ? 'Waiting: automatic posting must be on and Facebook must be connected. ' : 'All videos have been posted. ' : 'Videos are switched off. '}{v.left} new videos are left, enough for {v.days} days. Each video goes out once.</p>
      {v.last && !v.last.ok && <div className="mb-3"><Notice>{v.last.text}</Notice></div>}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {times.map((t, i) => <input key={i} type="time" aria-label={`Video time ${i + 1}`} className={`${field} !w-28 !px-2 !py-1.5`} value={t} onChange={e => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} />)}
        <Btn small outline busy={busy === 'videos'} onClick={() => send({ times }, 'Saved.')}>Save times</Btn>
        <Btn small color={v.on ? RED : GREEN} busy={busy === 'videos'} onClick={() => send({ on: !v.on }, v.on ? 'Videos are switched off.' : 'Videos are switched on.')}>{v.on ? 'Turn videos off' : 'Turn videos on'}</Btn>
      </div>
      <ul className="divide-y divide-gray-100">{v.videos.map(x => (
        <li key={x.slug} className="py-2 flex flex-wrap items-center gap-3 text-sm text-gray-900">
          <span className="flex-1 min-w-48"><strong>{x.title}</strong><span className="block text-xs text-gray-700">{Math.floor(x.seconds / 60)} min {x.seconds % 60} s · {x.usedAt ? `Posted or planned for ${when(x.usedAt)}` : x.held ? 'Held back' : 'Waiting'}</span></span>
          <a href={x.url} target="_blank" rel="noreferrer" className="underline" style={{ color: GREEN }}>Watch</a>
          {!x.usedAt && <Btn small outline busy={busy === 'videos'} onClick={() => send({ held: x.held ? held.filter(s => s !== x.slug) : [...held, x.slug] }, x.held ? 'This video will go out.' : 'This video is held back.')}>{x.held ? 'Let it go out' : 'Hold back'}</Btn>}
        </li>))}</ul>
    </Card>
  );
}

/** The control room: what goes out, when, and the emergency stop. */
export function AutoPosting({ overview: o }: { overview: Overview }) {
  const [st, setSt] = useState<Status | null>(null);
  const [m, setM] = useState<Settings | null>(null);
  const [images, setImages] = useState<SiteImage[]>([]);
  const [pick, setPick] = useState('');
  const [budget, setBudget] = useState('');
  const { act, busy, shown } = useAct();
  const take = (s: Status) => { setSt(s); setM(s.settings); setBudget(String(s.ai.budget)); };
  const loadImages = useCallback(() => social<{ images: SiteImage[] }>('GET', '/site-images').then(r => setImages(r.images)).catch(() => {}), []);
  useEffect(() => { social<Status>('GET', '/autopilot').then(take).catch(() => {}); loadImages(); }, [loadImages]);
  if (!st || !m) return <Loading />;
  const save = (on: boolean) => act(on === st.settings.on ? 'save' : 'switch', async () => {
    try { take(await social<Status>('PUT', '/autopilot', { ...m, on })); }
    catch (e) { const s = await social<Status>('GET', '/autopilot'); setSt(s); throw e; }
    return on ? 'Automatic posting is on.' : st.settings.on ? 'Automatic posting is off. Posts already on the calendar still go out unless you take them off.' : 'Saved.';
  });
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter(i => i !== x) : [...list, x]);
  const running = st.settings.on && !st.paused;
  const tiles: [string, string | number, boolean?][] = [['Published today', st.today], ['Published automatically', st.published], ['Needs attention', st.problems, st.problems > 0], ['New messages left', st.library.fresh.toLocaleString('en-GB')], ['Lasts', st.daysLeft >= 365 ? 'A whole year' : `${st.daysLeft} days`, st.daysLeft < 3], ['Held for you', st.library.held]];
  const setTopics = (id: string, topics: string[], illustration = true) => act('img', async () => { setImages((await social<{ images: SiteImage[] }>('PUT', `/site-images/${id}`, { topics, illustration })).images); });
  return (
    <div className="space-y-5">
      {shown}
      <div className="rounded-xl p-5 text-white flex flex-wrap items-center justify-between gap-4" style={{ backgroundColor: st.paused ? '#b91c1c' : running ? GREEN : '#4b5563' }}>
        <div className="min-w-0">
          <p className="text-2xl font-bold" style={OSWALD}>{st.paused ? 'All posting is stopped' : running ? 'Automatic posting is on' : 'Automatic posting is off'}</p>
          <p className="text-sm mt-1">{st.paused ? `Stopped by ${st.paused.by}, ${when(st.paused.at)}. Nothing goes out, also not posts you planned yourself.` : st.next ? <>Next post: {when(st.next.at)}{st.next.title && <> · {st.next.title}</>}</> : 'No automatic post is planned.'}</p>
          <p className="text-sm mt-1">{st.accounts.length ? st.accounts.map(a => `${o.platforms[a.platform].label}: ${a.name}${a.problem ? ' (connection ended)' : ''}`).join(' · ') : 'No account is chosen for posts.'}</p>
        </div>
        {st.paused ? <Btn outline busy={busy === 'go'} onClick={() => act('go', async () => { const r = await social<Status & { late: number }>('POST', '/resume'); take(r); return r.late ? `Posting has started again. ${r.late} late posts were taken off the calendar, so they do not all go out at once.` : 'Posting has started again.'; })}><Play className="w-4 h-4" />Start again</Btn>
          : <Btn color={RED} busy={busy === 'stop'} onClick={() => { const reason = window.prompt('Stop everything now? You can write a reason.', ''); if (reason !== null) act('stop', async () => { take(await social<Status>('POST', '/pause', { reason })); return 'Everything is stopped.'; }); }}><OctagonX className="w-4 h-4" />Emergency stop</Btn>}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">{tiles.map(([l, n, bad]) => <div key={l} className="bg-white rounded-xl p-4 border" style={{ borderColor: '#cfe5d8' }}><span className="block text-2xl font-bold" style={{ ...OSWALD, color: bad ? RED : GREEN }}>{n}</span><span className="text-sm text-gray-700">{l}</span></div>)}</div>

      <DailyVideos />

      <Card title="How it works">
        {!!st.missing.length && <div className="mb-4"><Notice>{st.missing.join(' ')}</Notice></div>}
        {st.last && <p className="text-sm mb-4" style={{ color: st.last.ok ? '#14532d' : '#9a3412' }}>Last time, {when(st.last.at)}: {st.last.ok ? `"${st.last.text}" was planned.${st.last.note || ''}` : st.last.text}</p>}
        <div className="space-y-2 mb-6">
          {([['library', 'Content library', 'Ready messages with a source. Works without a writing assistant and costs nothing.'], ['ai', 'Writing assistant', 'Writes from your approved information. If it is not connected, over budget or unsure, the content library takes over.']] as const).map(([k, l, t]) => <label key={k} className="flex items-start gap-2 text-sm text-gray-900"><input type="radio" name="source" className="mt-0.5 w-4 h-4 shrink-0" style={{ accentColor: GREEN }} checked={m.source === k} onChange={() => setM({ ...m, source: k })} /><span><strong>{l}</strong><span className="block text-xs text-gray-700">{t}</span></span></label>)}
        </div>
        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <p className="text-sm font-semibold text-gray-800 mb-1.5">Times each day (Zambian time)</p>
            <div className="flex flex-wrap gap-2">{m.times.map((t, i) => <span key={i} className="flex items-center gap-1"><input type="time" aria-label={`Time ${i + 1}`} className={`${field} !w-28 !px-2 !py-1.5`} value={t} onChange={e => setM({ ...m, times: m.times.map((x, j) => (j === i ? e.target.value : x)) })} />{m.times.length > 1 && <button type="button" aria-label={`Remove ${t}`} onClick={() => setM({ ...m, times: m.times.filter((_, j) => j !== i) })}><X className="w-4 h-4 text-gray-600" /></button>}</span>)}</div>
            <div className="flex flex-wrap gap-2 mt-2">{m.times.length < 12 && <Btn small outline onClick={() => setM({ ...m, times: [...m.times, '12:00'] })}><Plus className="w-4 h-4" />Add a time</Btn>}{m.times.join() !== TWO_HOURS.join() && <Btn small outline onClick={() => setM({ ...m, times: TWO_HOURS })}>Every two hours, day and night</Btn>}{m.times.join() !== FIVE.join() && <Btn small outline onClick={() => setM({ ...m, times: FIVE })}>Five times a day</Btn>}</div>
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-800 mb-1.5">Platforms</p>
            {(Object.keys(o.platforms) as Platform[]).filter(p => o.platforms[p].auto).map(p => <label key={p} className="flex items-center gap-2 text-sm text-gray-900 py-1"><input type="checkbox" className="w-4 h-4" style={{ accentColor: GREEN }} checked={m.platforms.includes(p)} onChange={() => setM({ ...m, platforms: flip(m.platforms, p) })} />{o.platforms[p].label}<span className="text-xs text-gray-600">{st.accounts.find(a => a.platform === p)?.name || '(no account chosen)'}</span></label>)}
            <label className="flex items-center gap-2 text-sm text-gray-900 py-1 mt-3"><input type="checkbox" className="w-4 h-4" style={{ accentColor: GREEN }} checked={m.withPictures} onChange={e => setM({ ...m, withPictures: e.target.checked })} />Add a fitting picture when one is free</label>
          </div>
        </div>
        {m.source === 'library' && <div className="mt-6 space-y-4">
          <div><label className="text-sm font-semibold text-gray-800 block mb-1.5" htmlFor="long-a-day">Long messages each day</label>
            <select id="long-a-day" className={`${field} !w-auto`} value={Math.min(m.long, m.times.length)} onChange={e => setM({ ...m, long: Number(e.target.value) })}>{Array.from({ length: m.times.length + 1 }, (_, n) => <option key={n} value={n}>{n === 0 ? 'None' : n === m.times.length ? `${n} (every post)` : n}</option>)}</select>
            <p className="text-xs text-gray-700 mt-1.5">They compare what was promised with our plan and name their sources. {st.longTimes.length > 0 && <>Now at {st.longTimes.join(', ')}. </>}{st.longLeft} new ones are left. When they are used up, the other kinds take over.</p></div>
          <div><p className="text-sm font-semibold text-gray-800 mb-1.5">Other kinds of messages</p><div className="flex flex-wrap gap-2">{Object.entries(st.kinds).filter(([k]) => k !== 'long').map(([k, l]) => <button key={k} type="button" aria-pressed={m.kinds.includes(k)} onClick={() => setM({ ...m, kinds: flip(m.kinds, k) })} className="px-3 py-1.5 rounded-lg text-xs font-semibold" style={chip(m.kinds.includes(k))}>{l}</button>)}</div></div>
          <div><p className="text-sm font-semibold text-gray-800 mb-1.5">Subjects <span className="font-normal text-gray-600">(none chosen means all)</span></p><div className="flex flex-wrap gap-2">{Object.entries(st.topics).map(([k, l]) => <button key={k} type="button" aria-pressed={m.topics.includes(k)} onClick={() => setM({ ...m, topics: flip(m.topics, k) })} className="px-3 py-1.5 rounded-lg text-xs font-semibold" style={chip(m.topics.includes(k))}>{l}</button>)}</div></div>
        </div>}
        <div className="flex flex-wrap gap-2 mt-6">
          {st.settings.on ? <><Btn busy={busy === 'save'} onClick={() => save(true)}>Save</Btn><Btn color={RED} busy={busy === 'switch'} onClick={() => save(false)}>Turn off</Btn></> : <><Btn color={RED} busy={busy === 'switch'} onClick={() => save(true)}>Turn on</Btn><Btn outline busy={busy === 'save'} onClick={() => save(false)}>Save only</Btn></>}
        </div>
      </Card>

      {m.source === 'library' ? (
        <Card title="Pictures for each subject" action={<Btn small outline onClick={() => setPick('site')}>Add a picture</Btn>}>
          <p className="text-sm text-gray-700 mb-3">A picture is used again after two days at the earliest. Illustrations get this line in the post: "The picture is an illustration, not a finished project."</p>
          <ul className="grid sm:grid-cols-2 gap-3">{images.map(i => (
            <li key={i.id} className="flex gap-3 text-sm text-gray-900"><Thumb m={{ id: i.id, mime: 'image/jpeg', name: i.name }} className="w-24 h-16 rounded-lg shrink-0" />
              <div className="min-w-0"><p className="font-semibold truncate">{i.name}</p>
                <div className="flex flex-wrap gap-1 mt-1">{i.topics.map(t => <button key={t} type="button" title="Remove this subject" onClick={() => setTopics(i.id, i.topics.filter(x => x !== t), i.illustration)} className="text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1" style={{ backgroundColor: '#dcefe3', color: '#14532d' }}>{st.topics[t]}<X className="w-3 h-3" /></button>)}
                  <select aria-label={`Add a subject to ${i.name}`} className="text-xs border border-gray-300 rounded-full px-1 bg-white w-24" value="" onChange={e => setTopics(i.id, [...i.topics, e.target.value], i.illustration)}><option value="">Add...</option>{Object.entries(st.topics).filter(([k]) => !i.topics.includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                <label className="flex items-center gap-1.5 text-xs text-gray-700 mt-1"><input type="checkbox" checked={i.illustration} onChange={e => setTopics(i.id, i.topics, e.target.checked)} />Illustration</label></div></li>
          ))}</ul>
        </Card>
      ) : (
        <Card title="Subjects and pictures for the writing assistant">
          <ul className="divide-y divide-gray-100">{Object.entries(o.categories).map(([k, l]) => (
            <li key={k} className="py-3 flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-gray-900 w-52"><input type="checkbox" className="w-4 h-4" style={{ accentColor: GREEN }} checked={m.categories.includes(k)} onChange={() => setM({ ...m, categories: flip(m.categories, k) })} />{l}</label>
              {(m.pictures[k] || []).map(id => <button key={id} type="button" aria-label="Remove this picture" onClick={() => setM({ ...m, pictures: { ...m.pictures, [k]: flip(m.pictures[k], id) } })}><Thumb m={{ id, mime: 'image/jpeg' }} className="w-12 h-12 rounded-lg" /></button>)}<Btn small outline onClick={() => setPick(k)}>Choose pictures</Btn>
            </li>
          ))}</ul>
        </Card>
      )}

      <Card title="Writing assistant and costs">
        <p className="text-sm text-gray-800 mb-3">{st.ai.ready ? `Connected: ${st.ai.provider}. This month: about $${st.ai.spent.toFixed(2)} for ${st.ai.texts} texts.` : 'Not connected. Nothing is spent. To connect it later, add ANTHROPIC_API_KEY to the Backend service in Railway.'}</p>
        <div className="flex flex-wrap items-end gap-2"><Field label="Most it may cost in a month (US dollars)"><input type="number" min={0} max={1000} className={`${field} !w-36`} value={budget} onChange={e => setBudget(e.target.value)} /></Field><Btn outline busy={busy === 'bud'} onClick={() => act('bud', async () => { const ai = await social<Ai>('PUT', '/ai-budget', { budget }); setSt({ ...st, ai }); return 'Saved.'; })}>Save</Btn></div>
      </Card>
      {pick && <Dialog wide title={pick === 'site' ? 'Add a picture' : `Pictures for ${o.categories[pick]}`} onClose={() => setPick('')}><MediaLibrary only="image/" picked={pick === 'site' ? images.map(i => i.id) : m.pictures[pick] || []} onPick={f => { if (pick === 'site') { if (!images.some(i => i.id === f.id)) setTopics(f.id, ['plans'], false); } else setM(x => x && ({ ...x, pictures: { ...x.pictures, [pick]: flip(x.pictures[pick] || [], f.id) } })); }} />{pick === 'site' && <p className="text-sm text-gray-700 mt-3">Then choose its subjects in the list. Use only pictures the party may use, and tick "Illustration" if it does not show something real.</p>}<div className="flex justify-end mt-4"><Btn onClick={() => setPick('')}>Done</Btn></div></Dialog>}
    </div>
  );
}
