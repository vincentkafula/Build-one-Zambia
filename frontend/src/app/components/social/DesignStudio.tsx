import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Download, Image as ImageIcon, Square, Trash2, Type, Undo2 } from 'lucide-react';
import logo from '../../../assets/photos/One_Zambia_Logo.png';
import { MediaLibrary } from './MediaLibrary';
import { Btn, Card, Dialog, Empty, Field, field, GREEN, mediaSrc, RED, social, upload, useAct, when, type Media } from './kit';

/** Everything on a design is a layer, drawn from the first (back) to the last (front). Measures are in pixels of the finished picture. */
interface Layer {
  id: string; type: 'text' | 'image' | 'box'; x: number; y: number; w: number; h: number;
  text?: string; size?: number; font?: 'Oswald' | 'Open Sans'; bold?: boolean; color?: string; align?: 'left' | 'center' | 'right'; caps?: boolean;
  src?: string; fit?: 'cover' | 'contain'; focus?: number; radius?: number; opacity?: number;
}
interface Design { w: number; h: number; bg: string; layers: Layer[] }
interface Saved { id: string; name: string; thumb: string; updatedAt: string; data: Design }

const SIZES: [string, number, number][] = [['Square post', 1080, 1080], ['Tall post (Instagram)', 1080, 1350], ['Story or reel cover', 1080, 1920], ['Facebook link picture', 1200, 630], ['Website banner', 1920, 640], ['A4 poster, print', 2480, 3508], ['A3 poster, print', 3508, 4961]];
const COLORS = ['#007F3D', '#DC2626', '#F97316', '#111827', '#FFFFFF', '#EEF7F1', '#FEF3C7'];
let n = 0;
const uid = () => `l${Date.now().toString(36)}${n++}`;
const L = (l: Omit<Layer, 'id'>): Layer => ({ id: uid(), ...l });

