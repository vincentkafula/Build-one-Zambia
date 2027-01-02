import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Maximize2, Mic, MicOff, Minimize2, PhoneOff, RotateCcw, Send, ThumbsDown, ThumbsUp, Video, Volume2, VolumeX, X } from 'lucide-react';
import { API_BASE } from '../../lib/apiBase';
import { canListen, isPhone, isVisitor, Listener, Speaker, voiceFor, voicesReady, type Screen, type Voice } from './speech';
import { Face } from './face';
import { Recordings } from './clips';

interface Info { on: boolean; greeting: string; photo: string | null; languages: { id: string; name: string; own: string; speech: string }[]; smart: boolean; voice: Voice & { greeting: string | null }; video: boolean; own?: { idle: string; greeting: { text: string; audio: string } } | null; minutes: number; idleSeconds: number; keep: number; learn?: boolean }
interface Line { id: number; from: 'visitor' | 'assistant'; text: string; audio?: string; source?: { title: string; url: string } | null; rated?: boolean }
type Status = 'ready' | 'connecting' | 'listening' | 'processing' | 'speaking' | 'interrupted' | 'ended';
const LABEL: Record<Status, string> = { ready: 'Ready to talk', connecting: 'Connecting', listening: 'Listening', processing: 'Processing', speaking: 'Speaking', interrupted: 'Connection interrupted', ended: 'Conversation ended' };
const DOT: Record<Status, string> = { ready: '#6b7280', connecting: '#EF7D00', listening: '#198A00', processing: '#EF7D00', speaking: '#007F3D', interrupted: '#DE2010', ended: '#6b7280' };
const GREEN = '#007F3D', OSWALD = { fontFamily: 'Oswald, sans-serif' };
const ASK = ['Who is Vincent Kafula?', 'What is your plan for jobs?', 'How can I join?'];
const post = (path: string, body: unknown, signal?: AbortSignal) => fetch(`${API_BASE}/talk/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });

/** Bars that move with the visitor's voice, or calmly when the microphone cannot be measured. */
function Wave({ status, level }: { status: Status; level: React.RefObject<number> }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, bars = [...(box.current?.children || [])] as HTMLElement[];
    let f = 0, v = 0;
    const draw = (t: number) => {
      const live = status === 'speaking' ? 0.45 + 0.3 * Math.sin(t / 130) * Math.sin(t / 410) : status === 'listening' ? Math.max(0.08, level.current ?? 0) : 0.04;
      v += (live - v) * 0.25;
      bars.forEach((b, i) => { b.style.transform = `scaleY(${Math.max(0.1, Math.min(1, v * (1.1 + Math.sin(t / 150 + i * 1.3)) * (1 - Math.abs(i - 8) / 14)))})`; });
      if (!still) f = requestAnimationFrame(draw);
    };
    f = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(f);
  }, [status, level]);
  return <div ref={box} aria-hidden="true" className="flex items-center justify-center gap-[3px] h-9">{Array.from({ length: 17 }, (_, i) => <span key={i} className="w-1 h-full rounded-full" style={{ backgroundColor: i % 2 ? '#ffffff' : '#ffdc66', transform: 'scaleY(0.1)' }} />)}</div>;
}
const Round = ({ label, on, color = '#ffffff', ink = '#14402A', children, ...p }: { label: string; on?: boolean; color?: string; ink?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" aria-label={label} title={label} aria-pressed={on} {...p} className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 disabled:opacity-50" style={{ backgroundColor: color, color: ink, border: '1.5px solid #cfe5d8' }}>{children}</button>
);

/** The AI assistant of Vincent Kafula: a spoken conversation with subtitles, and always also in writing. */
export function TalkAssistant({ onClose, onChat }: { onClose: () => void; onChat: () => void }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [status, setStatus] = useState<Status>('ready');
  const [lines, setLines] = useState<Line[]>([]);
  const [caption, setCaption] = useState('');
  const [note, setNote] = useState('');
  const [text, setText] = useState('');
  const [mic, setMic] = useState(false);
  const [sound, setSound] = useState(true);
  const [big, setBig] = useState(false);
  const [language, setLanguage] = useState('en');
  const [agreed, setAgreed] = useState(false);
  const [video, setVideo] = useState<string | null>(null);
  // The live face: 'off', 'joining' or 'on'.
  const [live, setLive] = useState<'off' | 'joining' | 'on'>('off');
  const [camera, setCamera] = useState(false);
  // His own recordings: 'quiet' while he listens, 'speaks' while an answer plays.
  const [own, setOwn] = useState<'' | 'quiet' | 'speaks'>('');
  const faceRef = useRef<Screen | null>(null), idle = useRef<HTMLVideoElement>(null), screen = useRef<HTMLVideoElement>(null), self = useRef<HTMLVideoElement>(null), selfStream = useRef<MediaStream | null>(null);
  const token = useRef(''), status_ = useRef<Status>('ready'), micOn = useRef(false), stop = useRef<AbortController | null>(null), now = useRef('');
  const listener = useRef<Listener | null>(null), speaker = useRef<Speaker | null>(null), level = useRef(0), stream = useRef<MediaStream | null>(null), lastUse = useRef(0), until = useRef(0), n = useRef(0);
  const box = useRef<HTMLDivElement>(null), log = useRef<HTMLDivElement>(null);
  const go = (s: Status) => { status_.current = s; setStatus(s); };
  const running = !['ready', 'ended', 'connecting'].includes(status);
  const lang = info?.languages.find(l => l.id === language);

  const load = useCallback(() => fetch(`${API_BASE}/talk`).then(r => (r.ok ? r.json() : Promise.reject())).then(setInfo).catch(() => setNote('The assistant cannot be reached right now. Please check your internet, or use the chat.')), []);
  useEffect(() => { load(); box.current?.focus(); }, [load]);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [lines, caption]);

  const closeMic = () => { listener.current?.stop(); listener.current = null; stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; level.current = 0; };
  const closeCamera = () => { selfStream.current?.getTracks().forEach(t => t.stop()); selfStream.current = null; setCamera(false); };
  const closeFace = () => { if (speaker.current) speaker.current.face = null; faceRef.current?.close(); faceRef.current = null; setLive('off'); setOwn(''); idle.current?.pause(); speaker.current?.hush(false); };
  const end = useCallback((why = '') => {
    stop.current?.abort(); speaker.current?.stop(); closeFace(); closeCamera(); closeMic(); micOn.current = false; setMic(false); setVideo(null); setCaption('');
    if (token.current) { const t = token.current; token.current = ''; post('end', { token: t }).catch(() => {}); }
    if (!['ready', 'connecting'].includes(status_.current)) go('ended');
    if (why) setNote(why);
  }, []);
  // Leaving the page ends the conversation, and with it the microphone.
  useEffect(() => { const bye = () => { if (token.current) navigator.sendBeacon?.(`${API_BASE}/talk/end`, new Blob([JSON.stringify({ token: token.current })], { type: 'application/json' })); }; window.addEventListener('pagehide', bye); return () => { window.removeEventListener('pagehide', bye); end(); }; }, [end]);
  useEffect(() => {
    if (!running || !info) return;
    const t = setInterval(() => {
      if (Date.now() > until.current) end(`The conversation has reached its limit of ${info.minutes} minutes. You can start a new one.`);
      else if (!video && !speaker.current?.speaking && status_.current !== 'processing' && Date.now() - lastUse.current > info.idleSeconds * 1000) end('I ended the conversation because it was quiet for a while. You can start again at any time.');
    }, 2000);
    return () => clearInterval(t);
  }, [running, info, video, end]);

  const rest = () => { if (['ended', 'ready'].includes(status_.current)) return; setCaption(''); now.current = ''; lastUse.current = Date.now(); go('listening'); listener.current?.forget(); if (micOn.current) listener.current?.start(); };
  const quiet = () => { stop.current?.abort(); speaker.current?.stop(); };

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || !token.current) return;
    quiet(); setNote(''); setText(''); lastUse.current = Date.now();
    // "Say that again" needs no new answer.
    if (/^(please )?(repeat( that)?|say (that|it) again|can you repeat.*|pardon|sorry\?)[.!? ]*$/i.test(q)) { const last = [...lines].reverse().find(l => l.from === 'assistant'); if (last) return sayAgain(last); }
    const id = ++n.current, mine = new AbortController();
    stop.current = mine;
    setLines(l => [...l, { id: ++n.current, from: 'visitor', text: q }, { id, from: 'assistant', text: '' }]);
    setCaption(''); go('processing'); now.current = '';
    if (isPhone()) listener.current?.stop();
    let all = '', spoken = 0, source: Line['source'] = null, problem = '', audio = '';
    // Each finished sentence goes to the voice at once, so it starts before the whole answer is there.
    const speakNew = (last: boolean) => {
      if (audio) return;
      const part = all.slice(spoken), m = last ? part : (part.match(/^[\s\S]*[.!?…。！？](?=\s|$)/)?.[0] ?? '');
      if (!m.trim() || (!last && m.length < 25)) return;
      spoken += m.length; now.current = all;
      m.split(/(?<=[.!?…])\s+|(?<=[。！？])/u).forEach(s => speaker.current?.add(s));
    };
    try {
      const r = await post('ask', { token: token.current, text: q }, mine.signal);
      if (!r.ok || !r.body) throw new Error();
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let left = ''; ;) {
        const { done, value } = await reader.read();
        if (done) break;
        const parts = (left + value).split('\n\n'); left = parts.pop() || '';
        for (const p of parts) {
          const e = JSON.parse(p.replace(/^data: /, ''));
          if (e.audio) { audio = e.audio; now.current = all; speaker.current?.play(audio); }
          if (e.text) { all += e.text; if (audio) now.current = all; setLines(l => l.map(x => (x.id === id ? { ...x, text: all } : x))); if (!info?.voice.own || info.voice.live) speakNew(false); }
          if (e.source) source = e.source;
          if (e.error) problem = e.error;
          if (e.ended) { end(e.error); return; }
        }
      }
      speakNew(true);
      if (problem && !all) throw new Error(problem);
      setLines(l => l.map(x => (x.id === id ? { ...x, source, audio } : x)));
      if (!speaker.current?.speaking) rest();
    } catch (e) {
      if (mine.signal.aborted) { setLines(l => l.filter(x => x.id !== id || x.text)); return; }
      setLines(l => l.filter(x => x.id !== id || x.text)); go('interrupted'); setNote((e as Error).message || 'The connection was interrupted. Please ask again.');
      lastUse.current = Date.now(); if (micOn.current) listener.current?.start();
    }
  };
  const askNow = useRef(ask); askNow.current = ask;
  const sayAgain = (l: { text: string; audio?: string | null }) => { quiet(); now.current = l.text; if (l.audio) speaker.current?.play(l.audio); else l.text.split(/(?<=[.!?…])\s+/).forEach(s => speaker.current?.add(s)); if (!speaker.current?.speaking) rest(); };

  const openMic = async () => {
    if (!lang?.speech || !canListen()) { setNote(lang?.speech ? 'This browser cannot listen. Please use Chrome, Edge or Safari for a spoken conversation. You can write here.' : `I cannot listen to ${lang?.name} yet. You can write here.`); return false; }
    try {
      // Asking here shows the browser's own question. It also cleans the sound and gives us the level for the bars.
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (isPhone()) s.getTracks().forEach(t => t.stop());
      else {
        stream.current = s;
        const ctx = new AudioContext(), a = ctx.createAnalyser(), d = new Uint8Array(256);
        a.fftSize = 512; ctx.createMediaStreamSource(s).connect(a);
        const measure = () => { if (stream.current !== s) { ctx.close(); return; } a.getByteTimeDomainData(d); level.current = Math.min(1, d.reduce((m, x) => Math.max(m, Math.abs(x - 128)), 0) / 50); requestAnimationFrame(measure); };
        measure();
      }
    } catch { setNote('The microphone is blocked or not connected. Allow it in the address bar of your browser to speak, or write here.'); return false; }
    listener.current = new Listener(lang.speech,
      t => { lastUse.current = Date.now(); if (speaker.current?.speaking || status_.current === 'processing') { if (!isVisitor(t, now.current)) { listener.current?.forget(); return; } quiet(); go('listening'); } setCaption(t); },
      t => { if (!speaker.current?.speaking || isVisitor(t, now.current)) askNow.current(t); },
      why => { closeMic(); micOn.current = false; setMic(false); setNote(why === 'blocked' ? 'The microphone is blocked. You can write here.' : why === 'language' ? 'Your browser cannot listen to this language. You can write here.' : 'The listening service of your browser cannot be reached. You can write here.'); });
    micOn.current = true; setMic(true);
    return true;
  };
  const toggleMic = async () => {
    if (mic) { closeMic(); micOn.current = false; setMic(false); setCaption(''); return; }
    if (await openMic() && !speaker.current?.speaking) { go('listening'); listener.current?.start(); }
  };

  /** Brings the live face to the screen. Without it the conversation goes on with the voice and the photo. */
  const joinFace = async () => {
    setLive('joining');
    let made: Face | null = null;
    try {
      const r = await post('video', { token: token.current }), d = await r.json();
      if (!r.ok) throw new Error(d.error);
      if (d.own) {
        const r = new Recordings(screen.current!, x => setOwn(o => (o ? (x ? 'speaks' : 'quiet') : '')));
        faceRef.current = r; speaker.current!.face = r; setOwn('quiet'); setLive('on');
        if (screen.current) screen.current.muted = false;
        idle.current?.play().catch(() => {});
        return true;
      }
      if (d.url) { quiet(); closeMic(); micOn.current = false; setMic(false); setLive('off'); setVideo(d.url); go('listening'); return true; }
      const face_ = made = new Face(screen.current!, () => { quiet(); closeFace(); post('video/end', { token: token.current }).catch(() => {}); setNote('The video has ended. You can go on with the voice.'); rest(); });
      faceRef.current = made;
      await face_.connect(d.session);
      if (!token.current || faceRef.current !== made) { face_.close(); return false; }
      if (screen.current) screen.current.muted = false;
      speaker.current!.face = made; setLive('on');
      return true;
    } catch {
      if (faceRef.current === made) { faceRef.current = null; setLive('off'); }
      if (token.current) { post('video/end', { token: token.current }).catch(() => {}); setNote('The video cannot start right now, perhaps because other visitors are using it. You can talk with the voice.'); }
      return false;
    }
  };
  const toggleCamera = async () => {
    if (camera) return closeCamera();
    try { selfStream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 320 } }); setCamera(true); } catch { setNote('Your camera is blocked or not connected. The conversation works without it.'); }
  };
  useEffect(() => { if (camera && self.current) self.current.srcObject = selfStream.current; }, [camera]);

  const begin = async (withVoice: boolean, withFace = false) => {
    if (!info) return;
    setNote(''); setLines([]); go('connecting'); setSound(withVoice); if (withFace) { setBig(true); /* Phones let a video play sound only after a touch. */ const v = screen.current; if (v) { if (info.own) { v.src = info.own.greeting.audio; v.play().catch(() => {}); v.pause(); } else v.play().catch(() => {}); } }
    const voice = new Speaker(lang?.speech || 'en-ZA', info.voice, () => { go('speaking'); if (micOn.current && !isPhone()) listener.current?.start(); }, () => { if (status_.current === 'speaking') rest(); });
    voice.unlock();
    try {
      const r = await post('start', { language, agreed }), d = await r.json();
      if (!r.ok) throw new Error(d.error);
      token.current = d.token; until.current = Date.now() + info.minutes * 60_000; lastUse.current = Date.now();
      voice.token = d.token;
      speaker.current = voice; voice.muted = !withVoice;
      let hello: { text: string; audio?: string | null } = { text: info.greeting, audio: info.voice.greeting };
      if (withFace) { const on = await joinFace(); if (!token.current) return; if (on && info.own) hello = info.own.greeting; }
      if (withVoice) { await voicesReady(); await openMic(); if (!info.voice.own && lang && !voiceFor(lang.speech || 'en-ZA')) setNote(`Your device has no voice for ${lang.name}. I will answer in writing.`); }
      setLines([{ id: ++n.current, from: 'assistant', text: hello.text }]);
      if (withVoice) { go('listening'); sayAgain(hello); } else rest();
    } catch (e) { go('ready'); setNote((e as Error).message || 'I could not start. Please try again.'); }
  };
  const startVideo = async () => {
    setNote('');
    quiet(); rest(); setBig(true); await joinFace();
  };
  const stopVideo = () => { quiet(); closeFace(); closeCamera(); setVideo(null); post('video/end', { token: token.current }).catch(() => {}); rest(); };
  const rate = (l: Line, good: boolean) => { setLines(x => x.map(y => (y.id === l.id ? { ...y, rated: true } : y))); post('rate', { token: token.current, good }).catch(() => {}); };
  const toggleSound = () => { const s = !sound; setSound(s); if (live === 'on' && screen.current) { screen.current.muted = !s; if (own) speaker.current?.hush(!s); return; } if (speaker.current) { speaker.current.muted = !s; if (!s && speaker.current.speaking) { quiet(); rest(); } } };
  const shut = () => { end(); onClose(); };

  const face = info?.photo ? `${API_BASE}/talk/photo?v=${encodeURIComponent(info.photo)}` : '/images/ai-assistant.webp';
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-label="Vincent, AI assistant of Vincent Kafula" onKeyDown={e => { if (e.key === 'Escape') { if (big) setBig(false); else shut(); } }}
      className={`bg-white overflow-hidden flex flex-col outline-none ${big ? 'fixed inset-0 z-[110] lg:flex-row' : 'mb-3 rounded-2xl'}`}
      style={{ fontFamily: 'Open Sans, sans-serif', ...(big ? {} : { width: 'min(400px, calc(100vw - 32px))', height: 'min(680px, calc(100svh - 150px))', boxShadow: '0 20px 50px rgba(0,60,30,0.3)', border: '1px solid #cfe5d8' }) }}>
      <div className={`relative shrink-0 overflow-hidden ${big ? `${live === 'off' ? 'h-[46svh]' : 'h-[56svh]'} lg:h-full lg:w-[62%]` : running ? 'h-[200px]' : 'h-[230px]'}`} style={{ backgroundColor: '#dfeee6' }}>
        {video
          ? <iframe title="AI assistant with a moving face" src={video} allow="microphone; camera; autoplay; display-capture" className="w-full h-full border-0" />
          : <img src={face} alt="Vincent Kafula. This picture stands for the AI assistant, he is not here live." className="w-full h-full object-cover" style={{ objectPosition: big ? '50% 18%' : '50% 3%' }} />}
        {/* Always here, because the connection needs it before the picture comes. */}
        {info?.own && <video ref={idle} src={info.own.idle} loop muted playsInline preload={live === 'off' ? 'metadata' : 'auto'} aria-label="Recorded picture of Vincent Kafula while you speak. He is not here live." className={`absolute inset-0 w-full h-full object-cover ${own ? '' : 'invisible'}`} style={{ objectPosition: '50% 20%' }} />}
        <video ref={screen} id="boz-live-face" autoPlay={!info?.own} playsInline aria-label={info?.own ? 'Vincent Kafula speaks in a recording.' : 'Moving picture of the AI assistant. It is made by a computer.'} className={`absolute inset-0 w-full h-full object-cover ${(own ? own === 'speaks' : live === 'on') ? '' : 'invisible'}`} style={{ objectPosition: '50% 20%' }} />
        {camera && <video ref={self} autoPlay playsInline muted aria-label="Your own camera. Only you see it." className="absolute right-3 bottom-14 w-20 sm:w-36 aspect-[3/4] sm:aspect-video object-cover rounded-xl" style={{ border: '2px solid #fff', transform: 'scaleX(-1)' }} />}
        {live === 'joining' && <p className="absolute inset-x-0 bottom-14 text-center"><span className="px-3 py-1.5 rounded-full text-sm font-semibold bg-white" style={{ color: '#14402A' }}>The video call is starting...</span></p>}
        <span className={`absolute left-3 px-2.5 py-1 rounded-full text-xs font-bold ${video || big ? 'top-3' : 'bottom-14'}`} style={{ backgroundColor: '#ffffff', color: '#14402A' }}>{own === 'speaks' ? 'Recorded by Vincent Kafula, not live' : own && status === 'speaking' ? 'Vincent, AI answer, voice made with a computer' : 'Vincent Kafula, AI assistant'}</span>
        <div className="absolute right-2 top-2 flex gap-1.5">
          <button type="button" aria-label={big ? 'Smaller window' : 'Full screen'} title={big ? 'Smaller window' : 'Full screen'} onClick={() => setBig(!big)} className="w-9 h-9 rounded-full bg-white flex items-center justify-center" style={{ color: '#14402A' }}>{big ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}</button>
          <button type="button" aria-label="Close" title="Close" onClick={shut} className="w-9 h-9 rounded-full bg-white flex items-center justify-center" style={{ color: '#14402A' }}><X className="w-5 h-5" /></button>
        </div>
        {!video && <div className="absolute inset-x-0 bottom-0 px-3 py-1.5" style={{ backgroundColor: GREEN }}>
          <div className="flex items-center gap-3"><p role="status" className="flex items-center gap-2 text-sm font-semibold text-white"><span className="w-3 h-3 rounded-full" style={{ backgroundColor: DOT[status], border: '2px solid #fff' }} />{status === 'listening' && !mic ? 'Ready for your question' : LABEL[status]}</p><div className="ml-auto"><Wave status={status} level={level} /></div></div>
        </div>}
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        {status === 'ready' || (status === 'connecting' && !big) ? (
          <div className="flex-1 overflow-y-auto p-5 text-gray-900">
            <h2 className="text-xl font-bold mb-2" style={OSWALD}>Talk with Vincent</h2>
            {note && <p role="alert" className="mb-3 p-3 rounded-lg text-sm" style={{ backgroundColor: '#fee2e2', color: '#991b1b' }}>{note}</p>}
            {info && !info.on ? <p className="text-sm">The assistant is switched off at the moment. You can use the website chat.</p> : <>
              <p className="text-sm mb-4">Vincent is the AI assistant of Vincent Kafula. Ask him about our plans, the promises of other parties, or how to take part. {info?.voice.own ? 'You hear his voice, made with a computer. He is not here live.' : 'You speak with a computer, not with Vincent Kafula himself.'}</p>
              {info && info.languages.length > 1 && <label className="block text-sm font-semibold mb-3">Language<select value={language} onChange={e => setLanguage(e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-base font-normal">{info.languages.map(l => <option key={l.id} value={l.id}>{l.own}{l.speech ? '' : ' (in writing)'}</option>)}</select></label>}
              <div className="grid gap-2">
                {info?.video && <button type="button" disabled={status === 'connecting'} onClick={() => begin(true, true)} className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-lg text-white font-semibold disabled:opacity-60" style={{ backgroundColor: GREEN }}><Video className="w-5 h-5" />Start video call</button>}
                <button type="button" disabled={!info || status === 'connecting'} onClick={() => begin(true)} className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-lg font-semibold disabled:opacity-60" style={info?.video ? { border: `1.5px solid ${GREEN}`, color: GREEN } : { backgroundColor: GREEN, color: '#fff' }}><Mic className="w-5 h-5" />{status === 'connecting' ? 'Connecting...' : info?.video ? 'Only voice' : 'Start talking'}</button>
                <button type="button" disabled={!info || status === 'connecting'} onClick={() => begin(false)} className="px-4 py-3 rounded-lg font-semibold disabled:opacity-60" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>I prefer to write</button>
              </div>
              {!!info?.keep && <label className="flex items-start gap-2 mt-4 text-sm"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-1" /><span>The party may keep this conversation in writing for {info.keep} days, to improve its answers. This is your choice.</span></label>}
              <p className="text-xs text-gray-600 mt-4">{info?.keep ? 'Without this, your conversation is not kept.' : 'We do not keep your conversation.'}{info?.learn && ' Only a question that I cannot answer is saved, without your name, so that I can learn.'} Your browser turns your voice into words, and some browsers use a service of Google, Microsoft or Apple for that. {info?.own && 'In a video call you see recordings that Vincent Kafula made himself. A computer chooses the one that fits. Your camera stays on your own device. '}{info?.video && !info.own && 'In a video call the company Anam makes the moving picture. It does not get your voice or your camera. '}Please do not say personal numbers or passwords. <a href="/privacy" className="underline" style={{ color: GREEN }}>Privacy Policy</a></p>
            </>}
            <button type="button" onClick={() => { end(); onChat(); }} className="mt-4 text-sm font-semibold underline" style={{ color: GREEN }}>Join the party, track an order or reach a person</button>
          </div>
        ) : <>
          <div ref={log} aria-live="polite" className="flex-1 overflow-y-auto p-4 space-y-3" style={{ backgroundColor: '#f3f8f5' }}>
            {lines.filter(l => l.text).map(l => (
              <div key={l.id} className={l.from === 'visitor' ? 'flex justify-end' : ''}>
                <div className="max-w-[90%] w-fit">
                  <p className={`rounded-2xl px-3.5 py-2.5 break-words ${big ? 'text-lg' : 'text-sm'}`} style={l.from === 'visitor' ? { backgroundColor: GREEN, color: '#fff' } : { backgroundColor: '#fff', color: '#111827', border: '1px solid #dbe9e1' }}>{l.text}</p>
                  {l.source && <a href={l.source.url} target="_blank" rel="noreferrer" className="block mt-1 text-xs underline" style={{ color: GREEN }}>Read more: {l.source.title}</a>}
                  {l.source !== undefined && <div className="flex items-center gap-1 mt-1">
                    <button type="button" aria-label="Say it again" title="Say it again" onClick={() => sayAgain(l)} className="p-1.5 text-gray-600"><RotateCcw className="w-4 h-4" /></button>
                    {l.rated ? <span className="text-xs text-gray-600">Thank you</span> : <><button type="button" aria-label="Good answer" title="Good answer" onClick={() => rate(l, true)} className="p-1.5 text-gray-600"><ThumbsUp className="w-4 h-4" /></button><button type="button" aria-label="Bad answer" title="Bad answer" onClick={() => rate(l, false)} className="p-1.5 text-gray-600"><ThumbsDown className="w-4 h-4" /></button></>}
                  </div>}
                </div>
              </div>
            ))}
            {lines.length === 1 && status !== 'ended' && <div className="flex flex-wrap gap-2">{ASK.map(q => <button key={q} type="button" onClick={() => ask(q)} className="px-3 py-2 rounded-full text-sm font-semibold bg-white" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>{q}</button>)}</div>}
            {status === 'connecting' && <p className="text-sm text-gray-600">Connecting...</p>}
            {status === 'processing' && <p className="text-sm text-gray-600">One moment...</p>}
            {caption && <p className="flex justify-end"><span className="max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm italic" style={{ border: `1.5px dashed ${GREEN}`, color: '#14402A' }}>{caption}</span></p>}
            {note && <p role="alert" className="p-3 rounded-lg text-sm" style={{ backgroundColor: '#fff7ed', color: '#7c2d12' }}>{note}</p>}
          </div>
          {status === 'ended'
            ? <div className="p-3 border-t border-gray-200 grid grid-cols-2 gap-2 shrink-0"><button type="button" onClick={() => { go('ready'); setNote(''); load(); }} className="px-3 py-3 rounded-lg text-white font-semibold text-sm" style={{ backgroundColor: GREEN }}>Start again</button><button type="button" onClick={() => { end(); onChat(); }} className="px-3 py-3 rounded-lg font-semibold text-sm" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>Website chat</button></div>
            : <div className="p-3 border-t border-gray-200 shrink-0">
              {!video && <form className="flex gap-2 mb-3" onSubmit={e => { e.preventDefault(); ask(text); }}>
                <input aria-label="Write your question" value={text} maxLength={600} onChange={e => { setText(e.target.value); lastUse.current = Date.now(); }} placeholder="Or write your question" className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-gray-300 text-base sm:text-sm text-gray-900" />
                <button type="submit" disabled={!text.trim()} aria-label="Send" className="px-3.5 rounded-lg text-white disabled:opacity-50" style={{ backgroundColor: GREEN }}><Send className="w-5 h-5" /></button>
              </form>}
              <div className="flex items-center justify-center gap-3">
                {video ? <button type="button" onClick={stopVideo} className="px-4 h-12 rounded-full font-semibold text-sm" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>Back to voice only</button> : <>
                  {status === 'speaking' && <button type="button" onClick={() => { quiet(); rest(); }} className="px-4 h-12 rounded-full font-semibold text-sm" style={{ border: '1.5px solid #cfe5d8', color: '#14402A' }}>Stop talking</button>}
                  <Round label={mic ? 'Turn the microphone off' : 'Turn the microphone on'} on={mic} onClick={toggleMic} color={mic ? GREEN : '#ffffff'} ink={mic ? '#ffffff' : '#14402A'}>{mic ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}</Round>
                  <Round label={sound ? 'Turn the sound off' : 'Turn the sound on'} on={sound} onClick={toggleSound}>{sound ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}</Round>
                  {live === 'on' && <Round label={camera ? 'Turn your camera off' : 'Turn your camera on. Only you see it'} on={camera} onClick={toggleCamera} color={camera ? GREEN : '#ffffff'} ink={camera ? '#ffffff' : '#14402A'}>{camera ? <Camera className="w-5 h-5" /> : <CameraOff className="w-5 h-5" />}</Round>}
                  {info?.video && live === 'off' && <Round label="Start the video" onClick={startVideo}><Video className="w-5 h-5" /></Round>}
                </>}
                <Round label="End the conversation" onClick={() => end()} color="#dc2626" ink="#ffffff"><PhoneOff className="w-5 h-5" /></Round>
              </div>
            </div>}
        </>}
      </div>
    </div>
  );
}
