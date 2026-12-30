import { plainDashes } from '../../lib/plainDashes';
import { useState, useEffect } from 'react';
import { Heart, Users, Leaf, ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { candidatesApi, shadowCabinetApi, type BackendCandidate, type ShadowMember } from '../../lib/api';
import { ShadowMinisterContactModal } from '../../components/ShadowMinisterContactModal';
import { WaveBackground } from '../../components/WaveBackground';
import { ShadowMinisterProfileModal } from '../../components/ShadowMinisterProfileModal';
import vincentKafulaPhoto from '../../../assets/photos/vincent_6-1.png';

const O    = '#f97316';
const O_TEXT = '#c2410c'; // O, deepened so small text is readable on white
const R    = '#ef4444';
const NAVY = '#1e2d4a';

const CANDIDATE = {
  name: 'Vincent Kafula',
  role: 'Presidential Candidate of Build One Zambia',
  credentials: 'BCom Economics (UNISA) · Co-founder, Vink Multi Services Pty Ltd',
  constituency: 'National',
  focus: 'Economic Empowerment & National Unity',
  bio1: 'Vincent Kafula was born in Ndola in 1988 into a working-class family. Growing up there taught him what ordinary Zambians go through to make ends meet. Money was tight in his early years, but he earned a BCom in Economics from UNISA. He later co-founded Vink Multi Services Pty Ltd and grew it from a start-up into a business working in services, logistics and trading.',
  bio2: 'As presidential candidate, Kafula wants people to have economic power, a united nation and institutions that work. He is focused on creating jobs by supporting small businesses, investing in education, modernising farming and managing our minerals responsibly. Millions of Zambians will recognise their own story in his.',
  quote: '"Every Zambian, regardless of background, deserves a genuine opportunity to build a prosperous life."',
  signature: 'Vincent Kafula',
};

const ACTION_CARDS = [
  { icon: Heart, title: 'Make Donation',   desc: 'Donate to the campaign. Every kwacha makes a difference on the ground.', path: '/contact' },
  { icon: Users, title: 'Campaign Events', desc: 'Join us at rallies, community meetings and hustings in all ten provinces.', path: '/contact' },
  { icon: Leaf,  title: 'Join Volunteer',  desc: 'Join our campaign volunteers and help make a difference in your constituency today.', path: '/contact' },
];

// A gallery-portrait treatment: a white "mat" border frames the photo the
// way an official/gallery portrait is presented, rather than clipping it
// into a badge or crest shape. Same component used on the male and female
// candidate pages for a consistent, professional presentation once real
// photos are added.
function GeometricFrame({ img, name }: { img: string; name: string }) {
  return (
    <div className="relative mx-auto" style={{ width: '100%', maxWidth: '340px' }}>
      <div
        className="relative"
        style={{
          padding: '14px', backgroundColor: '#ffffff', borderRadius: '18px',
          boxShadow: 'var(--shadow-xl, 0 24px 48px -12px rgba(15,23,42,0.18))',
          border: '1px solid rgba(30,45,74,0.08)',
        }}
      >
        <div className="absolute left-1/2 -translate-x-1/2 -top-[7px] h-[3px] w-16 rounded-full" style={{ backgroundColor: O }} />
        <div className="relative overflow-hidden" style={{ borderRadius: '10px', aspectRatio: '4 / 5' }}>
          <img src={img} alt={name} className="w-full h-full object-cover transition-transform duration-700 ease-out hover:scale-[1.045]" style={{ objectPosition: 'center 15%' }} />
          <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.4)', borderRadius: '10px' }} />
          <div className="absolute inset-x-0 bottom-0 h-20 pointer-events-none" style={{ background: 'linear-gradient(to top, rgba(30,45,74,0.45), transparent)' }} />
        </div>
      </div>
    </div>
  );
}