type Words = { over: string; title: string; text: string; foot: string };
/** Each starting layout is made for the chosen size. The picture is never darkened: text sits on its own coloured area. */
function build(kind: string, w: number, h: number, t: Words): Design {
  const s = Math.min(w, h) / 1080, p = 64 * s, wide = w / h > 1.4;
  const Lg = (x: number, y: number, z = 130) => L({ type: 'image', x, y, w: z * s, h: z * s, src: 'logo', fit: 'contain' });
  const T = (text: string, x: number, y: number, ww: number, size: number, o: Partial<Layer> = {}) => L({ type: 'text', x, y, w: ww, h: 0, text, size: size * s, font: 'Oswald', bold: true, color: '#FFFFFF', align: 'left', ...o });
  const pic = (x: number, y: number, ww: number, hh: number, fit: Layer['fit'] = 'cover') => L({ type: 'image', x, y, w: ww, h: hh, src: '', fit, focus: 50 });
  if (kind === 'photo') {
    const ph = wide ? h : h * 0.6, tw = wide ? w * 0.46 : w;
    return { w, h, bg: '#007F3D', layers: [pic(wide ? tw : 0, 0, wide ? w - tw : w, ph), L({ type: 'box', x: 0, y: wide ? 0 : ph, w: wide ? 14 * s : w, h: wide ? h : 14 * s, color: '#F97316' }), T(t.over, p, wide ? p : ph + 48 * s, tw - 2 * p, 30, { color: '#FEF3C7', caps: true }), T(t.title, p, wide ? p + 60 * s : ph + 100 * s, tw - 2 * p, wide ? 62 : 74), T(t.text, p, wide ? h - 200 * s : h - 170 * s, tw - 2 * p - 150 * s, 30, { font: 'Open Sans', bold: false }), Lg(wide ? tw - 180 * s : w - 180 * s, h - 180 * s)] };
  }
  if (kind === 'event') return { w, h, bg: '#FFFFFF', layers: [pic(0, 0, w, h * 0.45), L({ type: 'box', x: 0, y: h * 0.45, w, h: 14 * s, color: '#DC2626' }), Lg(w - 200 * s, h * 0.45 - 65 * s, 140), T(t.over, p, h * 0.45 + 60 * s, w - 2 * p, 32, { color: '#DC2626', caps: true }), T(t.title, p, h * 0.45 + 110 * s, w - 2 * p, 78, { color: '#007F3D' }), T(t.text, p, h * 0.78, w - 2 * p, 36, { font: 'Open Sans', color: '#111827' }), L({ type: 'box', x: 0, y: h - 100 * s, w, h: 100 * s, color: '#007F3D' }), T(t.foot, p, h - 72 * s, w - 2 * p, 32, { align: 'center' })] };
  if (kind === 'points') {
    const items = t.text.split('\n').filter(Boolean).slice(0, 5), top = h * 0.36, gap = (h * 0.86 - top) / Math.max(items.length, 1);
    return { w, h, bg: '#EEF7F1', layers: [L({ type: 'box', x: 0, y: 0, w, h: h * 0.31, color: '#007F3D' }), T(t.over, p, p, w - 2 * p - 160 * s, 30, { color: '#FEF3C7', caps: true }), T(t.title, p, p + 52 * s, w - 2 * p - 160 * s, 66), Lg(w - 190 * s, p), ...items.flatMap((x, i) => [L({ type: 'box', x: p, y: top + gap * i, w: 74 * s, h: 74 * s, color: '#DC2626', radius: 37 * s }), T(String(i + 1), p, top + gap * i + 12 * s, 74 * s, 42, { align: 'center' }), T(x, p + 104 * s, top + gap * i + 12 * s, w - 2 * p - 104 * s, 36, { font: 'Open Sans', color: '#111827' })]), T(t.foot, p, h - 78 * s, w - 2 * p, 30, { color: '#007F3D', align: 'center' })] };
  }
  if (kind === 'product') return { w, h, bg: '#FFFFFF', layers: [L({ type: 'box', x: 0, y: 0, w, h: 110 * s, color: '#007F3D' }), T(t.over, p, 32 * s, w - 2 * p, 38, { caps: true }), pic(p, 140 * s, w - 2 * p, h * 0.56, 'contain'), T(t.title, p, h * 0.56 + 170 * s, w * 0.6, 58, { color: '#111827' }), L({ type: 'box', x: w - p - 300 * s, y: h * 0.56 + 170 * s, w: 300 * s, h: 120 * s, color: '#DC2626', radius: 16 * s }), T(t.text, w - p - 300 * s, h * 0.56 + 190 * s, 300 * s, 62, { align: 'center' }), T(t.foot, p, h - 90 * s, w - 2 * p - 140 * s, 30, { font: 'Open Sans', color: '#007F3D' }), Lg(w - 170 * s, h - 160 * s, 120)] };
  return { w, h, bg: '#007F3D', layers: [L({ type: 'box', x: 0, y: h - 26 * s, w: w / 3, h: 26 * s, color: '#111827' }), L({ type: 'box', x: w / 3, y: h - 26 * s, w: w / 3, h: 26 * s, color: '#DC2626' }), L({ type: 'box', x: (w / 3) * 2, y: h - 26 * s, w: w / 3, h: 26 * s, color: '#F97316' }), Lg(p, p, 150), T(t.over, p, wide ? 240 * s : h * 0.3, w - 2 * p, 34, { color: '#FEF3C7', caps: true }), T(t.title, p, wide ? 290 * s : h * 0.3 + 60 * s, w - 2 * p, wide ? 76 : 92), T(t.text, p, wide ? h - 250 * s : h * 0.68, w - 2 * p, 36, { font: 'Open Sans', bold: false }), T(t.foot, p, h - 100 * s, w - 2 * p, 32)] };
}
const KINDS: [string, string, Words][] = [
  ['notice', 'Announcement', { over: 'Official announcement', title: 'Write your headline here', text: 'Add one or two short sentences.', foot: 'www.bozplans.org' }],
  ['photo', 'Photo with text', { over: 'Build One Zambia', title: 'Write your headline here', text: 'www.bozplans.org', foot: '' }],
  ['event', 'Event poster', { over: 'You are invited', title: 'Name of the event', text: 'Date and time\nPlace', foot: 'www.bozplans.org' }],
  ['points', 'Policy in points', { over: 'Our plan', title: 'What we will do', text: 'First point\nSecond point\nThird point', foot: 'www.bozplans.org/campaign' }],
  ['product', 'Shop advert', { over: 'Official party shop', title: 'Name of the product', text: 'K0', foot: 'Order at www.bozplans.org/shop' }],
  ['points', 'How to join', { over: 'Membership', title: 'Join Build One Zambia', text: 'Go to www.bozplans.org\nFill in the membership form\nThe party office reviews it\nGet your digital membership card', foot: 'You must be 18 or older' }],
];

