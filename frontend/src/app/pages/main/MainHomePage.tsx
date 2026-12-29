import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CheckCircle, Home, Zap, Wheat, Building2 } from 'lucide-react';
import { ImageWithFallback } from '../../components/figma/ImageWithFallback';
import { HeroPortrait } from '../../components/HeroPortrait';
import { CountUp } from '../../motion';
import stateHouseImg from '../../../assets/hero/state-house.webp';

const STATE_HOUSE_IMG = stateHouseImg;
// Images for the "ABOUT THE MOVEMENT" section — slides through these one
// after another. Add more image paths here as they come in; nothing else
// needs to change for a new one to start appearing in the rotation.
const COMMUNITY_IMAGES = [
  '/images/web/tower-crane-v2.png',
  '/images/web/tractor-harvester.png',
  '/images/web/road-grader.png',
  '/images/web/tractor-prow.png',
  '/images/web/jaw-crusher.png',
  '/images/web/processing-plant.png',
  '/images/web/power-plant.png',
];

const PROMISES = [
  {
    icon: Home,
    title: 'Homes for Every Family',
    desc: 'Government-provided machinery deployed in every municipality so communities can build their own homes.',
  },
  {
    icon: Zap,
    title: 'Power in All Provinces',
    desc: 'Ten new power plants — one per province — delivering reliable electricity from dawn to dusk.',
  },
  {
    icon: Wheat,
    title: 'Fertiliser for Our Fields',
    desc: 'A production plant in every province to boost harvests and end food insecurity.',
  },
  {
    icon: Building2,
    title: 'Cement and Stone for Growth',
    desc: 'Local production facilities across the country to support construction and create thousands of sustainable jobs.',
  },
];

