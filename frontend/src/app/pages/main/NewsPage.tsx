import { plainDashes } from '../../lib/plainDashes';
import { useState, useEffect } from 'react';
import { ArrowLeft, Calendar, User, Tag, Search, ArrowRight, Clock } from 'lucide-react';
import { newsApi, Post, PostListItem, PostCategory } from '../../lib/api';

const CATEGORIES: (PostCategory | 'ALL')[] = ['ALL', 'NEWS', 'PRESS_RELEASE', 'CAMPAIGN_UPDATE', 'ANNOUNCEMENT', 'MEDIA'];
const CATEGORY_LABEL: Record<string, string> = {
  ALL: 'ALL', NEWS: 'NEWS', PRESS_RELEASE: 'PRESS RELEASE', CAMPAIGN_UPDATE: 'CAMPAIGN', ANNOUNCEMENT: 'ANNOUNCEMENT', MEDIA: 'MEDIA',
};

function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-ZM', { day: 'numeric', month: 'short', year: 'numeric' });
}

function imgSrc(p: PostListItem | Post) {
  return p.hasCustomImage ? newsApi.postImageUrl(p.id) : p.coverImageUrl || 'https://images.unsplash.com/photo-1495020689067-958852a7765e?w=900&h=500&fit=crop&auto=format';
}

function ArticleView({ article, onBack }: { article: Post; onBack: () => void }) {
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
      </div>

      <h1 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 4vw, 3rem)', lineHeight: 1.15, letterSpacing: '0.03em', color: '#ffffff', marginBottom: '32px' }}>
        {article.title}
      </h1>

      <div style={{ marginBottom: '40px', overflow: 'hidden' }}>
        <img src={imgSrc(article)} alt={article.title} style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', display: 'block' }} />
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
        {article.body.split(/\n\s*\n/).filter(Boolean).map((para, i) => (
          <p key={i} style={{ fontSize: '15px', lineHeight: 1.9, color: 'rgba(255,255,255,0.95)', margin: 0, whiteSpace: 'pre-wrap' }}>
            {para}
          </p>
        ))}
      </div>

      <div style={{ marginTop: '56px', paddingTop: '24px', borderTop: '1px solid rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', gap: '8px' }}>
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
        style={{ cursor: 'pointer', backgroundColor: '#ffffff', border: `1px solid ${hovered ? '#dc2626' : '#1f1f1f'}`, display: 'grid', gridTemplateColumns: '1fr 1fr', overflow: 'hidden', transition: 'border-color 0.2s' }}
      >
        <div style={{ overflow: 'hidden', maxHeight: '400px' }}>
          <img src={imgSrc(article)} alt={article.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: hovered ? 'scale(1.04)' : 'scale(1)', transition: 'transform 0.5s' }} />
        </div>
        <div style={{ padding: '40px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <span style={{ backgroundColor: '#dc2626', color: '#fff', fontSize: '10px', padding: '3px 10px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.12em' }}>FEATURED</span>
            <span style={{ backgroundColor: 'rgba(220,38,38,0.12)', color: 'var(--boz-gold)', fontSize: '10px', padding: '3px 10px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.12em' }}>{CATEGORY_LABEL[article.category] || article.category}</span>
            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', gap: '4px' }}><Clock style={{ width: '10px', height: '10px' }} />{formatDate(article.publishedAt || article.createdAt)}</span>
          </div>
          <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.3rem, 2.5vw, 1.8rem)', letterSpacing: '0.03em', color: '#ffffff', lineHeight: 1.2, marginBottom: '16px' }}>
            {article.title}
          </h2>
          <p style={{ fontSize: '14px', lineHeight: 1.8, color: 'rgba(255,255,255,0.95)', marginBottom: '24px' }}>{article.summary}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--boz-gold)', fontSize: '12px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>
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
      style={{ cursor: 'pointer', backgroundColor: '#ffffff', border: `1px solid ${hovered ? '#dc2626' : '#1f1f1f'}`, overflow: 'hidden', transition: 'border-color 0.2s', display: 'flex', flexDirection: 'column' }}
    >
      <div style={{ overflow: 'hidden', height: '210px' }}>
        <img src={imgSrc(article)} alt={article.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: hovered ? 'scale(1.05)' : 'scale(1)', transition: 'transform 0.5s' }} />
      </div>
      <div style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
          <span style={{ backgroundColor: 'rgba(220,38,38,0.12)', color: 'var(--boz-gold)', fontSize: '10px', padding: '3px 9px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}>{CATEGORY_LABEL[article.category] || article.category}</span>
          <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', gap: '4px' }}><Clock style={{ width: '10px', height: '10px' }} />{formatDate(article.publishedAt || article.createdAt)}</span>
        </div>
        <h3 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.05rem', letterSpacing: '0.04em', color: '#ffffff', lineHeight: 1.3, marginBottom: '12px', flex: 1 }}>
          {article.title}
        </h3>
        <p style={{ fontSize: '13px', lineHeight: 1.75, color: 'rgba(255,255,255,0.95)', marginBottom: '20px' }}>{article.summary}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--boz-gold)', fontSize: '12px', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>
          READ MORE <ArrowRight style={{ width: '12px', height: '12px' }} />
        </div>
      </div>
    </div>
  );
}

