import { Link } from 'react-router';
import { Facebook, Twitter, Youtube, Instagram, Mail, Phone, MapPin, ArrowRight } from 'lucide-react';
import { WHO } from '../../../seo.js';
import bozLogo from '../../assets/photos/One_Zambia_Logo.png';

const SOCIALS = [
  { icon: Facebook, label: 'Facebook', href: 'https://www.facebook.com/www.bozplans.org/' },
  { icon: Twitter, label: 'Twitter / X', href: 'https://twitter.com/bozplans' },
  { icon: Youtube, label: 'YouTube', href: 'https://www.youtube.com/@BuildOneZambia' },
  { icon: Instagram, label: 'Instagram', href: 'https://www.instagram.com/bozplans' },
];

const QUICK_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'About Us', path: '/about' },
  { label: 'Vincent Kafula', path: '/vincent-kafula' },
  { label: 'Campaign', path: '/campaign' },
  { label: 'Build One Zambia Election Portal', path: '/pages#portal' },
  { label: 'Our Polling Agents', path: '/pages#agents' },
  { label: 'Get Our News by Email', path: '/email' },
  { label: 'Promise Tracker', path: '/promises' },
];

const ELECTION_LINKS = [
  { label: 'Presidential Results', path: '/results/presidential' },
  { label: 'Parliamentary Results', path: '/results/parliament' },
  { label: 'Mayoral Results', path: '/results/mayoral' },
  { label: 'Councillor Results', path: '/results/councillor' },
  { label: 'Methodology', path: '/pages#methodology' },
];

function AppleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.652.95 3.559.95.865 0 2.21-1.01 3.85-1.01.622 0 2.86.06 4.335 2.2-.115.07-2.582 1.51-2.582 4.63 0 3.7 3.279 4.99 3.315 5.01z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <defs>
        <linearGradient id="playBlue" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00c6ff" /><stop offset="100%" stopColor="#0072ff" />
        </linearGradient>
        <linearGradient id="playGreen" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#66e37a" /><stop offset="100%" stopColor="#00c46a" />
        </linearGradient>
        <linearGradient id="playYellow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffe95e" /><stop offset="100%" stopColor="#ffbf00" />
        </linearGradient>
        <linearGradient id="playRed" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff6a5c" /><stop offset="100%" stopColor="#e8203a" />
        </linearGradient>
      </defs>
      <path d="M3.6 2.3c-.4.3-.6.8-.6 1.4v16.6c0 .6.2 1.1.6 1.4l.1.1L13 12.4v-.2L3.7 2.2l-.1.1z" fill="url(#playBlue)" />
      <path d="M16.1 15.5 13 12.4v-.2l3.1-3.1.1.1 3.7 2.1c1.1.6 1.1 1.6 0 2.2l-3.7 2.1-.1-.1z" fill="url(#playYellow)" />
      <path d="M16.2 15.4 13 12.2 3.6 21.6c.35.37.93.42 1.58.05l11.02-6.27" fill="url(#playRed)" />
      <path d="M16.2 9 5.18 2.75c-.65-.37-1.23-.32-1.58.05L13 12.2l3.2-3.2z" fill="url(#playGreen)" />
    </svg>
  );
}

function StoreBadge({ icon, topLine, bottomLine }: { icon: React.ReactNode; topLine: string; bottomLine: string }) {
  return (
    <div
      className="group relative flex items-center gap-2 pl-2.5 pr-3 py-2 rounded-xl w-fit cursor-not-allowed select-none transition-all duration-200"
      style={{
        background: 'linear-gradient(155deg, #007F3D 0%, #007F3D 65%)',
        border: '1px solid rgba(255,255,255,0.12)',
        boxShadow: '0 6px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06)',
      }}
      title="Coming soon"
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.25)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'; (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.12)'; }}
    >
      <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
        {icon}
      </div>
      <div className="leading-none">
        <p className="text-[9px] tracking-wide" style={{ color: 'rgba(255,255,255,0.95)' }}>{topLine}</p>
        <p className="text-white font-semibold mt-0.5" style={{ fontSize: '12.5px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.01em' }}>{bottomLine}</p>
      </div>
      <span
        className="absolute -top-2.5 -right-2 flex items-center gap-1 text-[8px] font-bold pl-1.5 pr-2 py-1 rounded-full"
        style={{ background: 'linear-gradient(135deg, #c2410c, #b91c1c)', color: '#fff', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.05em', boxShadow: '0 2px 6px rgba(220,38,38,0.5)' }}
      >
        <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: '#fff' }} />
        SOON
      </span>
    </div>
  );
}

