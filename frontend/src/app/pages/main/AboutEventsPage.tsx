import { RallyHero } from '../../components/RallyHero';
import { plainDashes } from '../../lib/plainDashes';
import { API_BASE } from '@/app/lib/apiBase';
import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Calendar, MapPin, Clock, ArrowRight, Users, ChevronRight } from 'lucide-react';

const BACKEND = API_BASE;

interface BackendEvent {
  id: string; title: string; date: string; time: string;
  venue: string; province: string; type: string; description: string;
  capacity?: number; status: 'upcoming' | 'past' | 'cancelled'; featured: boolean;
  hasPhoto?: boolean;
}

function eventPhotoUrl(id: string) { return `${BACKEND}/events/${id}/photo`; }

const O    = '#dc2626';
const GREEN = '#007F3D';
const NAVY  = '#1e2d4a';

// Shown when no event has been added in the dashboard (Events Manager).
const UPCOMING = [
  {
    id: 1,
    title: 'General Election 2031',
    date: 'Thursday, 14 August 2031',
    time: 'Opening hours are set by ECZ',
    venue: 'Polling stations nationwide',
    province: 'National',
    type: 'Election Day',
    desc: 'Zambians will elect a President, Members of the National Assembly, mayors, council chairpersons and ward councillors. Check with the Electoral Commission of Zambia (ECZ) that you are registered to vote.',
    seats: 0,
    color: O,
  },
];

/** True once the day of an event is over. Dates look like "Saturday, 19 July 2026" or "2026-07-19". */
function isOver(date: string) {
  const day = Date.parse(String(date || '').replace(/^[a-z]+,\s*/i, ''));
  return Number.isFinite(day) && day + 86_400_000 < Date.now();
}

const PAST = [
  {
    id: 101,
    title: 'Manifesto Launch, Lusaka',
    date: '1 May 2026',
    venue: 'Mulungushi Conference Centre, Lusaka',
    type: 'Launch',
    desc: 'Build One Zambia officially launched its 2031 election manifesto for the public, the press and invited guests.',
    color: '#0891b2',
  },
  {
    id: 102,
    title: 'Women in Leadership Symposium',
    date: '8 March 2026',
    venue: 'Intercontinental Hotel, Lusaka',
    type: 'Symposium',
    desc: 'Delegates from all 10 provinces came together on International Women\'s Day to celebrate women in Zambian politics.',
    color: '#7c3aed',
  },
  {
    id: 103,
    title: 'Eastern Province Farmers\' Forum',
    date: '15 April 2026',
    venue: 'Chipata Agricultural Showgrounds',
    type: 'Forum',
    desc: 'Small-scale farmers from Eastern Province met the BOZ policy team to talk about what farming needs.',
    color: '#047857',
  },
  {
    id: 104,
    title: 'Youth Economic Forum, Ndola',
    date: '20 March 2026',
    venue: 'Ndola Civic Centre',
    type: 'Forum',
    desc: 'Young entrepreneurs pitched their business ideas and discussed youth economic policy with the BOZ team.',
    color: '#d97706',
  },
  {
    id: 105,
    title: 'Party Formation Meeting',
    date: '14 February 2026',
    venue: 'Lusaka, Zambia',
    type: 'Founding',
    desc: 'The founding meeting of Build One Zambia, where the core leadership team formally established the party and adopted its founding values.',
    color: O,
  },
];

const TYPE_COLORS: Record<string, string> = {
  Conference: O,
  Rally: '#1d4ed8',
  Forum: '#7c3aed',
  Summit: '#047857',
  'Election Day': O,
  Launch: '#0891b2',
  Symposium: '#7c3aed',
  Founding: O,
};