// ─── Drawing ─────────────────────────────────────────────────────────────────

const pictures = new Map<string, Promise<HTMLImageElement>>();
function picture(src: string) {
  if (!pictures.has(src)) pictures.set(src, new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { pictures.delete(src); no(new Error('A picture could not be loaded.')); }; i.src = src === 'logo' ? logo : mediaSrc({ id: src.split('.')[0], mime: src.endsWith('.png') ? 'image/png' : 'image/jpeg' }); }));
  return pictures.get(src)!;
}
const fontOf = (l: Layer) => `${l.bold ? 700 : 400} ${l.size}px ${l.font === 'Open Sans' ? '"Open Sans"' : 'Oswald'}, sans-serif`;
function lines(x: CanvasRenderingContext2D, l: Layer) {
  x.font = fontOf(l);
  const out: string[] = [];
  for (const para of (l.caps ? (l.text || '').toUpperCase() : l.text || '').split('\n')) {
    let cur = '';
    for (const word of para.split(' ')) { const t = cur ? `${cur} ${word}` : word; if (cur && x.measureText(t).width > l.w) { out.push(cur); cur = word; } else cur = t; }
    out.push(cur);
  }
  return out;
}
const lead = (l: Layer) => (l.size || 40) * (l.font === 'Open Sans' ? 1.4 : 1.22);
export async function draw(c: HTMLCanvasElement, d: Design) {
  await Promise.all(['700 40px Oswald', '400 40px Oswald', '700 40px "Open Sans"', '400 40px "Open Sans"'].map(f => document.fonts.load(f).catch(() => {})));
  const imgs = new Map<string, HTMLImageElement>();
  await Promise.all(d.layers.filter(l => l.src).map(async l => { try { imgs.set(l.src!, await picture(l.src!)); } catch { /* the place stays empty */ } }));
  const x = c.getContext('2d')!;
  if (c.width !== d.w || c.height !== d.h) { c.width = d.w; c.height = d.h; }
  x.fillStyle = d.bg; x.fillRect(0, 0, d.w, d.h);
  x.textBaseline = 'top'; x.imageSmoothingQuality = 'high';
  for (const l of d.layers) {
    x.save(); x.globalAlpha = l.opacity ?? 1;
    if (l.type === 'text') {
      const ls = lines(x, l), step = lead(l);
      l.h = ls.length * step;
      x.fillStyle = l.color || '#111827'; x.textAlign = l.align || 'left';
      const ax = l.align === 'center' ? l.x + l.w / 2 : l.align === 'right' ? l.x + l.w : l.x;
      ls.forEach((t, i) => x.fillText(t, ax, l.y + i * step + (step - (l.size || 40)) / 2));
    } else {
      x.beginPath(); x.roundRect(l.x, l.y, l.w, l.h, l.radius || 0); 
      const i = l.src ? imgs.get(l.src) : null;
      if (l.type === 'box') { x.fillStyle = l.color || GREEN; x.fill(); }
      else if (!i) {
        x.fillStyle = '#DCEFE3'; x.fill();
        const z = Math.min(l.w, l.h) * 0.09; x.fillStyle = '#007F3D'; x.font = `600 ${z}px "Open Sans", sans-serif`; x.textAlign = 'center'; x.fillText('Choose a picture', l.x + l.w / 2, l.y + l.h / 2 - z / 2);
      } else { x.clip(); const k = l.fit === 'contain' ? Math.min(l.w / i.width, l.h / i.height) : Math.max(l.w / i.width, l.h / i.height), iw = i.width * k, ih = i.height * k, f = (l.focus ?? 50) / 100; x.drawImage(i, l.x + (l.w - iw) * (iw > l.w ? f : 0.5), l.y + (l.h - ih) * (ih > l.h ? f : 0.5), iw, ih); }
    }
    x.restore();
  }
}

