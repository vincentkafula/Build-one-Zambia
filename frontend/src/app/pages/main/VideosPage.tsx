import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight, Download, Play, X } from 'lucide-react';
import { RallyHero } from '../../components/RallyHero';
import { API_BASE } from '../../lib/apiBase';

interface Film { slug: string; title: string; text: string; seconds: number; link: string; file: string }
const GREEN = '#007F3D', OSWALD = { fontFamily: 'Oswald, sans-serif' };
const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** One video with its text. The address of the page names it, so it can be shared. */
function Player({ film, step, onClose }: { film: Film; step: (by: number) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), back = useRef<Element | null>(null);
  useEffect(() => { back.current = document.activeElement; box.current?.focus(); const old = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = old; (back.current as HTMLElement | null)?.focus?.(); }; }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const src = `${API_BASE}/media/${film.file}`, page = `https://www.bozplans.org/news/videos?v=${film.slug}`;
  const button = 'inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold';
  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto p-3 sm:p-6 flex" style={{ backgroundColor: 'rgba(0,40,20,0.55)' }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={film.title} className="relative m-auto w-full max-w-3xl bg-white text-gray-900 rounded-2xl overflow-hidden grid md:grid-cols-[minmax(0,340px)_1fr] outline-none">
        <video key={film.slug} src={src} poster={`/images/videos/${film.slug}.webp`} controls autoPlay playsInline className="w-full max-h-[68vh] md:max-h-[86vh] object-contain" style={{ backgroundColor: GREEN, aspectRatio: '9 / 16' }} />
        <div className="p-5 sm:p-6 flex flex-col gap-4">
          <h2 className="text-2xl font-bold pr-12" style={OSWALD}>{film.title}</h2>
          <p className="text-base leading-relaxed">{film.text}</p>
          <p className="text-sm text-gray-700">You hear the voice of Vincent Kafula. It was made with a computer, with his permission.</p>
          <div className="grid gap-2">
            <Link to={film.link} className={button} style={{ backgroundColor: GREEN, color: '#fff' }}>{film.link === '/campaign' ? 'Read our plans' : 'Read the full story'}</Link>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${film.title}: ${page}`)}`} target="_blank" rel="noreferrer" className={button} style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>Share on WhatsApp</a>
            <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(page)}`} target="_blank" rel="noreferrer" className={button} style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>Share on Facebook</a>
            <a href={src} download={`Build One Zambia - ${film.title}.mp4`} className={button} style={{ color: GREEN }}><Download className="w-4 h-4" />Save the video</a>
          </div>
          <div className="flex justify-between mt-auto text-sm font-semibold" style={{ color: GREEN }}><button type="button" onClick={() => step(-1)} className="inline-flex items-center gap-1 py-2"><ChevronLeft className="w-4 h-4" />Previous</button><button type="button" onClick={() => step(1)} className="inline-flex items-center gap-1 py-2">Next<ChevronRight className="w-4 h-4" /></button></div>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} className="absolute right-3 top-3 w-10 h-10 rounded-full bg-white flex items-center justify-center" style={{ border: '1.5px solid #cfe5d8', color: '#14402A' }}><X className="w-5 h-5" /></button>
      </div>
    </div>
  );
}

export default function VideosPage() {
  const [films, setFilms] = useState<Film[] | null>(null), [failed, setFailed] = useState(false), [params, setParams] = useSearchParams();
  const load = () => { setFailed(false); fetch(`${API_BASE}/videos`).then(r => (r.ok ? r.json() : Promise.reject())).then(d => setFilms(d.videos)).catch(() => setFailed(true)); };
  useEffect(load, []);
  const at = films?.findIndex(f => f.slug === params.get('v')) ?? -1;
  const open = (slug?: string) => setParams(slug ? { v: slug } : {}, { replace: at >= 0, preventScrollReset: true });
  return (
    <div style={{ backgroundColor: '#f3f8f5', fontFamily: 'Open Sans, sans-serif' }}>
      <RallyHero label="BUILD ONE ZAMBIA" title="VIDEOS" text="Our plans for Zambia in short videos. Watch them, and send them to your family and friends." />
      <section className="max-w-6xl mx-auto px-4 py-12">
        {failed && <p role="alert" className="text-gray-900">The videos cannot be loaded right now. <button type="button" onClick={load} className="underline font-semibold" style={{ color: GREEN }}>Try again</button></p>}
        {!films && !failed && <p role="status" className="text-gray-800">Loading the videos...</p>}
        <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {films?.map(f => (
            <li key={f.slug}>
              <button type="button" onClick={() => open(f.slug)} aria-label={`Watch: ${f.title}, ${time(f.seconds)} minutes`} className="group w-full h-full text-left bg-white rounded-2xl overflow-hidden flex flex-col" style={{ border: '1px solid #d5e7dc' }}>
                <span className="relative block w-full overflow-hidden" style={{ aspectRatio: '54 / 44', backgroundColor: GREEN }}>
                  <img src={`/images/videos/${f.slug}.webp`} alt="" loading="lazy" width={540} height={960} className="w-full h-full object-cover object-top" />
                  <span className="absolute left-3 bottom-3 w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: '#DE2010', color: '#fff' }}><Play className="w-5 h-5 ml-0.5" fill="currentColor" /></span>
                  <span className="absolute right-3 bottom-3 px-2 py-1 rounded text-xs font-bold bg-white text-gray-900">{time(f.seconds)}</span>
                </span>
                <span className="block p-3 sm:p-4"><span className="block text-base sm:text-lg font-bold leading-snug text-gray-900 group-hover:underline" style={OSWALD}>{f.title}</span></span>
              </button>
            </li>
          ))}
        </ul>
        {films && <p className="mt-8 text-sm text-gray-700">The voice in these videos is a copy of Vincent Kafula's voice, made with a computer and with his permission.</p>}
      </section>
      {films && at >= 0 && <Player film={films[at]} onClose={() => open()} step={by => open(films[(at + by + films.length) % films.length].slug)} />}
    </div>
  );
}