export function NewsPage() {
  const [activeCategory, setActiveCategory] = useState<PostCategory | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [openArticleId, setOpenArticleId] = useState<string | null>(null);
  const [openArticle, setOpenArticle] = useState<Post | null>(null);
  const [posts, setPosts] = useState<PostListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    setLoading(true);
    newsApi.listPosts({ status: 'published', limit: 100 })
      .then(res => setPosts(plainDashes(res.posts)))
      .catch(() => setLoadError('Could not load news right now. Please try again shortly.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!openArticleId) { setOpenArticle(null); return; }
    newsApi.getPost(openArticleId).then(res => setOpenArticle(plainDashes(res.post))).catch(() => setOpenArticleId(null));
  }, [openArticleId]);

  const filtered = posts.filter(a => {
    const matchCat = activeCategory === 'ALL' || a.category === activeCategory;
    const matchSearch = !search || a.title.toLowerCase().includes(search.toLowerCase()) || a.summary.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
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
          <div style={{ padding: '96px 16px', textAlign: 'center', color: 'rgba(255,255,255,0.95)' }}>Loading…</div>
        )}
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: '#007F3D', fontFamily: 'Open Sans, sans-serif', color: '#ffffff', minHeight: '100vh' }}>

      {/* Hero */}
      <section style={{ position: 'relative', padding: '96px 16px 64px', overflow: 'hidden', background: 'linear-gradient(135deg, #007F3D 0%, #007F3D 40%, #007F3D 100%)' }}>
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at 50% 40%, rgba(220,38,38,0.10) 0%, transparent 60%)', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', maxWidth: '760px', margin: '0 auto', textAlign: 'center' }}>
          <p style={{ fontSize: '11px', letterSpacing: '0.22em', color: 'var(--boz-cream)', fontFamily: 'Oswald, sans-serif', fontWeight: 600, marginBottom: '14px' }}>BUILD ONE ZAMBIA</p>
          <h1 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2.4rem, 6vw, 4rem)', lineHeight: 1.08, letterSpacing: '0.03em', marginBottom: '20px', color: '#ffffff' }}>
            LATEST <span style={{ color: 'var(--boz-gold)' }}>NEWS</span>
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.92)', fontSize: '1.05rem', lineHeight: 1.85, maxWidth: '520px', margin: '0 auto 40px' }}>
            Press releases, campaign updates, policy announcements and news from Build One Zambia.
          </p>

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
        </div>
      </section>

      {/* Category filter */}
      <div style={{ backgroundColor: '#007F3D', borderBottom: '1px solid #33996A', overflowX: 'auto' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 16px', display: 'flex', gap: '0' }}>
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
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
              {rest.map(article => (
                <ArticleCard key={article.id} article={article} onRead={() => setOpenArticleId(article.id)} />
              ))}
            </div>
          )}
        </div>
      </section>

    </div>
  );
}

export default NewsPage;