export function DesignStudio({ onUse }: { onUse: (m: Media) => void }) {
  const [saved, setSaved] = useState<Saved[]>([]);
  const [size, setSize] = useState(0);
  const [d, setD] = useState<Design | null>(null);
  const [name, setName] = useState('');
  const [id, setId] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [past, setPast] = useState<Design[]>([]);
  const [choose, setChoose] = useState<'' | 'add' | 'swap'>('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ mode: 'move' | 'size'; sx: number; sy: number; l: Layer; start: Design } | null>(null);
  const [, redraw] = useState(0);
  const { act, busy, shown, setNotice } = useAct();
  const list = useCallback(() => social<{ designs: Saved[] }>('GET', '/designs').then(r => setSaved(r.designs)).catch(() => {}), []);
  useEffect(() => { if (!d) list(); }, [d, list]);
  useEffect(() => { let on = true; if (d && canvas.current) draw(canvas.current, d).then(() => { if (on) redraw(v => v + 1); }); return () => { on = false; }; }, [d]);

  if (!d) return (
    <div className="space-y-5">
      {shown}
      <Card title="Start a design">
        <Field label="Size"><select className={field} value={size} onChange={e => setSize(Number(e.target.value))}>{SIZES.map(([l, w, h], i) => <option key={l} value={i}>{l} ({w} x {h})</option>)}</select></Field>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">{KINDS.map(([k, l, t]) => <Start key={l} kind={k} words={t} w={SIZES[size][1]} h={SIZES[size][2]} label={l} onClick={() => { setD(build(k, SIZES[size][1], SIZES[size][2], t)); setName(l); setId(null); setSel(null); setPast([]); setNotice(null); }} />)}</div>
      </Card>
      <Card title="Saved designs">
        {!saved.length ? <Empty>Your saved designs will be here, ready to change again.</Empty> : <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">{saved.map(s => <li key={s.id} className="border border-gray-200 rounded-xl overflow-hidden"><button type="button" className="block w-full" onClick={() => act('open', async () => { const r = await social<{ design: Saved }>('GET', `/designs/${s.id}`); setD(r.design.data); setName(s.name); setId(s.id); setSel(null); setPast([]); })}><img src={s.thumb} alt={`Open ${s.name}`} className="w-full aspect-square object-contain bg-gray-50" /></button><div className="flex items-center justify-between p-2"><span className="min-w-0"><span className="block text-xs font-semibold text-gray-900 truncate">{s.name}</span><span className="block text-[11px] text-gray-600">{when(s.updatedAt)}</span></span><button type="button" aria-label={`Delete ${s.name}`} onClick={() => { if (window.confirm(`Delete "${s.name}"?`)) act('del', async () => { await social('DELETE', `/designs/${s.id}`); await list(); }); }}><Trash2 className="w-4 h-4" style={{ color: RED }} /></button></div></li>)}</ul>}
      </Card>
    </div>
  );

  const change = (next: Design) => { setPast(p => [...p.slice(-40), d]); setD(next); };
  const layer = d.layers.find(l => l.id === sel);
  const edit = (part: Partial<Layer>) => change({ ...d, layers: d.layers.map(l => (l.id === sel ? { ...l, ...part } : l)) });
  const add = (l: Omit<Layer, 'id'>) => { const x = L(l); change({ ...d, layers: [...d.layers, x] }); setSel(x.id); };
  const s = Math.min(d.w, d.h) / 1080;
  const at = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * d.w, ((e.clientY - r.top) / r.height) * d.h]; };
  const grip = 34 * (d.w / (canvas.current?.clientWidth || 500)) * 0.6;
  const down = (e: React.PointerEvent) => {
    const [x, y] = at(e);
    if (layer && Math.abs(x - layer.x - layer.w) < grip && Math.abs(y - layer.y - layer.h) < grip) { drag.current = { mode: 'size', sx: x, sy: y, l: layer, start: d }; }
    else {
      const hit = [...d.layers].reverse().find(l => x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h);
      setSel(hit?.id || null);
      if (!hit) return;
      drag.current = { mode: 'move', sx: x, sy: y, l: hit, start: d };
    }
    (e.target as Element).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const g = drag.current; if (!g) return;
    const [x, y] = at(e), dx = x - g.sx, dy = y - g.sy;
    const part = g.mode === 'move' ? { x: g.l.x + dx, y: g.l.y + dy } : { w: Math.max(40 * s, g.l.w + dx), ...(g.l.type === 'text' ? {} : { h: Math.max(20 * s, g.l.h + dy) }) };
    setD({ ...g.start, layers: g.start.layers.map(l => (l.id === g.l.id ? { ...l, ...part } : l)) });
  };
  const up = () => { if (drag.current) { const st = drag.current.start; if (st !== d) setPast(p => [...p.slice(-40), st]); drag.current = null; } };
  const keys = (e: React.KeyboardEvent) => {
    const k = 10 * s, m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
    if (m && layer) { e.preventDefault(); edit({ x: layer.x + m[0], y: layer.y + m[1] }); }
    if (e.key === 'Delete' && layer) { change({ ...d, layers: d.layers.filter(l => l.id !== sel) }); setSel(null); }
  };
  const file = async (type: string) => {
    if (d.layers.some(l => l.type === 'image' && !l.src)) throw new Error('One picture is still empty. Choose a picture for it, or delete it.');
    const c = document.createElement('canvas'); await draw(c, d); return new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('The picture could not be made.'))), type, 0.93)); };
  const save = async () => {
    const c = document.createElement('canvas'), k = 260 / Math.max(d.w, d.h), big = document.createElement('canvas');
    await draw(big, d); c.width = d.w * k; c.height = d.h * k; c.getContext('2d')!.drawImage(big, 0, 0, c.width, c.height);
    const r = await social<{ design: Saved }>(id ? 'PUT' : 'POST', id ? `/designs/${id}` : '/designs', { name, data: d, thumb: c.toDataURL('image/jpeg', 0.75) });
    setId(r.design.id); return r.design.id;
  };
  const reorder = (by: number) => { const i = d.layers.findIndex(l => l.id === sel), j = i + by; if (j < 0 || j >= d.layers.length) return; const ls = [...d.layers]; [ls[i], ls[j]] = [ls[j], ls[i]]; change({ ...d, layers: ls }); };
  const pickColor = (label: string, value: string | undefined, set: (c: string) => void) => <div><p className="text-sm font-semibold text-gray-800 mb-1.5">{label}</p><div className="flex flex-wrap gap-1.5 items-center">{COLORS.map(c => <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={value?.toUpperCase() === c} onClick={() => set(c)} className="w-8 h-8 rounded-full" style={{ backgroundColor: c, border: value?.toUpperCase() === c ? '3px solid #1d4ed8' : '1px solid #9ca3af' }} />)}<input type="color" aria-label="Another colour" value={value || '#000000'} onChange={e => set(e.target.value)} className="w-9 h-8" /></div></div>;
  const print = d.w > 2000 && d.h > 3000;

  return (
    <div>
      {shown}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Btn small outline onClick={() => setD(null)}>All designs</Btn>
        <input aria-label="Name of the design" className={`${field} !w-48`} value={name} onChange={e => setName(e.target.value)} />
        <Btn small outline disabled={!past.length} onClick={() => { setD(past[past.length - 1]); setPast(past.slice(0, -1)); }}><Undo2 className="w-4 h-4" />Undo</Btn>
        <Btn small busy={busy === 'save'} onClick={() => act('save', async () => { await save(); return 'Design saved. You can change it again later.'; })}>Save</Btn>
        <Btn small outline busy={busy === 'png'} onClick={() => act('png', async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(await file('image/png')); a.download = `${name || 'design'}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); })}><Download className="w-4 h-4" />Download{print ? ' for print' : ''}</Btn>
        {!print && <Btn small color={RED} busy={busy === 'use'} onClick={() => act('use', async () => { const did = await save(); onUse(await upload(await file('image/jpeg'), { name, width: d.w, height: d.h, source: 'design', designId: did })); })}>Use in a post</Btn>}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
        <div className="rounded-2xl p-4 grid place-items-center" style={{ backgroundColor: '#dfe9e3' }}>
          <div className="relative" style={{ width: `min(100%, calc(60vh * ${d.w / d.h}))` }}>
            <canvas ref={canvas} tabIndex={0} aria-label="Design. Click a part to change it, drag to move it." className="w-full h-auto block shadow-lg touch-none outline-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onKeyDown={keys} />
            {layer && <div className="absolute pointer-events-none" style={{ left: `${(layer.x / d.w) * 100}%`, top: `${(layer.y / d.h) * 100}%`, width: `${(layer.w / d.w) * 100}%`, height: `${(layer.h / d.h) * 100}%`, outline: '2px solid #1d4ed8' }}><span className="absolute -right-2 -bottom-2 w-4 h-4 rounded-full bg-white" style={{ border: '3px solid #1d4ed8' }} /></div>}
          </div>
        </div>
        <div className="space-y-4">
          <Card title="Add"><div className="flex flex-wrap gap-2"><Btn small outline onClick={() => add({ type: 'text', x: d.w * 0.1, y: d.h * 0.45, w: d.w * 0.8, h: 0, text: 'New text', size: 60 * s, font: 'Oswald', bold: true, color: '#111827', align: 'left' })}><Type className="w-4 h-4" />Text</Btn><Btn small outline onClick={() => setChoose('add')}><ImageIcon className="w-4 h-4" />Picture</Btn><Btn small outline onClick={() => add({ type: 'image', x: d.w - 200 * s, y: 50 * s, w: 150 * s, h: 150 * s, src: 'logo', fit: 'contain' })}>Logo</Btn><Btn small outline onClick={() => add({ type: 'box', x: d.w * 0.2, y: d.h * 0.4, w: d.w * 0.6, h: d.h * 0.15, color: GREEN })}><Square className="w-4 h-4" />Colour area</Btn></div></Card>
          {layer ? (
            <Card title={layer.type === 'text' ? 'Text' : layer.type === 'image' ? 'Picture' : 'Colour area'}>
              <div className="space-y-4">
                {layer.type === 'text' && <>
                  <Field label="Words"><textarea rows={3} className={field} value={layer.text} onChange={e => edit({ text: e.target.value })} /></Field>
                  <Field label={`Size: ${Math.round((layer.size || 0) / s)}`}><input type="range" min={16} max={220} className="w-full" style={{ accentColor: GREEN }} value={(layer.size || 0) / s} onChange={e => edit({ size: Number(e.target.value) * s })} /></Field>
                  <div className="flex flex-wrap gap-2"><select aria-label="Letters" className={`${field} !w-auto`} value={layer.font} onChange={e => edit({ font: e.target.value as Layer['font'] })}><option>Oswald</option><option>Open Sans</option></select><select aria-label="Side" className={`${field} !w-auto`} value={layer.align} onChange={e => edit({ align: e.target.value as Layer['align'] })}><option value="left">Left</option><option value="center">Middle</option><option value="right">Right</option></select></div>
                  <label className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={!!layer.bold} onChange={e => edit({ bold: e.target.checked })} />Bold</label>
                  {pickColor('Colour', layer.color, c => edit({ color: c }))}
                </>}
                {layer.type === 'box' && pickColor('Colour', layer.color, c => edit({ color: c }))}
                {layer.type === 'image' && <>{layer.src !== 'logo' && <Btn small outline onClick={() => setChoose('swap')}>{layer.src ? 'Choose another picture' : 'Choose a picture'}</Btn>}<label className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={layer.fit === 'contain'} onChange={e => edit({ fit: e.target.checked ? 'contain' : 'cover' })} />Show the whole picture</label>{layer.fit !== 'contain' && <Field label="Which part shows"><input type="range" min={0} max={100} className="w-full" style={{ accentColor: GREEN }} value={layer.focus ?? 50} onChange={e => edit({ focus: Number(e.target.value) })} /></Field>}</>}
                {layer.type !== 'text' && <Field label="Round corners"><input type="range" min={0} max={200} className="w-full" style={{ accentColor: GREEN }} value={(layer.radius || 0) / s} onChange={e => edit({ radius: Number(e.target.value) * s })} /></Field>}
                <div className="flex flex-wrap gap-2"><Btn small outline aria-label="Bring forward" onClick={() => reorder(1)}><ArrowUp className="w-4 h-4" /></Btn><Btn small outline aria-label="Send back" onClick={() => reorder(-1)}><ArrowDown className="w-4 h-4" /></Btn><Btn small outline aria-label="Copy" onClick={() => add({ ...layer, x: layer.x + 30 * s, y: layer.y + 30 * s })}><Copy className="w-4 h-4" /></Btn><Btn small outline color={RED} onClick={() => { change({ ...d, layers: d.layers.filter(l => l.id !== sel) }); setSel(null); }}><Trash2 className="w-4 h-4" />Delete</Btn></div>
              </div>
            </Card>
          ) : <Card title="Background">{pickColor('Colour', d.bg, c => change({ ...d, bg: c }))}<p className="text-xs text-gray-600 mt-3">Click a part of the design to change it. Drag it to move it, and drag the blue dot to resize it.</p></Card>}
          {print && <p className="text-xs text-gray-700">This size is for printing at 300 dots per inch. It is too big for a post.</p>}
        </div>
      </div>
      {choose && <Dialog wide title="Choose a picture" onClose={() => setChoose('')}><MediaLibrary only="image/" onPick={m => { const src = `${m.id}.${m.mime === 'image/png' ? 'png' : 'jpg'}`, k = (m.height || 1) / (m.width || 1); if (choose === 'swap') edit({ src }); else { const l = L({ type: 'image', x: d.w * 0.15, y: d.h * 0.15, w: d.w * 0.7, h: Math.min(d.w * 0.7 * k, d.h * 0.7), src, fit: 'cover', focus: 50 }); change({ ...d, layers: [...d.layers, l] }); setSel(l.id); } setChoose(''); }} /></Dialog>}
    </div>
  );
}

function Start({ kind, words, w, h, label, onClick }: { kind: string; words: Words; w: number; h: number; label: string; onClick: () => void }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const k = 360 / Math.max(w, h); if (c.current) draw(c.current, build(kind, w * k, h * k, words)); }, [kind, words, w, h]);
  return <button type="button" onClick={onClick} className="rounded-xl border border-gray-200 p-3 bg-gray-50 text-center"><span className="h-40 grid place-items-center"><canvas ref={c} className="max-h-40 max-w-full shadow" aria-hidden="true" /></span><span className="block mt-2 text-sm font-semibold text-gray-900">{label}</span></button>;
}
