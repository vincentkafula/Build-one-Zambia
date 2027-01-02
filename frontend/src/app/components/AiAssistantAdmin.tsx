import { useCallback, useEffect, useState } from 'react';
import { api, Btn, Card, Empty, Field, field, GREEN, Loading, Notice, OSWALD, RED, useAct, when } from './social/kit';
import { OwnVideos, type ClipItem } from './OwnVideos';
import { API_BASE } from '../lib/apiBase';

interface Lang { name: string; own: string; speech: string }
interface Limits { minutes: number; idleSeconds: number; questionsPerDay: number; questionsPerConversation: number; dollarsPerMonth: number; videoMinutesPerMonth: number }
interface Settings { on: boolean; greeting: string; style: string; languages: string[]; voice: { speed: number; own: boolean }; video: { on: boolean; permission: { by: string; at: string } | null }; limits: Limits; keep: { on: boolean; days: number }; learn: { on: boolean }; clips: { on: boolean } }
interface Doc { id: string; name: string; length: number; approved: boolean; addedBy: string; addedAt: string; start: string }
interface Answer { id: string; question: string; answer: string }
interface Lesson { id: string; topic: string; ask: string[]; text: string; open?: boolean; own?: boolean; status: 'waiting' | 'yes' | 'no'; by: string | null }
interface Data {
  clips: { ready: boolean; size: number; items: ClipItem[] };
  training: Lesson[]; missed: { id: string; question: string; count: number; last: string }[];
  settings: Settings; languages: Record<string, Lang>; photo: string | null; knowledge: { texts: number; kinds: Record<string, number>; at: string }; documents: Doc[]; answers: Answer[]; recorded: { id: string; text: string; ask: string[]; audio: string }[]; talking: number;
  month: { talks: number; questions: number; known: number; unknown: number; ms: number; usd: number; videoSeconds: number; good: number; bad: number; topics: [string, number][]; languages: Record<string, number>; problems: { at: string; text: string }[]; days: { date: string; talks: number; questions: number }[] };
  services: { brain: { name: string; ready: boolean; model: string }; voice: { name: string; ready: boolean }; video: { name: string; ready: boolean; perMinute: number; rule: string; allowed: boolean; hasKey: boolean } };
  kept: { id: string; at: string; language: string; messages: { from: string; text: string }[] }[];
}
const TABS = ['Overview', 'Training', 'My videos', 'Knowledge', 'Voice and face', 'Limits and privacy'] as const;
const LIMITS: [keyof Limits, string, string][] = [
  ['minutes', 'Minutes for one conversation', '1 to 30'], ['idleSeconds', 'Ends after this many quiet seconds', '30 to 300'], ['questionsPerConversation', 'Questions in one conversation', '5 to 200'],
  ['questionsPerDay', 'Questions a day, all visitors together', '0 to 20000'], ['dollarsPerMonth', 'Dollars a month for the answers and the face', 'After this, it answers from your pages only, which is free'], ['videoMinutesPerMonth', 'Minutes a month for the moving face', '0 to 5000'],
];
const Ready = ({ ok, name, children }: { ok: boolean; name: string; children: React.ReactNode }) => (
  <li className="py-3 flex gap-3 text-sm text-gray-900"><span className="w-3 h-3 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: ok ? GREEN : '#EF7D00' }} /><span><strong>{name}: {ok ? 'connected' : 'not connected'}</strong><span className="block text-gray-700">{children}</span></span></li>
);

