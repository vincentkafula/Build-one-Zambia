/** Moving decorations of the BOZ Portal sign-in page. All of it is hidden from screen readers. */
import type { CSSProperties } from 'react';

const v = (o: Record<string, string | number>) => o as CSSProperties;
const BRICKS = [[6, 14, 15, 0], [16, 9, 21, -6], [27, 20, 18, -11], [38, 11, 24, -3], [49, 16, 17, -14], [60, 10, 20, -8], [71, 22, 23, -17], [82, 12, 16, -5], [93, 17, 19, -12]];

export function PortalSky() {
  return <div className="pt-sky" aria-hidden="true"><i /><i /><i />{BRICKS.map(([x, s, d, w]) => <b key={x} style={v({ '--x': `${x}%`, '--s': `${s}px`, '--d': `${d}s`, '--w': `${w}s` })} />)}</div>;
}

export function PortalLogo({ small }: { small?: boolean }) {
  return (
    <div className={`pt-logo ${small ? 'pt-logo-sm' : ''}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="3 6" /></svg>
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" fill="none" stroke="#ffdc66" strokeWidth="2" strokeLinecap="round" strokeDasharray="46 212" /><circle cx="50" cy="50" r="41" fill="none" stroke="#f47920" strokeWidth="2" strokeLinecap="round" strokeDasharray="30 228" strokeDashoffset="-130" /></svg>
      <img src="/logo-boz.png" alt="Build One Zambia" style={{ filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.35))' }} />
    </div>
  );
}

const BLOCKS = [[8, 58, 38, 42], [50, 34, 34, 66], [88, 48, 42, 52], [134, 22, 32, 78], [170, 56, 40, 44]];
export function PortalTown() {
  let n = 0;
  return (
    <svg viewBox="0 0 280 116" className="pt-town w-full" aria-hidden="true">
      {BLOCKS.map(([x, y, w, h], i) => (
        <g key={x} className="pt-block" style={v({ '--i': i })}>
          <rect x={x} y={y} width={w} height={h} rx="1.5" fill="#ffffff" fillOpacity={i % 2 ? 0.26 : 0.17} stroke="#ffffff" strokeOpacity="0.85" />
          {Array.from({ length: Math.floor((h - 8) / 14) }, (_, r) => [0, 1].map(c => { n += 1; return <rect key={`${r}${c}`} className="pt-win" style={v({ '--i': (n * 7) % 11 })} x={x + 6 + c * (w - 20)} y={y + 7 + r * 14} width="8" height="7" fill="#ffffff" fillOpacity="0.9" />; }))}
        </g>
      ))}
      <g className="pt-block" style={v({ '--i': 4 })}><path d="M150 22V6" stroke="#ffffff" strokeWidth="1.4" /><g className="pt-flag"><rect x="150" y="5" width="18" height="10" fill="#f47920" /><rect x="150" y="5" width="18" height="4" fill="#dc2626" /></g></g>
      {/* Crane */}
      <g className="pt-block" style={v({ '--i': 5 })} stroke="#ffdc66" strokeWidth="1.6" fill="none">
        <path d="M228 100V18M236 100V18M228 90l8-10M228 78l8-10M228 66l8-10M228 54l8-10M228 42l8-10M228 100h8M232 18V8" />
        <g className="pt-jib"><path d="M176 22h84M176 22l56-14 28 14" /><rect x="250" y="23" width="10" height="7" fill="#ffdc66" /><g className="pt-hook"><path d="M190 22v22" /><rect x="183" y="44" width="14" height="8" fill="#f47920" stroke="none" /></g></g>
      </g>
      <path d="M0 100.7h280" stroke="#ffffff" strokeWidth="1.4" />
      <g className="pt-truck"><rect x="0" y="103" width="17" height="8" rx="1" fill="#ffdc66" /><path d="M18 105h6l3 3v3h-9z" fill="#ffffff" /><circle cx="5" cy="112" r="2.3" fill="#ffffff" /><circle cx="21" cy="112" r="2.3" fill="#ffffff" /></g>
    </svg>
  );
}