function TypeBadge({ type }: { type: string }) {
  const color = TYPE_COLORS[type] ?? '#6b7280';
  return (
    <span
      className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full"
      style={{ backgroundColor: `${color}18`, color, border: `1px solid ${color}30`, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}
    >
      {type.toUpperCase()}
    </span>
  );
}

export function AboutEventsPage() {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [liveEvents, setLiveEvents] = useState<BackendEvent[] | null>(null);

  useEffect(() => {
    fetch(`${BACKEND}/events`)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.events) && d.events.length > 0) setLiveEvents(plainDashes(d.events)); })
      .catch(() => {}); // fall back to hardcoded data silently
  }, []);

  // Use live data if available, otherwise fall back to hardcoded arrays
  const displayUpcoming = liveEvents
    ? liveEvents.filter(e => e.status === 'upcoming' && !isOver(e.date))
    : UPCOMING;
  const displayPast = liveEvents
    ? liveEvents.filter(e => e.status === 'past' || (e.status === 'upcoming' && isOver(e.date)))
    : PAST;

  return (
    <div style={{ backgroundColor: '#fafafa', fontFamily: 'Open Sans, sans-serif', color: NAVY }}>

      {/* Hero: full-width picture with nothing over it but a small text panel */}
      <RallyHero label="ABOUT BUILD ONE ZAMBIA" tall
        title={<>EVENTS & <span style={{ color: 'var(--boz-gold)' }}>ACTIVITIES</span></>}
        text="Rallies, forums, summits and key dates on the road to the 14 August 2031 General Election."
      />

      {/* Tab toggle */}
      <div className="sticky top-20 z-30 border-b" style={{ backgroundColor: '#fff', borderColor: '#e5e7eb' }}>
        <div className="max-w-5xl mx-auto px-4 flex gap-0">
          {(['upcoming', 'past'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="px-6 py-4 text-sm font-semibold capitalize transition-colors relative"
              style={{
                fontFamily: 'Oswald, sans-serif',
                letterSpacing: '0.08em',
                color: tab === t ? O : '#6b7280',
                background: 'none',
                border: 'none',
                borderBottom: tab === t ? `2px solid ${O}` : '2px solid transparent',
                cursor: 'pointer',
              }}
            >
              {t === 'upcoming' ? 'UPCOMING EVENTS' : 'PAST EVENTS'}
            </button>
          ))}
        </div>
      </div>

      {/* Upcoming Events */}
      {tab === 'upcoming' && (
        <section className="py-16 px-4">
          <div className="max-w-5xl mx-auto space-y-6">
            <p style={{ color: '#4b5563', fontSize: '15px', lineHeight: 1.8 }}>We will announce our rallies, forums and meetings here as soon as the date and place are confirmed.</p>
            {displayUpcoming.map((ev: any, i: number) => (
              <div
                key={ev.id}
                className="rounded-2xl overflow-hidden"
                style={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', boxShadow: '0 2px 16px rgba(0,0,0,0.05)' }}
              >
                {/* Top accent bar */}
                <div style={{ height: '4px', backgroundColor: ev.color }} />

                <div className="p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-5">
                    {ev.hasPhoto && (
                      <div className="shrink-0 w-full sm:w-28 h-28 rounded-xl overflow-hidden order-first sm:order-none">
                        <img src={eventPhotoUrl(ev.id)} alt={ev.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    {/* Date block */}
                    <div
                      className="shrink-0 flex flex-col items-center justify-center rounded-xl text-white"
                      style={{ width: '72px', height: '72px', backgroundColor: ev.color, fontFamily: 'Oswald, sans-serif' }}
                    >
                      <span style={{ fontSize: '22px', lineHeight: 1, fontWeight: 700 }}>
                        {ev.date.match(/\d+/)?.[0]}
                      </span>
                      <span style={{ fontSize: '10px', letterSpacing: '0.1em', marginTop: '2px' }}>
                        {ev.date.split(' ')[2]?.toUpperCase().slice(0, 3)}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <TypeBadge type={ev.type} />
                        <span style={{ fontSize: '12px', color: '#5f6673' }}>{ev.province}</span>
                      </div>
                      <h3 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.1rem, 2.5vw, 1.4rem)', letterSpacing: '0.03em', color: NAVY, marginBottom: '8px' }}>
                        {ev.title}
                      </h3>
                      <p style={{ fontSize: '14px', color: '#4b5563', lineHeight: 1.7, marginBottom: '12px' }}>{ev.desc}</p>

                      <div className="flex flex-wrap gap-4 text-xs" style={{ color: '#6b7280' }}>
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: ev.color }} />
                          {ev.date}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: ev.color }} />
                          {ev.time}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: ev.color }} />
                          {ev.venue}
                        </span>
                        {ev.seats > 0 && <span className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 shrink-0" style={{ color: ev.color }} />
                          {ev.seats.toLocaleString()} {ev.type === 'Election Day' ? 'registered voters' : 'capacity'}
                        </span>}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Link to gallery */}
          <div className="max-w-5xl mx-auto mt-10 text-center">
            <Link
              to="/news/gallery"
              className="inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: O, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}
            >
              VIEW PHOTO & VIDEO GALLERY <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      )}

      {/* Past Events */}
      {tab === 'past' && (
        <section className="py-16 px-4">
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayPast.map((ev: any) => (
                <div
                  key={ev.id}
                  className="rounded-2xl overflow-hidden"
                  style={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', boxShadow: '0 2px 16px rgba(0,0,0,0.04)' }}
                >
                  <div style={{ height: '4px', backgroundColor: ev.color }} />
                  <div className="p-5">
                    <div className="flex items-center justify-between mb-3">
                      <TypeBadge type={ev.type} />
                      <span style={{ fontSize: '11px', color: '#5f6673' }}>{ev.date}</span>
                    </div>
                    <h3 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1rem', letterSpacing: '0.03em', color: NAVY, marginBottom: '8px' }}>{ev.title}</h3>
                    <p style={{ fontSize: '13px', color: '#4b5563', lineHeight: 1.7, marginBottom: '12px' }}>{ev.desc}</p>
                    <div className="flex items-center gap-1.5 text-xs" style={{ color: '#5f6673' }}>
                      <MapPin className="w-3 h-3 shrink-0" />
                      {ev.venue}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link
                to="/news/gallery"
                className="inline-flex items-center gap-2 px-6 py-3 rounded text-white font-bold text-sm transition-opacity hover:opacity-90"
                style={{ backgroundColor: O, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}
              >
                VIEW FULL PHOTO GALLERY <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

    </div>
  );
}

export { AboutEventsPage as default };
