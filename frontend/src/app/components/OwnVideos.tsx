import { useEffect, useRef, useState } from 'react';
import { API_BASE } from '../lib/apiBase';
import { Btn, Card, Dialog, Empty, field, Field, GREEN, Notice, RED, useAct, when } from './social/kit';

export interface ClipItem { id: string; title: string; script: string; hint?: string; lesson?: boolean; needed: boolean; clip: { url: string; at: string; size: number; text: string; old: boolean } | null }
const LONGEST = 90, KINDS = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const kind = () => (typeof MediaRecorder === 'undefined' ? '' : KINDS.find(k => MediaRecorder.isTypeSupported(k)) || '');

/** Checks that a browser can really show the video before it is sent. */
const check = (url: string) => new Promise<void>((ok, no) => {
  const v = document.createElement('video'), t = setTimeout(() => no(new Error('This video could not be opened.')), 15_000);
  v.muted = true; v.preload = 'auto';
  v.onloadeddata = () => { clearTimeout(t); v.videoWidth ? ok() : no(new Error('This file has no picture.')); };
  v.onerror = () => { clearTimeout(t); no(new Error('Browsers cannot play this video. Please record it here, or save it as MP4 (H.264).')); };
  v.src = url;
});

/** Camera, the words to read, and the finished recording to look at before it is saved. */
function Studio({ item, onClose, onSaved }: { item: ClipItem; onClose: () => void; onSaved: (data: unknown) => void }) {
  const [step, setStep] = useState<'start' | 'camera' | 'count' | 'record' | 'look'>('start'), [words, setWords] = useState(item.clip && !item.clip.old ? item.clip.text || item.script : item.script), [left, setLeft] = useState(0);
  const [made, setMade] = useState<{ blob: Blob; url: string } | null>(null);
  const view = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), rec = useRef<MediaRecorder | null>(null), timer = useRef(0), gone = useRef(false);
  const { act, busy, shown } = useAct();
  const idle = item.id === 'idle';
  const off = () => { clearInterval(timer.current); if (rec.current?.state === 'recording') { rec.current.onstop = null; rec.current.stop(); } stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  useEffect(() => { gone.current = false; return () => { gone.current = true; off(); }; }, []);
  useEffect(() => { const u = made?.url; return () => { if (u) URL.revokeObjectURL(u); }; }, [made]);
  useEffect(() => { if (view.current && ['camera', 'count', 'record'].includes(step)) view.current.srcObject = stream.current; }, [step]);

  const open = () => act('camera', async () => {
    if (!kind() || !navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot record. Please use Chrome, Edge or Safari, or choose a finished MP4 video.');
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: idle ? false : { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }).catch(() => { throw new Error('The camera or the microphone is blocked or not connected. Allow them in the address bar of your browser.'); });
    if (gone.current) { s.getTracks().forEach(t => t.stop()); return; }
    off(); stream.current = s; setMade(null); setStep('camera');
  });
  const tick = (from: number, done: () => void) => { clearInterval(timer.current); setLeft(from); let n = from; timer.current = window.setInterval(() => { setLeft(--n); if (n <= 0) { clearInterval(timer.current); done(); } }, 1000); };
  const record = () => {
    setStep('count');
    tick(3, () => {
      if (!stream.current) return;
      const r = rec.current = new MediaRecorder(stream.current, { mimeType: kind(), videoBitsPerSecond: 1_800_000, audioBitsPerSecond: 96_000 }), parts: Blob[] = [];
      r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => { off(); const blob = new Blob(parts, { type: r.mimeType.split(';')[0] }); setMade({ blob, url: URL.createObjectURL(blob) }); setStep('look'); };
      r.start(); setStep('record');
      tick(idle ? 20 : LONGEST, () => { if (r.state === 'recording') r.stop(); });
    });
  };
  const choose = (file?: File) => file && act('file', async () => {
    if (file.size > 30 * 1024 * 1024) throw new Error('This video is bigger than 30 MB. Please make it shorter.');
    if (!['video/mp4', 'video/webm'].includes(file.type)) throw new Error('Please use an MP4 video. On an iPhone, record it here in the browser.');
    const url = URL.createObjectURL(file);
    try { await check(url); } catch (e) { URL.revokeObjectURL(url); throw e; }
    off(); setMade({ blob: file, url }); setStep('look');
  });
  const save = () => made && act('save', async () => {
    const r = await fetch(`${API_BASE}/talk/admin/clips/${item.id}?${new URLSearchParams({ text: words })}`, { method: 'POST', headers: { 'Content-Type': made.blob.type, Authorization: `Bearer ${sessionStorage.getItem('boz_session_token') || ''}` }, body: made.blob });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(x.error || 'The video could not be saved. Please try again.');
    onSaved(x);
  });
  const running = step === 'count' || step === 'record';
  return (
    <Dialog title={item.title} onClose={onClose} wide>
      {shown}
      {item.hint && <p className="text-sm text-gray-800 mb-3">{item.hint}</p>}
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <div>
          <div className="relative rounded-xl overflow-hidden aspect-video flex items-center justify-center" style={{ backgroundColor: '#e7f4ec' }}>
            {step === 'start' && <p className="p-5 text-center text-sm text-gray-800">Sit in a quiet room with light on your face. Keep your head and shoulders in the picture, and look into the camera.</p>}
            {(step === 'camera' || running) && <video ref={view} autoPlay muted playsInline aria-label="Your camera" className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />}
            {step === 'look' && made && <video key={made.url} src={made.url} controls playsInline aria-label="Your recording" className="w-full h-full object-contain" />}
            {step === 'count' && <span role="status" className="absolute inset-0 flex items-center justify-center text-7xl font-bold text-white" style={{ textShadow: '0 2px 12px rgba(0,0,0,.6)' }}>{left}</span>}
            {step === 'record' && <span role="status" className="absolute left-3 top-3 px-3 py-1 rounded-full text-sm font-bold text-white" style={{ backgroundColor: RED }}>Recording, {left} seconds left</span>}
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {step === 'start' && <><Btn busy={busy === 'camera'} onClick={open}>Open the camera</Btn><label className="px-4 py-2.5 rounded-lg text-sm font-semibold cursor-pointer" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>{busy === 'file' ? 'One moment...' : 'Choose a finished video'}<input type="file" accept="video/mp4,video/webm" className="sr-only" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }} /></label></>}
            {step === 'camera' && <Btn color={RED} onClick={record}>Start recording</Btn>}
            {step === 'record' && <Btn color={RED} onClick={() => rec.current?.state === 'recording' && rec.current.stop()}>Stop</Btn>}
            {step === 'look' && <><Btn busy={busy === 'save'} onClick={save}>Save this video</Btn><Btn outline busy={busy === 'camera'} onClick={open}>Record again</Btn></>}
          </div>
        </div>
        {!idle && <div>
          {running ? <p className="text-2xl leading-relaxed font-semibold text-gray-900">{words}</p>
            : <Field label="What you say" hint="Change it until it sounds like you. Visitors read these words as subtitles, so they must be the words you say."><textarea className={`${field} !text-base`} rows={9} maxLength={900} value={words} onChange={e => setWords(e.target.value)} /></Field>}
        </div>}
      </div>
    </Dialog>
  );
}