function ShadowMemberPhoto({ id, name }: { id: string; name: string }) {
  const [imgError, setImgError] = useState(false);
  return (
    <div className="p-3 pb-0">
      <div className="relative overflow-hidden rounded-lg" style={{ aspectRatio: '4 / 5', backgroundColor: '#F7F5EF' }}>
        {!imgError ? (
          <img src={shadowCabinetApi.photoUrl(id, 'male')} alt={name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            style={{ objectPosition: 'center 15%' }} />
        ) : (
          <div className="w-full h-full flex items-center justify-center" style={{ color: '#d1d5db' }}>
            <Users className="w-12 h-12" />
          </div>
        )}
        <div className="absolute inset-0 pointer-events-none rounded-lg" style={{ boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.06)' }} />
      </div>
    </div>
  );
}

function LiveCandidatePhoto({ id, name }: { id: string; name: string }) {
  const [imgError, setImgError] = useState(false);
  return (
    <div className="p-3 pb-0">
      <div className="relative overflow-hidden rounded-lg" style={{ aspectRatio: '4 / 5', backgroundColor: '#F7F5EF' }}>
        {!imgError ? (
          <img
            src={candidatesApi.photoUrl(id)}
            alt={name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            style={{ objectPosition: 'center 15%' }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center" style={{ color: '#d1d5db' }}>
            <Users className="w-12 h-12" />
          </div>
        )}
        <div className="absolute inset-0 pointer-events-none rounded-lg" style={{ boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.06)' }} />
      </div>
    </div>
  );
}

export function MaleCandidatesPage() {
  const [liveCandidates, setLiveCandidates] = useState<BackendCandidate[]>([]);
  const [shadowMembers, setShadowMembers] = useState<ShadowMember[]>([]);
  const [contactTarget, setContactTarget] = useState<{ name: string; role: string; constituency?: string; email?: string } | null>(null);
  const [profileTarget, setProfileTarget] = useState<ShadowMember | null>(null);

  useEffect(() => {
    candidatesApi.list({ gender: 'male', active: true })
      // "MORE MALE CANDIDATES" is for Build One Zambia's own candidates
      // (mayoral/MP/councillor entries added via the Candidate Manager).
      // The presidential race is a shared national ECZ nomination roster
      // covering every party's candidate — those belong on the public
      // Election Results Portal only, never on BOZ's own Shadow Cabinet page.
      .then(res => setLiveCandidates(res.candidates.filter(c => c.electionType !== 'presidential')))
      .catch(() => setLiveCandidates([]));
    shadowCabinetApi.list('male')
      .then(res => setShadowMembers(plainDashes(res.members)))
      .catch(() => setShadowMembers([]));
  }, []);

  const c = CANDIDATE;

  return (
    <div style={{ backgroundColor: '#fafafa', fontFamily: 'Open Sans, sans-serif', color: NAVY }}>

      {/* Hero header */}
      <section className="relative py-16 px-4 text-center overflow-hidden" style={{ background: 'linear-gradient(135deg, #007F3D 0%, #007F3D 40%, #007F3D 100%)' }}>
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: `radial-gradient(circle at 50% 40%, ${O} 0%, transparent 60%)` }} />
        <div className="relative max-w-4xl mx-auto">
          <p className="text-xs tracking-widest mb-4" style={{ color: 'var(--boz-cream)', fontFamily: 'Oswald, sans-serif' }}>BUILD ONE ZAMBIA · 14 AUGUST 2031</p>
          <h1 className="mb-4" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2.2rem, 5vw, 4rem)', lineHeight: 1.1, letterSpacing: '0.03em', color: '#ffffff' }}>
            MALE <span style={{ color: 'var(--boz-gold)' }}>CANDIDATES</span>
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.92)', fontSize: '1rem', lineHeight: 1.8, maxWidth: '560px', margin: '0 auto' }}>
            Meet Vincent Kafula, our founder and presidential candidate. We will announce more candidates here.
          </p>
        </div>
      </section>

      {/* ── PRESIDENTIAL CANDIDATE ─────────────────────────── */}
      <section className="py-20 px-4" style={{ backgroundColor: '#ffffff' }}>
        <div className="max-w-6xl mx-auto">

          {/* Section label + controls */}
          <div className="flex items-center justify-between mb-12 flex-wrap gap-4">
            <div>
              <p className="text-xs tracking-widest mb-1" style={{ color: O_TEXT, fontFamily: 'Oswald, sans-serif' }}>ABOUT THE CANDIDATE</p>
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.4rem, 3vw, 2rem)', letterSpacing: '0.03em', color: NAVY }}>
                IN HIS OWN WORDS
              </h2>
            </div>

          </div>

          {/* Candidate content */}
          <div
            className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center"
          >
            {/* Geometric photo frame */}
            <div className="flex justify-center">
              <GeometricFrame img={vincentKafulaPhoto} name={c.name} />
            </div>

            {/* Text */}
            <div>
              <span
                className="inline-block text-xs px-3 py-1 rounded-full mb-5"
                style={{ backgroundColor: `rgba(249,115,22,0.1)`, color: O_TEXT, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}
              >
                {c.constituency}
              </span>
              <h3 className="mb-1" style={{ fontFamily: 'Georgia, serif', fontSize: 'clamp(1.6rem, 3vw, 2.4rem)', lineHeight: 1.2, color: NAVY }}>
                {c.name}
              </h3>
              <p className="mb-1 text-sm" style={{ color: O_TEXT, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>{c.role}</p>
              <p className="mb-6 text-xs italic" style={{ color: '#5f6673' }}>
                {c.credentials}
              </p>
                  <p className="mb-4 leading-relaxed" style={{ color: '#4b5563', fontSize: '0.95rem' }}>{c.bio1}</p>
                  <p className="mb-8 leading-relaxed" style={{ color: '#4b5563', fontSize: '0.95rem' }}>{c.bio2}</p>
                  <blockquote className="mb-8 pl-5 py-1" style={{ borderLeft: `4px solid ${O}` }}>
                    <p style={{ fontFamily: 'Georgia, serif', fontSize: '1rem', color: NAVY, lineHeight: 1.75 }}>{c.quote}</p>
                  </blockquote>
              <div className="flex items-center justify-between flex-wrap gap-6">
                <div>
                  <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.1rem', color: O_TEXT, letterSpacing: '0.04em' }}>
                    {c.name}
                  </p>
                  <p className="text-sm mt-1" style={{ color: '#6b7280' }}>{c.focus}</p>
                </div>
                  <p style={{ fontFamily: 'Dancing Script, cursive', fontSize: '2rem', color: NAVY, opacity: 0.55 }}>{c.signature}</p>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Action cards */}
      <section className="py-20 px-4" style={{ backgroundColor: '#f8f8f8' }}>
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          {ACTION_CARDS.map(card => (
            <Link key={card.title} to={card.path}
              className="group flex flex-col items-center text-center p-8 rounded-2xl transition-all"
              style={{ backgroundColor: '#ffffff', boxShadow: '0 4px 24px rgba(0,0,0,0.07)', border: '1px solid #f0f0f0', textDecoration: 'none' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 40px rgba(249,115,22,0.18)`}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 24px rgba(0,0,0,0.07)'}
            >
              <div className="relative mb-6">
                <div className="w-20 h-20 rounded-full flex items-center justify-center" style={{ border: `2px solid ${O}` }}>
                  <card.icon className="w-8 h-8" style={{ color: O_TEXT }} />
                </div>
                <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full" style={{ backgroundColor: O }} />
              </div>
              <h3 className="mb-3" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.2rem', letterSpacing: '0.04em', color: NAVY }}>{card.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: '#6b7280' }}>{card.desc}</p>
              <div className="mt-5 flex items-center gap-1 text-xs" style={{ color: O_TEXT, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>
                LEARN MORE <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Shadow Cabinet from Admin Panel */}
      {shadowMembers.length > 0 && (
        <section className="py-20 px-4" style={{ position: 'relative', overflow: 'hidden' }}>
          <WaveBackground />
          <div className="max-w-6xl mx-auto" style={{ position: 'relative', zIndex: 1 }}>
            <div className="text-center mb-14">
              <p className="text-xs tracking-widest mb-3" style={{ color: '#F4C066', fontFamily: 'Oswald, sans-serif' }}>SHADOW CABINET</p>
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', letterSpacing: '0.03em', color: '#ffffff' }}>MALE SHADOW MINISTERS</h2>
              <div className="w-16 h-1 mx-auto mt-4 rounded-full" style={{ backgroundColor: O }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
              {shadowMembers.map(m => (
                <div key={m.id} className="group flex flex-col items-center text-center rounded-2xl overflow-hidden cursor-pointer transition-transform hover:-translate-y-1"
                  style={{ backgroundColor: '#ffffff', border: '1px solid #e0e7ff', boxShadow: '0 2px 16px rgba(0,0,0,0.05)' }}
                  onClick={() => setProfileTarget(m)}
                >
                  <ShadowMemberPhoto id={m.id} name={m.name} />
                  <div className="px-6 pb-8 pt-5 w-full">
                    {m.constituency && (
                      <span className="inline-block text-xs px-3 py-1 rounded-full mb-3"
                        style={{ backgroundColor: 'rgba(249,115,22,0.1)', color: O_TEXT, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
                        {m.constituency}
                      </span>
                    )}
                    <h3 className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.05rem', letterSpacing: '0.04em', color: NAVY }}>{m.name}</h3>
                    <p className="text-xs mb-2" style={{ color: '#5f6673' }}>{m.role}</p>
                    {m.focus && (
                      <p className="text-xs mb-4" style={{ color: O_TEXT }}>{m.focus}</p>
                    )}
                    <button
                      onClick={e => { e.stopPropagation(); setContactTarget({ name: m.name, role: m.role, constituency: m.constituency, email: m.email }); }}
                      className="px-5 py-2 rounded-lg text-xs"
                      style={{ border: `1px solid ${O}`, color: O_TEXT, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', backgroundColor: 'transparent' }}
                    >
                      CONTACT
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {contactTarget && (
        <ShadowMinisterContactModal minister={contactTarget} onClose={() => setContactTarget(null)} />
      )}

      {profileTarget && (
        <ShadowMinisterProfileModal member={profileTarget} onClose={() => setProfileTarget(null)} />
      )}

      {/* Live candidates from Admin Panel */}
      {liveCandidates.length > 0 && (
        <section className="py-20 px-4" style={{ backgroundColor: '#fafafa' }}>
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-14">
              <p className="text-xs tracking-widest mb-3" style={{ color: O_TEXT, fontFamily: 'Oswald, sans-serif' }}>ADDITIONAL CANDIDATES</p>
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', letterSpacing: '0.03em', color: NAVY }}>MORE MALE CANDIDATES</h2>
              <div className="w-16 h-1 mx-auto mt-4 rounded-full" style={{ backgroundColor: O }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
              {liveCandidates.map(c => (
                <div key={c.id} className="group flex flex-col items-center text-center rounded-2xl overflow-hidden"
                  style={{ backgroundColor: '#ffffff', border: '1px solid #f0f0f0', boxShadow: '0 2px 16px rgba(0,0,0,0.05)' }}>
                  <LiveCandidatePhoto id={c.id} name={c.name} />
                  <div className="px-6 pb-8 pt-5 w-full">
                    {c.scopeName && (
                      <span className="inline-block text-xs px-3 py-1 rounded-full mb-3" style={{ backgroundColor: 'rgba(249,115,22,0.1)', color: O_TEXT, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
                        {c.scopeName}
                      </span>
                    )}
                    <h3 className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.05rem', letterSpacing: '0.04em', color: NAVY }}>{c.name}</h3>
                    {c.title && <p className="text-xs mb-3" style={{ color: '#5f6673' }}>{c.title}</p>}
                    {c.bio && <p className="text-xs leading-relaxed" style={{ color: '#6b7280' }}>{c.bio.slice(0, 140)}{c.bio.length > 140 ? '…' : ''}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="py-16 px-4 text-center" style={{ background: `linear-gradient(135deg, ${O} 0%, ${R} 100%)` }}>
        <div className="max-w-2xl mx-auto">
          <p className="text-xs tracking-widest mb-3" style={{ color: '#111111', fontFamily: 'Oswald, sans-serif' }}>GET INVOLVED</p>
          <h2 className="mb-4" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.5rem, 3vw, 2.2rem)', letterSpacing: '0.03em', color: '#111111' }}>STAND BEHIND YOUR CANDIDATE</h2>
          <p className="mb-8 text-sm leading-relaxed" style={{ color: '#111111' }}>
            Volunteer, donate or simply tell a friend. Every bit of support brings Zambia closer to the change it deserves.
          </p>
          <Link to="/register/member" className="boz-cta inline-flex items-center gap-2 px-8 py-3.5 rounded-full"
            style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.12em', backgroundColor: '#ffffff', color: O_TEXT, textDecoration: 'none' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = '#007F3D'; (e.currentTarget as HTMLElement).style.color = '#fff'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = '#fff'; (e.currentTarget as HTMLElement).style.color = O; }}
          >
            JOIN THE MOVEMENT <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

    </div>
  );
}

export { MaleCandidatesPage as default };
