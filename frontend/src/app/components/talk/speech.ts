/** A picture that speaks: the live face of Anam, or his own recordings. */
export interface Screen { takes(url: string): boolean; say(url: string, started: () => void, ended: () => void): Promise<void>; stop(): void; close(): void }
import { API_BASE } from '../../lib/apiBase';

/* Listening and speaking with what the visitor's own browser offers. */

interface Result { isFinal: boolean; 0: { transcript: string } }
interface Recogniser { lang: string; continuous: boolean; interimResults: boolean; start(): void; abort(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const Engine = (): (new () => Recogniser) | undefined => { const w = window as unknown as Record<string, new () => Recogniser>; return w.SpeechRecognition || w.webkitSpeechRecognition; };
export const canListen = () => !!Engine();
export const canSpeak = () => 'speechSynthesis' in window;
/** Phones give the microphone to one listener at a time, and their loudspeaker is close to it. */
export const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

/**
 * Listens until it is stopped. `heard` gets what was said so far; `said` gets
 * the whole sentence after a short silence.
 */
export class Listener {
  private r: Recogniser | null = null;
  private on = false;
  private done = '';
  private timer = 0;
  private fails = 0;
  constructor(private lang: string, private heard: (t: string) => void, private said: (t: string) => void, private problem: (why: 'blocked' | 'network' | 'language') => void) {}
  start() {
    if (this.on) return;
    this.on = true; this.done = ''; this.open();
  }
  stop() { this.on = false; clearTimeout(this.timer); this.done = ''; const r = this.r; this.r = null; if (r) { r.onresult = r.onend = r.onerror = null; try { r.abort(); } catch { /* it had already stopped */ } } }
  /** Forgets what was heard so far, for example the assistant's own voice. */
  forget() { clearTimeout(this.timer); this.done = ''; }
  private open() {
    const E = Engine();
    if (!E || !this.on) return;
    const r = this.r = new E();
    r.lang = this.lang; r.continuous = !isPhone(); r.interimResults = true;
    r.onresult = e => {
      this.fails = 0;
      let open = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) this.done = `${this.done} ${t}`.trim(); else open += t; }
      const all = `${this.done} ${open}`.trim();
      if (!all) return;
      this.heard(all);
      clearTimeout(this.timer);
      // A finished sentence needs a shorter silence than one that is still open.
      this.timer = window.setTimeout(() => { if (!this.on) return; this.done = ''; this.said(all); }, open ? 1500 : 750);
    };
    r.onerror = e => {
      if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) { this.stop(); this.problem('blocked'); }
      else if (e.error === 'language-not-supported') { this.stop(); this.problem('language'); }
      else if (e.error === 'network' && ++this.fails > 2) { this.stop(); this.problem('network'); }
    };
    // Browsers stop listening after a while. As long as the conversation runs, we start again.
    r.onend = () => { if (this.on && this.r === r) window.setTimeout(() => { if (this.on && this.r === r) this.open(); }, 250); };
    try { r.start(); } catch { /* it is already listening */ }
  }
}

const voices = () => (canSpeak() ? speechSynthesis.getVoices() : []);
/** The list of voices comes late in some browsers. */
export const voicesReady = () => new Promise<void>(ok => { if (!canSpeak() || voices().length) return ok(); speechSynthesis.addEventListener('voiceschanged', () => ok(), { once: true }); setTimeout(ok, 1200); });
export function voiceFor(lang: string) {
  const all = voices(), short = lang.slice(0, 2).toLowerCase(), same = all.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(short));
  if (!same.length) return null;
  const score = (v: SpeechSynthesisVoice) => (v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase() ? 3 : /GB|KE|NG/i.test(v.lang) ? 2 : 0) + (/natural|neural|premium|enhanced|google/i.test(v.name) ? 3 : 0) + (/\b(male|luke|daniel|george|ryan|thomas|arthur|guy|james|chilemba|abeo)\b/i.test(v.name) ? 4 : 0) - (/female|eloquence|novelty|whisper|zarvox/i.test(v.name) ? 3 : 0);
  return [...same].sort((a, b) => score(b) - score(a))[0];
}

