import { RallyHero } from '../../components/RallyHero';
import { plainDashes } from '../../lib/plainDashes';
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Calendar, ExternalLink, User, Tag, Search, ArrowRight, Clock } from 'lucide-react';
import { ARTICLES, photoPath } from '../../../../news-articles.js';
import { newsApi, Post, PostListItem, PostCategory } from '../../lib/api';

const CATEGORIES: (PostCategory | 'ALL')[] = ['ALL', 'PROBLEMS', 'NEWS', 'PRESS_RELEASE', 'CAMPAIGN_UPDATE', 'ANNOUNCEMENT', 'MEDIA'];
const CATEGORY_LABEL: Record<string, string> = {
  ALL: 'ALL', PROBLEMS: 'PROBLEMS AND SOLUTIONS', NEWS: 'NEWS', PRESS_RELEASE: 'PRESS RELEASE', CAMPAIGN_UPDATE: 'CAMPAIGN', ANNOUNCEMENT: 'ANNOUNCEMENT', MEDIA: 'MEDIA',
};

/** Subjects of the articles about problems and solutions. */
const TOPICS: [string, string][] = [['HEALTH', 'Health'], ['EDUCATION', 'Schools'], ['MONEY', 'Cost of living and money'], ['CORRUPTION', 'Corruption'], ['WORK', 'Work and pensions'], ['FARMING', 'Farming'], ['ROADS', 'Roads and power'], ['LAND', 'Land, homes and water'], ['MINING', 'Mines and nature'], ['JUSTICE', 'Justice and freedom'], ['GOVERNMENT', 'Government']];
const STEP = 24;

function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-ZM', { day: 'numeric', month: 'short', year: 'numeric' });
}

interface Photo { src?: string; page: string; by: string; licence: string; licenceUrl: string; caption: string; position: string }
/** The real photo of an article that came with the website, unless an admin chose another picture. */
const photoOf = (p: PostListItem | Post): Photo | undefined => (!p.hasCustomImage && p.coverImageUrl === `/images/news/${p.id}.jpg` ? ARTICLES.find(a => a.id === p.id)?.photo : undefined);

function imgSrc(p: PostListItem | Post) {
  if (photoOf(p)) return photoPath(p.id);
  return p.hasCustomImage ? newsApi.postImageUrl(p.id) : p.coverImageUrl || 'https://images.unsplash.com/photo-1495020689067-958852a7765e?w=900&h=500&fit=crop&auto=format';
}