export function MainFooter() {
  return (
    <footer style={{ position: 'relative', zIndex: 1, /* above the fixed wave backdrop of the shop */ backgroundColor: '#007F3D', fontFamily: 'Open Sans, sans-serif' }}>
      {/* CTA Band */}
      <div style={{ background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 50%, #ef4444 100%)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-white text-center sm:text-left">
            <p className="font-bold text-xl" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
              BUILD ONE ZAMBIA: TOGETHER WE RISE
            </p>
            <p className="text-white text-sm mt-1">Support openness, democracy and development for all Zambians</p>
          </div>
          <Link
            to="/donate"
            className="boz-cta flex items-center gap-2 px-6 py-3 bg-white rounded font-bold shrink-0"
            style={{ fontFamily: 'Oswald, sans-serif', color: '#dc2626', fontSize: '14px', letterSpacing: '0.08em' }}
          >
            DONATE TODAY <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Main footer body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">

          {/* Brand col */}
          <div className="lg:col-span-1">
            <div className="flex items-center gap-3 mb-5">
              <img src={bozLogo} alt="Build One Zambia" className="w-12 h-12 object-contain" />
              <div>
                <div className="text-white font-bold" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>BUILD ONE ZAMBIA</div>
                <div className="text-white text-xs">Registered Zambian Political Party</div>
              </div>
            </div>
            <p className="text-sm leading-relaxed mb-6" style={{ color: 'rgba(255,255,255,0.95)' }}>
              {WHO} We believe in openness and accountability, and in a better Zambia that every citizen helps to build.
            </p>
            <div className="flex gap-3 mb-6">
              {SOCIALS.map(({ icon: Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  className="w-9 h-9 rounded flex items-center justify-center transition-colors"
                  style={{ backgroundColor: 'rgba(0,0,0,0.18)', color: '#ffffff' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = '#dc2626'; (e.currentTarget as HTMLElement).style.color = '#fff'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(0,0,0,0.18)'; (e.currentTarget as HTMLElement).style.color = '#ffffff'; }}
                >
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-semibold mb-5 pb-2 border-b" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', borderColor: '#33996A' }}>
              QUICK LINKS
            </h4>
            <ul className="space-y-3">
              {QUICK_LINKS.map(link => (
                <li key={link.label}>
                  <Link
                    to={link.path}
                    className="flex items-center gap-2 text-sm transition-[color,translate] duration-300 hover:translate-x-1"
                    style={{ color: 'rgba(255,255,255,0.95)' }}
                    onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = 'var(--boz-gold)'}
                    onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.9)'}
                  >
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--boz-gold)' }} />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Election Portal */}
          <div>
            <h4 className="text-white font-semibold mb-5 pb-2 border-b" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', borderColor: '#33996A' }}>
              ELECTION RESULTS
            </h4>
            <ul className="space-y-3">
              {ELECTION_LINKS.map(link => (
                <li key={link.label}>
                  <Link
                    to={link.path}
                    className="flex items-center gap-2 text-sm transition-[color,translate] duration-300 hover:translate-x-1"
                    style={{ color: 'rgba(255,255,255,0.95)' }}
                    onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = 'var(--boz-gold)'}
                    onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.9)'}
                  >
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--boz-gold)' }} />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-semibold mb-5 pb-2 border-b" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', borderColor: '#33996A' }}>
              CONTACT US
            </h4>
            <ul className="space-y-4">
              {[
                { icon: MapPin, text: 'Plot 3456, Independence Avenue, Lusaka, Zambia' },
                { icon: Phone, text: '+260 571 224 074' },
                { icon: Mail, text: 'info@bozplans.org' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3 text-sm" style={{ color: 'rgba(255,255,255,0.95)' }}>
                  <Icon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--boz-gold)' }} />
                  <span>{text}</span>
                </li>
              ))}
              <li>
                <Link
                  to="/pages#transparency"
                  className="flex items-center gap-2 text-sm transition-[color,translate] duration-300 hover:translate-x-1"
                  style={{ color: 'rgba(255,255,255,0.95)' }}
                  onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = 'var(--boz-gold)'}
                  onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.9)'}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--boz-gold)' }} />
                  Transparency Principles
                </Link>
              </li>
            </ul>

            {/* App download badges — mobile app isn't published yet, so these
                are intentionally non-clickable and marked "Coming Soon"
                rather than linking to store pages that don't exist. */}
            <p className="text-xs font-semibold mt-6 mb-3" style={{ color: 'rgba(255,255,255,0.95)', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
              GET THE APP
            </p>
            <div className="flex flex-row flex-nowrap gap-2.5">
              <StoreBadge
                icon={<AppleIcon />}
                topLine="Download on the"
                bottomLine="App Store"
              />
              <StoreBadge
                icon={<PlayIcon />}
                topLine="GET IT ON"
                bottomLine="Google Play"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t" style={{ borderColor: '#007F3D' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs" style={{ color: 'rgba(255,255,255,0.95)' }}>
            © {new Date().getFullYear()} Build One Zambia. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs" style={{ color: 'rgba(255,255,255,0.95)' }}>
            <span>Transparency · Accountability · Democracy</span>
            <span style={{ color: '#1a5c30' }}>·</span>
            {[
              { to: '/terms', label: 'Terms of Use' },
              { to: '/privacy', label: 'Privacy Policy' },
              { to: '/cookies', label: 'Cookies' },
              { to: '/returns', label: 'Returns' },
            ].map(l => (
              <Link key={l.to} to={l.to} className="hover:underline" style={{ color: 'rgba(255,255,255,0.95)' }}>{l.label}</Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
