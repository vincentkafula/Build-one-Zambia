import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import harvesterImg from '../../assets/hero/harvester.webp';
import harvesterImgSm from '../../assets/hero/harvester-1280.webp';
import planterImg from '../../assets/hero/planter.webp';
import planterImgSm from '../../assets/hero/planter-1280.webp';
import plowImg from '../../assets/hero/plow.webp';
import plowImgSm from '../../assets/hero/plow-1280.webp';
import roadBuildingImg from '../../assets/hero/road-building.webp';
import roadBuildingImgSm from '../../assets/hero/road-building-1280.webp';
import stoneCrusherImg from '../../assets/hero/stone-crusher.webp';
import stoneCrusherImgSm from '../../assets/hero/stone-crusher-1280.webp';
import towerCraneImg from '../../assets/hero/tower-crane.webp';
import towerCraneImgSm from '../../assets/hero/tower-crane-1280.webp';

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

// The party's own pictures: 2560 px for big and high-density screens, 1280 px for phones.
const own = (large: string, small: string) => ({ src: large, srcSet: `${small} 1280w, ${large} 2560w` });

const EQUIPMENT: Slide[] = [
  { label: 'HARVESTER', caption: 'Combine harvesters bringing in the national harvest', ...own(harvesterImg, harvesterImgSm), position: '50% 45%' },
  { label: 'GRADER', caption: 'Road graders levelling the path for Zambia\'s future', ...own(roadBuildingImg, roadBuildingImgSm), position: '50% 50%' },
  { label: 'TOWER CRANE', caption: 'Tower cranes building a stronger Zambia', ...own(towerCraneImg, towerCraneImgSm), position: '40% 0%' },
  { label: 'LARGE STONE CRUSHER', caption: 'Heavy quarry machinery processing Zambia\'s rich minerals', ...own(stoneCrusherImg, stoneCrusherImgSm), position: '50% 40%' },
  { label: 'PLANTER', caption: 'Precision planters seeding Zambia\'s food security', ...own(planterImg, planterImgSm), position: '100% 10%' },
  { label: 'PLOW', caption: 'Plows preparing fertile Zambian soil for abundance', ...own(plowImg, plowImgSm), position: '50% 30%' },
  { label: 'TRACTOR', caption: 'Modern tractors powering Zambian farms', ...stock('photo-1717702576954-c07131c54169'), position: '50% 65%' },
];

const SLIDE_DURATION = 5500; // ms per slide
const ARROW = 'absolute z-10 top-[38%] -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center bg-white/90 hover:bg-white shadow-lg transition-colors';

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
    <section aria-label="Equipment pictures" className="relative w-full" style={{ backgroundColor: '#ffffff' }}>
      {/* Pictures are shown clean: no tint or fade over them */}
      <div className="relative w-full overflow-hidden h-[300px] sm:h-[460px] lg:h-[max(540px,calc(100vh-160px))] lg:max-h-[1000px]" style={{ backgroundColor: '#e8f5ee' }}>
        {EQUIPMENT.map((s, i) => ready.has(i) && (
          <img
            key={s.label}
            src={s.src}
            srcSet={s.srcSet}
            sizes="(max-width: 640px) 540px, (max-width: 1023px) 820px, 100vw"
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

      {/* One green panel under the picture's edge on phones and tablets; two small ones in the corners on larger screens */}
      <div className="relative z-10 mx-4 sm:mx-6 -mt-12 sm:-mt-24 mb-2 px-5 py-5 sm:px-7 rounded-2xl shadow-xl bg-[#007F3D] text-white lg:static lg:m-0 lg:p-0 lg:bg-transparent lg:shadow-none">
        <div className="lg:absolute lg:left-6 lg:bottom-6 lg:w-[540px] lg:px-7 lg:py-5 lg:rounded-2xl lg:shadow-xl lg:bg-[#007F3D]">
          {children}
        </div>

        {/* Which machine is showing */}
        <div
          className="mt-4 pt-3 border-t border-white/35 lg:absolute lg:right-6 lg:bottom-6 lg:w-[300px] lg:m-0 lg:px-5 lg:py-3 lg:border-0 lg:rounded-xl lg:shadow-xl lg:bg-[#007F3D]"
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
        >
          <span className="block whitespace-nowrap" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '16px', fontWeight: 600, letterSpacing: '0.06em', lineHeight: 1.3 }}>{slide.label}</span>
          {/* Always two lines tall, so the page does not move when the slide changes */}
          <p className="min-h-[40px] sm:min-h-0 lg:min-h-[40px]" style={{ fontSize: '13.5px', lineHeight: '20px' }}>{slide.caption}</p>
          <div className="flex items-center justify-between">
            <div className="flex -ml-1">
              {EQUIPMENT.map((s, i) => (
                <button key={s.label} onClick={() => goTo(i)} aria-label={s.label} aria-current={i === current} className="h-6 px-1 sm:px-1.5 flex items-center">
                  <span className="block h-2 rounded-full transition-all duration-300" style={{ width: i === current ? '22px' : '8px', backgroundColor: i === current ? 'var(--boz-gold)' : 'rgba(255,255,255,0.65)' }} />
                </button>
              ))}
            </div>
            <button onClick={() => setStopped(v => !v)} aria-label={stopped ? 'Play slideshow' : 'Pause slideshow'} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full hover:bg-white/20 transition-colors">
              {stopped ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
