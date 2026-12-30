import { Link } from 'react-router';

/** The optional "send me campaign news" box on the registration forms. Never ticked in advance. */
export function NewsConsent({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 my-5 p-4 rounded-lg cursor-pointer text-sm" style={{ backgroundColor: '#eef7f1', border: '1px solid #b7dcc6', color: '#1f2937' }}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0" style={{ accentColor: '#007F3D' }} />
      <span>
        Yes, send me campaign news from Build One Zambia by email. This is optional and you can unsubscribe at any time.
        See our <Link to="/privacy" target="_blank" className="underline font-semibold" style={{ color: '#007F3D' }}>Privacy Policy</Link>.
      </span>
    </label>
  );
}
