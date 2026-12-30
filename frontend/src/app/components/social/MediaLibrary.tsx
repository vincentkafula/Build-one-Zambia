import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Search, Trash2, Upload } from 'lucide-react';
import { Btn, Empty, field, GREEN, mediaSrc, RED, social, Thumb, uploadFile, useAct, type Media } from './kit';

/** The pictures and videos. With `onPick` it works as a chooser. */
export function MediaLibrary({ onPick, picked = [], only = '' }: { onPick?: (m: Media) => void; picked?: string[]; only?: '' | 'image/' }) {
  const [items, setItems] = useState<Media[]>([]);
  const [search, setSearch] = useState('');
  const { act, busy, shown } = useAct();
  const input = useRef<HTMLInputElement>(null);
  const load = useCallback(() => social<{ media: Media[] }>('GET', `/media?search=${encodeURIComponent(search)}&type=${only}`).then(r => setItems(r.media)).catch(() => {}), [search, only]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const add = (files: FileList | null) => files && act('up', async () => { for (const f of Array.from(files)) { const m = await uploadFile(f); onPick?.(m); } await load(); return `${files.length} added.`; });
  return (
    <div>
      {shown}
      <div className="flex flex-wrap gap-2 mb-4">
        <span className="relative flex-1 min-w-[180px]"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" /><input aria-label="Search the library" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search" className={`${field} !pl-9`} /></span>
        <input ref={input} type="file" accept={only ? 'image/*' : 'image/*,video/mp4'} multiple hidden onChange={e => { add(e.target.files); e.target.value = ''; }} />
        <Btn busy={busy === 'up'} onClick={() => input.current?.click()}><Upload className="w-4 h-4" />Add files</Btn>
      </div>
      <p className="text-xs text-gray-600 mb-4">Use only pictures the party owns or may use. Videos: MP4, up to 50 MB.</p>
      {!items.length && <Empty>No pictures or videos yet.</Empty>}
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {items.map(m => (
          <li key={m.id} className="rounded-xl overflow-hidden border bg-white" style={{ borderColor: picked.includes(m.id) ? GREEN : '#e5e7eb', borderWidth: picked.includes(m.id) ? 3 : 1 }}>
            {onPick ? <button type="button" className="block w-full" aria-pressed={picked.includes(m.id)} aria-label={`Choose ${m.name}`} onClick={() => onPick(m)}><Thumb m={m} className="w-full aspect-square" /></button> : <Thumb m={m} className="w-full aspect-square" />}
            <div className="p-2 flex items-center justify-between gap-1">
              <span className="min-w-0"><span className="block text-xs font-semibold text-gray-900 truncate">{m.name}</span><span className="block text-[11px] text-gray-600">{m.width ? `${m.width} x ${m.height}` : m.mime.split('/')[1].toUpperCase()} · {(m.size / 1048576).toFixed(1)} MB</span></span>
              {!onPick && <span className="flex shrink-0"><a href={mediaSrc(m)} download={m.name} target="_blank" rel="noreferrer" aria-label={`Download ${m.name}`} className="p-1.5"><Download className="w-4 h-4" style={{ color: GREEN }} /></a><button type="button" aria-label={`Delete ${m.name}`} className="p-1.5" onClick={() => { if (window.confirm(`Delete "${m.name}"?`)) act('del', async () => { await social('DELETE', `/media/${m.id}`); await load(); return 'Deleted.'; }); }}><Trash2 className="w-4 h-4" style={{ color: RED }} /></button></span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
