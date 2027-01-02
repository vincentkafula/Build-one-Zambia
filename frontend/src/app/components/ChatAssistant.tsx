import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Mic, Send, X } from 'lucide-react';
import { API_BASE } from '../lib/apiBase';

const TalkAssistant = lazy(() => import('./talk/TalkAssistant').then(m => ({ default: m.TalkAssistant })));

interface Message { id: string; from: 'assistant' | 'visitor' | 'office'; text: string; at: string; options?: string[]; link?: { label: string; url: string } }
interface Chat { token: string; status: 'bot' | 'waiting' | 'person' | 'closed'; messages: Message[] }
const GREEN = '#007F3D';
const remember = (key: string, t: string | null) => { try { if (t) sessionStorage.setItem(key, t); else sessionStorage.removeItem(key); } catch { /* private window: the chat still works until the page is closed */ } };
const remembered = (key: string) => { try { return sessionStorage.getItem(key); } catch { return null; } };
async function post(path: string, body: unknown): Promise<Chat> {
  const res = await fetch(`${API_BASE}/assistant/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error('There is no connection right now. Check your internet and try again.'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'I cannot answer right now. Please try again.'), { gone: res.status === 404 });
  return data;
}

/** The website assistant: membership applications, orders, questions, and a way to reach a person. With `join` it stands in the registration page and starts with the application. */
export function ChatAssistant({ join = false }: { join?: boolean }) {
  const KEY = join ? 'boz_join' : 'boz_chat';
  const [open, setOpen] = useState(join);
  // The spoken conversation with the AI assistant of Vincent Kafula. It is loaded only when somebody opens it.
  const [talk, setTalk] = useState(false);
  const [chat, setChat] = useState<Chat | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const { pathname, search } = useLocation();
  const hidden = !join && /^\/(dashboard|admin|login|email|payment|join)/.test(pathname);
  const fresh = () => post('start', join ? { join: true, from: new URLSearchParams(search).get('from') || '' } : {});

  const begin = async () => {
    setError('');
    try {
      const old = remembered(KEY);
      const c = old ? await post('read', { token: old }).catch(e => { if (e.gone) return fresh(); throw e; }) : await fresh();
      remember(KEY, c.token); setChat(c);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { if (open && !chat) begin(); if (open && !join) setTimeout(() => input.current?.focus(), 50); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight; }, [chat?.messages.length, busy]);
  // While a person is answering, look for new messages.
  const waiting = open && chat && ['waiting', 'person'].includes(chat.status) ? chat.token : null;
  useEffect(() => { if (!waiting) return; const t = setInterval(() => { if (!document.hidden) post('read', { token: waiting }).then(setChat).catch(() => {}); }, 8000); return () => clearInterval(t); }, [waiting]);
  useEffect(() => { if (join) return; const show = () => setOpen(true); window.addEventListener('boz-open-assistant', show); const speak = () => { setOpen(false); setTalk(true); }; window.addEventListener('boz-open-talk', speak); return () => { window.removeEventListener('boz-open-assistant', show); window.removeEventListener('boz-open-talk', speak); }; }, [join]);

  const say = async (value: string) => {
    if (!value.trim() || !chat || busy) return;
    setBusy(true); setError(''); setText('');
    setChat({ ...chat, messages: [...chat.messages, { id: 'new', from: 'visitor', text: value, at: '' }] });
    try { setChat(await post('say', { token: chat.token, text: value })); }
    catch (e) { setError((e as Error).message); if ((e as { gone?: boolean }).gone) { remember(KEY, null); setChat(null); begin(); } else setText(value); }
    finally { setBusy(false); }
  };
  const close = () => { setOpen(false); opener.current?.focus(); };
  const again = () => { remember(KEY, null); setChat(null); setText(''); begin(); };
  useEffect(() => { if (hidden) setTalk(false); }, [hidden]);
  if (hidden) return null;
  const last = chat?.messages.at(-1);
  return (
    <div className={join ? 'w-full' : 'fixed right-4 z-[60] flex flex-col items-end'} style={{ bottom: join ? undefined : 72, fontFamily: 'Open Sans, sans-serif' }}>
      {talk && !join && <Suspense fallback={null}><TalkAssistant onClose={() => { setTalk(false); opener.current?.focus(); }} onChat={() => { setTalk(false); setOpen(true); }} /></Suspense>}
      {open && (
        <div role={join ? 'region' : 'dialog'} aria-label={join ? 'Membership application' : 'Website assistant'} onKeyDown={e => { if (e.key === 'Escape' && !join) close(); }} className={`bg-white rounded-2xl overflow-hidden flex flex-col ${join ? '' : 'mb-3'}`} style={{ width: join ? '100%' : 'min(380px, calc(100vw - 32px))', height: join ? 'min(640px, calc(100svh - 170px))' : 'min(560px, calc(100vh - 170px))', minHeight: join ? 420 : undefined, boxShadow: '0 20px 50px rgba(0,60,30,0.3)', border: '1px solid #cfe5d8' }}>
          <div className="flex items-center gap-3 px-4 py-3 text-white shrink-0" style={{ backgroundColor: GREEN }}>
            <img src="/logo-boz.png" alt="" className="w-9 h-9 rounded-full bg-white" />
            <div className="flex-1 min-w-0"><p className="font-semibold" style={{ fontFamily: 'Oswald, sans-serif' }}>Build One Zambia</p><p className="text-xs">{chat?.status === 'person' ? 'The party office is answering' : 'Automatic assistant, not a person'}</p></div>
            {join
              ? <button type="button" onClick={again} disabled={busy} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white disabled:opacity-60" style={{ color: GREEN }}>New application</button>
              : <button type="button" onClick={close} aria-label="Close the assistant" className="p-1"><X className="w-5 h-5" /></button>}
          </div>
          {!join && <button type="button" onClick={() => { setOpen(false); setTalk(true); }} className="flex items-center gap-3 px-4 py-2.5 text-left shrink-0 border-b border-gray-200 bg-white text-gray-900">
            <img src="/images/ai-assistant-face.webp" alt="" width={40} height={40} className="w-10 h-10 rounded-full" />
            <span className="flex-1 text-sm"><strong className="block">Talk with your voice</strong>AI assistant of Vincent Kafula</span><Mic className="w-5 h-5" style={{ color: GREEN }} />
          </button>}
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
            {error && <p role="alert" className="text-sm" style={{ color: '#b91c1c' }}>{error}{!chat && <button type="button" onClick={begin} className="block mt-2 px-3 py-2 rounded-full font-semibold bg-white" style={{ border: `1.5px solid ${GREEN}`, color: GREEN }}>Try again</button>}</p>}
            <div ref={end} />
          </div>
          <form className="flex gap-2 p-3 border-t border-gray-200 shrink-0" onSubmit={e => { e.preventDefault(); say(text); }}>
            <input ref={input} aria-label="Your message" value={text} maxLength={1000} onChange={e => setText(e.target.value)} placeholder="Write a message" className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-gray-300 text-base sm:text-sm text-gray-900" />
            <button type="submit" disabled={busy || !text.trim() || !chat} aria-label="Send" className="px-3.5 rounded-lg text-white disabled:opacity-50" style={{ backgroundColor: '#dc2626' }}><Send className="w-5 h-5" /></button>
          </form>
        </div>
      )}
      {!join && !talk && <button ref={opener} type="button" onClick={() => (open ? close() : setOpen(true))} aria-expanded={open} aria-label={open ? 'Close the assistant' : 'Ask us or join the party'} className={`flex items-center gap-2.5 rounded-full text-white font-semibold h-14 ${open ? 'px-4' : 'p-1 sm:pr-5'}`} style={{ backgroundColor: '#dc2626', boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>
        {open ? <X className="w-6 h-6" /> : <img src="/images/ai-assistant-face.webp" alt="" width={48} height={48} className="w-12 h-12 rounded-full" style={{ border: '2px solid #fff' }} />}<span className="hidden sm:inline text-sm">{open ? 'Close' : 'Ask us or join'}</span>
      </button>}
    </div>
  );
}