type Send = (key: string, method: string, path: string, body: unknown, done: string) => void;
/** Every prepared answer waits here for a decision. Only an approved one teaches the assistant. */
function Training({ d, learn, send, save, busy, write }: { d: Data; learn: boolean; send: Send; save: (b: object, done?: string) => void; busy: string | null; write: (q: string) => void }) {
  const [show, setShow] = useState<'waiting' | 'own' | 'open' | 'yes' | 'no'>('waiting'), [topic, setTopic] = useState(''), [find, setFind] = useState(''), [n, setN] = useState(10), [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const all = d.training, fits = (a: Lesson, k: typeof show) => (k === 'yes' || k === 'no' ? a.status === k : a.status === 'waiting' && (k === 'open' ? !!a.open : k === 'own' ? !!a.own : !a.open && !a.own)), count = (k: typeof show) => all.filter(a => fits(a, k)).length, yes = count('yes');
  const list = all.filter(a => fits(a, show) && (!topic || a.topic === topic) && (!find || `${a.ask.join(' ')} ${a.text}`.toLowerCase().includes(find.toLowerCase())));
  const set = (a: Lesson, status: Lesson['status'], text?: string) => { send(a.id, 'PUT', `/training/${a.id}`, { status, text }, status === 'yes' ? 'Approved. The assistant knows it now.' : status === 'no' ? 'The assistant will not use it.' : 'It waits again.'); setEdit(null); };
  const SHOW: [typeof show, string][] = [['waiting', 'From your plans'], ['own', 'In your name'], ['open', 'Your decision'], ['yes', 'Approved'], ['no', 'Not used']];
  return <>
    <Card title={`The assistant has learned ${yes} of ${all.length} answers`}>
      <div className="h-3 rounded-full overflow-hidden mb-3" style={{ backgroundColor: '#dfeee6' }} role="progressbar" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={yes} aria-label="Answers learned"><div className="h-full" style={{ width: `${(yes / all.length) * 100}%`, backgroundColor: GREEN }} /></div>
      <p className="text-sm text-gray-800 mb-4">You are the teacher. Read an answer, change it until it is yours, and approve it. The assistant then uses it also when people ask in other words.</p>
      <div className="flex flex-wrap gap-2 mb-4">{SHOW.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setN(10); }} className="px-3 py-2 rounded-full text-sm font-semibold" style={{ backgroundColor: show === k ? GREEN : '#fff', color: show === k ? '#fff' : '#374151', border: `1.5px solid ${show === k ? GREEN : '#d1d5db'}` }}>{l} ({count(k)})</button>)}</div>
      <div className="grid sm:grid-cols-2 gap-3 mb-3"><Field label="Topic"><select className={field} value={topic} onChange={e => { setTopic(e.target.value); setN(10); }}><option value="">All topics</option>{[...new Set(all.map(a => a.topic))].map(t => <option key={t}>{t}</option>)}</select></Field><Field label="Search"><input className={field} value={find} onChange={e => { setFind(e.target.value); setN(10); }} placeholder="For example: pension" /></Field></div>
      {show === 'waiting' && count('waiting') > 0 && <div className="mb-2"><Btn outline busy={busy === 'all'} onClick={() => confirm(`Approve all ${count('waiting')} answers that follow your published plans? Please read them first. You can change or remove each one later.`) && send('all', 'POST', '/training', {}, 'Approved. The assistant knows them now.')}>Approve all {count('waiting')}</Btn></div>}
      {show === 'own' && <p className="text-sm text-gray-800 mb-2">These answers say "I" and speak for Vincent Kafula as a person. He reads and approves each one himself.</p>}
      {show === 'open' && <p className="text-sm text-gray-800 mb-2">The party has no published position on these yet. Each one needs your own decision.</p>}
      {list.length ? <ul className="divide-y divide-gray-200">{list.slice(0, n).map(a => <li key={a.id} className="py-4 text-sm text-gray-900">
        <p className="text-xs text-gray-600">{a.topic}</p><p className="font-bold text-base">{a.ask[0]}</p>{a.ask.length > 1 && <p className="text-gray-700">Also asked: {a.ask.slice(1).join(' ')}</p>}
        {edit?.id === a.id ? <textarea aria-label="Answer" className={`${field} my-2`} rows={5} maxLength={900} value={edit.text} onChange={e => setEdit({ id: a.id, text: e.target.value })} /> : <p className="my-2">{a.text}</p>}
        <div className="flex flex-wrap gap-2">{(a.status !== 'yes' || edit?.id === a.id) && <Btn small busy={busy === a.id} onClick={() => set(a, 'yes', edit?.id === a.id ? edit.text : undefined)}>{edit?.id === a.id ? 'Save and approve' : 'Approve'}</Btn>}{edit?.id === a.id ? <Btn small outline onClick={() => setEdit(null)}>Cancel</Btn> : <Btn small outline onClick={() => setEdit({ id: a.id, text: a.text })}>Change</Btn>}{a.status !== 'no' && <Btn small outline color={RED} onClick={() => set(a, 'no')}>Do not use</Btn>}</div>
      </li>)}</ul> : <Empty>Nothing here.</Empty>}
      {list.length > n && <div className="mt-3"><Btn outline onClick={() => setN(n + 10)}>Show more ({list.length - n})</Btn></div>}
    </Card>
    <Card title="Questions it could not answer">
      <p className="text-sm text-gray-800 mb-3">These are the next lessons. When this is on, a question without an answer is saved without a name, and long numbers and email addresses are taken out. It is deleted after 90 days. Visitors see this before they start.</p>
      <div className="mb-3"><Btn color={learn ? RED : GREEN} busy={busy === 'save'} onClick={() => (!learn || confirm('Switch off and delete the saved questions?')) && save({ learn: { on: !learn } }, learn ? 'Switched off. The questions are deleted.' : 'Switched on.')}>{learn ? 'Switch off and delete' : 'Switch on'}</Btn></div>
      {d.missed.length ? <ul className="divide-y divide-gray-200">{d.missed.slice(0, 50).map(m => <li key={m.id} className="py-3 flex flex-wrap items-center gap-2 text-sm text-gray-900"><span className="flex-1 min-w-52"><strong>{m.question}</strong><span className="block text-xs text-gray-600">Asked {m.count === 1 ? 'once' : `${m.count} times`}, last on {when(m.last)}</span></span><Btn small onClick={() => write(m.question)}>Write the answer</Btn><Btn small outline color={RED} onClick={() => send(m.id, 'DELETE', `/missed/${m.id}`, undefined, 'Removed.')}>Remove</Btn></li>)}</ul> : <Empty>{learn ? 'No open questions yet.' : 'This is switched off.'}</Empty>}
    </Card>
  </>;
}

