import type { ReactNode } from 'react';
import rallyImg from '../../assets/hero/events-rally.webp';
import rallyImgSm from '../../assets/hero/events-rally-1280.webp';

/**
 * Page banner with the rally picture from edge to edge. The words sit in one
 * small solid panel, placed under the faces, so nothing darkens the picture.
 * `children` (search box, buttons) go below the picture, not on top of it.
 */
export function RallyHero({ label, title, text, tall = false, children }: {
  label?: string;
  title: ReactNode;
  text?: ReactNode;
  /** Taller picture, used on the Events page. */
  tall?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      <section className="relative w-full">
        <div
          className={`relative w-full overflow-hidden h-[300px] sm:h-[460px] ${tall ? 'lg:h-[max(520px,calc(100vh-150px))] lg:max-h-[1000px]' : 'lg:h-[max(520px,41vw)]'}`}
          style={{ backgroundColor: '#e8f5ee' }}
        >
          <img
            src={rallyImg}
            srcSet={`${rallyImgSm} 1280w, ${rallyImg} 2560w`}
            sizes="(max-width: 640px) 540px, (max-width: 1023px) 820px, 100vw"
            alt="Illustration of a Build One Zambia rally in a stadium"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover"
            style={{ objectPosition: '45% 38%' }}
          />
          <span className="absolute right-3 top-3 px-2.5 py-1 rounded" style={{ backgroundColor: 'rgba(255,255,255,0.92)', color: '#1f2937', fontSize: '12px' }}>Illustration</span>
        </div>
        <div className="relative z-10 mx-4 sm:mx-6 -mt-12 mb-4 px-5 py-5 rounded-2xl shadow-xl bg-[#007F3D] text-white lg:absolute lg:left-[35%] lg:bottom-5 lg:m-0 lg:w-[540px] lg:px-7 lg:py-4">
          {label && <p className="mb-1.5" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.14em', color: 'var(--boz-cream)' }}>{label}</p>}
          <h1 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.75rem, 2.6vw, 2.4rem)', letterSpacing: '0.02em', lineHeight: 1.15, color: '#ffffff' }}>{title}</h1>
          {text && <p className="mt-2" style={{ fontFamily: 'Open Sans, sans-serif', fontSize: '15px', lineHeight: 1.55, color: '#ffffff' }}>{text}</p>}
        </div>
      </section>
      {children && <div className="px-4 pt-6 pb-8 sm:pt-8 max-w-3xl mx-auto text-center">{children}</div>}
    </>
  );
}
