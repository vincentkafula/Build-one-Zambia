import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import harvesterImg from '../../assets/hero/harvester.webp';
import planterImg from '../../assets/hero/planter.webp';
import plowImg from '../../assets/hero/plow.webp';
import roadBuildingImg from '../../assets/hero/road-building.webp';
import stoneCrusherImg from '../../assets/hero/stone-crusher.webp';
import towerCraneImg from '../../assets/hero/tower-crane.webp';

interface Slide {
  label: string;
  caption: string;
  src: string;
  srcSet?: string;
  /** Part of the picture that must stay in view when the screen is wider than the picture. */
  position: string;
}

// Stock photos are asked for at the size of the screen, so they stay sharp edge to edge.
const stock = (id: string) => {
  const at = (w: number) => `https://images.unsplash.com/${id}?fit=max&fm=jpg&q=82&w=${w}`;
  return { src: at(1600), srcSet: [800, 1600, 2400].map(w => `${at(w)} ${w}w`).join(', ') };
};

const EQUIPMENT: Slide[] = [
  { label: 'TRACTOR', caption: 'Modern tractors powering Zambian farms', ...stock('photo-1717702576954-c07131c54169'), position: '50% 65%' },
  { label: 'GRADER', caption: 'Road graders levelling the path for Zambia\'s future', src: roadBuildingImg, position: '50% 50%' },
  { label: 'TOWER CRANE', caption: 'Tower cranes building a stronger Zambia', src: towerCraneImg, position: '40% 0%' },
  { label: 'HARVESTER', caption: 'Combine harvesters bringing in the national harvest', src: harvesterImg, position: '50% 45%' },
  { label: 'LARGE STONE CRUSHER', caption: 'Heavy quarry machinery processing Zambia\'s rich minerals', src: stoneCrusherImg, position: '50% 40%' },
  { label: 'PLANTER', caption: 'Precision planters seeding Zambia\'s food security', src: planterImg, position: '100% 10%' },
  { label: 'PLOW', caption: 'Plows preparing fertile Zambian soil for abundance', src: plowImg, position: '50% 30%' },
];

const SLIDE_DURATION = 5500; // ms per slide
const ARROW = 'absolute z-10 top-[130px] sm:top-[36%] -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center bg-white/90 hover:bg-white shadow-lg transition-colors';

/** Campaign hero: the page's heading (children) on top of a full-width slideshow. */
export function EquipmentParade({ children }: { children: ReactNode }) {
  const total = EQUIPMENT.length;
  const [current, setCurrent] = useState(0);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Pictures load only when they are about to be shown, then stay ready.
  const [ready, setReady] = useState<Set<number>>(() => new Set([0, 1]));

  const goTo = useCallback((i: number) => {
    const idx = (i + total) % total;
    setReady(r => new Set([...r, idx, (idx + 1) % total]));
    setCurrent(idx);
  }, [total]);

  useEffect(() => {
    if (held || stopped) return;
    const t = setTimeout(() => goTo(current + 1), SLIDE_DURATION);
    return () => clearTimeout(t);
  }, [current, held, stopped, goTo]);

  const slide = EQUIPMENT[current];

  return (
    <section
      aria-label="Equipment pictures"
      className="relative w-full overflow-hidden flex flex-col justify-end sm:min-h-[560px] lg:min-h-[max(540px,calc(100vh-160px))] lg:max-h-[1000px]"
      style={{ backgroundColor: '#007F3D', color: '#ffffff' }}
    >
      {/* Pictures: behind everything on larger screens, the top part of the hero on phones */}
      <div className="absolute inset-x-0 top-0 h-[340px] sm:h-full">
        {EQUIPMENT.map((s, i) => ready.has(i) && (
          <img
            key={s.label}
            src={s.src}
            srcSet={s.srcSet}
            sizes="100vw"
            alt={i === current ? s.label : ''}
            aria-hidden={i !== current}
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
            style={{ objectPosition: s.position, opacity: i === current ? 1 : 0 }}
          />
        ))}
        {/* Green fade at the bottom only, so the words are easy to read and the machines stay bright */}
        <div className="absolute inset-x-0 bottom-0 h-[55%] sm:h-[480px] lg:h-[330px] pointer-events-none hero-fade" />
      </div>

      <button onClick={() => goTo(current - 1)} aria-label="Previous" className={`${ARROW} left-3 sm:left-6`} style={{ color: '#007F3D' }}>
        <ChevronLeft size={24} />
      </button>
      <button onClick={() => goTo(current + 1)} aria-label="Next" className={`${ARROW} right-3 sm:right-6`} style={{ color: '#007F3D' }}>
        <ChevronRight size={24} />
      </button>

      <div className="relative w-full max-w-7xl mx-auto px-5 lg:px-8 pt-[235px] sm:pt-0 pb-6 lg:pb-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5 lg:gap-12">
        <div className="max-w-3xl">{children}</div>

        {/* Which machine is showing */}
        <div
          className="shrink-0 lg:w-[300px] pt-4 lg:pt-0 lg:pl-6 border-t lg:border-t-0 lg:border-l border-white/40"
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
        >
          <div className="flex items-baseline justify-between gap-4">
            <span style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.2rem', fontWeight: 600, letterSpacing: '0.06em', lineHeight: 1.2 }}>{slide.label}</span>
            <span className="shrink-0" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.12em', color: 'var(--boz-gold)' }}>
              {String(current + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
          </div>
          <p className="mt-1 lg:min-h-[42px]" style={{ fontSize: '14px', lineHeight: 1.5 }}>{slide.caption}</p>
          <div className="flex items-center justify-between mt-1">
            <div className="flex gap-1 -ml-1.5">
              {EQUIPMENT.map((s, i) => (
                <button key={s.label} onClick={() => goTo(i)} aria-label={s.label} aria-current={i === current} className="h-6 px-1.5 flex items-center">
                  <span className="block h-2 rounded-full transition-all duration-300" style={{ width: i === current ? '28px' : '8px', backgroundColor: i === current ? 'var(--boz-gold)' : 'rgba(255,255,255,0.65)' }} />
                </button>
              ))}
            </div>
            <button onClick={() => setStopped(v => !v)} aria-label={stopped ? 'Play slideshow' : 'Pause slideshow'} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/20 transition-colors">
              {stopped ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
