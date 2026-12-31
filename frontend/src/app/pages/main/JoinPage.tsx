import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { MessageCircle, Share2 } from 'lucide-react';
import { ChatAssistant } from '../../components/ChatAssistant';
import { API_BASE } from '../../lib/apiBase';

const OSWALD = { fontFamily: 'Oswald, sans-serif' };
const INVITE = 'Join Build One Zambia, a Zambian political party. Apply for membership in about two minutes: https://www.bozplans.org/join?from=whatsapp';
const wa = (text: string, number = '') => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
const STEPS = ['Answer a few short questions: your name, phone number and home area.', 'Check your answers and send them. You get a reference number.', 'A person at the party office reviews your application.'];

/** Registration as a conversation. This is the page that people share on WhatsApp. */
export default function JoinPage() {
  const [number, setNumber] = useState('');
  useEffect(() => { fetch(`${API_BASE}/assistant/whatsapp`).then(r => (r.ok ? r.json() : null)).then(r => setNumber(r?.number || '')).catch(() => {}); }, []);
  const button = 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-sm';
  return (
    <section className="px-4 py-6 lg:py-14" style={{ backgroundColor: '#007F3D', color: '#fff', fontFamily: 'Open Sans, sans-serif' }}>
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_440px] gap-6 lg:gap-14 items-center">
        <div>
          <h1 style={{ ...OSWALD, fontSize: 'clamp(1.7rem, 4.5vw, 3rem)', lineHeight: 1.15 }}>Join Build One Zambia</h1>
          <p className="mt-2 lg:mt-4 max-w-xl">Apply for membership in about two minutes, on any phone.<span className="hidden lg:inline"> Any Zambian aged 18 or older can apply.</span></p>
          <ol className="hidden lg:block mt-8 space-y-4 max-w-xl">{STEPS.map((s, i) => <li key={s} className="flex gap-4"><span className="shrink-0 w-9 h-9 rounded-full bg-white flex items-center justify-center font-bold" style={{ ...OSWALD, color: '#007F3D' }}>{i + 1}</span><span className="pt-1.5">{s}</span></li>)}</ol>
          <Side className="hidden lg:block mt-9" number={number} button={button} />
        </div>
        <ChatAssistant join />
        <Side className="lg:hidden" number={number} button={button} />
      </div>
    </section>
  );
}

function Side({ className, number, button }: { className: string; number: string; button: string }) {
  return (
    <div className={className}>
      <div className="flex flex-wrap gap-3">
        <a href={wa(INVITE)} target="_blank" rel="noreferrer" className={button} style={{ backgroundColor: '#fff', color: '#007F3D' }}><Share2 className="w-4 h-4" />Share on WhatsApp</a>
        {number && <a href={wa('Hello, I have a question about joining Build One Zambia.', number)} target="_blank" rel="noreferrer" className={button} style={{ border: '1.5px solid #fff', color: '#fff' }}><MessageCircle className="w-4 h-4" />Write to us on WhatsApp</a>}
      </div>
      <p className="text-sm mt-4 max-w-xl">{number && 'A person answers on WhatsApp during working hours. '}Never send your NRC number, PIN or password in a chat. Do you want to add your documents now? <Link to="/register/member" className="underline font-semibold">Use the full form</Link>.</p>
    </div>
  );
}