/** His own videos for the video conversation. */
export function OwnVideos({ items, ready, on, size, busy, onData, onSwitch, onRemove }: { items: ClipItem[]; ready: boolean; on: boolean; size: number; busy: string; onData: (x: unknown, done: string) => void; onSwitch: (on: boolean) => void; onRemove: (id: string) => void }) {
  const [open, setOpen] = useState<ClipItem | null>(null), [show, setShow] = useState<'todo' | 'done'>('todo'), [find, setFind] = useState(''), [n, setN] = useState(12);
  const good = (i: ClipItem) => !!i.clip && !i.clip.old, done = items.filter(good).length;
  const list = items.filter(i => (show === 'done') === good(i) && (!find || `${i.title} ${i.script}`.toLowerCase().includes(find.toLowerCase())));
  const save = (x: unknown) => {
    const now = (x as { clips: { items: ClipItem[] } }).clips.items, at = now.findIndex(i => i.id === open?.id), next = [...now.slice(at + 1), ...now.slice(0, at)].find(i => !good(i));
    onData(x, 'Saved.'); setOpen(next || null);
  };
  return <>
    <Card title="Video conversation with your own recordings">
      <p className="text-sm text-gray-800 mb-3">You record each answer once, with your real face and your real voice. A visitor asks by video, and the computer plays the answer of yours that fits. No other company is needed and it costs nothing for each call. Visitors see that it is recorded and not live.</p>
      <div className="h-3 rounded-full overflow-hidden mb-2" style={{ backgroundColor: '#dfeee6' }} role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done} aria-label="Recorded"><div className="h-full" style={{ width: `${(done / Math.max(1, items.length)) * 100}%`, backgroundColor: GREEN }} /></div>
      <p className="text-sm text-gray-900 mb-4"><strong>{done} of {items.length} recorded</strong>, {(size / 1048576).toFixed(0)} MB of 1,500 MB. An answer without a video is given with your copied voice or in writing, and the picture stays quiet.</p>
      {!ready && <div className="mb-3"><Notice>Record "Listening quietly" and "Your welcome" first. Then you can switch the video conversation on.</Notice></div>}
      <Btn color={on && ready ? RED : GREEN} disabled={!ready} busy={busy === 'save'} onClick={() => onSwitch(!on)}>{on && ready ? 'Switch the video conversation off' : 'Switch the video conversation on'}</Btn>
    </Card>
    <Card title="Your answers">
      <div className="flex flex-wrap gap-2 mb-3">{([['todo', `To record (${items.length - done})`], ['done', `Recorded (${done})`]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setN(12); }} className="px-3 py-2 rounded-full text-sm font-semibold" style={{ backgroundColor: show === k ? GREEN : '#fff', color: show === k ? '#fff' : '#374151', border: `1.5px solid ${show === k ? GREEN : '#d1d5db'}` }}>{l}</button>)}</div>
      <div className="max-w-md mb-2"><Field label="Search"><input className={field} value={find} onChange={e => { setFind(e.target.value); setN(12); }} placeholder="For example: jobs" /></Field></div>
      {list.length ? <ul className="divide-y divide-gray-200">{list.slice(0, n).map(i => <li key={i.id} className="py-4 flex flex-wrap gap-4 text-sm text-gray-900">
        {i.clip && <video src={`${i.clip.url}#t=0.5`} controls preload="metadata" playsInline aria-label={`Your video: ${i.title}`} className="w-56 aspect-video object-cover rounded-lg bg-gray-100" />}
        <div className="flex-1 min-w-60">
          <p className="font-bold text-base">{i.title}{i.needed && !i.clip && <span className="ml-2 px-2 py-0.5 rounded-full text-xs text-white" style={{ backgroundColor: RED }}>First</span>}</p>
          <p className="my-1.5">{i.clip && !i.clip.old ? i.clip.text || i.hint : i.script || i.hint}</p>
          {i.clip?.old && <p className="mb-2 font-semibold" style={{ color: '#9a3412' }}>The approved answer has changed. This video is not used until you record it again.</p>}
          {i.clip && <p className="text-xs text-gray-600 mb-2">{when(i.clip.at)}, {(i.clip.size / 1048576).toFixed(1)} MB</p>}
          <div className="flex flex-wrap gap-2"><Btn small outline={good(i)} onClick={() => setOpen(i)}>{i.clip ? 'Record again' : 'Record'}</Btn>{i.clip && <Btn small outline color={RED} onClick={() => confirm('Delete this video? This cannot be undone.') && onRemove(i.id)}>Delete</Btn>}</div>
        </div>
      </li>)}</ul> : <Empty>{show === 'done' ? 'No videos yet.' : 'Nothing left to record.'}</Empty>}
      {list.length > n && <div className="mt-3"><Btn outline onClick={() => setN(n + 12)}>Show more ({list.length - n})</Btn></div>}
      <p className="text-xs text-gray-600 mt-4">When you approve a lesson under Training, it appears here too.</p>
    </Card>
    {open && <Studio key={open.id} item={open} onClose={() => setOpen(null)} onSaved={save} />}
  </>;
}
