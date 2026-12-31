import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import { API_BASE } from '../../lib/apiBase';

export const GREEN = '#007F3D', RED = '#dc2626';
export const OSWALD = { fontFamily: 'Oswald, sans-serif' };
export const field = 'w-full px-3.5 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-900 text-sm font-normal';
export const labelCls = 'block text-sm font-semibold text-gray-800';
const line = { borderColor: '#cfe5d8' };

export type Platform = 'facebook' | 'instagram' | 'threads' | 'tiktok';
export interface Media { id: string; mime: string; name: string; size: number; width?: number; height?: number; seconds?: number; credit?: string; createdAt: string; createdBy?: string }
export interface Target { status: 'waiting' | 'published' | 'failed' | 'unsure' | 'byhand'; error?: string | null; url?: string; at?: string; numbers?: Record<string, number | null> }
export interface Post {
  id: string; title: string; category: string; platforms: Platform[]; texts: Record<Platform, string>; mediaIds: string[]; link: string; format: 'feed' | 'story'; language: string; factIds: string[];
  status: 'draft' | 'review' | 'approved' | 'scheduled' | 'publishing' | 'published' | 'problem' | 'rejected' | 'archived'; byAi: boolean; createdBy: string; createdAt: string; updatedAt: string; approvedBy?: string; scheduledAt?: string | null; publishedAt?: string | null;
  targets?: Partial<Record<Platform, Target>>; history?: { at: string; what: string; by: string; note?: string }[]; checks?: { stop: string[]; look: string[] }; media?: Media[]; facts?: Fact[]; cover?: { url: string; mime: string } | null;
}
export interface Fact { id: string; title: string; text: string; category?: string; status?: string; source?: string; url?: string; approvedBy?: string }
export interface Account { id: string; platform: Platform; name: string; selected: boolean; problem?: string | null; connectedAt: string }
export interface Overview {
  counts: Record<string, number>; settings: { approval: 'none' | 'one' | 'two' }; accounts: Account[]; auto: boolean; later: Record<string, { label: string; why: string }>; platforms: Record<Platform, { label: string; max: number; auto: boolean }>; categories: Record<string, string>; languages: Record<string, string>;
  setup: { meta: boolean; threads: boolean; ai: boolean; vault: boolean; metaCallback: string; threadsCallback: string }; ai: { used: number; limit: number }; facts: { approved: number; waiting: number };
}

const auth = () => ({ Authorization: `Bearer ${sessionStorage.getItem('boz_session_token') || ''}` });
async function answer<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data as T;
}
export const api = async <T,>(method: string, path: string, body?: unknown) => answer<T>(await fetch(`${API_BASE}${path}`, { method, headers: { 'Content-Type': 'application/json', ...auth() }, body: body === undefined ? undefined : JSON.stringify(body) }));
export const social = <T,>(method: string, path: string, body?: unknown) => api<T>(method, `/social${path}`, body);

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'video/mp4': 'mp4', 'video/webm': 'webm' };
/** Through the website's own address, so a picture can also be used on the design canvas. */
export const mediaSrc = (m: { id: string; mime: string }) => `${API_BASE}/media/${m.id}.${EXT[m.mime] || 'jpg'}`;
export async function upload(blob: Blob, info: Record<string, string | number | undefined>) {
  const q = new URLSearchParams(Object.entries(info).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]));
  return (await answer<{ media: Media }>(await fetch(`${API_BASE}/social/media?${q}`, { method: 'POST', headers: { 'Content-Type': blob.type.split(';')[0], ...auth() }, body: blob }))).media;
}
/** Pictures become JPG of at most 2160 pixels, the format every platform accepts. This also removes the location a phone stores in them. */
export async function uploadFile(file: File) {
  if (file.type === 'video/mp4') return upload(file, { name: file.name, source: 'upload' });
  if (!file.type.startsWith('image/')) throw new Error('Please use a picture, or an MP4 video.');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('This picture could not be opened.'); });
  const k = Math.min(1, 2160 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('This picture could not be saved.'))), 'image/jpeg', 0.92));
  return upload(blob, { name: file.name.replace(/\.\w+$/, ''), width: c.width, height: c.height, source: 'upload' });
}

export const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

export function Btn({ color = GREEN, outline, busy, small, children, ...p }: { color?: string; outline?: boolean; busy?: boolean; small?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...p} disabled={p.disabled || busy} className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold disabled:opacity-50 ${small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'} ${p.className || ''}`}
      style={outline ? { border: `1.5px solid ${color}`, color, backgroundColor: '#fff' } : { backgroundColor: color, color: '#fff', border: `1.5px solid ${color}` }}>
      {busy && <Loader2 className="w-4 h-4 animate-spin" />}{children}
    </button>
  );
}
export const Card = ({ title, action, children, className = '' }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={`bg-white rounded-2xl p-5 border min-w-0 ${className}`} style={line}>
    {title && <div className="flex flex-wrap items-center justify-between gap-2 mb-4"><h3 className="font-bold text-lg text-gray-900" style={OSWALD}>{title}</h3>{action}</div>}
    {children}
  </section>
);
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <label className={labelCls}><span className="block mb-1.5">{label}</span>{children}{hint && <span className="block mt-1.5 text-xs font-normal text-gray-600">{hint}</span>}</label>
);
export function Notice({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return <p role="status" className="flex items-start gap-2 p-3.5 rounded-lg text-sm" style={ok ? { backgroundColor: '#dcfce7', color: '#14532d' } : { backgroundColor: '#fee2e2', color: '#991b1b' }}>{ok ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}<span className="min-w-0 break-words">{children}</span></p>;
}
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-gray-600 text-center py-10">{children}</p>;
export const Loading = () => <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin" style={{ color: GREEN }} /></div>;
export function Dialog({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3" style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`bg-white rounded-2xl p-5 w-full max-h-[92vh] overflow-y-auto ${wide ? 'max-w-4xl' : 'max-w-md'}`}>
        <div className="flex justify-between items-start mb-4"><h3 className="text-xl font-bold text-gray-900" style={OSWALD}>{title}</h3><button type="button" autoFocus aria-label="Close" onClick={onClose}><X className="w-5 h-5 text-gray-600" /></button></div>
        {children}
      </div>
    </div>
  );
}
/** Runs actions and keeps their message: what happened, or what went wrong. */
export function useAct() {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState('');
  const act = useCallback(async (name: string, fn: () => Promise<string | void>) => {
    setBusy(name); setNotice(null);
    try { const text = await fn(); if (text) setNotice({ ok: true, text }); return true; }
    catch (e) { setNotice({ ok: false, text: (e as Error).message }); return false; }
    finally { setBusy(''); }
  }, []);
  return { notice, busy, act, setNotice, shown: notice && <div className="mb-4"><Notice ok={notice.ok}>{notice.text}</Notice></div> };
}
export function Thumb({ m, className = '' }: { m: { id: string; mime: string; name?: string }; className?: string }) {
  return m.mime.startsWith('video/') ? <video src={`${mediaSrc(m)}#t=0.5`} preload="metadata" muted playsInline aria-label={m.name} className={`object-cover bg-gray-100 ${className}`} /> : <img src={mediaSrc(m)} alt={m.name || ''} loading="lazy" className={`object-cover bg-gray-100 ${className}`} />;
}
