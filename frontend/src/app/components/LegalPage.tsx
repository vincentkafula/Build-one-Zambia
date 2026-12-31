import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { RallyHero } from './RallyHero';

/** A paragraph is a string, a list of points is an array of strings. */
export interface LegalSection { title: string; body: (string | string[])[] }

const DOCS = [
  { to: '/terms', label: 'Terms of Use' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/cookies', label: 'Cookie Policy' },
  { to: '/returns', label: 'Return and Refund Policy' },
];

const GREEN = '#007F3D';
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Turns our own page paths and email addresses in the text into links. */
function withLinks(text: string) {
  return text.split(/(\/(?:terms|privacy|cookies|returns|shop\/account)\b|[\w.]+@bozplans\.org)/g).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    if (part.includes('@')) return <a key={i} href={`mailto:${part}`} style={{ color: GREEN, textDecoration: 'underline' }}>{part}</a>;
    const label = part === '/shop/account' ? 'your shop account' : `our ${DOCS.find(d => d.to === part)?.label}`;
    return <Link key={i} to={part} style={{ color: GREEN, textDecoration: 'underline' }}>{label}</Link>;
  });
}

/** Shared layout for the legal pages. `children` stand between the summary and the text. */
export function LegalPage({ path, title, updated, summary, sections, children }: {
  path: string;
  title: string;
  updated: string;
  summary: string[];
  sections: LegalSection[];
  children?: ReactNode;
}) {
  const text = { fontSize: '15px', color: '#1f2937', lineHeight: 1.85 } as const;
  return (
    <div style={{ backgroundColor: '#ffffff', fontFamily: 'Open Sans, sans-serif', color: '#1a1a1a' }}>
      <RallyHero label="BUILD ONE ZAMBIA" title={title} text={`Last updated: ${updated}`} />

      <div className="max-w-4xl mx-auto px-4 py-10 sm:py-14">
        <nav aria-label="Legal documents" className="flex flex-wrap gap-2 mb-8">
          {DOCS.map(d => (
            <Link key={d.to} to={d.to} aria-current={d.to === path ? 'page' : undefined}
              className="px-4 py-2 rounded-full text-sm font-semibold border"
              style={d.to === path ? { backgroundColor: GREEN, borderColor: GREEN, color: '#ffffff' } : { borderColor: '#cbd5d0', color: '#1f2937' }}>
              {d.label}
            </Link>
          ))}
        </nav>

        <div className="rounded-2xl border-l-4 p-5 sm:p-6 mb-10" style={{ borderColor: '#dc2626', backgroundColor: '#fff7f7' }}>
          <h2 className="mb-2" style={{ fontSize: '16px', fontWeight: 700 }}>In short</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            {summary.map(s => <li key={s} style={{ ...text, lineHeight: 1.65 }}>{withLinks(s)}</li>)}
          </ul>
          <p className="mt-3 text-sm" style={{ color: '#4b5563' }}>This summary is only a guide. The full text below is what applies.</p>
        </div>

        {children}

        <details className="mb-10 rounded-xl border p-4 sm:p-5" style={{ borderColor: '#d7e3dc' }}>
          <summary className="cursor-pointer font-semibold" style={{ color: GREEN }}>Contents ({sections.length} sections)</summary>
          <ol className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm list-decimal pl-6">
            {sections.map(s => <li key={s.title}><a href={`#${slug(s.title)}`} style={{ color: '#1f2937' }}>{s.title}</a></li>)}
          </ol>
        </details>

        <div className="space-y-9">
          {sections.map((s, i) => (
            <section key={s.title} id={slug(s.title)} style={{ scrollMarginTop: '100px' }}>
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.25rem', letterSpacing: '0.01em', color: GREEN, marginBottom: '10px' }}>
                {i + 1}. {s.title}
              </h2>
              <div className="space-y-3">
                {s.body.map((b, j) => typeof b === 'string'
                  ? <p key={j} style={text}>{withLinks(b)}</p>
                  : <ul key={j} className="list-disc pl-6 space-y-1.5">{b.map(x => <li key={x} style={{ ...text, lineHeight: 1.7 }}>{withLinks(x)}</li>)}</ul>)}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-gray-200 text-center">
          <p style={{ fontSize: '13px', color: '#4b5563' }}>Published by Build One Zambia, under the leadership of Vincent Kafula.</p>
          <Link to="/" className="inline-block mt-4 font-semibold" style={{ fontSize: '14px', color: GREEN }}>Return to Home</Link>
        </div>
      </div>
    </div>
  );
}
