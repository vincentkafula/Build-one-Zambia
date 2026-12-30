import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { MediaLibrary } from './MediaLibrary';
import { Btn, Card, Dialog, Field, field, GREEN, Loading, Notice, RED, social, Thumb, useAct, when, type Overview, type Platform } from './kit';

interface Settings { on: boolean; times: string[]; platforms: Platform[]; categories: string[]; pictures: Record<string, string[]> }
interface Status { settings: Settings; missing: string[]; last: { at: string; ok: boolean; text: string } | null; information: number; connected: Platform[] }

/** Posts that write and publish themselves at fixed times. */
export function AutoPosting({ overview: o }: { overview: Overview }) {
  const [st, setSt] = useState<Status | null>(null);
  const [m, setM] = useState<Settings | null>(null);
  const [pick, setPick] = useState('');
  const { act, busy, shown } = useAct();
  const take = (s: Status) => { setSt(s); setM(s.settings); };
  useEffect(() => { social<Status>('GET', '/autopilot').then(take).catch(() => {}); }, []);
  if (!st || !m) return <Loading />;
  const save = (on: boolean) => act(on === st.settings.on ? 'save' : 'switch', async () => {
    try { take(await social<Status>('PUT', '/autopilot', { ...m, on })); }
    catch (e) { const s = await social<Status>('GET', '/autopilot'); setSt(s); throw e; }
    return on ? 'Automatic posting is on.' : st.settings.on ? 'Automatic posting is off. Posts already on the calendar still go out unless you take them off.' : 'Saved.';
  });
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter(i => i !== x) : [...list, x]);
  const kinds = m.categories.length ? m.categories : Object.keys(o.categories);
  return (
    <div className="space-y-5">
      {shown}
      <Card title="Automatic posting" action={<span className="text-sm font-semibold" style={{ color: st.settings.on ? GREEN : '#4b5563' }}>{st.settings.on ? 'On' : 'Off'}</span>}>
        <p className="text-sm text-gray-700 mb-4">At the times you choose, the assistant writes a post from your approved information and publishes it. Nobody reads it first. If a post has any warning, for example a number that is not in your information, it stays a draft and you get an email.</p>
        {!!st.missing.length && <div className="mb-4"><Notice>{st.missing.join(' ')}</Notice></div>}
        {st.last && <p className="text-sm mb-4" style={{ color: st.last.ok ? '#14532d' : '#9a3412' }}>Last time, {when(st.last.at)}: {st.last.ok ? `"${st.last.text}" was planned.` : st.last.text}</p>}
        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <p className="text-sm font-semibold text-gray-800 mb-1.5">Times each day (Zambian time)</p>
            <div className="space-y-2">{m.times.map((t, i) => <span key={i} className="flex items-center gap-2"><input type="time" aria-label={`Time ${i + 1}`} className={`${field} !w-36`} value={t} onChange={e => setM({ ...m, times: m.times.map((x, j) => (j === i ? e.target.value : x)) })} />{m.times.length > 1 && <button type="button" aria-label={`Remove ${t}`} onClick={() => setM({ ...m, times: m.times.filter((_, j) => j !== i) })}><X className="w-4 h-4 text-gray-600" /></button>}</span>)}</div>
            {m.times.length < 6 && <Btn small outline className="mt-2" onClick={() => setM({ ...m, times: [...m.times, '12:00'] })}><Plus className="w-4 h-4" />Add a time</Btn>}
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-800 mb-1.5">Platforms</p>
            {(Object.keys(o.platforms) as Platform[]).filter(p => o.platforms[p].auto).map(p => <label key={p} className="flex items-center gap-2 text-sm text-gray-900 py-1"><input type="checkbox" className="w-4 h-4" style={{ accentColor: GREEN }} checked={m.platforms.includes(p)} onChange={() => setM({ ...m, platforms: flip(m.platforms, p) })} />{o.platforms[p].label}{!st.connected.includes(p) && m.platforms.includes(p) && <span className="text-xs text-gray-600">(not connected yet)</span>}</label>)}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-6">
          {st.settings.on ? <><Btn busy={busy === 'save'} onClick={() => save(true)}>Save</Btn><Btn color={RED} busy={busy === 'switch'} onClick={() => save(false)}>Turn off</Btn></> : <><Btn color={RED} busy={busy === 'switch'} onClick={() => save(true)}>Turn on</Btn><Btn outline busy={busy === 'save'} onClick={() => save(false)}>Save only</Btn></>}
        </div>
      </Card>
      <Card title="Subjects and pictures">
        <p className="text-sm text-gray-700 mb-3">Choose subjects, or none to use them all. Give each one pictures that fit. Instagram gets a post only when there is a picture.</p>
        <ul className="divide-y divide-gray-100">{Object.entries(o.categories).map(([k, l]) => (
          <li key={k} className="py-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-900 w-52"><input type="checkbox" className="w-4 h-4" style={{ accentColor: GREEN }} checked={m.categories.includes(k)} onChange={() => setM({ ...m, categories: flip(m.categories, k) })} />{l}</label>
            {kinds.includes(k) && <span className="flex flex-wrap items-center gap-2">{(m.pictures[k] || []).map(id => <button key={id} type="button" aria-label="Remove this picture" onClick={() => setM({ ...m, pictures: { ...m.pictures, [k]: flip(m.pictures[k], id) } })}><Thumb m={{ id, mime: 'image/jpeg' }} className="w-12 h-12 rounded-lg" /></button>)}<Btn small outline onClick={() => setPick(k)}>Choose pictures</Btn></span>}
          </li>
        ))}</ul>
      </Card>
      {pick && <Dialog wide title={`Pictures for ${o.categories[pick]}`} onClose={() => setPick('')}><MediaLibrary only="image/" picked={m.pictures[pick] || []} onPick={f => setM(x => x && ({ ...x, pictures: { ...x.pictures, [pick]: flip(x.pictures[pick] || [], f.id) } }))} /><div className="flex justify-end mt-4"><Btn onClick={() => setPick('')}>Done</Btn></div></Dialog>}
    </div>
  );
}
