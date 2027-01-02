/**
 * Starts loading a page's code when someone points at, touches or tabs to its
 * link, so the page is usually ready by the time they click.
 */
const PAGES: Record<string, () => Promise<unknown>> = {
  '/about': () => import('../pages/main/AboutPage'),
  '/about/events': () => import('../pages/main/AboutEventsPage'),
  '/campaign': () => import('../pages/main/CampaignPage'),
  '/pages': () => import('../pages/main/PagesPage'),
  '/contact': () => import('../pages/main/ContactDonatePage'),
  '/donate': () => import('../pages/main/DonatePage'),
  '/shop': () => import('../pages/main/ShopPage'),
  '/vincent-kafula': () => import('../pages/main/VincentKafulaPage'),
  '/home/male': () => import('../pages/main/MaleCandidatesPage'),
  '/home/female': () => import('../pages/main/FemaleCandidatesPage'),
  '/home/opportunities': () => import('../pages/main/OpportunitiesPage'),
  '/news/latest': () => import('../pages/main/NewsPage'),
  '/news/press-statements': () => import('../pages/main/PressStatementsPage'),
  '/news/live': () => import('../pages/main/LiveStreamingPage'),
  '/news/music': () => import('../pages/main/PartyMusicPage'),
  '/news/documents': () => import('../pages/main/DocumentsPage'),
  '/news/videos': () => import('../pages/main/VideosPage'),
  '/news/gallery': () => import('../pages/main/EventsGalleryPage'),
  '/dashboard-login': () => import('../pages/DashboardLogin'),
};

export function startPrefetch(): () => void {
  // Respect Data Saver: load only what is actually opened.
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return () => {};

  const onIntent = (e: Event) => {
    const link = e.target instanceof Element ? e.target.closest('a') : null;
    if (!link || link.origin !== location.origin) return;
    PAGES[link.pathname]?.().catch(() => {}); // the click itself will report any failure
  };
  const events = ['pointerover', 'touchstart', 'focusin'] as const;
  events.forEach(name => document.addEventListener(name, onIntent, { passive: true }));
  return () => events.forEach(name => document.removeEventListener(name, onIntent));
}
