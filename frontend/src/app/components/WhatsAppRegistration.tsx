import { useEffect, useState } from 'react';
import { Copy, Download, Share2 } from 'lucide-react';
import { api, Btn, Card, field, GREEN, labelCls, useAct } from './social/kit';

interface Kit { number: string; link: string; invite: string; qr: string; applications: number; approved: number }

/** The registration link for WhatsApp, a QR code for posters, and the number where people reach the office. */
export function WhatsAppRegistration() {
  const [kit, setKit] = useState<Kit | null>(null);
  const [number, setNumber] = useState('');
  const [copied, setCopied] = useState('');
  const { act, busy, shown } = useAct();
  useEffect(() => { api<Kit>('GET', '/assistant/whatsapp/kit').then(k => { setKit(k); setNumber(k.number); }).catch(() => {}); }, []);
  if (!kit) return null;
  const answers: [string, string][] = [
    ['Someone wants to join', `Thank you for your interest in Build One Zambia. You can apply here in about two minutes: ${kit.link}`],
    ['Someone asks about an application', 'Please open https://www.bozplans.org/join, choose "Main menu" and then "My application". You need your reference number and your phone number.'],
    ['Someone sends an NRC number or a photo of it', 'Please do not send your NRC in this chat. Delete it here for your own safety. The office can look at it in person, or you can use the secure form: https://www.bozplans.org/register/member'],
  ];
  const copy = (name: string, text: string) => navigator.clipboard.writeText(text).then(() => { setCopied(name); setTimeout(() => setCopied(''), 2000); }, () => {});
  return (
    <div className="mb-5"><Card title="WhatsApp registration">
      {shown}
      <div className="grid grid-cols-1 md:grid-cols-[170px_1fr] gap-6 items-start">
        <div><img src={kit.qr} alt="QR code of the registration page" className="w-full max-w-[170px] rounded-lg border border-gray-200" /><a href={kit.qr} download="join-build-one-zambia-qr.png" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold underline" style={{ color: GREEN }}><Download className="w-4 h-4" />Download for posters</a></div>
        <div className="space-y-5 min-w-0">
          <div><p className="text-sm text-gray-700">Share this link in WhatsApp chats and groups. People answer a few questions, and the application arrives under Registrations. So far: <strong>{kit.applications}</strong> applications through this link, <strong>{kit.approved}</strong> approved.</p>
            <p className="mt-2 text-sm font-semibold text-gray-900 break-all">{kit.link}</p>
            <div className="mt-3 flex flex-wrap gap-2"><a href={`https://wa.me/?text=${encodeURIComponent(kit.invite)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ backgroundColor: GREEN }}><Share2 className="w-4 h-4" />Share on WhatsApp</a><Btn outline onClick={() => copy('link', kit.invite)}><Copy className="w-4 h-4" />{copied === 'link' ? 'Copied' : 'Copy the invitation'}</Btn></div></div>
          <form onSubmit={e => { e.preventDefault(); act('number', async () => { const r = await api<{ number: string }>('PUT', '/assistant/whatsapp', { number }); setNumber(r.number); setKit({ ...kit, number: r.number }); return r.number ? 'The number is saved. The button is now on the registration page.' : 'The number is removed.'; }); }}>
            <label className={labelCls}>WhatsApp number of the party office<input className={`${field} mt-1.5`} type="tel" value={number} onChange={e => setNumber(e.target.value)} placeholder="+260971234567" /></label>
            <p className="text-xs text-gray-600 my-2">{kit.number ? 'The website shows a button "Write to us on WhatsApp". Clear the box and save to remove it.' : 'When you save a number, the website shows a button "Write to us on WhatsApp". Without a number there is no button.'} A person must answer there.</p>
            <Btn small busy={busy === 'number'} type="submit">Save the number</Btn>
          </form>
          <details><summary className="cursor-pointer text-sm font-semibold" style={{ color: GREEN }}>Ready answers to copy</summary><ul className="mt-3 space-y-3">{answers.map(([name, text]) => <li key={name} className="text-sm text-gray-700"><strong className="text-gray-900">{name}</strong><p className="my-1 break-words">{text}</p><Btn small outline onClick={() => copy(name, text)}>{copied === name ? 'Copied' : 'Copy'}</Btn></li>)}</ul></details>
          <p className="text-sm rounded-lg p-3" style={{ backgroundColor: '#fff7ed', color: '#7c2d12' }}>WhatsApp does not allow political parties to use its automatic business system. Do not connect a robot to your number, and do not send messages to people who did not agree. WhatsApp can ban the number.</p>
        </div>
      </div>
    </Card></div>
  );
}