/** The control room of the AI assistant visitors can speak with. */
export function AiAssistantAdmin() {
  const [d, setD] = useState<Data | null>(null);
  const [s, setS] = useState<Settings | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview');
  const [qa, setQa] = useState({ id: '', question: '', answer: '' });
  const { act, busy, shown } = useAct();
  const take = useCallback((x: Data) => { setD(x); setS(x.settings); }, []);
  useEffect(() => { api<Data>('GET', '/talk/admin').then(take).catch(() => {}); }, [take]);
  if (!d || !s) return <Loading />;
  const send = (key: string, method: string, path: string, body: unknown, done: string) => act(key, async () => { take(await api<Data>(method, `/talk/admin${path}`, body)); return done; });
  const save = (body: object, done = 'Saved.') => send('save', 'PUT', '', body, done);
  const m = d.month, seconds = m.questions ? (m.ms / m.questions / 1000).toFixed(1) : '0';
  const addFile = (file?: File) => file && act('file', async () => {
    if (file.size > 15 * 1024 * 1024) throw new Error('This file is bigger than 15 MB.');
    const r = await fetch(`${API_BASE}/talk/admin/documents?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', Authorization: `Bearer ${sessionStorage.getItem('boz_session_token') || ''}` }, body: file });
    const x = await r.json().catch(() => ({})); if (!r.ok) throw new Error(x.error || 'This file could not be added.');
    take(x); return 'Added. Read the beginning below and approve it. The assistant uses it only after that.';
  });
  const addPhoto = (file?: File) => file && act('photo', async () => {
    const bmp = await createImageBitmap(file).catch(() => { throw new Error('This picture could not be opened.'); }), k = Math.min(1, 1100 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    take(await api<Data>('PUT', '/talk/admin/photo', { photo: c.toDataURL('image/webp', 0.85) })); return 'The picture is changed.';
  });
  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-gray-900" style={OSWALD}>AI Assistant</h2>
        <Btn color={s.on ? RED : GREEN} busy={busy === 'save'} onClick={() => save({ on: !s.on }, s.on ? 'The assistant is switched off.' : 'The assistant is switched on.')}>{s.on ? 'Switch off' : 'Switch on'}</Btn>
      </div>
      <div role="tablist" className="flex flex-wrap gap-2">{TABS.map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="px-4 py-2 rounded-full text-sm font-semibold" style={{ backgroundColor: tab === t ? GREEN : '#fff', color: tab === t ? '#fff' : '#374151', border: `1.5px solid ${tab === t ? GREEN : '#d1d5db'}` }}>{t}</button>)}</div>
      {shown}

      {tab === 'Overview' && <>
        <Card title="This month">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-4">{([['Conversations', m.talks], ['Questions', m.questions], ['Answered from your information', m.known], ['Not known', m.unknown], ['Seconds until an answer starts', seconds], ['Estimated cost', `$${m.usd.toFixed(2)}`], ['Good / bad answers', `${m.good} / ${m.bad}`], ['Talking right now', d.talking]] as [string, string | number][]).map(([k, v]) => <div key={k}><dt className="text-xs text-gray-700">{k}</dt><dd className="text-2xl font-bold text-gray-900" style={OSWALD}>{v}</dd></div>)}</dl>
          <p className="text-xs text-gray-600 mt-4">The cost is an estimate. The bill of the company counts. If many questions are not known, add documents or ready answers under Knowledge.</p>
        </Card>
        <Card title="Services">
          <ul className="divide-y divide-gray-100">
            <Ready ok={s.clips.on && d.clips.ready} name="Video conversation with your own recordings">{d.clips.ready ? (s.clips.on ? 'Visitors can start a video conversation.' : 'Ready. Switch it on under My videos.') : 'Record your answers under My videos. This needs no other company.'}</Ready>
            <Ready ok={d.services.brain.ready} name="Natural conversation">{d.services.brain.ready ? <>{d.services.brain.name}, model {d.services.brain.model}. The key is on the server. Test it to see if it works and has credit. <span className="block mt-2"><Btn small outline busy={busy === 'test'} onClick={() => send('test', 'POST', '/test', {}, 'Claude answers. The natural conversation works.')}>Test it now</Btn></span></> : 'Without it the assistant reads fitting parts of your pages, in English only. To connect it, add ANTHROPIC_API_KEY on the server.'}</Ready>
            <Ready ok={d.services.voice.ready} name="Voice server">{d.services.voice.ready ? 'Your own voice server answers.' : `${d.recorded.length} answers are recorded in his voice and work now. With a voice server he can also speak every other answer. For that, rent a computer with a graphics card and follow the setup guide.`}</Ready>
            <Ready ok={d.services.video.ready} name="Live video call">{d.services.video.ready ? `${d.services.video.name}, about $${d.services.video.perMinute} a minute.` : 'Visitors see the photo. Anam can make it a live video call. Set it up under Voice and face.'}</Ready>
          </ul>
        </Card>
        <div className="grid lg:grid-cols-2 gap-5">
          <Card title="What people ask about">{m.topics.length ? <ol className="text-sm text-gray-900 divide-y divide-gray-100">{m.topics.map(([t, c]) => <li key={t} className="py-2 flex justify-between gap-3"><span>{t}</span><strong>{c}</strong></li>)}</ol> : <Empty>No questions yet this month.</Empty>}</Card>
          <Card title="Technical problems">{m.problems.length ? <ul className="text-sm text-gray-900 divide-y divide-gray-100">{m.problems.map((p, i) => <li key={i} className="py-2">{p.text}<span className="block text-xs text-gray-600">{when(p.at)}</span></li>)}</ul> : <Empty>No problems this month.</Empty>}</Card>
        </div>
      </>}

      {tab === 'Training' && <Training d={d} learn={s.learn.on} send={send} save={save} busy={busy} write={q => { setQa({ id: '', question: q, answer: '' }); setTab('Knowledge'); }} />}

      {tab === 'My videos' && <OwnVideos items={d.clips.items} ready={d.clips.ready} on={s.clips.on} size={d.clips.size} busy={busy} onSwitch={on => save({ clips: { on } }, on ? 'The video conversation is on.' : 'The video conversation is off.')} onRemove={id => send(id, 'DELETE', `/clips/${id}`, undefined, 'Deleted.')} onData={(x, done) => act('clip', async () => { take(x as Data); return done; })} />}

      {tab === 'Knowledge' && <>
        <Card title="What the assistant knows">
          <p className="text-sm text-gray-800">{d.knowledge.texts} pieces of text from your plans, news articles, press statements, events, shop and approved documents. New and changed pages are added by themselves within five minutes.</p>
        </Card>
        <Card title={`Recorded answers (${d.recorded.length})`}>
          <p className="text-sm text-gray-700 mb-3">These answers were written from the party's plans and recorded in the voice of Vincent Kafula. To change one, write a ready answer with the same question below. It then comes first, in writing.</p>
          <ul className="max-h-96 overflow-y-auto divide-y divide-gray-100">{d.recorded.map(r => <li key={r.id} className="py-3 text-sm text-gray-900"><strong className="block">{r.ask[0] || r.id}</strong><p className="my-1">{r.text}</p><audio controls preload="none" src={r.audio} className="h-9 w-full max-w-sm" /></li>)}</ul>
        </Card>
        <Card title="Documents" action={<label className="px-4 py-2.5 rounded-lg text-sm font-semibold text-white cursor-pointer" style={{ backgroundColor: GREEN }}>{busy === 'file' ? 'Reading...' : 'Add a document'}<input type="file" className="sr-only" accept=".pdf,.docx,.xlsx,.txt,.md,.csv" onChange={e => { addFile(e.target.files?.[0]); e.target.value = ''; }} /></label>}>
          <p className="text-sm text-gray-700 mb-3">PDF, Word, Excel or text, up to 15 MB. Everybody can hear what is in an approved document, so never add private papers.</p>
          {d.documents.length ? <ul className="divide-y divide-gray-100">{d.documents.map(x => (
            <li key={x.id} className="py-3 text-sm text-gray-900"><div className="flex flex-wrap items-center gap-2"><strong className="flex-1 min-w-40 break-words">{x.name}</strong><span className="text-xs text-gray-700">{x.approved ? 'In use' : 'Waiting for approval'}</span>
              <Btn small outline busy={busy === x.id} onClick={() => send(x.id, 'PUT', `/documents/${x.id}`, { approved: !x.approved }, x.approved ? 'The assistant no longer uses it.' : 'The assistant uses it now.')}>{x.approved ? 'Stop using' : 'Approve'}</Btn>
              <Btn small color={RED} outline onClick={() => confirm(`Remove "${x.name}"? This cannot be undone.`) && send(x.id, 'DELETE', `/documents/${x.id}`, undefined, 'Removed.')}>Remove</Btn></div>
              <p className="mt-1 text-xs text-gray-600 whitespace-pre-line line-clamp-4">{x.start}</p></li>))}</ul> : <Empty>No documents yet.</Empty>}
        </Card>
        <Card title="Ready answers">
          <p className="text-sm text-gray-700 mb-3">Write the exact answer for an important question. It comes before everything else.</p>
          <div className="grid gap-3 mb-4">
            <Field label="Question"><input className={field} maxLength={200} value={qa.question} onChange={e => setQa({ ...qa, question: e.target.value })} /></Field>
            <Field label="Answer"><textarea className={field} rows={3} maxLength={900} value={qa.answer} onChange={e => setQa({ ...qa, answer: e.target.value })} /></Field>
            <div className="flex gap-2"><Btn busy={busy === 'qa'} disabled={!qa.question.trim() || !qa.answer.trim()} onClick={() => act('qa', async () => { take(await api<Data>('POST', '/talk/admin/answers', qa)); setQa({ id: '', question: '', answer: '' }); return 'Saved.'; })}>{qa.id ? 'Save changes' : 'Add answer'}</Btn>{qa.id && <Btn outline onClick={() => setQa({ id: '', question: '', answer: '' })}>Cancel</Btn>}</div>
          </div>
          <ul className="divide-y divide-gray-100">{d.answers.map(a => <li key={a.id} className="py-3 text-sm text-gray-900 flex flex-wrap gap-2"><span className="flex-1 min-w-52"><strong className="block">{a.question}</strong>{a.answer}</span><Btn small outline onClick={() => setQa(a)}>Change</Btn><Btn small outline color={RED} onClick={() => confirm('Remove this answer?') && send(a.id, 'DELETE', `/answers/${a.id}`, undefined, 'Removed.')}>Remove</Btn></li>)}</ul>
        </Card>
      </>}

      {tab === 'Voice and face' && <>
        <Card title="How it speaks">
          <div className="grid gap-4">
            <Field label="First words" hint="They must say that this is an AI assistant."><textarea className={field} rows={4} maxLength={400} value={s.greeting} onChange={e => setS({ ...s, greeting: e.target.value })} /></Field>
            <Field label="Personality" hint="How it should sound. The safety rules always stay."><textarea className={field} rows={3} maxLength={600} value={s.style} onChange={e => setS({ ...s, style: e.target.value })} /></Field>
            <Field label={`Speaking speed: ${s.voice.speed.toFixed(2)}`}><input type="range" min={0.7} max={1.3} step={0.05} value={s.voice.speed} onChange={e => setS({ ...s, voice: { ...s.voice, speed: Number(e.target.value) } })} className="w-full" /></Field>
            <label className="flex items-start gap-2 text-sm text-gray-900"><input type="checkbox" className="mt-1" checked={s.voice.own} onChange={e => setS({ ...s, voice: { ...s.voice, own: e.target.checked } })} /><span>Speak only with the voice of Vincent Kafula. Recorded answers are heard, all other answers are in writing until the voice server is connected. If you switch this off, visitors hear the standard voice of their browser.</span></label>
            <div><Btn busy={busy === 'save'} onClick={() => save({ greeting: s.greeting, style: s.style, voice: s.voice })}>Save</Btn></div>
          </div>
        </Card>
        <Card title="Languages">
          <p className="text-sm text-gray-700 mb-3">English is always on. Switch another language on only after somebody who speaks it has tested it. The others need the natural conversation service. Browsers cannot listen to or speak Bemba, Nyanja, Tonga and Lozi yet, so these work in writing.</p>
          <div className="flex flex-wrap gap-2 mb-4">{Object.entries(d.languages).map(([k, l]) => { const on = s.languages.includes(k); return <button key={k} type="button" aria-pressed={on} disabled={k === 'en'} onClick={() => setS({ ...s, languages: on ? s.languages.filter(x => x !== k) : [...s.languages, k] })} className="px-3 py-2 rounded-full text-sm font-semibold" style={{ backgroundColor: on ? GREEN : '#fff', color: on ? '#fff' : '#374151', border: `1.5px solid ${on ? GREEN : '#d1d5db'}` }}>{l.name}{l.speech ? '' : ' (writing)'}</button>; })}</div>
          <Btn busy={busy === 'save'} onClick={() => save({ languages: s.languages })}>Save languages</Btn>
        </Card>
        <Card title="Face">
          <div className="flex flex-wrap items-start gap-5">
            <img src={d.photo ? `${API_BASE}/talk/photo?v=${encodeURIComponent(d.photo)}` : '/images/ai-assistant.webp'} alt="The picture visitors see" className="w-48 rounded-xl" />
            <div className="flex-1 min-w-60 space-y-4 text-sm text-gray-900">
              <div className="flex flex-wrap gap-2"><label className="px-4 py-2.5 rounded-lg text-sm font-semibold cursor-pointer" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>{busy === 'photo' ? 'One moment...' : 'Change the picture'}<input type="file" accept="image/*" className="sr-only" onChange={e => { addPhoto(e.target.files?.[0]); e.target.value = ''; }} /></label>{d.photo && <Btn outline onClick={() => send('photo', 'PUT', '/photo', { photo: '' }, 'The first picture is back.')}>Use the first picture</Btn>}</div>
              <div><p className="font-semibold mb-1">Live video call with {d.services.video.name}</p>
                {!d.services.video.hasKey && <div className="mb-3"><Notice>Step 1: put the key of Anam on the server in Railway, with the name ANAM_API_KEY. The setup guide shows how.</Notice></div>}
                <p className="text-gray-700 mb-3">{d.services.video.rule}</p>
                {d.services.video.allowed && s.video.permission ? <p className="mb-3">Confirmed by {s.video.permission.by}, {when(s.video.permission.at)}. <button type="button" className="underline" style={{ color: RED }} onClick={() => save({ video: { permission: false } }, 'Withdrawn. The video call is off.')}>Withdraw</button></p>
                  : <Btn outline onClick={() => confirm(d.services.video.rule) && save({ video: { permission: true } }, 'Confirmed.')}>I confirm this</Btn>}
                {d.services.video.allowed && <div className="flex flex-wrap gap-2">
                  {d.services.video.name === 'Anam' && d.services.video.hasKey && <Btn outline={d.services.video.ready} busy={busy === 'face'} onClick={() => send('face', 'POST', '/face', {}, 'The moving face is ready. You can switch the video call on.')}>{d.services.video.ready ? 'Make the face again' : 'Make my moving face'}</Btn>}
                  {d.services.video.ready && <Btn color={s.video.on ? RED : GREEN} onClick={() => save({ video: { on: !s.video.on } })}>{s.video.on ? 'Switch the video call off' : 'Switch the video call on'}</Btn>}
                </div>}
              </div>
            </div>
          </div>
        </Card>
      </>}

      {tab === 'Limits and privacy' && <>
        <Card title="Limits">
          <div className="grid sm:grid-cols-2 gap-4 mb-4">{LIMITS.map(([k, label, hint]) => <Field key={k} label={label} hint={hint}><input type="number" min={0} className={field} value={s.limits[k]} onChange={e => setS({ ...s, limits: { ...s.limits, [k]: Number(e.target.value) } })} /></Field>)}</div>
          <Btn busy={busy === 'save'} onClick={() => save({ limits: s.limits })}>Save limits</Btn>
        </Card>
        <Card title="Keeping conversations">
          <p className="text-sm text-gray-800 mb-3">This is off. The dashboard then shows only numbers and topics, never words of a visitor. If you switch it on, a visitor must also agree before his conversation is kept. Political views are sensitive information, so keep as little as you can.</p>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Days until it is deleted"><input type="number" min={1} max={90} className={`${field} !w-28`} value={s.keep.days} onChange={e => setS({ ...s, keep: { ...s.keep, days: Number(e.target.value) } })} /></Field>
            <Btn outline busy={busy === 'save'} onClick={() => save({ keep: { days: s.keep.days } })}>Save days</Btn>
            <Btn color={s.keep.on ? RED : GREEN} onClick={() => (!s.keep.on || confirm('Switch off and delete all kept conversations?')) && save({ keep: { on: !s.keep.on } })}>{s.keep.on ? 'Switch off and delete all' : 'Switch on'}</Btn>
          </div>
          {d.kept.length > 0 && <ul className="mt-4 divide-y divide-gray-100">{d.kept.map(k => <li key={k.id} className="py-2 text-sm text-gray-900"><details><summary className="cursor-pointer">{when(k.at)}, {k.messages.length} messages</summary><div className="mt-2 space-y-1">{k.messages.map((x, i) => <p key={i}><strong>{x.from === 'visitor' ? 'Visitor' : 'Assistant'}:</strong> {x.text}</p>)}<Btn small outline color={RED} onClick={() => send(k.id, 'DELETE', `/kept/${k.id}`, undefined, 'Deleted.')}>Delete</Btn></div></details></li>)}</ul>}
        </Card>
      </>}
    </div>
  );
}
