import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router';
import { Menu, X, Search, ChevronDown } from 'lucide-react';
import bozLogo from '../../assets/photos/One_Zambia_Logo.png';
import { SiteSearch } from './SiteSearch';

const ABOUT_DROPDOWN = [
  { label: 'Leadership',        path: '/about#leadership',   desc: 'Our national, provincial, district and branch leaders' },
  { label: 'Events',            path: '/about/events',       desc: 'Rallies, forums and summits, past and upcoming' },
  { label: 'Male Candidates',   path: '/home/male',          desc: 'Meet Vincent Kafula, our presidential candidate' },
  { label: 'Female Candidates', path: '/home/female',        desc: 'To be announced' },
  { label: 'Opportunities',     path: '/home/opportunities', desc: 'Membership, cooperatives & internships' },
  { label: 'Contact',           path: '/contact',            desc: 'Get in touch with Build One Zambia' },
];

const NEWS_DROPDOWN = [
  { label: 'Press Statements', path: '/news/press-statements', desc: 'Official press releases, letters and media statements' },
  { label: 'Live Streaming',   path: '/news/live',             desc: 'Watch live events and rallies' },
  { label: 'Party Music',      path: '/news/music',            desc: 'Campaign songs and audio content' },
  { label: 'News',             path: '/news/latest',           desc: 'Latest news and updates' },
  { label: 'Documents',        path: '/news/documents',        desc: 'Policy papers, manifestos and official documents' },
  { label: 'Events Gallery',   path: '/news/gallery',          desc: 'Photos and videos from campaign events' },
];

interface NavLink {
  label: string;
  path: string;
  hasDropdown: boolean;
  dropdownType?: 'about' | 'news';
}

const NAV_LINKS: NavLink[] = [
  { label: 'ABOUT US',  path: '/about',    hasDropdown: true,  dropdownType: 'about' },
  { label: 'CAMPAIGN',  path: '/campaign', hasDropdown: false },
  { label: 'PAGES',     path: '/pages',    hasDropdown: false },
  { label: 'MEDIA',     path: '/news',     hasDropdown: true,  dropdownType: 'news' },
  { label: 'SHOP',      path: '/shop',     hasDropdown: false },
];

