import { RallyHero } from '../../components/RallyHero';
import React, { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router';
import { ArrowRight, ChevronDown } from 'lucide-react';
import youthClassroomImg from '../../../assets/hero/youth-classroom.webp';
import nationalAssemblyImg from '../../../assets/hero/national-assembly.webp';
import { ImageWithFallback } from '../../components/figma/ImageWithFallback';
import vincentKafulaLeaderPhoto from '../../../assets/photos/vincent_kafula_leadership.png';
import { leadershipApi, Leader } from '../../lib/api';
import { REGISTRATION } from '../../data/party';
import { WaveBackground } from '../../components/WaveBackground';
const COMMUNITY_IMG = nationalAssemblyImg;
const YOUTH_IMG     = youthClassroomImg;

/** onLight: used inside the white leadership panel; everywhere else sits on green. */
function SectionLabel({ text, onLight }: { text: string; onLight?: boolean }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className="block w-8 h-0.5" style={{ backgroundColor: '#dc2626' }} />
      <span className="text-xs tracking-widest uppercase" style={{ color: onLight ? '#dc2626' : 'var(--boz-cream)', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.2em', fontWeight: 600 }}>
        {text}
      </span>
    </div>
  );
}

function H2({ children, onLight }: { children: React.ReactNode; onLight?: boolean }) {
  return (
    <h2 className="mb-6" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 3.5vw, 2.6rem)', fontWeight: 700, color: onLight ? '#111111' : '#ffffff', lineHeight: 1.1 }}>
      {children}
    </h2>
  );
}

function BodyText({ children, className = '', onLight }: { children: React.ReactNode; className?: string; onLight?: boolean }) {
  return (
    <p className={`leading-relaxed ${className}`} style={{ color: onLight ? '#4b5563' : 'rgba(255,255,255,0.9)', fontSize: '15px', lineHeight: 1.85 }}>
      {children}
    </p>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3 my-4">
      {items.map(item => (
        <li key={item} className="flex items-start gap-3">
          <span className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: 'var(--boz-gold)' }} />
          <span style={{ color: 'rgba(255,255,255,0.92)', fontSize: '15px', lineHeight: 1.7 }}>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Blockquote({ children }: { children: React.ReactNode }) {
  return (
    <blockquote className="my-6 pl-5 italic" style={{ borderLeft: '3px solid var(--boz-gold)', color: 'rgba(255,255,255,0.92)', fontSize: '15px', lineHeight: 1.8 }}>
      {children}
    </blockquote>
  );
}

interface Leader {
  name: string;
  position: string;
  description: string;
  image: string;
}

function LeaderCard({ leader }: { leader: Leader }) {
  return (
    <div
      className="group overflow-hidden transition-all duration-300 rounded-xl"
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #eef0e9',
        boxShadow: '0 10px 28px -10px rgba(15,23,42,0.18)',
      }}
    >
      {/* Leader Photo — gallery-portrait mat, matching the candidate pages */}
      <div className="p-3 pb-0">
        <div className="relative overflow-hidden rounded-lg" style={{ aspectRatio: '4 / 5', backgroundColor: '#F7F5EF' }}>
          {leader.redacted ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3">
              <svg viewBox="0 0 80 80" width="56" height="56" fill="none">
                <circle cx="40" cy="28" r="18" fill="#d1d5db" />
                <ellipse cx="40" cy="72" rx="30" ry="18" fill="#d1d5db" />
              </svg>
              <span style={{ fontFamily: 'Oswald, sans-serif', fontSize: '9.5px', letterSpacing: '0.12em', color: '#5f6673' }}>IDENTITY PENDING</span>
            </div>
          ) : (
            <ImageWithFallback
              src={leader.image}
              alt={leader.name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
              style={{ objectPosition: 'center 15%' }}
            />
          )}
          <div className="absolute inset-0 pointer-events-none rounded-lg" style={{ boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.06)' }} />
        </div>
      </div>

      {/* Leader Info */}
      <div className="p-5">
        <h4
          className="mb-1.5"
          style={{
            fontFamily: 'Oswald, sans-serif',
            fontSize: '1.05rem',
            letterSpacing: '0.03em',
            fontWeight: 600,
            color: '#14210f',
          }}
        >
          {leader.redacted ? (
            <span className="inline-flex flex-col gap-1.5">
              <span style={{ display: 'inline-block', width: '110px', height: '13px', backgroundColor: '#e5e7eb', borderRadius: '3px' }} />
              <span style={{ display: 'inline-block', width: '75px', height: '13px', backgroundColor: '#e5e7eb', borderRadius: '3px' }} />
            </span>
          ) : leader.name}
        </h4>
        <p
          className="mb-3 inline-block"
          style={{
            fontFamily: 'Oswald, sans-serif',
            fontSize: '0.7rem',
            letterSpacing: '0.08em',
            color: '#007F3D',
            textTransform: 'uppercase',
            backgroundColor: 'rgba(0,113,43,0.08)',
            padding: '3px 9px',
            borderRadius: '999px',
          }}
        >
          {leader.position}
        </p>
        <p
          style={{
            color: '#565f52',
            fontSize: '13px',
            lineHeight: 1.7,
          }}
        >
          {leader.description}
        </p>
      </div>
    </div>
  );
}

// Only confirmed leaders are listed. Add the others here once their names and photos are confirmed.
const LEADERSHIP_LEVELS: { id: string; title: string; description: string; leaders: Leader[] }[] = [
  {
    id: 'national',
    title: 'National Leadership',
    description: 'The National Leadership is the highest body in the party. Its members are elected at the National Conference. Together they set the party\'s direction, write its policies and run it at national level.',
    leaders: [
      {
        name: 'Vincent Kafula',
        position: 'Presidential Candidate',
        description: 'Founder and Presidential Candidate of Build One Zambia. Vincent wants growth that starts with roads, power and homes, and that reaches every Zambian.',
        image: vincentKafulaLeaderPhoto,
      },
    ],
  },
  {
    id: 'provincial',
    title: 'Provincial Leadership',
    description: 'The Provincial Leadership runs the party in one province. Its members are elected at the Provincial Conference. They carry out national decisions while paying attention to what matters to the people of their province.',
    leaders: [],
  },
  {
    id: 'district',
    title: 'District Leadership',
    description: 'The District Leadership brings together all the branches in one district. Its members are the link between the province and the branches. They make sure programmes happen and that the party grows locally.',
    leaders: [],
  },
  {
    id: 'branch',
    title: 'Branch Leadership',
    description: 'The Branch Leadership is the level closest to the people. Each of Zambia\'s 1,858 wards has its own branch, with elected officials who speak to the community directly.',
    leaders: [],
  },
];

function LeadershipAccordion() {
  const [openSection, setOpenSection] = useState<string | null>('national');

  const toggleSection = (id: string) => {
    setOpenSection(openSection === id ? null : id);
  };

  return (
    <div className="space-y-8">
      {LEADERSHIP_LEVELS.map((level) => {
        const isOpen = openSection === level.id;
        return (
          <div key={level.id}>
            {/* Section Header */}
            <button
              onClick={() => toggleSection(level.id)}
              className="w-full mb-6 px-6 py-5 flex items-center justify-between text-left transition-all rounded-xl"
              style={{
                backgroundColor: '#ffffff',
                border: `1px solid ${isOpen ? '#00712B33' : '#e7e9e1'}`,
                borderLeft: `4px solid ${isOpen ? '#007F3D' : '#e7e9e1'}`,
                boxShadow: isOpen ? '0 8px 20px -8px rgba(0,113,43,0.25)' : '0 2px 8px rgba(15,23,42,0.06)',
              }}
            >
              <div>
                <h3
                  className="text-[#14210f] mb-1"
                  style={{
                    fontFamily: 'Oswald, sans-serif',
                    fontSize: '1.5rem',
                    letterSpacing: '0.06em',
                    color: isOpen ? '#007F3D' : '#14210f',
                  }}
                >
                  {level.title}
                </h3>
                <p
                  style={{
                    color: '#1a1a1a',
                    fontSize: '14px',
                    lineHeight: 1.6,
                  }}
                >
                  {level.description}
                </p>
              </div>
              <ChevronDown
                className={`w-6 h-6 transition-transform duration-300 shrink-0 ml-4 ${
                  isOpen ? 'rotate-180' : ''
                }`}
                style={{ color: '#007F3D' }}
              />
            </button>

            {/* Leaders Grid */}
            <div
              className="overflow-hidden transition-all duration-500"
              style={{
                maxHeight: isOpen ? '1200px' : '0',
                opacity: isOpen ? 1 : 0,
              }}
            >
              {level.leaders.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pb-8">
                  {level.leaders.map((leader) => <LeaderCard key={leader.name} leader={leader} />)}
                </div>
              ) : (
                <p className="px-6 pb-6" style={{ color: '#4b5563', fontSize: '15px' }}>
                  We will announce our leaders at this level here.
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AboutPage() {
  const location = useLocation();

  useEffect(() => {
    if (location?.hash) {
      const id = location.hash.replace('#', '');
      const element = document.getElementById(id);
      if (element) {
        const timer = setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
        return () => clearTimeout(timer);
      }
    }
  }, [location?.hash]);

  return (
    <div style={{ backgroundColor: '#007F3D', fontFamily: 'Open Sans, sans-serif', color: '#fff' }}>

      {/* Hero */}
      <RallyHero label="WHO WE ARE"
        title={<>ABOUT <span style={{ color: 'var(--boz-gold)' }}>BUILD ONE ZAMBIA</span></>}
        text="We are a registered political party and a national movement. We believe Zambians already have what it takes to change this country."
      />

      {/* Building a Better Future Together */}
      <section className="py-24 px-4">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <SectionLabel text="OUR FOUNDATION" />
            <H2>Building a Better Future Together</H2>
            <BodyText className="mb-5">
              Build One Zambia rests on a simple belief: when our people work together, there is nothing we cannot do.
            </BodyText>
            <BodyText className="mb-5">
              Our leaders are here to listen, especially to young people, because they will live with the choices we make today. We want to understand what they need, take their ideas seriously and put them in touch with experienced leaders who can help make things happen. When young Zambians and decision-makers sit at the same table, the whole country gains.
            </BodyText>
            <BodyText>
              Real progress needs young people and experienced leaders working side by side. That is how Zambia will reach its potential and how every citizen will share in a better future.
            </BodyText>
          </div>
          <div className="relative overflow-hidden h-[250px] sm:h-[400px] lg:h-[480px]">
            <ImageWithFallback
              src={COMMUNITY_IMG}
              alt="National Assembly of Zambia, Lusaka"
              className="w-full h-full object-cover"
            />
            <div className="absolute -bottom-4 -left-4 w-40 h-40 -z-10" style={{ backgroundColor: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.25)' }} />
          </div>
        </div>
      </section>

      {/* Taking the First Step */}
      <section className="py-24 px-4">
        <div className="max-w-4xl mx-auto">
          <SectionLabel text="OUR STRATEGY" />
          <H2>Taking the First Step</H2>
          <BodyText className="mb-5">
            Every journey begins with one step. Ours starts here.
          </BodyText>
          <Blockquote>
            We will begin with small, careful steps. They may look modest, but they will make a big difference to the future of our country.
          </Blockquote>
          <BodyText className="mb-5">
            Zambia's public debt is about USD 28.9 billion. Dealing with it takes discipline. We will borrow only for investments that earn export income and improve the lives of ordinary Zambians. We will never borrow for consumption or for private contracts.
          </BodyText>
          <BodyText className="mb-4">When we do borrow, it will be for equipment the country can own and use:</BodyText>
          <BulletList items={[
            'Farming equipment, so that small-scale farmers can grow more food and sell more abroad.',
            'Road-building equipment, so that municipalities can do the work themselves and we can end the tender system that has allowed corruption and the misuse of public funds.',
            'House-building equipment, so that affordable homes go up faster in our growing cities.',
          ]} />
          <BodyText className="mt-4">
            If we spend on things that produce, and not on things that are used up, the economy can grow on its own strength. People will have decent work, and we can break the cycle of debt.
          </BodyText>
        </div>
      </section>

      {/* Our Path Forward */}
      <section className="py-24 px-4">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-10 lg:gap-16 items-stretch">
          <div className="relative overflow-hidden rounded-2xl aspect-[3/2] lg:aspect-auto lg:min-h-[420px]">
            <ImageWithFallback
              src={YOUTH_IMG}
              alt="Teacher talking with students in a classroom"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
          <div className="lg:self-center">
            <SectionLabel text="THE ROAD AHEAD" />
            <H2>Our Path Forward</H2>
            <BodyText className="mb-5">
              To make this happen we need experienced politicians, skilled professionals and dedicated leaders who can turn plans into roads, jobs and industry. We are committed to bringing those people together, because Zambia needs results now.
            </BodyText>
            <BodyText className="mb-5">
              Young people, leaders and communities are already working together today, so that our nation is safer, fairer and better off tomorrow.
            </BodyText>
            <Blockquote>Join us. The future of Zambia starts now.</Blockquote>
          </div>
        </div>
      </section>

      {/* Legal status */}
      <section id="registration" className="pb-24 px-4">
        <div className="max-w-4xl mx-auto rounded-2xl p-8 sm:p-12" style={{ backgroundColor: '#ffffff', boxShadow: '0 20px 50px -12px rgba(0,0,0,0.35)' }}>
          <SectionLabel text="OUR LEGAL STATUS" onLight />
          <H2 onLight>A Registered Political Party</H2>
          <BodyText className="mb-5" onLight>
            Build One Zambia is a registered political party in the Republic of Zambia. We work openly, within the Constitution and the laws of our country, and we answer to our members.
          </BodyText>
          <BodyText onLight>
            The Constitution protects the right of citizens to form, join and take part in political parties. If you are Zambian and aged 18 or older, this party is yours to join and to shape.
          </BodyText>
          {(REGISTRATION.number || REGISTRATION.date || REGISTRATION.registeredBy) && (
            <dl className="mt-6 grid sm:grid-cols-3 gap-4">
              {[['Registration number', REGISTRATION.number], ['Date of registration', REGISTRATION.date], ['Registered by', REGISTRATION.registeredBy]].filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="p-4 rounded-lg" style={{ backgroundColor: '#eef7f1' }}>
                  <dt className="text-xs" style={{ color: '#4b5563' }}>{k}</dt>
                  <dd className="font-semibold mt-1" style={{ color: '#005c2c' }}>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <Link to="/register/member" className="boz-cta inline-flex items-center gap-2 mt-8 px-7 py-4 rounded font-bold text-white" style={{ backgroundColor: '#dc2626', fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.08em' }}>
            BECOME A MEMBER <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Leadership */}
      <section id="leadership" className="py-24 px-4" style={{ position: 'relative', overflow: 'hidden' }}>
        <WaveBackground />
        <div className="max-w-4xl mx-auto" style={{ position: 'relative', zIndex: 1 }}>
          <div className="rounded-2xl p-8 sm:p-12" style={{ backgroundColor: '#ffffff', boxShadow: '0 20px 50px -12px rgba(0,0,0,0.4)' }}>
            <SectionLabel text="OUR LEADERSHIP" onLight />
            <H2 onLight>Leadership</H2>
            <BodyText className="mb-10" onLight>
              Build One Zambia is organised at four levels, from national to branch. We will add our leaders here as they are confirmed.
            </BodyText>

            <LeadershipAccordion />
          </div>
        </div>
      </section>

      {/* Membership */}
      <section className="py-24 px-4">
        <div className="max-w-4xl mx-auto">
          <SectionLabel text="GET INVOLVED" />
          <H2>Membership</H2>
          <BodyText className="mb-10">
            Any Zambian aged 18 or older can join Build One Zambia (BOZ), whatever their tribe, race, colour or creed. All we ask is that you accept our principles, policies and programmes.
          </BodyText>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                heading: 'Aims',
                content: 'To build a united, non-tribal, non-racial, non-sexist, and democratic society.',
              },
              {
                heading: 'Objectives',
                content: 'To improve the lives of all Zambians, starting with the poorest and most vulnerable.',
              },
              {
                heading: 'Our Policy',
                content: 'The Constitution of Zambia is the foundation of everything in our policies.',
              },
            ].map(item => (
              <div key={item.heading} className="p-7 bg-white" style={{ borderTop: '4px solid #dc2626', borderRadius: '8px' }}>
                <h3 className="mb-3" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.1rem', letterSpacing: '0.06em', color: '#007F3D' }}>{item.heading}</h3>
                <p style={{ color: '#1f2937', fontSize: '14px', lineHeight: 1.8 }}>{item.content}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The Symbol of BOZ */}
      <section className="py-24 px-4">
        <div className="max-w-4xl mx-auto">
          <SectionLabel text="OUR IDENTITY" />
          <H2>The Symbol of Build One Zambia</H2>
          <BodyText className="mb-5">
            Our emblem stands for unity, freedom and progress for all Zambians. It is a circle, half green and half orange, and each half stands for a part of our mission.
          </BodyText>
          <BodyText className="mb-5">
            Three pictures sit at the centre. The excavator stands for construction and infrastructure. The industrial buildings stand for manufacturing and economic growth. The tractor stands for farming and food security. Together they show the Zambia we want to build: modern, able to provide for itself, and built by all of us.
          </BodyText>
          <BodyText className="mb-10">
            Our party uses the four colours of the Zambian flag: green, red, black and orange. They mean to us what they mean to the whole nation, and they guide us as we work for the Zambian dream.
          </BodyText>

          <h3 className="mb-8 text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.3rem', letterSpacing: '0.06em' }}>What the Colours Stand For</h3>

          <div className="grid sm:grid-cols-2 gap-6 mb-10">
            {[
              { colour: '#198A00', on: '#FFFFFF', name: 'Green', desc: "For our land, its forests, plants and fields. Its fertile soil has fed our families for centuries, and we will look after it." },
              { colour: '#DE2010', on: '#FFFFFF', name: 'Red', desc: 'For the struggle for freedom. We honour the men and women who fought for our independence, and we protect the freedom they won for us.' },
              { colour: '#000000', on: '#EF7D00', name: 'Black', desc: 'For the people of Zambia. The citizens, workers, farmers and young people who have faced hardship and kept working for dignity, justice and real freedom.' },
              { colour: '#EF7D00', on: '#000000', name: 'Orange', desc: 'For our mineral wealth, above all our copper. The riches under our soil belong to all Zambians, not to a privileged few.' },
            ].map(c => (
              <div key={c.name} className="overflow-hidden bg-white flex flex-col" style={{ borderRadius: '10px' }}>
                {/* Each colour stands on its opposite, so it can be seen at once. */}
                <div className="h-40 flex items-center justify-center" style={{ backgroundColor: c.on, borderBottom: '1px solid #e5e7eb' }}>
                  <div className="w-24 h-24 rounded-full" role="img" aria-label={`The party colour ${c.name.toLowerCase()}`} style={{ backgroundColor: c.colour }} />
                </div>
                <div className="p-6">
                  <h4 className="mb-2 font-bold" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.25rem', letterSpacing: '0.04em', color: '#111111' }}>{c.name}</h4>
                  <p style={{ color: '#1f2937', fontSize: '14px', lineHeight: 1.8 }}>{c.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <h3 className="mb-4 text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.3rem', letterSpacing: '0.06em' }}>The Meaning of Unity</h3>
          <BodyText className="mb-4">
            The two halves of the emblem lock together, just as Zambia's communities do, whatever their tribe, region, language or background. The design recalls earlier movements that brought people together, and it reflects our promise to put people before tribe in politics.
          </BodyText>
          <Blockquote>
            The BOZ symbol is our promise, our identity and our rallying cry. Build One Zambia, for the people, by the people.
          </Blockquote>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4" style={{ backgroundColor: '#dc2626' }}>
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="mb-4 text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2rem, 4vw, 3rem)', letterSpacing: '0.03em' }}>
            Join us. The future of Zambia starts now.
          </h2>
          <p className="text-white mb-8" style={{ fontSize: '15px' }}>Vote Build One Zambia on 14 August 2031</p>
          <Link
            to="/contact"
            className="boz-cta inline-flex items-center gap-2 px-8 py-4 font-bold bg-white"
            style={{ fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', color: '#dc2626' }}
          >
            GET INVOLVED <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

    </div>
  );
}

export { AboutPage as default };
