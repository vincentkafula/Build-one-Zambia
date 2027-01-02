import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Mic } from 'lucide-react';
import { PERSON } from '../../../../person.js';
import { SITE } from '../../../../seo.js';

const OSWALD = 'Oswald, sans-serif';
const INK = '#111111';
const FLAG = ['#198A00', '#DE2010', '#000000', '#EF7D00'];

function H2({ children, light }: { children: ReactNode; light?: boolean }) {
  return <h2 className="mb-8" style={{ fontFamily: OSWALD, fontSize: 'clamp(1.6rem, 3vw, 2.3rem)', fontWeight: 700, lineHeight: 1.15, color: light ? '#ffffff' : INK }}>{children}</h2>;
}

/** Everything about Vincent Kafula on one page. The facts are in person.js. */
export default function VincentKafulaPage() {
  const share = encodeURIComponent(SITE + PERSON.path);
  return (
    <div style={{ fontFamily: 'Open Sans, sans-serif', color: INK, backgroundColor: '#ffffff' }}>
      <section style={{ backgroundColor: '#007F3D', color: '#ffffff' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 md:pt-14 grid md:grid-cols-[1.25fr_1fr] gap-8 md:gap-12 items-end">
          <div className="pb-2 md:pb-16 md:self-center">
            <h1 style={{ fontFamily: OSWALD, fontSize: 'clamp(2.6rem, 6vw, 4.4rem)', fontWeight: 700, lineHeight: 1.05 }}>{PERSON.name}</h1>
            <p className="mt-3" style={{ fontFamily: OSWALD, fontSize: 'clamp(1.05rem, 2vw, 1.35rem)' }}>{PERSON.role}</p>
            <p className="mt-5 max-w-xl" style={{ fontSize: '17px', lineHeight: 1.75 }}>{PERSON.intro}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/campaign" className="boz-cta inline-flex items-center gap-2 px-6 py-3.5 rounded font-semibold" style={{ backgroundColor: '#ffffff', color: '#00602e' }}>Read his plans <ArrowRight className="w-4 h-4" /></Link>
              <Link to="/register/member" className="boz-cta inline-flex items-center px-6 py-3.5 rounded font-semibold" style={{ backgroundColor: '#dc2626', color: '#ffffff' }}>Join the party</Link>
              <button type="button" onClick={() => window.dispatchEvent(new Event('boz-open-talk'))} className="boz-cta inline-flex items-center gap-2 px-6 py-3.5 rounded font-semibold" style={{ border: '2px solid #ffffff', color: '#ffffff' }}><Mic className="w-4 h-4" /> Talk to Vincent, his AI assistant</button>
            </div>
          </div>
          <div className="flex justify-center">
            <img src={PERSON.photo} alt={`${PERSON.name}, ${PERSON.role}`} width={540} height={720} fetchPriority="high" className="block w-[88%] max-w-[420px] h-auto" />
          </div>
        </div>
      </section>
      <div aria-hidden="true" className="flex h-2">{FLAG.map(c => <span key={c} className="flex-1" style={{ backgroundColor: c }} />)}</div>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20 grid lg:grid-cols-[1.4fr_1fr] gap-12">
        <div>
          <H2>His story</H2>
          <div className="space-y-7">
            {PERSON.story.map(([title, text]) => (
              <div key={title}>
                <h3 className="mb-2" style={{ fontFamily: OSWALD, fontSize: '1.2rem', fontWeight: 600 }}>{title}</h3>
                <p style={{ fontSize: '16px', lineHeight: 1.8, color: '#374151' }}>{text}</p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <H2>At a glance</H2>
          <dl style={{ borderTop: '3px solid #DE2010' }}>
            {PERSON.facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[130px_1fr] gap-4 py-3" style={{ borderBottom: '1px solid #e5e7eb', fontSize: '15px' }}>
                <dt style={{ color: '#4b5563' }}>{k}</dt><dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section style={{ backgroundColor: '#007F3D' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20">
          <H2 light>What Vincent Kafula wants for Zambia</H2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PERSON.plans.map(([title, text], i) => (
              <div key={title} className="rounded-xl p-6" style={{ backgroundColor: '#ffffff', borderTop: `6px solid ${FLAG[i]}` }}>
                <h3 className="mb-2" style={{ fontFamily: OSWALD, fontSize: '1.25rem', fontWeight: 600 }}>{title}</h3>
                <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#374151' }}>{text}</p>
              </div>
            ))}
          </div>
          <Link to="/campaign" className="mt-8 inline-flex items-center gap-2 font-semibold underline" style={{ color: '#ffffff' }}>Read the full plan for Zambia <ArrowRight className="w-4 h-4" /></Link>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-14 md:py-20">
        <H2>Questions people ask</H2>
        <div style={{ borderTop: '1px solid #e5e7eb' }}>
          {PERSON.faq.map(([q, a]) => (
            <div key={q} className="py-5" style={{ borderBottom: '1px solid #e5e7eb' }}>
              <h3 className="mb-1.5" style={{ fontFamily: OSWALD, fontSize: '1.1rem', fontWeight: 600 }}>{q}</h3>
              <p style={{ fontSize: '16px', lineHeight: 1.75, color: '#374151' }}>{a}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 mb-4" style={{ fontSize: '16px' }}>Share this page, so that more people find the right Vincent Kafula.</p>
        <div className="flex flex-wrap gap-3">
          <a href={`https://wa.me/?text=${encodeURIComponent('Vincent Kafula, founder of Build One Zambia: ')}${share}`} target="_blank" rel="noopener noreferrer" className="px-5 py-3 rounded font-semibold" style={{ backgroundColor: '#007F3D', color: '#ffffff' }}>Share on WhatsApp</a>
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${share}`} target="_blank" rel="noopener noreferrer" className="px-5 py-3 rounded font-semibold" style={{ backgroundColor: '#111111', color: '#ffffff' }}>Share on Facebook</a>
          <Link to="/contact" className="px-5 py-3 rounded font-semibold" style={{ border: '2px solid #111111', color: INK }}>Contact us</Link>
        </div>
      </section>
    </div>
  );
}
