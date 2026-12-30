import { plainDashes } from '../../lib/plainDashes';
import { useState, useEffect } from 'react';
import { Heart, Users, Leaf, ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { candidatesApi, shadowCabinetApi, type BackendCandidate, type ShadowMember } from '../../lib/api';
import { ShadowMinisterContactModal } from '../../components/ShadowMinisterContactModal';
import { WaveBackground } from '../../components/WaveBackground';
import { ShadowMinisterProfileModal } from '../../components/ShadowMinisterProfileModal';

const O    = '#e8621a';
const O_TEXT = '#c2410c'; // O, deepened so small text is readable on white
const R    = '#ef4444';
const NAVY = '#1e2d4a';

const ACTION_CARDS = [
  { icon: Heart, title: 'Make Donation',   desc: 'Donate to help more women stand for election in Zambia.', path: '/contact' },
  { icon: Users, title: 'Campaign Events', desc: 'Join us at rallies and community meetings in all ten provinces.', path: '/contact' },
  { icon: Leaf,  title: 'Join Volunteer',  desc: 'Join our volunteers and help make a difference in your community today.', path: '/contact' },
];

function ShadowMemberPhoto({ id, name }: { id: string; name: string }) {
  const [imgError, setImgError] = useState(false);
  return (
    <div className="p-3 pb-0">
      <div className="relative overflow-hidden rounded-lg" style={{ aspectRatio: '4 / 5', backgroundColor: '#F7F5EF' }}>
        {!imgError ? (
          <img src={shadowCabinetApi.photoUrl(id, 'female')} alt={name}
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

export function FemaleCandidatesPage() {
  const [liveCandidates, setLiveCandidates] = useState<BackendCandidate[]>([]);
  const [shadowMembers, setShadowMembers] = useState<ShadowMember[]>([]);
  const [contactTarget, setContactTarget] = useState<{ name: string; role: string; constituency?: string; email?: string } | null>(null);
  const [profileTarget, setProfileTarget] = useState<ShadowMember | null>(null);

  useEffect(() => {
    candidatesApi.list({ gender: 'female', active: true })
      // Same fix as MaleCandidatesPage: exclude the shared national
      // presidential ECZ roster (all parties) — this section is BOZ's own
      // candidates only; presidential candidates belong on the Results Portal.
      .then(res => setLiveCandidates(res.candidates.filter(c => c.electionType !== 'presidential')))
      .catch(() => setLiveCandidates([]));
    shadowCabinetApi.list('female')
      .then(res => setShadowMembers(plainDashes(res.members)))
      .catch(() => setShadowMembers([]));
  }, []);

  return (
    <div style={{ backgroundColor: '#fafafa', fontFamily: 'Open Sans, sans-serif', color: NAVY }}>

      {/* Hero header */}
      <section className="relative py-16 px-4 text-center overflow-hidden" style={{ background: 'linear-gradient(135deg, #007F3D 0%, #007F3D 40%, #007F3D 100%)' }}>
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: `radial-gradient(circle at 50% 40%, ${O} 0%, transparent 60%)` }} />
        <div className="relative max-w-4xl mx-auto">
          <p className="text-xs tracking-widest mb-4" style={{ color: 'var(--boz-cream)', fontFamily: 'Oswald, sans-serif' }}>BUILD ONE ZAMBIA · 14 AUGUST 2031</p>
          <h1 className="mb-4" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2.2rem, 5vw, 4rem)', lineHeight: 1.1, letterSpacing: '0.03em', color: '#ffffff' }}>
            FEMALE <span style={{ color: 'var(--boz-gold)' }}>CANDIDATES</span>
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.92)', fontSize: '1rem', lineHeight: 1.8, maxWidth: '560px', margin: '0 auto' }}>
            We will introduce our female candidates here once they are confirmed.
          </p>
        </div>
      </section>

      {/* Shown until the first woman candidate is added in the admin panel */}
      {shadowMembers.length === 0 && liveCandidates.length === 0 && (
        <section className="py-16 sm:py-20 px-4" style={{ backgroundColor: '#ffffff' }}>
          <div className="max-w-2xl mx-auto text-center">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ border: `2px solid ${O}` }}>
              <Users className="w-7 h-7" style={{ color: O_TEXT }} aria-hidden />
            </div>
            <h2 className="mb-3" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.6rem, 3vw, 2.2rem)', letterSpacing: '0.03em', color: NAVY }}>TO BE ANNOUNCED</h2>
            <p className="mb-7" style={{ color: '#4b5563', fontSize: '1rem', lineHeight: 1.8 }}>
              Do you want to serve your community? Join Build One Zambia as a member and tell us how you would like to help.
            </p>
            <Link to="/register/member" className="inline-flex items-center gap-2 px-7 py-3 rounded-lg" style={{ backgroundColor: '#007F3D', color: '#ffffff', fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', textDecoration: 'none' }}>
              BECOME A MEMBER <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      )}

      {/* Action cards */}
      <section className="py-20 px-4" style={{ backgroundColor: '#f8f8f8' }}>
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          {ACTION_CARDS.map(card => (
            <Link key={card.title} to={card.path}
              className="group flex flex-col items-center text-center p-8 rounded-2xl transition-all"
              style={{ backgroundColor: '#ffffff', boxShadow: '0 4px 24px rgba(0,0,0,0.07)', border: '1px solid #f0f0f0', textDecoration: 'none' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 40px rgba(232,98,26,0.18)`}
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
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', letterSpacing: '0.03em', color: '#ffffff' }}>FEMALE SHADOW MINISTERS</h2>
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
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', letterSpacing: '0.03em', color: NAVY }}>MORE FEMALE CANDIDATES</h2>
              <div className="w-16 h-1 mx-auto mt-4 rounded-full" style={{ backgroundColor: O }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
              {liveCandidates.map(c => (
                <div key={c.id} className="group flex flex-col items-center text-center rounded-2xl overflow-hidden"
                  style={{ backgroundColor: '#ffffff', border: '1px solid #f0f0f0', boxShadow: '0 2px 16px rgba(0,0,0,0.05)' }}>
                  <LiveCandidatePhoto id={c.id} name={c.name} />
                  <div className="px-6 pb-8 pt-5 w-full">
                    {c.scopeName && (
                      <span className="inline-block text-xs px-3 py-1 rounded-full mb-3" style={{ backgroundColor: 'rgba(232,98,26,0.1)', color: O_TEXT, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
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
          <h2 className="mb-4" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.5rem, 3vw, 2.2rem)', letterSpacing: '0.03em', color: '#111111' }}>STAND WITH THE WOMEN OF ZAMBIA</h2>
          <p className="mb-8 text-sm leading-relaxed" style={{ color: '#111111' }}>
            Volunteer, donate or simply tell a friend. Together we can build a Zambia where women's voices lead the way.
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

export { FemaleCandidatesPage as default };
