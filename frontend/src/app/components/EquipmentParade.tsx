import { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
const ARROW = 'absolute top-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center bg-white/90 hover:bg-white shadow-lg transition-colors';

export function EquipmentParade() {
  const total = EQUIPMENT.length;
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  // Pictures load only when they are about to be shown, then stay ready.
  const [ready, setReady] = useState<Set<number>>(() => new Set([0, 1]));

  const goTo = useCallback((i: number) => {
    const idx = (i + total) % total;
    setReady(r => new Set([...r, idx, (idx + 1) % total]));
    setCurrent(idx);
  }, [total]);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => goTo(current + 1), SLIDE_DURATION);
    return () => clearTimeout(t);
  }, [current, paused, goTo]);

  const slide = EQUIPMENT[current];

  return (
    <section
      aria-label="Equipment pictures"
      className="relative w-full"
      style={{ backgroundColor: '#007F3D' }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Pictures run the full width of the screen, with nothing laid over them but the label and arrows */}
      <div className="relative w-full overflow-hidden aspect-[3/2] sm:aspect-[16/9] sm:max-h-[78vh] sm:min-h-[420px]">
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

        <button onClick={() => goTo(current - 1)} aria-label="Previous" className={`${ARROW} left-3 sm:left-6`} style={{ color: '#007F3D' }}>
          <ChevronLeft size={24} />
        </button>
        <button onClick={() => goTo(current + 1)} aria-label="Next" className={`${ARROW} right-3 sm:right-6`} style={{ color: '#007F3D' }}>
          <ChevronRight size={24} />
        </button>
      </div>

      {/* Label: a green card on the picture on larger screens, a strip under it on phones and tablets */}
      <div className="px-5 py-5 lg:absolute lg:left-6 lg:bottom-6 lg:px-7 lg:rounded-2xl lg:shadow-xl lg:min-w-[340px]" style={{ backgroundColor: '#007F3D', color: '#ffffff' }}>
        <div className="flex items-baseline justify-between gap-6">
          <span style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.6rem, 2.6vw, 2.3rem)', fontWeight: 700, letterSpacing: '0.05em', lineHeight: 1.1 }}>{slide.label}</span>
          <span className="shrink-0" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.12em', color: 'var(--boz-gold)' }}>
            {String(current + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
        </div>
        <p className="mt-1.5" style={{ fontSize: '15px' }}>{slide.caption}</p>
        <div className="flex gap-1 mt-2 -ml-1.5">
          {EQUIPMENT.map((s, i) => (
            <button key={s.label} onClick={() => goTo(i)} aria-label={s.label} aria-current={i === current} className="h-6 px-1.5 flex items-center">
              <span className="block h-2.5 rounded-full transition-all duration-300" style={{ width: i === current ? '32px' : '10px', backgroundColor: i === current ? 'var(--boz-gold)' : 'rgba(255,255,255,0.5)' }} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
