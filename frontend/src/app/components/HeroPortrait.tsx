import { useEffect, useRef, useState } from 'react';
import slide1 from '../../assets/hero/portrait-1.png';
import slide2 from '../../assets/hero/portrait-2.png';
import slide3 from '../../assets/hero/portrait-3.png';
import slide4 from '../../assets/hero/portrait-4.png';
import slide5 from '../../assets/hero/portrait-5.png';
import slide6 from '../../assets/hero/portrait-6.png';
import slide7 from '../../assets/hero/portrait-7.png';
import slide8 from '../../assets/hero/portrait-8.png';

const SLIDES = [slide1, slide2, slide3, slide4, slide5, slide6, slide7, slide8];
const HOLD_MS = 3500;

/** The homepage portrait: red disc, turning flag-colour ring, rotating photos. */
export function HeroPortrait() {
  const [index, setIndex] = useState(0);
  // Only the first photo loads with the page; the rest follow once it has settled.
  const [loadAll, setLoadAll] = useState(false);
  const paused = useRef(false);

  useEffect(() => {
    const ready = setTimeout(() => setLoadAll(true), 1500);
    return () => clearTimeout(ready);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!paused.current && !document.hidden) setIndex(i => (i + 1) % SLIDES.length);
    }, HOLD_MS);
    return () => clearInterval(timer);
  }, [index]);

  return (
    <div className="boz-stage boz-hero-art">
      <div
        className="boz-stage-inner"
        onMouseEnter={() => { paused.current = true; }}
        onMouseLeave={() => { paused.current = false; }}
      >
        <svg className="boz-ring" viewBox="0 0 532 532" aria-hidden="true">
          {['#f47920', '#111111', '#ffc947'].map((color, i) => (
            <g key={color} transform={`rotate(${i * 120 - 100} 266 266)`}>
              <circle cx="266" cy="266" r="262" pathLength="100" stroke={color} style={{ '--len': 22 } as React.CSSProperties} />
            </g>
          ))}
        </svg>
        <div className="boz-disc" />

        <div className="boz-portrait z-10">
          {SLIDES.map((src, i) => (i === 0 || loadAll) && (
            <img
              key={src}
              src={src}
              alt={i === index ? 'Vincent Kafula, founder of Build One Zambia' : ''}
              aria-hidden={i !== index}
              data-on={i === index}
              width={900}
              height={1200}
              decoding="async"
            />
          ))}
          <div className="absolute bottom-2 left-0 right-0 flex justify-center z-10">
            {SLIDES.map((src, i) => (
              <button
                key={src}
                onClick={() => { setLoadAll(true); setIndex(i); }}
                className="boz-dot"
                data-on={i === index}
                aria-label={`Show photo ${i + 1} of ${SLIDES.length}`}
                aria-current={i === index}
              />
            ))}
          </div>
        </div>

        <div
          className="boz-badge absolute z-20 px-5 py-3 rounded left-0 lg:-left-10 bottom-20"
          style={{ backgroundColor: '#007F3D', border: '1px solid rgba(255,255,255,0.7)', boxShadow: '0 18px 40px -14px rgba(0,0,0,0.55)' }}
        >
          <div className="text-white text-2xl font-bold" style={{ fontFamily: 'Oswald, sans-serif' }}>14 AUG</div>
          <div className="text-xs text-white">Election Day 2031</div>
        </div>
      </div>
    </div>
  );
}
