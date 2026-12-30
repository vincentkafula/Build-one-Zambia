import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Play, Plus, Trash2 } from 'lucide-react';
import logo from '../../../assets/photos/One_Zambia_Logo.png';
import { MediaLibrary } from './MediaLibrary';
import { Btn, Card, Dialog, Empty, Field, field, GREEN, mediaSrc, Notice, RED, Thumb, upload, useAct, type Media } from './kit';

interface Scene { key: string; media: Media; text: string }
const SIZES: [string, number, number][] = [['Reel, story or TikTok (tall)', 1080, 1920], ['Square', 1080, 1080], ['Wide', 1920, 1080]];
const FORMAT = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) || '';
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('A picture could not be loaded.')); i.src = src; });

/** Turns pictures and short texts into a video of a few seconds, in the browser. */
export function VideoMaker({ onUse }: { onUse: (m: Media) => void }) {
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [size, setSize] = useState(0);
  const [seconds, setSeconds] = useState(3);
  const [end, setEnd] = useState('www.bozplans.org');
  const [brand, setBrand] = useState(true);
  const [name, setName] = useState('');
  const [choose, setChoose] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stop = useRef<() => void>(() => {});
  const { act, busy, shown } = useAct();
  const [, w, h] = SIZES[size];
  const mp4 = FORMAT.startsWith('video/mp4');
  useEffect(() => () => stop.current(), []);
  useEffect(() => { setResult(null); }, [scenes, size, seconds, end, brand]);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  async function play(record: boolean) {
    stop.current();
    const c = canvas.current!, x = c.getContext('2d')!; c.width = w; c.height = h;
    const imgs = await Promise.all(scenes.map(s => load(mediaSrc(s.media)))), mark = await load(logo);
    await Promise.all([document.fonts.load('700 60px Oswald'), document.fonts.load('400 40px "Open Sans"')]);
    const k = Math.min(w, h) / 1080, total = scenes.length * seconds + (brand ? 2.5 : 0);
    const wrap = (t: string, max: number) => { const out: string[] = []; let cur = ''; for (const word of t.split(/\s+/)) { const n = cur ? `${cur} ${word}` : word; if (cur && x.measureText(n).width > max) { out.push(cur); cur = word; } else cur = n; } if (cur) out.push(cur); return out; };
    const scene = (i: number, t: number, alpha: number) => {
      const im = imgs[i], p = Math.min(1, t / seconds), zoom = Math.max(w / im.width, h / im.height) * (i % 2 ? 1.1 - 0.08 * p : 1.02 + 0.08 * p), iw = im.width * zoom, ih = im.height * zoom;
      x.globalAlpha = alpha; x.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih);
      const text = scenes[i].text.trim();
      if (text) {
        x.font = `700 ${64 * k}px Oswald, sans-serif`; x.textBaseline = 'top'; x.textAlign = 'left';
        const ls = wrap(text, w - 200 * k), bh = ls.length * 80 * k + 60 * k, slide = Math.min(1, t / 0.5), e = 1 - (1 - slide) ** 3, by = h - bh - (h > w ? 330 : 90) * k;
        x.fillStyle = '#007F3D'; x.fillRect(50 * k - (1 - e) * w, by, w - 100 * k, bh); x.fillStyle = '#F97316'; x.fillRect(50 * k - (1 - e) * w, by, 14 * k, bh);
        x.fillStyle = '#fff'; ls.forEach((l, n) => x.fillText(l, 100 * k - (1 - e) * w, by + 34 * k + n * 80 * k));
      }
      x.globalAlpha = 1;
    };
    const frame = (t: number) => {
      x.fillStyle = '#007F3D'; x.fillRect(0, 0, w, h);
      const i = Math.floor(t / seconds);
      if (i < scenes.length) { const at = t - i * seconds; if (i > 0 && at < 0.4) { scene(i - 1, seconds, 1); scene(i, at, at / 0.4); } else scene(i, at, 1); return; }
      const e = Math.min(1, (t - scenes.length * seconds) / 0.6), z = 360 * k * (0.9 + 0.1 * e);
      x.globalAlpha = e; x.drawImage(mark, (w - z) / 2, h / 2 - z, z, z); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'top'; x.font = `700 ${70 * k}px Oswald, sans-serif`; x.fillText('BUILD ONE ZAMBIA', w / 2, h / 2 + 50 * k); x.font = `400 ${42 * k}px "Open Sans", sans-serif`; x.fillText(end, w / 2, h / 2 + 160 * k); x.globalAlpha = 1;
    };
    frame(0);
    let live = true;
    const parts: Blob[] = [];
    const rec = record ? new MediaRecorder(c.captureStream(30), { mimeType: FORMAT, videoBitsPerSecond: 8_000_000 }) : null;
    const finished = rec && new Promise<Blob>(ok => { rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; rec.onstop = () => ok(new Blob(parts, { type: FORMAT.split(';')[0] })); });
    stop.current = () => { live = false; if (rec?.state === 'recording') rec.stop(); };
    rec?.start(500);
    const t0 = performance.now();
    await new Promise<void>(ok => { const go = () => { const t = (performance.now() - t0) / 1000; if (!live || t >= total) return ok(); frame(t); setProgress(t / total); requestAnimationFrame(go); }; go(); });
    const done = live; stop.current(); setProgress(0);
    if (rec && finished) { const blob = await finished; if (done) setResult({ blob, url: URL.createObjectURL(blob) }); }
  }
  const move = (i: number, by: number) => { const l = [...scenes], j = i + by; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; setScenes(l); };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <Card title="Make a short video" action={<Btn small onClick={() => setChoose(true)} disabled={scenes.length >= 10}><Plus className="w-4 h-4" />Add picture</Btn>}>
        {shown}
        {!scenes.length && <Empty>Add your pictures, then write a short text for each one.</Empty>}
        <ol className="space-y-3">{scenes.map((s, i) => <li key={s.key} className="flex gap-3 items-start"><Thumb m={s.media} className="w-16 h-16 rounded-lg shrink-0" /><textarea aria-label={`Text on picture ${i + 1}`} rows={2} maxLength={90} placeholder="Short text (optional)" className={field} value={s.text} onChange={e => setScenes(scenes.map(x => (x.key === s.key ? { ...x, text: e.target.value } : x)))} /><span className="flex flex-col shrink-0"><button type="button" aria-label="Earlier" onClick={() => move(i, -1)}><ArrowUp className="w-4 h-4" /></button><button type="button" aria-label="Later" onClick={() => move(i, 1)}><ArrowDown className="w-4 h-4" /></button><button type="button" aria-label="Remove" onClick={() => setScenes(scenes.filter(x => x.key !== s.key))}><Trash2 className="w-4 h-4" style={{ color: RED }} /></button></span></li>)}</ol>
        <div className="grid sm:grid-cols-2 gap-4 mt-5">
          <Field label="Shape"><select className={field} value={size} onChange={e => setSize(Number(e.target.value))}>{SIZES.map(([l], i) => <option key={l} value={i}>{l}</option>)}</select></Field>
          <Field label={`Seconds for each picture: ${seconds}`}><input type="range" min={2} max={8} className="w-full" style={{ accentColor: GREEN }} value={seconds} onChange={e => setSeconds(Number(e.target.value))} /></Field>
        </div>
        <label className="flex items-start gap-2 mt-4 text-sm text-gray-800"><input type="checkbox" className="mt-0.5" checked={brand} onChange={e => setBrand(e.target.checked)} />End with the party logo. Turn this off for TikTok.</label>
        {brand && <div className="mt-3"><Field label="Last line"><input className={field} value={end} maxLength={40} onChange={e => setEnd(e.target.value)} /></Field></div>}
        <div className="flex flex-wrap gap-2 mt-5"><Btn outline disabled={!scenes.length || !!busy} onClick={() => act('play', () => play(false))}><Play className="w-4 h-4" />Play</Btn><Btn color={RED} disabled={!scenes.length || !FORMAT} busy={busy === 'rec'} onClick={() => act('rec', () => play(true))}>Make the video</Btn></div>
        <p className="text-xs text-gray-600 mt-3">Making it takes as long as the video lasts. Keep this page open. The video has no sound: add music that you may use in the Instagram or TikTok app.</p>
        {!mp4 && <div className="mt-3"><Notice>This browser cannot make MP4 videos, which Facebook and Instagram need. Please use the newest Google Chrome or Microsoft Edge on a computer.</Notice></div>}
      </Card>
      <Card title={result ? 'Your video' : 'Preview'}>
        <div className="grid place-items-center">
          {result && <video src={result.url} controls playsInline className="max-h-[60vh] max-w-full rounded-lg" />}
          <canvas ref={canvas} width={w} height={h} aria-label="Video preview" className="max-h-[60vh] max-w-full rounded-lg" style={{ backgroundColor: '#dcefe3', display: result ? 'none' : 'block' }} />
        </div>
        {!!progress && <div className="h-2 rounded-full mt-3 overflow-hidden" style={{ backgroundColor: '#e5efe9' }}><div className="h-full" style={{ width: `${progress * 100}%`, backgroundColor: GREEN }} /></div>}
        {result && <div className="mt-4 space-y-3"><Field label="Name"><input className={field} value={name} onChange={e => setName(e.target.value)} placeholder="Our farm plan" /></Field><div className="flex flex-wrap gap-2"><Btn color={RED} busy={busy === 'use'} onClick={() => act('use', async () => { onUse(await upload(result.blob, { name: name || 'Short video', width: w, height: h, seconds: Math.round(scenes.length * seconds + (brand ? 2.5 : 0)), source: 'video' })); })}>Use in a post</Btn><a href={result.url} download={`${name || 'video'}.${mp4 ? 'mp4' : 'webm'}`} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}><Download className="w-4 h-4" />Download</a><Btn outline onClick={() => setResult(null)}>Change it</Btn></div></div>}
      </Card>
      {choose && <Dialog wide title="Choose pictures" onClose={() => setChoose(false)}><MediaLibrary only="image/" picked={scenes.map(s => s.media.id)} onPick={m => setScenes(l => (l.length < 10 ? [...l, { key: `${m.id}-${Date.now()}`, media: m, text: '' }] : l))} /><div className="flex justify-end mt-4"><Btn onClick={() => setChoose(false)}>Done</Btn></div></Dialog>}
    </div>
  );
}