export interface Voice { speed: number; /** Only the voice of Vincent Kafula may be heard. */ own: boolean; /** The voice server can speak any sentence. */ live: boolean }
/**
 * Plays recordings and speaks sentences, one after the other. More can be added
 * while it speaks, and it can be stopped at any moment. With `own` nobody hears
 * the standard voice of the browser: a sentence without a recording stays in writing.
 */
export class Speaker {
  private queue: { text: string; sound: Promise<string | null> | null }[] = [];
  private busy = false;
  private round = 0;
  private audio: HTMLAudioElement | null = null;
  private waker = 0;
  muted = false;
  private low = false;
  /** Silent, but the picture goes on. */
  hush(on: boolean) { this.low = on; if (this.audio) this.audio.muted = on; }
  token = '';
  /** In a video call the moving picture speaks instead of the loudspeaker element. */
  face: Screen | null = null;
  constructor(private lang: string, private voice: Voice, private started: () => void, private idle: () => void) {}
  /** Phones allow sound only after a touch. Call this from the button that starts the conversation. */
  unlock() {
    if (!this.voice.own && canSpeak()) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
    this.audio = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='); this.audio.play().catch(() => {});
  }
  get speaking() { return this.busy || this.queue.length > 0; }
  /** A recording that is already on the website. */
  play(url: string) { if (!this.muted) this.push({ text: '', sound: Promise.resolve(url) }); }
  add(text: string) {
    const t = text.trim();
    if (!t || this.muted || (this.voice.own && !this.voice.live)) return;
    this.push({ text: t, sound: this.voice.live ? fetch(`${API_BASE}/talk/speak`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: this.token, text: t }) }).then(async r => (r.status === 200 ? URL.createObjectURL(await r.blob()) : null)).catch(() => null) : null });
  }
  private push(item: { text: string; sound: Promise<string | null> | null }) { this.queue.push(item); if (!this.busy) this.next(); }
  stop() {
    this.round++; this.queue = []; this.busy = false; clearInterval(this.waker);
    if (canSpeak()) speechSynthesis.cancel();
    this.face?.stop();
    if (this.audio) { this.audio.onended = this.audio.onerror = null; this.audio.pause(); }
  }
  private async next() {
    const item = this.queue.shift(), round = this.round;
    if (!item) { this.busy = false; this.idle(); return; }
    this.busy = true;
    const on = () => round === this.round;
    const sound = await item.sound;
    if (!on()) return;
    const ended = () => { clearInterval(this.waker); if (on()) this.next(); };
    if (sound && this.face?.takes(sound)) {
      const drop = () => { if (sound.startsWith('blob:')) URL.revokeObjectURL(sound); };
      this.face.say(sound, this.started, () => { drop(); ended(); }).catch(() => { drop(); ended(); });
      return;
    }
    if (sound) {
      const a = this.audio ||= new Audio();
      a.src = sound; a.muted = this.low; a.playbackRate = a.defaultPlaybackRate = this.voice.speed;
      a.onended = a.onerror = () => { if (sound.startsWith('blob:')) URL.revokeObjectURL(sound); ended(); };
      this.started();
      a.play().catch(ended);
      return;
    }
    const v = this.voice.own ? null : voiceFor(this.lang);
    if (!canSpeak() || !v) { ended(); return; }
    const u = new SpeechSynthesisUtterance(item.text);
    u.voice = v; u.lang = v.lang; u.rate = this.voice.speed; u.onend = u.onerror = ended;
    this.started();
    speechSynthesis.speak(u);
    // Some browsers fall asleep in the middle of a sentence, or never report its end.
    let quiet = 0;
    this.waker = window.setInterval(() => { if (!on()) return clearInterval(this.waker); if (speechSynthesis.paused) speechSynthesis.resume(); quiet = speechSynthesis.speaking || speechSynthesis.pending ? 0 : quiet + 1; if (quiet > 2) { u.onend = u.onerror = null; ended(); } }, 1000);
  }
}

const flat = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
/** True when the microphone heard the visitor and not the assistant's own voice from the loudspeaker. */
export function isVisitor(heard: string, speaking: string) {
  const own = new Set(flat(speaking)), w = flat(heard), fresh = w.filter(x => !own.has(x));
  return /^(stop|wait|hold on|excuse me|no no)\b/i.test(heard.trim()) || (fresh.length >= 2 && fresh.length / w.length >= 0.5);
}