function ArticleView({ article, onBack }: { article: Post; onBack: () => void }) {
  const photo = photoOf(article);
  return (
    <div style={{ maxWidth: '820px', margin: '0 auto', padding: '64px 16px 96px' }}>
      <button
        onClick={onBack}
        style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', color: 'var(--boz-gold)', cursor: 'pointer', fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.1em', marginBottom: '40px', padding: 0 }}
      >
        <ArrowLeft style={{ width: '15px', height: '15px' }} /> BACK TO NEWS
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <span style={{ backgroundColor: 'rgba(220,38,38,0.15)', color: 'var(--boz-gold)', fontSize: '11px', padding: '4px 12px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.12em' }}>
          {CATEGORY_LABEL[article.category] || article.category}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'rgba(255,255,255,0.95)' }}>
          <Calendar style={{ width: '12px', height: '12px' }} /> {formatDate(article.publishedAt || article.createdAt)}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'rgba(255,255,255,0.95)' }}>
          <User style={{ width: '12px', height: '12px' }} /> {article.author}
        </span>
        {article.era && <span style={{ fontSize: '12px', color: '#ffffff' }}>In government: {article.era}</span>}
      </div>

      <h1 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 4vw, 3rem)', lineHeight: 1.15, letterSpacing: '0.03em', color: '#ffffff', marginBottom: '32px' }}>
        {article.title}
      </h1>

      <div style={{ marginBottom: '40px', overflow: 'hidden' }}>
        <img src={imgSrc(article)} alt={article.title} style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', objectPosition: photo?.position, display: 'block' }} />
        {photo && <p style={{ fontSize: '13px', lineHeight: 1.6, margin: '10px 0 0', color: '#ffffff' }}>{photo.caption}. Photo: <a href={photo.page} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{photo.by}, Wikimedia Commons</a>, {photo.licenceUrl ? <a href={photo.licenceUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{photo.licence}</a> : photo.licence} (cropped).{article.category === 'PROBLEMS' && ' The picture is an illustration. It does not show the people or the events in this article.'}</p>}
      </div>

      {article.summary && (
        <p style={{ fontSize: '17px', lineHeight: 1.85, color: 'rgba(255,255,255,0.95)', borderLeft: '3px solid #dc2626', paddingLeft: '20px', marginBottom: '36px', fontStyle: 'italic' }}>
          {article.summary}
        </p>
      )}

      <div style={{ borderTop: '1px solid rgba(255,255,255,0.16)', marginBottom: '36px' }} />

      {/* Body is stored as one block of text; split on blank lines so
          paragraph breaks the author actually typed are preserved */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
        {article.body.split(/\n\s*\n/).filter(Boolean).map((para, i) => para.startsWith('## ') ? (
          <h2 key={i} style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.5rem', lineHeight: 1.3, color: '#ffffff', margin: '14px 0 -6px' }}>{para.slice(3)}</h2>
        ) : (
          <p key={i} style={{ fontSize: '17px', lineHeight: 1.8, color: '#ffffff', margin: 0, whiteSpace: 'pre-wrap' }}>
            {para}
          </p>
        ))}
      </div>

      {!!article.sources?.length && <div style={{ marginTop: '44px', backgroundColor: '#ffffff', color: '#14210f', padding: '22px 24px', borderRadius: '10px' }}>
        <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.1rem', margin: '0 0 10px' }}>Sources</h2>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: '8px', fontSize: '14px' }}>{article.sources.map(s => <li key={s.name}>{s.url ? <a href={s.url} target="_blank" rel="noreferrer" style={{ color: '#007F3D', textDecoration: 'underline' }}>{s.name} <ExternalLink style={{ width: '12px', height: '12px', display: 'inline' }} /></a> : s.name}</li>)}</ul>
      </div>}

      <div style={{ marginTop: '28px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
        {([['Share on Facebook', 'https://www.facebook.com/sharer/sharer.php?u='], ['Share on WhatsApp', 'https://wa.me/?text=']] as const).map(([label, to]) => <a key={label} href={to + encodeURIComponent(`https://www.bozplans.org/news/latest/${article.id}`)} target="_blank" rel="noreferrer" style={{ backgroundColor: '#ffffff', color: '#007F3D', fontWeight: 600, fontSize: '14px', padding: '11px 18px', borderRadius: '8px' }}>{label}</a>)}
      </div>

      <div style={{ marginTop: '40px', paddingTop: '24px', borderTop: '1px solid rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Tag style={{ width: '13px', height: '13px', color: 'var(--boz-gold)' }} />
        <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.95)', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>
          {CATEGORY_LABEL[article.category] || article.category} · {formatDate(article.publishedAt || article.createdAt)} · {article.author}
        </span>
      </div>
    </div>
  );
}

function ArticleCard({ article, onRead, featured }: { article: PostListItem; onRead: () => void; featured?: boolean }) {
  const [hovered, setHovered] = useState(false);

  if (featured) {
    return (
      <div
        onClick={onRead}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="grid grid-cols-1 md:grid-cols-2 rounded-xl"
        style={{ cursor: 'pointer', backgroundColor: '#ffffff', border: `1px solid ${hovered ? '#dc2626' : '#e5e7eb'}`, overflow: 'hidden', transition: 'border-color 0.2s' }}
      >
        <div className="aspect-video self-center w-full" style={{ overflow: 'hidden' }}>
          <img src={imgSrc(article)} alt={article.title} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: photoOf(article)?.position, display: 'block', transform: hovered ? 'scale(1.04)' : 'scale(1)', transition: 'transform 0.5s' }} />
        </div>
        <div className="p-6 md:px-9 md:py-10" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <span style={{ backgroundColor: '#dc2626', color: '#fff', fontSize: '10px', padding: '3px 10px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.12em' }}>FEATURED</span>
            <span style={{ backgroundColor: 'rgba(220,38,38,0.12)', color: '#b91c1c', fontSize: '10px', padding: '3px 10px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.12em' }}>{CATEGORY_LABEL[article.category] || article.category}</span>
            <span style={{ fontSize: '11px', color: '#4b5563', display: 'flex', alignItems: 'center', gap: '4px' }}>{article.era ? article.era : <><Clock style={{ width: '10px', height: '10px' }} />{formatDate(article.publishedAt || article.createdAt)}</>}</span>
          </div>
          <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.3rem, 2.5vw, 1.8rem)', letterSpacing: '0.03em', color: '#14210f', lineHeight: 1.2, marginBottom: '16px' }}>
            {article.title}
          </h2>
          <p style={{ fontSize: '14px', lineHeight: 1.8, color: '#374151', marginBottom: '24px' }}>{article.summary}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#007F3D', fontWeight: 600, fontSize: '12px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>
            READ FULL ARTICLE <ArrowRight style={{ width: '13px', height: '13px' }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onRead}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ cursor: 'pointer', backgroundColor: '#ffffff', border: `1px solid ${hovered ? '#dc2626' : '#e5e7eb'}`, overflow: 'hidden', transition: 'border-color 0.2s', display: 'flex', flexDirection: 'column' }}
    >
      <div style={{ overflow: 'hidden', aspectRatio: '16/9' }}>
        <img loading="lazy" src={imgSrc(article)} alt={article.title} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: photoOf(article)?.position, display: 'block', transform: hovered ? 'scale(1.05)' : 'scale(1)', transition: 'transform 0.5s' }} />
      </div>
      <div style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
          <span style={{ backgroundColor: 'rgba(220,38,38,0.12)', color: '#b91c1c', fontSize: '10px', padding: '3px 9px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}>{CATEGORY_LABEL[article.category] || article.category}</span>
          <span style={{ fontSize: '11px', color: '#4b5563', display: 'flex', alignItems: 'center', gap: '4px' }}>{article.era ? article.era : <><Clock style={{ width: '10px', height: '10px' }} />{formatDate(article.publishedAt || article.createdAt)}</>}</span>
        </div>
        <h3 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.05rem', letterSpacing: '0.04em', color: '#14210f', lineHeight: 1.3, marginBottom: '12px', flex: 1 }}>
          {article.title}
        </h3>
        <p style={{ fontSize: '13px', lineHeight: 1.75, color: '#374151', marginBottom: '20px' }}>{article.summary}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#007F3D', fontWeight: 600, fontSize: '12px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>
          READ MORE <ArrowRight style={{ width: '12px', height: '12px' }} />
        </div>
      </div>
    </div>
  );
}