export function MainNavigation() {
  const location = useLocation();
  const [menuOpen, setMenuOpen]       = useState(false);
  const [scrolled, setScrolled]       = useState(false);
  const [searchOpen, setSearchOpen]   = useState(false);
  const [aboutDropOpen, setAboutDropOpen] = useState(false);
  const [newsDropOpen, setNewsDropOpen] = useState(false);
  const [mobileAboutOpen, setMobileAboutOpen] = useState(false);
  const [mobileNewsOpen, setMobileNewsOpen] = useState(false);
  const aboutDropRef = useRef<HTMLDivElement>(null);
  const newsDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setAboutDropOpen(false);
    setNewsDropOpen(false);
  }, [location.pathname]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (aboutDropRef.current && !aboutDropRef.current.contains(e.target as Node)) {
        setAboutDropOpen(false);
      }
      if (newsDropRef.current && !newsDropRef.current.contains(e.target as Node)) {
        setNewsDropOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAboutDropOpen(false);
      setNewsDropOpen(false);
      setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <header
      className="sticky top-0 z-50 transition-[background-color,box-shadow,border-color] duration-300"
      style={{
        backgroundColor: scrolled ? 'rgba(0,122,48,0.97)' : '#007F3D',
        backdropFilter: 'blur(12px)',
        borderBottom: scrolled ? '1px solid rgba(255,255,255,0.06)' : '1px solid transparent',
        boxShadow: scrolled ? '0 4px 30px rgba(0,0,0,0.4)' : 'none',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 shrink-0 group">
            <img src={bozLogo} alt="Build One Zambia" className="w-12 h-12 object-contain transition-transform duration-500 group-hover:rotate-[8deg] group-hover:scale-105" />
            <div className="hidden sm:block">
              <div className="text-white font-bold leading-tight tracking-wide" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '16px', letterSpacing: '0.05em' }}>
                BUILD ONE
              </div>
              <div className="leading-tight tracking-widest" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '16px', color: 'var(--boz-gold)', letterSpacing: '0.12em' }}>
                ZAMBIA
              </div>
            </div>
            <span className="max-w-[92px] sm:max-w-none text-white text-[11px] sm:pl-3 sm:border-l border-white/40 leading-tight uppercase" style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>Zambian <br className="hidden sm:block" />Political Party</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map(link => {
              const active = isActive(link.path);

              if (link.hasDropdown) {
                const isNewsDropdown = link.dropdownType === 'news';
                const dropOpen = isNewsDropdown ? newsDropOpen : aboutDropOpen;
                const setDropOpen = isNewsDropdown ? setNewsDropOpen : setAboutDropOpen;
                const dropdownItems = isNewsDropdown ? NEWS_DROPDOWN : ABOUT_DROPDOWN;
                const dropRef = isNewsDropdown ? newsDropRef : aboutDropRef;

                return (
                  <div
                    key={link.label}
                    className="relative"
                    ref={dropRef}
                    onMouseEnter={() => setDropOpen(true)}
                    onMouseLeave={() => setDropOpen(false)}
                  >
                    <button
                      className="boz-nav-item flex items-center gap-1 px-4 py-2 transition-colors duration-200"
                      data-active={active}
                      data-open={dropOpen}
                      aria-expanded={dropOpen}
                      aria-haspopup="true"
                      onClick={() => setDropOpen(true)}
                      style={{
                        fontFamily: 'Oswald, sans-serif',
                        fontSize: '13px',
                        fontWeight: 500,
                        letterSpacing: '0.1em',
                        color: active || dropOpen ? '#ffffff' : 'rgba(255,255,255,0.9)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      {link.label}
                      <ChevronDown
                        className="w-3 h-3 transition-transform duration-200"
                        style={{ transform: dropOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                      />
                    </button>

                    {/* Dropdown panel — opens on hover, click or keyboard. Stays mounted so it
                        can animate closed; visibility:hidden keeps it out of the tab order. */}
                      <div
                        className="boz-drop absolute top-full left-0 py-2 min-w-[280px] rounded-b-lg overflow-hidden"
                        data-open={dropOpen}
                        style={{
                          backgroundColor: '#007F3D',
                          border: '1px solid #33996A',
                          boxShadow: '0 24px 50px -12px rgba(0,0,0,0.55)',
                        }}
                      >
                        {dropdownItems.map((item, i) => (
                          <Link
                            key={item.label}
                            to={item.path}
                            className="flex flex-col px-5 py-3"
                            style={{ textDecoration: 'none', '--i': i } as React.CSSProperties}
                            onClick={() => setDropOpen(false)}
                          >
                            <span
                              style={{
                                fontFamily: 'Oswald, sans-serif',
                                fontSize: '13px',
                                letterSpacing: '0.08em',
                                color: location.pathname === item.path || location.pathname + location.hash === item.path ? 'var(--boz-gold)' : '#ffffff',
                              }}
                            >
                              {item.label}
                            </span>
                            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.95)', marginTop: '2px' }}>
                              {item.desc}
                            </span>
                          </Link>
                        ))}
                      </div>
                  </div>
                );
              }

              return (
                <Link
                  key={link.label}
                  to={link.path}
                  className="boz-nav-item px-4 py-2 transition-colors duration-200"
                  data-active={active}
                  aria-current={active ? 'page' : undefined}
                  style={{
                    fontFamily: 'Oswald, sans-serif',
                    fontSize: '13px',
                    fontWeight: 500,
                    letterSpacing: '0.1em',
                    color: active ? '#ffffff' : 'rgba(255,255,255,0.9)',
                  }}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSearchOpen(!searchOpen)}
              className="hidden lg:flex w-9 h-9 items-center justify-center rounded-full transition-colors"
              style={{ color: 'rgba(255,255,255,0.95)' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = '#fff'}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.9)'}
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>

            <Link
              to="/dashboard-login"
              className="hidden sm:flex items-center gap-2 px-4 py-2.5 rounded transition-all duration-200 font-semibold"
              style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.1em', color: '#ffffff', border: '1px solid rgba(255,255,255,0.35)', backgroundColor: 'transparent' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = '#fff'; (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.8)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = '#fff'; (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.35)'; }}
            >
              LOGIN
            </Link>

            <Link
              to="/donate"
              className="boz-cta hidden sm:flex items-center gap-2 px-5 py-2.5 rounded font-semibold text-white"
              style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.1em', backgroundColor: '#dc2626' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = '#b91c1c'}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = '#dc2626'}
            >
              DONATE NOW
            </Link>

            <button
              className="lg:hidden flex items-center justify-center w-9 h-9 rounded"
              style={{ color: '#ffffff' }}
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              className="lg:hidden flex items-center justify-center w-10 h-10 rounded"
              style={{ color: '#ffffff' }}
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              <span className="relative block w-5 h-5">
                <Menu className={`absolute inset-0 w-5 h-5 transition-all duration-300 ${menuOpen ? 'rotate-90 scale-50 opacity-0' : ''}`} />
                <X className={`absolute inset-0 w-5 h-5 transition-all duration-300 ${menuOpen ? '' : '-rotate-90 scale-50 opacity-0'}`} />
              </span>
            </button>
          </div>
        </div>

      </div>

      {/* Mobile menu */}
      <div className="boz-fold lg:hidden" data-open={menuOpen}>
        <div style={{ backgroundColor: '#007F3D' }}>
          <nav className="px-4 py-4 flex flex-col gap-1 overflow-y-auto" style={{ maxHeight: 'calc(100dvh - 80px)' }}>

            {/* Render dropdown items */}
            {NAV_LINKS.filter(l => l.hasDropdown).map(link => {
              const isNews = link.dropdownType === 'news';
              const mobileOpen = isNews ? mobileNewsOpen : mobileAboutOpen;
              const setMobileOpen = isNews ? setMobileNewsOpen : setMobileAboutOpen;
              const dropdownItems = isNews ? NEWS_DROPDOWN : ABOUT_DROPDOWN;

              return (
                <div key={link.label}>
                  <button
                    className="flex items-center justify-between px-4 py-3 rounded transition-colors w-full text-left"
                    style={{
                      fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', fontWeight: 500,
                      color: isActive(link.path) ? 'var(--boz-gold)' : '#ffffff',
                      backgroundColor: isActive(link.path) ? 'rgba(0,0,0,0.16)' : 'transparent',
                      border: 'none', cursor: 'pointer',
                    }}
                    onClick={() => setMobileOpen(o => !o)}
                    aria-expanded={mobileOpen}
                  >
                    {link.label}
                    <ChevronDown className="w-4 h-4" style={{ transform: mobileOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
                  </button>

                  <div className="boz-fold" data-open={mobileOpen}>
                    <div className="ml-4 border-l" style={{ borderColor: 'var(--boz-gold)' }}>
                      {dropdownItems.map(item => (
                        <Link
                          key={item.label}
                          to={item.path}
                          className="flex flex-col px-4 py-2.5 transition-colors"
                          style={{ textDecoration: 'none' }}
                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(220,38,38,0.08)'}
                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                        >
                          <span style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.06em', color: location.pathname === item.path || location.pathname + location.hash === item.path ? 'var(--boz-gold)' : '#ffffff' }}>
                            {item.label}
                          </span>
                          <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.95)', marginTop: '2px' }}>{item.desc}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Other nav links without dropdowns */}
            {NAV_LINKS.filter(l => !l.hasDropdown).map(link => {
              const active = isActive(link.path);
              return (
                <Link
                  key={link.label}
                  to={link.path}
                  className="px-4 py-3 rounded transition-colors"
                  style={{
                    fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', fontWeight: 500,
                    color: active ? 'var(--boz-gold)' : '#ffffff',
                    backgroundColor: active ? 'rgba(0,0,0,0.16)' : 'transparent',
                    textDecoration: 'none',
                  }}
                >
                  {link.label}
                </Link>
              );
            })}

            <Link
              to="/dashboard-login"
              className="mt-3 px-4 py-3 text-center rounded font-semibold"
              style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.1em', color: '#ffffff', border: '1px solid rgba(255,255,255,0.4)', textDecoration: 'none' }}
            >
              LOGIN
            </Link>

            <Link
              to="/donate"
              className="mt-2 px-4 py-3 text-center rounded font-semibold text-white"
              style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.1em', backgroundColor: '#dc2626', textDecoration: 'none' }}
            >
              DONATE NOW
            </Link>
          </nav>
        </div>
      </div>

      {/* Site-wide search overlay. Rendered in <body>: the header's blur effect
          would otherwise trap this full-screen layer inside the header. */}
      {createPortal(<SiteSearch open={searchOpen} onClose={() => setSearchOpen(false)} />, document.body)}
    </header>
  );
}