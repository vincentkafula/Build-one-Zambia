import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { CheckCircle2, Loader2, Mail } from 'lucide-react';
import { API_BASE } from '../../lib/apiBase';

const OSWALD = { fontFamily: 'Oswald, sans-serif' };
const button = 'w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-white font-semibold disabled:opacity-60';

/** /email: sign up for news, confirm a sign-up, or unsubscribe. */
export default function EmailNewsPage() {
  const [params] = useSearchParams();
  const confirm = params.get('confirm');
  const unsub = params.get('unsubscribe');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  async function send(path: string, body: unknown, success: string, notFound = '') {
    setBusy(true); setError('');
    try {
      const res = await fetch(`${API_BASE}/mail/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(res.status === 404 && notFound ? notFound : data.error || 'Something went wrong. Please try again.');
      setDone(success);
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  }
  const oldLink = 'This link is not valid. Please copy the whole link from the email, or write to info@bozplans.org and we will do it for you.';

  const title = unsub ? 'Stop campaign emails' : confirm ? 'Confirm your email' : 'Get our news by email';
  const text = unsub ? 'Press the button and we will stop sending you campaign news. Messages about your own membership or orders are not affected.'
    : confirm ? 'Press the button to start receiving news from Build One Zambia.'
    : 'Leave your email address and we will send you news from Build One Zambia. You can stop at any time.';

  return (
    <div className="px-4 py-16 sm:py-24" style={{ backgroundColor: '#eef7f1', fontFamily: 'Open Sans, sans-serif' }}>
      <div className="max-w-lg mx-auto bg-white rounded-2xl p-7 sm:p-10 shadow-lg">
        <div className="w-14 h-14 rounded-full flex items-center justify-center mb-5" style={{ backgroundColor: '#007F3D' }}>
          {done ? <CheckCircle2 className="w-7 h-7 text-white" /> : <Mail className="w-7 h-7 text-white" />}
        </div>
        <h1 className="text-3xl font-bold mb-3 text-gray-900" style={OSWALD}>{done ? 'Thank you' : title}</h1>
        <p className="mb-6 text-gray-700" role="status">{done || text}</p>
        {!done && (unsub || confirm ? (
          <button type="button" disabled={busy} className={button} style={{ backgroundColor: unsub ? '#dc2626' : '#007F3D', ...OSWALD }}
            onClick={() => unsub
              ? send(`unsubscribe/${encodeURIComponent(unsub)}`, {}, 'You are unsubscribed. We will not send you campaign news again.', oldLink)
              : send(`confirm/${encodeURIComponent(confirm!)}`, {}, 'Your email is confirmed. You will hear from us.', oldLink)}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}{unsub ? 'Unsubscribe me' : 'Yes, send me news'}
          </button>
        ) : (
          <form onSubmit={e => { e.preventDefault(); send('subscribe', { name, email }, 'Please open the email we just sent you and press the button in it to confirm.'); }} className="space-y-4">
            <label className="block text-sm font-semibold text-gray-800">Your name
              <input value={name} onChange={e => setName(e.target.value)} autoComplete="name" className="mt-1.5 w-full px-4 py-3 rounded-lg border border-gray-300 font-normal" />
            </label>
            <label className="block text-sm font-semibold text-gray-800">Email address
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" className="mt-1.5 w-full px-4 py-3 rounded-lg border border-gray-300 font-normal" />
            </label>
            <button type="submit" disabled={busy} className={button} style={{ backgroundColor: '#dc2626', ...OSWALD }}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}Sign me up
            </button>
          </form>
        ))}
        {error && <p className="mt-4 text-sm" role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
      </div>
    </div>
  );
}