export default function MainHomePage() {
  const [communityIndex, setCommunityIndex] = useState(0);
  const [showElectionPopup, setShowElectionPopup] = useState(false);

  // The notice waits for the hero to finish its entrance, so the first thing
  // a visitor sees is the message rather than a dialog covering it.
  useEffect(() => {
    const timer = setTimeout(() => setShowElectionPopup(true), 3200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!showElectionPopup) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowElectionPopup(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showElectionPopup]);

  useEffect(() => {
    if (COMMUNITY_IMAGES.length <= 1) return;
    const timer = setInterval(() => {
      if (!document.hidden) setCommunityIndex(i => (i + 1) % COMMUNITY_IMAGES.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  function dismissElectionPopup() {
    setShowElectionPopup(false);
  }

  return (
    <div style={{ fontFamily: 'Open Sans, sans-serif', backgroundColor: '#007F3D', color: '#1a1a1a' }}>

      {showElectionPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zambia Elections 2031"
          className="boz-overlay fixed inset-0 z-[100] flex items-start justify-center p-4 pt-6 sm:pt-10 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          onClick={dismissElectionPopup}
        >
          <div
            className="boz-panel relative w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
            style={{ backgroundColor: '#ffffff' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="px-6 pt-6 pb-5 text-center" style={{ background: 'linear-gradient(160deg, #007F3D 0%, #007F3D 100%)' }}>
              <button
                onClick={dismissElectionPopup}
                aria-label="Close"
                className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-white/90 hover:bg-white/20 transition-colors text-xl leading-none"
              >
                ×
              </button>
              <p className="text-white text-xs font-bold tracking-widest uppercase mb-2">Zambia Elections 2031</p>
              <p className="text-white text-base leading-relaxed">
                Zambia goes to the polls on <strong>14 August 2031</strong>, electing the President, Members of
                Parliament, Mayors/Council Chairpersons, and Councillors. For now, see the 2026 results here, and be peaceful.
              </p>
            </div>
            <div className="flex gap-3 px-6 py-4">
              <button
                onClick={dismissElectionPopup}
                className="flex-1 py-2.5 rounded-lg border font-semibold text-sm transition-colors"
                style={{ borderColor: '#d1d5db', color: '#374151' }}
              >
                Close
              </button>
              <Link
                to="/results"
                onClick={dismissElectionPopup}
                className="flex-1 py-2.5 rounded-lg text-white font-semibold text-sm text-center transition-colors"
                style={{ backgroundColor: '#007F3D' }}
              >
                See 2026 Results
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── HERO — do not change this message ─────────────────────────── */}
      <section data-hero className="boz-hero relative overflow-hidden" style={{ background: 'linear-gradient(160deg, #007F3D 0%, #007F3D 60%, #007F3D 100%)' }}>
        <div className="boz-hero-light a" aria-hidden="true" />
        <div className="boz-hero-light b" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-6 lg:px-12 relative z-10 h-full">
          <div className="grid lg:grid-cols-2 gap-0 items-center lg:min-h-[92vh]">

            {/* Left: text */}
            <div className="boz-hero-copy flex flex-col justify-center pt-16 pb-10 lg:py-0 pr-0 lg:pr-12">

              <div className="flex items-center gap-3 mb-6">
                <span className="boz-rule block w-8 h-0.5" style={{ backgroundColor: '#dc2626', '--d': 100 } as React.CSSProperties} />
                <span className="boz-in text-xs tracking-widest uppercase" style={{ color: 'var(--boz-cream)', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.25em', fontWeight: 600, '--d': 180 } as React.CSSProperties}>
                  WE ARE WAITING FOR YOU
                </span>
              </div>

              <h1
                className="mb-6 leading-none"
                style={{
                  fontFamily: 'Oswald, sans-serif',
                  fontSize: 'clamp(2.8rem, 5.5vw, 5rem)',
                  fontWeight: 700,
                  color: '#ffffff',
                  letterSpacing: '-0.01em',
                  lineHeight: 1.08,
                }}
              >
                {/* Spaces keep the headline readable as one sentence to search engines and screen readers */}
                {['Let’s Build', 'Zambia', 'Together'].map((line, i) => (
                  <span key={line} className="boz-line">
                    <span style={{ '--d': 220 + i * 110 } as React.CSSProperties}>{line}{' '}</span>
                  </span>
                ))}
              </h1>

              <p className="boz-in mb-10 leading-relaxed max-w-md" style={{ color: 'rgba(255,255,255,0.92)', fontSize: '16px', lineHeight: 1.85, '--d': 620 } as React.CSSProperties}>
                We can start by taking small steps and making small changes that can have a big impact in the country.
              </p>

              <div className="boz-in" style={{ '--d': 740 } as React.CSSProperties}>
                <Link
                  to="/campaign"
                  className="boz-cta inline-flex items-center gap-2 px-8 py-4 font-bold text-white"
                  style={{ fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.12em', backgroundColor: '#dc2626', borderRadius: '4px' }}
                >
                  JOIN THE CAMPAIGN
                </Link>
              </div>

              <div className="mt-12 flex flex-wrap gap-6">
                {['Transparency', 'Accountability', 'Democracy'].map((val, i) => (
                  <div key={val} className="boz-in flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.95)', '--d': 860 + i * 80 } as React.CSSProperties}>
                    <CheckCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--boz-gold)' }} />
                    {val}
                  </div>
                ))}
              </div>
            </div>

            {/* Portrait over solid red circle */}
            <HeroPortrait />

          </div>
        </div>
      </section>

      {/* ── ABOUT INTRO ───────────────────────────────────────────────── */}
      <section style={{ backgroundColor: '#dc2626' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="max-w-4xl mx-auto text-center">
            <p className="text-white text-xl leading-relaxed" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.1rem, 2vw, 1.4rem)', letterSpacing: '0.02em' }}>
              Zambia Is Waiting. The Time to Act Is Now.
            </p>
            <p className="text-white mt-3 leading-relaxed" style={{ fontSize: '15px' }}>
              Let us build the Zambia we all deserve — together.
            </p>
          </div>
        </div>
      </section>

      {/* ── WHAT WE ARE ───────────────────────────────────────────────── */}
      <section className="py-24" style={{ backgroundColor: '#f0fdf4' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div className="relative">
              <div className="boz-parallax overflow-hidden relative" style={{ height: 'clamp(280px, 60vw, 480px)' }}>
                <div className="boz-parallax-layer absolute inset-0">
                {COMMUNITY_IMAGES.map((src, i) => (
                  <ImageWithFallback
                    key={src}
                    src={src}
                    alt="Build One Zambia — building a better tomorrow"
                    className="w-full h-full object-contain p-[9%] absolute inset-0"
                    loading="lazy"
                    aria-hidden={i !== communityIndex}
                    style={{ opacity: i === communityIndex ? 1 : 0, transform: i === communityIndex ? 'none' : 'translateX(28px)', transition: 'opacity 1s ease, transform 1.2s var(--ease-out)' }}
                  />
                ))}
                </div>
                {COMMUNITY_IMAGES.length > 1 && (
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex rounded-full px-2" style={{ backgroundColor: 'rgba(0,60,22,0.55)' }}>
                    {COMMUNITY_IMAGES.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCommunityIndex(i)}
                        aria-label={`Show image ${i + 1}`}
                        className="boz-dot"
                        data-on={i === communityIndex}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="absolute -bottom-4 -right-4 w-48 h-48 -z-10" style={{ backgroundColor: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.25)' }} />
            </div>

            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
                <span className="text-xs tracking-widest uppercase" style={{ color: '#dc2626', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.2em', fontWeight: 600 }}>
                  ABOUT THE MOVEMENT
                </span>
              </div>
              <h2 className="mb-6" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2rem, 3.5vw, 3rem)', fontWeight: 700, color: '#1a1a1a', lineHeight: 1.1 }}>
                More Than a Campaign.<br /><span style={{ color: '#dc2626' }}>A National Movement.</span>
              </h2>
              <p className="mb-5 leading-relaxed" style={{ color: '#374151', fontSize: '15px' }}>
                Build One Zambia is more than a political campaign. It is a national movement rooted in the belief that Zambians — our farmers, builders, teachers, entrepreneurs, and young people — have everything it takes to transform this country. No more opaque tender systems. No more foreign contractors walking away with our wealth. No more empty promises.
              </p>
              <p className="mb-8 leading-relaxed" style={{ color: '#374151', fontSize: '15px' }}>
                From the bustling streets of Lusaka to the fertile fields of Eastern Province, from the mines of Copperbelt to the villages of Western Province, we will build one Zambia — a nation where every family has a roof over its head, every farmer has the means to succeed, and every province thrives with energy and opportunity.
              </p>
              <Link
                to="/about"
                className="boz-link inline-flex items-center gap-2 font-semibold"
                style={{ fontFamily: 'Oswald, sans-serif', color: '#dc2626', fontSize: '14px', letterSpacing: '0.1em' }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = '#b91c1c'}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = '#dc2626'}
              >
                LEARN MORE ABOUT US <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── OUR PROMISE TO EVERY ZAMBIAN ──────────────────────────────── */}
      <section className="py-24" style={{ backgroundColor: '#ffffff' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <div className="flex items-center justify-center gap-3 mb-4">
              <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
              <span className="text-xs tracking-widest uppercase" style={{ color: '#dc2626', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.2em', fontWeight: 600 }}>OUR PLATFORM</span>
              <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
            </div>
            <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2rem, 3.5vw, 3rem)', fontWeight: 700, color: '#1a1a1a' }}>
              Our Promise to Every Zambian
            </h2>
            <p className="mt-4 max-w-2xl mx-auto" style={{ color: '#4b5563', fontSize: '15px', lineHeight: 1.7 }}>
              Vote for a Zambia built by Zambians, for Zambians. Together, we rise.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {PROMISES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                data-tilt
                className="p-7"
                style={{ backgroundColor: '#ffffff', borderTop: '1px solid #e5e7eb', borderRight: '1px solid #e5e7eb', borderBottom: '1px solid #e5e7eb', borderLeft: '1px solid #e5e7eb', borderRadius: '8px' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(220,38,38,0.4)'; (e.currentTarget as HTMLElement).style.backgroundColor = '#fef2f2'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = '#e5e7eb'; (e.currentTarget as HTMLElement).style.backgroundColor = '#ffffff'; }}
              >
                <div className="w-12 h-12 flex items-center justify-center mb-5" style={{ backgroundColor: 'rgba(220,38,38,0.12)', borderTop: '1px solid rgba(220,38,38,0.25)', borderRight: '1px solid rgba(220,38,38,0.25)', borderBottom: '1px solid rgba(220,38,38,0.25)', borderLeft: '1px solid rgba(220,38,38,0.25)', borderRadius: '8px' }}>
                  <Icon className="w-6 h-6" style={{ color: '#dc2626' }} />
                </div>
                <h3 className="font-bold mb-3" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '17px', letterSpacing: '0.03em', color: '#1a1a1a' }}>{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: '#4b5563' }}>{desc}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-10">
            <Link
              to="/campaign"
              className="boz-cta inline-flex items-center gap-2 px-8 py-4 font-bold text-white"
              style={{ fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', backgroundColor: '#dc2626', borderRadius: '4px' }}
            >
              VIEW FULL CAMPAIGN PLATFORM <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── GLOBAL CONNECTIVITY ──────────────────────────────────────── */}
      <section className="py-24" style={{ background: 'linear-gradient(160deg, #007F3D 0%, #007F3D 60%, #007F3D 100%)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          {/* Header */}
          <div className="text-center mb-16">
            <div className="flex items-center justify-center gap-3 mb-4">
              <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
              <span className="text-xs tracking-widest uppercase" style={{ color: 'var(--boz-cream)', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.2em', fontWeight: 600 }}>GLOBAL STRATEGY</span>
              <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
            </div>
            <h2 className="mb-6 text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2rem, 4vw, 3.5rem)', fontWeight: 700, lineHeight: 1.1 }}>
              A ZAMBIA FULLY CONNECTED<br />TO THE WORLD
            </h2>
            <p className="max-w-3xl mx-auto leading-relaxed" style={{ color: 'rgba(255,255,255,0.95)', fontSize: '16px', lineHeight: 1.85 }}>
              We will connect Zambia's <strong style={{ color: '#ffffff' }}>1,858 wards</strong> with over <strong style={{ color: '#ffffff' }}>7,000 U.S. local chambers of commerce</strong>, a growing network of Chinese business associations, and international trade partners from every corner of the globe. Together, this powerful network drives economic growth, expands opportunity, and strengthens Zambia's place in the world.
            </p>
          </div>

          {/* Partner blocs */}
          <div className="grid sm:grid-cols-3 gap-6 mb-14">
            {/* USA */}
            <div data-glow className="p-8 rounded-xl" style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)' }}>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl" style={{ backgroundColor: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)' }}>🇺🇸</div>
                <div>
                  <p className="font-bold text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '18px' }}>United States</p>
                  <p className="text-xs" style={{ color: 'rgba(255,255,255,0.95)' }}>7,000+ Local Chambers</p>
                </div>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.95)' }}>
                Every Zambian ward paired with a U.S. chamber of commerce — opening doors to American markets, investors, and business networks.
              </p>
            </div>

            {/* China */}
            <div data-glow className="p-8 rounded-xl" style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)' }}>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl" style={{ backgroundColor: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)' }}>🇨🇳</div>
                <div>
                  <p className="font-bold text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '18px' }}>China</p>
                  <p className="text-xs" style={{ color: 'rgba(255,255,255,0.95)' }}>Business Associations</p>
                </div>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.95)' }}>
                A growing network of Chinese business associations bringing manufacturing partnerships, infrastructure finance, and trade relationships to Zambia's local economy.
              </p>
            </div>

            {/* Global */}
            <div data-glow className="p-8 rounded-xl" style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)' }}>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl" style={{ backgroundColor: 'rgba(25,135,84,0.15)', border: '1px solid rgba(25,135,84,0.3)' }}>🌍</div>
                <div>
                  <p className="font-bold text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '18px' }}>Global Partners</p>
                  <p className="text-xs" style={{ color: 'rgba(255,255,255,0.95)' }}>Every Corner of the Globe</p>
                </div>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.95)' }}>
                International trade partners from Europe, Asia, and beyond — giving every local entrepreneur a global stage to sell, grow, and compete.
              </p>
            </div>
          </div>

          {/* Impact statement */}
          <div data-glow className="rounded-2xl p-6 sm:p-10" style={{ background: 'linear-gradient(135deg, rgba(220,38,38,0.15) 0%, rgba(25,135,84,0.15) 100%)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div className="grid md:grid-cols-2 gap-10 items-center">
              <div>
                <p className="leading-relaxed" style={{ color: '#ffffff', fontSize: '16px', lineHeight: 1.85 }}>
                  Through these strategic partnerships, every Zambian ward gains a <strong style={{ color: '#ffffff' }}>direct link to the United States, China, and beyond</strong> — unlocking export markets, attracting investment, and empowering local entrepreneurs to compete on a global stage.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { num: '1,858', label: 'Wards Connected' },
                  { num: '7,000+', label: 'U.S. Chambers' },
                  { num: '3', label: 'Major Blocs' },
                  { num: '∞', label: 'Opportunities' },
                ].map(({ num, label }) => (
                  <div key={label} className="text-center p-4 rounded-lg" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
                    <p className="font-bold" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '2rem', color: 'var(--boz-gold)', lineHeight: 1 }}><CountUp value={num} /></p>
                    <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.95)' }}>{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── STATE HOUSE / RESULTS CTA ───────────────────────────────────────── */}
      <section className="relative overflow-hidden lg:h-[480px]" style={{ backgroundColor: '#007F3D' }}>
        {/* Picture on top on phones, on the right on larger screens, so the whole building stays in view */}
        <div className="relative h-60 sm:h-80 lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[66%] 2xl:w-[58%]">
          <ImageWithFallback
            src={STATE_HOUSE_IMG}
            alt="State House, Lusaka, with the Zambian flag flying"
            className="w-full h-full object-cover"
            style={{ objectPosition: 'center 60%' }}
          />
          <div className="absolute inset-0 hidden lg:block" style={{ background: 'linear-gradient(to right, #007F3D 0%, rgba(0,127,61,0) 24%)' }} />
        </div>
        <div className="relative py-12 lg:absolute lg:inset-0 lg:py-0 flex items-center">
          <div className="max-w-7xl mx-auto px-6 lg:px-12 w-full">
            <div className="max-w-xl lg:max-w-[360px]">
              <div className="flex items-center gap-3 mb-4">
                <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
                <span className="text-xs tracking-widest uppercase" style={{ color: 'var(--boz-cream)', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.2em', fontWeight: 600 }}>ELECTION RESULTS PORTAL</span>
              </div>
              <h2 className="text-white mb-4" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2rem, 3vw, 2.7rem)', fontWeight: 700, lineHeight: 1.1 }}>
                Real-Time Results.<br />Station by Station.
              </h2>
              <p className="mb-8" style={{ color: '#ffffff', fontSize: '15px', lineHeight: 1.75, maxWidth: '460px' }}>
                Our trained agents cover all 13,529 polling stations across Zambia's 10 provinces on 14 August 2031. Every result captured, verified, and published in real time.
              </p>
              <Link
                to="/results"
                className="boz-cta inline-flex items-center gap-2 px-7 py-4 font-bold text-white"
                style={{ fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', backgroundColor: '#dc2626', borderRadius: '4px' }}
              >
                VIEW LIVE RESULTS <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS / JOIN ───────────────────────────────────────── */}
      <section className="py-24" style={{ backgroundColor: '#f0fdf4' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <div className="flex items-center justify-center gap-3 mb-4">
              <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
              <span className="text-xs tracking-widest uppercase" style={{ color: '#dc2626', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.2em', fontWeight: 600 }}>WHAT ZAMBIANS SAY</span>
              <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
            </div>
            <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 3.5vw, 2.8rem)', fontWeight: 700, color: '#1a1a1a' }}>
              Voices Across Zambia
            </h2>
          </div>
          <div className="grid md:grid-cols-2 gap-6 mb-16">
            {[
              { quote: 'As a farmer in Northern Province, the prospect of local fertiliser plants changes everything. No more prohibitive costs — just growth for my family and my community.', name: 'Mwansa K.', role: 'Farmer, Northern Province' },
              { quote: 'This is the leadership Zambia has needed for generations. Equipping locals to build their own homes and run their own businesses — that is real, lasting progress.', name: 'Chanda M.', role: 'Community Leader, Lusaka' },
            ].map(t => (
              <div key={t.name} className="p-8" style={{ backgroundColor: '#ffffff', borderTop: '1px solid #e5e7eb', borderRight: '1px solid #e5e7eb', borderBottom: '1px solid #e5e7eb', borderLeft: '3px solid #dc2626', borderRadius: '8px' }}>
                <p className="leading-relaxed mb-5 italic" style={{ color: '#374151', fontSize: '15px' }}>"{t.quote}"</p>
                <div>
                  <p className="font-bold" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em', color: '#1a1a1a' }}>{t.name}</p>
                  <p className="text-xs mt-1" style={{ color: '#6b7280' }}>{t.role}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Join CTA */}
          <div className="text-center p-12" style={{ backgroundColor: '#ffffff', border: '2px solid #dc2626', borderRadius: '8px' }}>
            <h3 className="mb-3" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 3vw, 2.5rem)', fontWeight: 700, color: '#1a1a1a' }}>
              One Zambia. One Future. Built by Us.
            </h3>
            <p className="mb-8 italic" style={{ color: '#4b5563', fontSize: '15px' }}>Let us make history together.</p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Link
                to="/campaign"
                className="boz-cta inline-flex items-center gap-2 px-8 py-4 font-bold text-white"
                style={{ fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', backgroundColor: '#dc2626', borderRadius: '4px' }}
              >
                JOIN THE CAMPAIGN <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/contact"
                className="boz-cta inline-flex items-center gap-2 px-8 py-4 font-bold"
                style={{ fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', border: '2px solid #dc2626', color: '#dc2626', borderRadius: '4px', backgroundColor: '#ffffff' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = '#fef2f2'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = '#ffffff'; }}
              >
                VOLUNTEER NOW
              </Link>
            </div>
            <p className="mt-8 text-xs" style={{ color: '#6b7280' }}>bozplans.org · Vote: 14 August 2031</p>
          </div>
        </div>
      </section>

    </div>
  );
}