export function NewsPage() {
  const [activeCategory, setActiveCategory] = useState<PostCategory | 'ALL'>('ALL');
  const [topic, setTopic] = useState('');
  const [shown, setShown] = useState(STEP);
  const [search, setSearch] = useState('');
  useEffect(() => setShown(STEP), [activeCategory, topic, search]);
  // Every article has its own address, so it can be shared and found.
  const openArticleId = useParams().id || null, navigate = useNavigate();
  const setOpenArticleId = (id: string | null) => { navigate(id ? `/news/latest/${id}` : '/news/latest'); window.scrollTo(0, 0); };
  const [missing, setMissing] = useState(false);
  const [openArticle, setOpenArticle] = useState<Post | null>(null);
  const [posts, setPosts] = useState<PostListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    setLoading(true);
    newsApi.listPosts({ status: 'published', limit: 500 })
      .then(res => setPosts(plainDashes(res.posts)))
      .catch(() => setLoadError('Could not load news right now. Please try again shortly.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setOpenArticle(null); setMissing(false);
    if (!openArticleId) return;
    newsApi.getPost(openArticleId).then(res => setOpenArticle(plainDashes(res.post))).catch(() => setMissing(true));
  }, [openArticleId]);

  const filtered = posts.filter(a => {
    const matchCat = activeCategory === 'ALL' || a.category === activeCategory;
    const matchSearch = !search || a.title.toLowerCase().includes(search.toLowerCase()) || a.summary.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch && (!topic || activeCategory !== 'PROBLEMS' || a.topic === topic);
  });

  const featured = filtered.find(a => a.featured) || filtered[0];
  const rest = filtered.filter(a => a.id !== featured?.id);

  if (openArticleId) {
    return (
      <div style={{ backgroundColor: '#007F3D', fontFamily: 'Open Sans, sans-serif', color: '#ffffff', minHeight: '100vh' }}>
        <div style={{ backgroundColor: '#007F3D', borderBottom: '1px solid #33996A', padding: '16px' }}>
          <div style={{ maxWidth: '820px', margin: '0 auto' }}>
            <p style={{ fontSize: '11px', letterSpacing: '0.18em', color: 'rgba(255,255,255,0.95)', fontFamily: 'Oswald, sans-serif', margin: 0 }}>
              NEWS {openArticle ? `/ ${CATEGORY_LABEL[openArticle.category] || openArticle.category}` : ''}
            </p>
          </div>
        </div>
        {openArticle ? (
          <ArticleView article={openArticle} onBack={() => setOpenArticleId(null)} />
        ) : (
          <div style={{ padding: '96px 16px', textAlign: 'center', color: 'rgba(255,255,255,0.95)' }}>{missing ? <>This article could not be found. <button type="button" onClick={() => setOpenArticleId(null)} style={{ textDecoration: 'underline' }}>See all news</button></> : 'Loading…'}</div>
        )}
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: '#007F3D', fontFamily: 'Open Sans, sans-serif', color: '#ffffff', minHeight: '100vh' }}>

      {/* Hero */}
      <RallyHero label="BUILD ONE ZAMBIA"
        title={<>LATEST <span style={{ color: 'var(--boz-gold)' }}>NEWS</span></>}
        text="Press releases, campaign updates, policy announcements and news from Build One Zambia."
      >
          <div style={{ position: 'relative', maxWidth: '480px', margin: '0 auto' }}>
            <Search style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', width: '15px', height: '15px', color: 'rgba(255,255,255,0.95)' }} />
            <input
              type="text"
              placeholder="Search news…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', padding: '13px 16px 13px 44px', backgroundColor: '#007F3D', border: '1px solid rgba(255,255,255,0.28)', color: '#ffffff', fontSize: '14px', outline: 'none', fontFamily: 'Open Sans, sans-serif' }}
            />
          </div>
      </RallyHero>

      {/* Category filter */}
      <div style={{ backgroundColor: '#007F3D', borderBottom: '1px solid #33996A', overflowX: 'auto' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 16px', display: 'flex', gap: '0' }}>
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => { setActiveCategory(cat); setTopic(''); }}
              style={{
                background: 'none', border: 'none', borderBottom: `2px solid ${activeCategory === cat ? 'var(--boz-gold)' : 'transparent'}`,
                color: activeCategory === cat ? '#ffffff' : 'rgba(255,255,255,0.88)',
                padding: '16px 20px', fontFamily: 'Oswald, sans-serif', fontSize: '12px',
                letterSpacing: '0.1em', cursor: 'pointer', whiteSpace: 'nowrap', transition: 'color 0.2s',
              }}
            >
              {CATEGORY_LABEL[cat] || cat}
            </button>
          ))}
        </div>
      </div>

      {activeCategory === 'PROBLEMS' && (
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px 16px 0' }}>
          <p style={{ fontSize: '16px', lineHeight: 1.75, maxWidth: '760px', margin: '0 0 20px' }}>What Zambians have complained about under the MMD, the PF and the UPND, where we read it, and what Build One Zambia would do about it. Did we get a fact wrong? Write to info@bozplans.org and we will correct it.</p>
          <div role="group" aria-label="Choose a subject" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {([['', 'All subjects'], ...TOPICS] as [string, string][]).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={topic === id} onClick={() => setTopic(id)} style={{ cursor: 'pointer', padding: '11px 16px', borderRadius: '999px', border: '1px solid #ffffff', fontSize: '14px', fontWeight: 600, backgroundColor: topic === id ? '#ffffff' : 'transparent', color: topic === id ? '#007F3D' : '#ffffff' }}>{label}</button>
            ))}
          </div>
        </div>
      )}

      {/* Articles */}
      <section style={{ padding: '56px 16px 96px' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

          {loading && (
            <div style={{ textAlign: 'center', padding: '80px 16px', color: 'rgba(255,255,255,0.95)' }}>
              <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.2rem', letterSpacing: '0.06em' }}>Loading news…</p>
            </div>
          )}

          {!loading && loadError && (
            <div style={{ textAlign: 'center', padding: '80px 16px', color: 'var(--boz-gold)' }}>
              <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.1rem', letterSpacing: '0.06em' }}>{loadError}</p>
            </div>
          )}

          {!loading && !loadError && filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: '80px 16px', color: 'rgba(255,255,255,0.95)' }}>
              <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.2rem', letterSpacing: '0.06em' }}>No articles found.</p>
            </div>
          )}

          {!loading && !loadError && featured && (
            <div style={{ marginBottom: '32px' }}>
              <ArticleCard article={featured} onRead={() => setOpenArticleId(featured.id)} featured />
            </div>
          )}

          {!loading && !loadError && rest.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '24px' }}>
              {rest.slice(0, shown).map(article => (
                <ArticleCard key={article.id} article={article} onRead={() => setOpenArticleId(article.id)} />
              ))}
            </div>
          )}

          {!loading && rest.length > shown && (
            <div style={{ textAlign: 'center', marginTop: '40px' }}>
              <button type="button" onClick={() => setShown(n => n + STEP)} style={{ backgroundColor: '#ffffff', color: '#007F3D', border: 'none', cursor: 'pointer', padding: '15px 32px', borderRadius: '8px', fontFamily: 'Oswald, sans-serif', fontWeight: 600, fontSize: '14px', letterSpacing: '0.08em' }}>
                SHOW MORE ({rest.length - shown} LEFT)
              </button>
            </div>
          )}
        </div>
      </section>

    </div>
  );
}

export default NewsPage;
