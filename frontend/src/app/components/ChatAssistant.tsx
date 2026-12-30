import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { MessageCircle, Send, X } from 'lucide-react';
import { API_BASE } from '../lib/apiBase';

interface Message { id: string; from: 'assistant' | 'visitor' | 'office'; text: string; at: string; options?: string[]; link?: { label: string; url: string } }
interface Chat { token: string; status: 'bot' | 'waiting' | 'person' | 'closed'; messages: Message[] }
const KEY = 'boz_chat';
const GREEN = '#007F3D';
const remember = (t: string | null) => { try { if (t) sessionStorage.setItem(KEY, t); else sessionStorage.removeItem(KEY); } catch { /* private window: the chat still works until the page is closed */ } };
const remembered = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
async function post(path: string, body: unknown): Promise<Chat> {
  const res = await fetch(`${API_BASE}/assistant/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'I cannot answer right now. Please try again.'), { gone: res.status === 404 });
  return data;
}

/** The website assistant: membership applications, orders, questions, and a way to reach a person. */
export function ChatAssistant() {
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<Chat | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const hidden = /^\/(dashboard|admin|login|email|payment)/.test(pathname);

  const begin = async () => {
    setError('');
    try {
      const old = remembered();
      const c = old ? await post('read', { token: old }).catch(e => { if (e.gone) return post('start', {}); throw e; }) : await post('start', {});
      remember(c.token); setChat(c);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { if (open && !chat) begin(); if (open) setTimeout(() => input.current?.focus(), 50); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat?.messages.length, busy]);
  // While a person is answering, look for new messages.
  const waiting = open && chat && ['waiting', 'person'].includes(chat.status) ? chat.token : null;
  useEffect(() => { if (!waiting) return; const t = setInterval(() => { if (!document.hidden) post('read', { token: waiting }).then(setChat).catch(() => {}); }, 8000); return () => clearInterval(t); }, [waiting]);
  useEffect(() => { const show = () => setOpen(true); window.addEventListener('boz-open-assistant', show); return () => window.removeEventListener('boz-open-assistant', show); }, []);

  const say = async (value: string) => {
    if (!value.trim() || !chat || busy) return;
    setBusy(true); setError(''); setText('');
    setChat({ ...chat, messages: [...chat.messages, { id: 'new', from: 'visitor', text: value, at: '' }] });
    try { setChat(await post('say', { token: chat.token, text: value })); }
    catch (e) { setError((e as Error).message); if ((e as { gone?: boolean }).gone) { remember(null); setChat(null); begin(); } else setText(value); }
    finally { setBusy(false); }
  };
  const close = () => { setOpen(false); opener.current?.focus(); };
  if (hidden) return null;
  const last = chat?.messages.at(-1);
  return (
    <div className="fixed right-4 z-[60] flex flex-col items-end" style={{ bottom: 72, fontFamily: 'Open Sans, sans-serif' }}>
      {open && (
        <div role="dialog" aria-label="Website assistant" onKeyDown={e => { if (e.key === 'Escape') close(); }} className="mb-3 bg-white rounded-2xl overflow-hidden flex flex-col" style={{ width: 'min(380px, calc(100vw - 32px))', height: 'min(560px, calc(100vh - 170px))', boxShadow: '0 20px 50px rgba(0,60,30,0.3)', border: '1px solid #cfe5d8' }}>
          <div className="flex items-center gap-3 px-4 py-3 text-white shrink-0" style={{ backgroundColor: GREEN }}>
            <img src="/logo-boz.png" alt="" className="w-9 h-9 rounded-full bg-white" />
            <div className="flex-1 min-w-0"><p className="font-semibold" style={{ fontFamily: 'Oswald, sans-serif' }}>Build One Zambia</p><p className="text-xs">{chat?.status === 'person' ? 'The party office is answering' : 'Automatic assistant, not a person'}</p></div>
            <button type="button" onClick={close} aria-label="Close the assistant" className="p-1"><X className="w-5 h-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3" aria-live="polite" style={{ backgroundColor: '#f3f8f5' }}>
            {chat?.messages.map(m => (
              <div key={m.id} className={m.from === 'visitor' ? 'flex justify-end' : ''}>
                <div className="max-w-[88%] w-fit rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line break-words" style={m.from === 'visitor' ? { backgroundColor: GREEN, color: '#fff' } : { backgroundColor: '#fff', color: '#1f2937', border: '1px solid #dbe9e1' }}>
                  {m.from === 'office' && <span className="block text-xs font-semibold mb-1" style={{ color: '#b91c1c' }}>Party office</span>}
                  {m.text}
                  {m.link && <a href={m.link.url} target="_blank" rel="noreferrer" className="block mt-2 font-semibold underline" style={{ color: GREEN }}>{m.link.label}</a>}
                </div>
              </div>
            ))}
            {!busy && !!last?.options?.length && (last.options.length > 14
              ? <select aria-label="Choose from the list" value="" onChange={e => say(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-sm text-gray-900"><option value="">Choose from the list</option>{last.options.map(o => <option key={o}>{o}</option>)}</select>
              : <div className="flex flex-wrap gap-2">{last.options.map(o => <button key={o} type="button" onClick={() => say(o)} className="px-3 py-2 rounded-full text-sm font-semibold bg-white" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>{o}</button>)}</div>)}
            {(busy || (!chat && !error)) && <p className="text-sm text-gray-600">One moment...</p>}
            {error && <p role="alert" className="text-sm" style={{ color: '#b91c1c' }}>{error}</p>}
            <div ref={end} />
          </div>
          <form className="flex gap-2 p-3 border-t border-gray-200 shrink-0" onSubmit={e => { e.preventDefault(); say(text); }}>
            <input ref={input} aria-label="Your message" value={text} maxLength={1000} onChange={e => setText(e.target.value)} placeholder="Write a message" className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-gray-300 text-base sm:text-sm text-gray-900" />
            <button type="submit" disabled={busy || !text.trim() || !chat} aria-label="Send" className="px-3.5 rounded-lg text-white disabled:opacity-50" style={{ backgroundColor: '#dc2626' }}><Send className="w-5 h-5" /></button>
          </form>
        </div>
      )}
      <button ref={opener} type="button" onClick={() => (open ? close() : setOpen(true))} aria-expanded={open} aria-label={open ? 'Close the assistant' : 'Ask us or join the party'} className="flex items-center gap-2 rounded-full text-white font-semibold px-4 h-14" style={{ backgroundColor: '#dc2626', boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}<span className="hidden sm:inline text-sm">{open ? 'Close' : 'Ask us or join'}</span>
      </button>
    </div>
  );
}
