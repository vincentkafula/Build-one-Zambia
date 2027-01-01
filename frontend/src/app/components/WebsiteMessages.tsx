import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { WhatsAppRegistration } from './WhatsAppRegistration';
import { api, Btn, Card, Empty, field, GREEN, Loading, OSWALD, RED, useAct, when } from './social/kit';

interface Row { id: string; status: 'bot' | 'waiting' | 'person' | 'closed'; last: string; updatedAt: string; unread?: boolean; count: number; applicationId?: string }
interface Conversation extends Omit<Row, 'last' | 'count'> { messages: { id: string; from: string; text: string; at: string; by?: string }[] }
const STATE: Record<Row['status'], [string, string]> = { waiting: ['Waiting for an answer', RED], person: ['With the office', '#1d4ed8'], bot: ['Assistant', '#4b5563'], closed: ['Closed', GREEN] };

/** Conversations from the website assistant, and the place where the office answers. */
export function WebsiteMessages() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Conversation | null>(null);
  const [text, setText] = useState('');
  const { act, busy, shown } = useAct();
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(() => api<{ conversations: Row[] }>('GET', `/assistant/inbox?status=${status}&search=${encodeURIComponent(search)}`).then(r => setRows(r.conversations)).catch(() => setRows([])), [status, search]);
  useEffect(() => { const t = setTimeout(load, 250), i = setInterval(load, 15_000); return () => { clearTimeout(t); clearInterval(i); }; }, [load]);
  const id = open?.id;
  const read = useCallback((x: string) => api<{ conversation: Conversation }>('GET', `/assistant/inbox/${x}`).then(r => setOpen(r.conversation)).catch(() => setOpen(null)), []);
  useEffect(() => { if (!id) return; const i = setInterval(() => read(id), 8000); return () => clearInterval(i); }, [id, read]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [open?.messages.length]);
  return (
    <div style={{ fontFamily: 'Open Sans, sans-serif' }}>
      <h2 className="text-2xl font-bold text-gray-900" style={OSWALD}>Website Messages</h2>
      <p className="text-sm text-gray-600 mt-1 mb-5">The assistant on the website takes membership applications and answers questions. When someone asks for a person, answer here. Applications arrive under Registrations.</p>
      {shown}
      <WhatsAppRegistration />
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
        <Card>
          <div className="space-y-2 mb-3"><input aria-label="Search messages" className={field} placeholder="Search messages" value={search} onChange={e => setSearch(e.target.value)} /><select aria-label="Show" className={field} value={status} onChange={e => setStatus(e.target.value)}><option value="">All conversations</option>{Object.entries(STATE).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
          {!rows ? <Loading /> : !rows.length ? <Empty>No conversations yet.</Empty> : <ul className="max-h-[60vh] overflow-y-auto divide-y divide-gray-100">{rows.map(r => <li key={r.id}><button type="button" onClick={() => { setText(''); read(r.id); }} className="w-full text-left py-3 px-2 rounded-lg" style={{ backgroundColor: id === r.id ? '#eef7f1' : undefined }}><span className="flex justify-between gap-2 text-xs"><b style={{ color: STATE[r.status][1] }}>{STATE[r.status][0]}</b><span className="text-gray-600">{when(r.updatedAt)}</span></span><span className={`block text-sm text-gray-900 truncate ${r.unread ? 'font-bold' : ''}`}>{r.last}</span>{r.applicationId && <span className="text-xs text-gray-600">Sent a membership application</span>}</button></li>)}</ul>}
        </Card>
        <Card title={open ? STATE[open.status][0] : undefined} action={open && <span className="flex gap-2">{open.status !== 'closed' && <Btn small outline onClick={() => act('close', async () => { await api('POST', `/assistant/inbox/${open.id}/close`); await read(open.id); await load(); })}>Close</Btn>}<Btn small outline color={RED} aria-label="Delete conversation" onClick={() => { if (window.confirm('Delete this conversation for good?')) act('del', async () => { await api('DELETE', `/assistant/inbox/${open.id}`); setOpen(null); await load(); }); }}><Trash2 className="w-4 h-4" /></Btn></span>}>
          {!open ? <Empty>Choose a conversation.</Empty> : <>
            <div className="max-h-[52vh] overflow-y-auto space-y-3 p-3 rounded-xl" style={{ backgroundColor: '#f3f8f5' }}>{open.messages.map(m => <div key={m.id} className={m.from === 'visitor' ? '' : 'flex justify-end'}><div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line break-words" style={m.from === 'visitor' ? { backgroundColor: '#fff', color: '#111827', border: '1px solid #dbe9e1' } : m.from === 'office' ? { backgroundColor: GREEN, color: '#fff' } : { backgroundColor: '#dcefe3', color: '#14402A' }}><span className="block text-[11px] mb-0.5">{m.from === 'visitor' ? 'Visitor' : m.from === 'office' ? m.by || 'Office' : 'Assistant'} · {when(m.at)}</span>{m.text}</div></div>)}<div ref={end} /></div>
            <form className="mt-4 space-y-2" onSubmit={e => { e.preventDefault(); act('send', async () => { await api('POST', `/assistant/inbox/${open.id}/reply`, { text }); setText(''); await read(open.id); await load(); }); }}><textarea aria-label="Your answer" rows={3} className={field} value={text} maxLength={2000} onChange={e => setText(e.target.value)} placeholder="Write your answer" /><div className="flex items-center justify-between gap-3"><span className="text-xs text-gray-600">The visitor sees it only while the page is open. If they left a phone number, call them.</span><Btn type="submit" busy={busy === 'send'} disabled={!text.trim()}><Send className="w-4 h-4" />Answer</Btn></div></form>
          </>}
        </Card>
      </div>
      <p className="text-xs text-gray-600 mt-4">Conversations are deleted by themselves after 90 days.</p>
    </div>
  );
}
