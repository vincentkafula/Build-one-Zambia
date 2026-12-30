import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Loader2, Megaphone, Pencil, Bell, Plus, Search, Send, Trash2, Users, X } from 'lucide-react';
import { API_BASE } from '../lib/apiBase';

const GREEN = '#007F3D';
const RED = '#dc2626';
const OSWALD = { fontFamily: 'Oswald, sans-serif' };
const PROVINCES = ['Central', 'Copperbelt', 'Eastern', 'Luapula', 'Lusaka', 'Muchinga', 'North-Western', 'Northern', 'Southern', 'Western'];

type Kind = 'news' | 'notice';
interface Message { kind: Kind; groups: string[]; province: string; subject: string; heading: string; body: string; buttonLabel: string; buttonUrl: string; imageUrl: string }
interface Campaign extends Message {
  id: string; status: 'draft' | 'sending' | 'paused' | 'stopped' | 'sent'; createdBy: string; updatedAt: string; startedBy?: string;
  total?: number; cursor?: number; sent?: number; skipped?: number; failedCount?: number; failed?: { email: string; error: string }[];
  note?: string; scheduledAt?: string | null; finishedAt?: string;
}
interface Overview { connected: boolean; from: string; dailyLimit: number; sentToday: number; subscribers: number; waitingToConfirm: number; unsubscribed: number; groups: { id: string; label: string; count: number }[] }
interface Subscriber { email: string; name: string; status: 'subscribed' | 'pending' | 'unsubscribed'; source: string; consentAt?: string }

const EMPTY: Message = { kind: 'news', groups: ['members'], province: '', subject: '', heading: '', body: '', buttonLabel: '', buttonUrl: '', imageUrl: '' };
const pick = (m: Message): Message => ({ kind: m.kind, groups: m.groups, province: m.province, subject: m.subject, heading: m.heading, body: m.body, buttonLabel: m.buttonLabel, buttonUrl: m.buttonUrl, imageUrl: m.imageUrl });
const people = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'person' : 'people'}`;
const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/mail${path}`, {
    method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionStorage.getItem('boz_session_token') || ''}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data as T;
}

const input = 'w-full mt-1.5 px-3.5 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-900 text-sm font-normal';
const labelCls = 'block text-sm font-semibold text-gray-800';
const card = 'bg-white rounded-2xl p-5 sm:p-6 border';
const line = { borderColor: '#cfe5d8' };

function Btn({ color = GREEN, outline, busy, children, ...p }: { color?: string; outline?: boolean; busy?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...p} disabled={p.disabled || busy} className="inline-flex items-center justify-center gap-2 whitespace-nowrap px-4 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50"
      style={outline ? { border: `1.5px solid ${color}`, color, backgroundColor: '#fff' } : { backgroundColor: color, color: '#fff', border: `1.5px solid ${color}` }}>
      {busy && <Loader2 className="w-4 h-4 animate-spin" />}{children}
    </button>
  );
}

export function EmailCampaigns() {
  const [tab, setTab] = useState<'write' | 'history' | 'list'>('write');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [message, setMessage] = useState<Message>(EMPTY);
  const [id, setId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, c] = await Promise.all([api<Overview>('GET', '/overview'), api<{ campaigns: Campaign[] }>('GET', '/campaigns')]);
      setOverview(o); setCampaigns(c.campaigns);
    } catch (e) { setNotice({ ok: false, text: (e as Error).message }); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const sending = campaigns.some(c => c.status === 'sending');
  useEffect(() => { if (!sending) return; const t = setInterval(load, 5000); return () => clearInterval(t); }, [sending, load]);

  /** Runs an action and shows its result or its error. */
  const act = async (fn: () => Promise<string | void>) => {
    setNotice(null);
    try { const text = await fn(); if (text) setNotice({ ok: true, text }); await load(); return true; }
    catch (e) { setNotice({ ok: false, text: (e as Error).message }); return false; }
  };
  const open = (m: Message, draftId: string | null) => { setMessage(pick(m)); setId(draftId); setTab('write'); setNotice(null); };

  if (!overview) return notice ? <p role="alert" style={{ color: RED }}>{notice.text}</p> : <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin" style={{ color: GREEN }} /></div>;

  const stats = [['On the news list', overview.subscribers], ['Waiting to confirm', overview.waitingToConfirm], ['Unsubscribed', overview.unsubscribed], ['Sent today', `${overview.sentToday} of ${overview.dailyLimit}`]] as const;
  return (
    <div style={{ fontFamily: 'Open Sans, sans-serif' }}>
      <h2 className="text-2xl font-bold text-gray-900" style={OSWALD}>Send Emails</h2>
      <p className="text-sm text-gray-600 mt-1 mb-5">Write an email, see how it looks, send yourself a test, then send it to many people.</p>

      {!overview.connected && (
        <p className="flex gap-2 p-4 mb-5 rounded-lg text-sm" style={{ backgroundColor: '#fff7ed', color: '#7c2d12', border: '1px solid #fdba74' }}>
          <AlertTriangle className="w-5 h-5 shrink-0" />Email is not connected yet, so nothing can be sent. You can still write drafts. See Email Settings.
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {stats.map(([label, value]) => (
          <div key={label} className="bg-white rounded-xl p-4 border" style={line}>
            <p className="text-2xl font-bold" style={{ ...OSWALD, color: GREEN }}>{value}</p><p className="text-xs text-gray-600">{label}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mb-5" role="tablist">
        {([['write', 'Write'], ['history', 'Drafts and sent'], ['list', 'News list']] as const).map(([key, text]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => { setTab(key); setNotice(null); }}
            className="px-4 py-2 rounded-lg text-sm font-semibold" style={tab === key ? { backgroundColor: GREEN, color: '#fff' } : { backgroundColor: '#fff', color: GREEN, border: '1px solid #cfe5d8' }}>{text}</button>
        ))}
      </div>
      {notice && (
        <p role="status" className="flex items-start gap-2 p-3.5 mb-5 rounded-lg text-sm" style={notice.ok ? { backgroundColor: '#dcfce7', color: '#14532d' } : { backgroundColor: '#fee2e2', color: '#991b1b' }}>
          {notice.ok ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}{notice.text}
        </p>
      )}
      {tab === 'write' && <Write {...{ overview, message, setMessage, id, setId, act }} onSent={() => { setMessage(EMPTY); setId(null); setTab('history'); }} />}
      {tab === 'history' && <History {...{ campaigns, act, open }} />}
      {tab === 'list' && <NewsList {...{ overview, act }} />}
    </div>
  );
}

type Act = (fn: () => Promise<string | void>) => Promise<boolean>;

function Write({ overview, message: m, setMessage, id, setId, act, onSent }: { overview: Overview; message: Message; setMessage: (m: Message) => void; id: string | null; setId: (id: string | null) => void; act: Act; onSent: () => void }) {
  const [preview, setPreview] = useState<{ subject: string; html: string; recipients: number } | null>(null);
  const [testTo, setTestTo] = useState('');
  const [busy, setBusy] = useState('');
  const [asking, setAsking] = useState(false);
  const [later, setLater] = useState('');
  const [notNews, setNotNews] = useState(false);
  const latest = useRef(0);
  const set = (part: Partial<Message>) => setMessage({ ...m, ...part });

  useEffect(() => {
    const n = ++latest.current;
    const t = setTimeout(() => { api<typeof preview>('POST', '/preview', m).then(p => { if (n === latest.current) setPreview(p); }).catch(() => {}); }, 400);
    return () => clearTimeout(t);
  }, [m]);

  const save = async () => {
    const { campaign } = await api<{ campaign: Campaign }>(id ? 'PUT' : 'POST', id ? `/campaigns/${id}` : '/campaigns', m);
    setId(campaign.id);
    return campaign.id;
  };
  const run = async (what: string, fn: () => Promise<string | void>) => { setBusy(what); const ok = await act(fn); setBusy(''); return ok; };
  const count = preview?.recipients ?? 0;
  const ready = m.subject.trim() && m.body.trim();

  const send = async () => {
    const ok = await run('send', async () => {
      const draft = await save();
      await api('POST', `/campaigns/${draft}/send`, { expected: count, confirmNotice: notNews, scheduledAt: later ? new Date(later).toISOString() : undefined });
      return later ? `Planned for ${when(new Date(later).toISOString())}.` : 'Sending has started. You can close this page, it carries on by itself.';
    });
    setAsking(false);
    if (ok) onSent();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
      <div className="space-y-5 min-w-0">
        <div className={card} style={line}>
          <h3 className="font-bold text-lg text-gray-900 mb-3" style={OSWALD}>1. Who is it for?</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {([['news', Megaphone, 'Campaign news', 'Goes only to people who agreed to get news.'], ['notice', Bell, 'Important notice', 'A meeting or membership matter, for approved members and partners.']] as const).map(([kind, Icon, title, text]) => (
              <button key={kind} type="button" aria-pressed={m.kind === kind} onClick={() => { set({ kind }); setNotNews(false); }} className="text-left p-4 rounded-xl"
                style={{ border: `2px solid ${m.kind === kind ? GREEN : '#e5e7eb'}`, backgroundColor: m.kind === kind ? '#eef7f1' : '#fff' }}>
                <Icon className="w-5 h-5 mb-2" style={{ color: GREEN }} /><span className="block font-semibold text-gray-900 text-sm">{title}</span><span className="block text-xs text-gray-600 mt-1">{text}</span>
              </button>
            ))}
          </div>
          {m.kind === 'notice' && (
            <fieldset className="mt-4"><legend className="text-sm font-semibold text-gray-800 mb-2">Send to</legend>
              <div className="grid sm:grid-cols-2 gap-2">
                {overview.groups.map(g => (
                  <label key={g.id} className="flex items-center gap-2 text-sm text-gray-800">
                    <input type="checkbox" className="w-4 h-4" style={{ accentColor: GREEN }} checked={m.groups.includes(g.id)} onChange={e => set({ groups: e.target.checked ? [...m.groups, g.id] : m.groups.filter(x => x !== g.id) })} />
                    {g.label} ({g.count})
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label className={`${labelCls} mt-4`}>Province
            <select value={m.province} onChange={e => set({ province: e.target.value })} className={input}>
              <option value="">All of Zambia</option>{PROVINCES.map(p => <option key={p}>{p}</option>)}
            </select>
          </label>
          <p className="mt-4 flex items-center gap-2 text-sm font-semibold" style={{ color: count ? GREEN : '#9a3412' }}><Users className="w-4 h-4" />{people(count)} will receive this</p>
          {m.kind === 'news' && !overview.subscribers && <p className="text-xs text-gray-600 mt-1">Nobody has agreed to get news yet. People can sign up on the website, tick the box when they register, or you can add them under News list.</p>}
        </div>

        <div className={`${card} space-y-4`} style={line}>
          <h3 className="font-bold text-lg text-gray-900" style={OSWALD}>2. Write your email</h3>
          <label className={labelCls}>Subject<input value={m.subject} maxLength={150} onChange={e => set({ subject: e.target.value })} className={input} placeholder="What people see in their inbox" /></label>
          <label className={labelCls}>Heading (optional)<input value={m.heading} maxLength={200} onChange={e => set({ heading: e.target.value })} className={input} /></label>
          <label className={labelCls}>Message<textarea value={m.body} rows={10} maxLength={20000} onChange={e => set({ body: e.target.value })} className={input} placeholder={'Hello {name},\n\nWrite your message here.'} />
            <span className="block mt-1.5 text-xs font-normal text-gray-600">Leave an empty line between paragraphs. {'{name}'} becomes the person's first name. Start a line with "- " for a list, and put **two stars** around words to make them bold.</span>
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className={labelCls}>Button text (optional)<input value={m.buttonLabel} maxLength={60} onChange={e => set({ buttonLabel: e.target.value })} className={input} placeholder="Read more" /></label>
            <label className={labelCls}>Button link<input type="url" value={m.buttonUrl} onChange={e => set({ buttonUrl: e.target.value })} className={input} placeholder="https://" /></label>
          </div>
          <label className={labelCls}>Picture link (optional)<input type="url" value={m.imageUrl} onChange={e => set({ imageUrl: e.target.value })} className={input} placeholder="https://" /></label>
        </div>

        <div className={card} style={line}>
          <h3 className="font-bold text-lg text-gray-900 mb-3" style={OSWALD}>3. Test and send</h3>
          <label className={labelCls}>Send a test to yourself
            <span className="flex flex-col sm:flex-row gap-2 mt-1.5">
              <input type="email" value={testTo} onChange={e => setTestTo(e.target.value)} className={input.replace('mt-1.5 ', '')} placeholder="you@example.com" />
              <Btn outline busy={busy === 'test'} disabled={!testTo || !ready || !overview.connected} onClick={() => run('test', async () => { const d = await save(); await api('POST', `/campaigns/${d}/test`, { to: testTo }); return `Test sent to ${testTo}.`; })}>Send test</Btn>
            </span>
          </label>
          <div className="flex flex-wrap gap-3 mt-5">
            <Btn color={RED} disabled={!ready || !count || !overview.connected} onClick={() => setAsking(true)}><Send className="w-4 h-4" />Send to {people(count)}</Btn>
            <Btn outline busy={busy === 'save'} disabled={!m.subject.trim() && !m.body.trim()} onClick={() => run('save', async () => { await save(); return 'Draft saved.'; })}>Save draft</Btn>
            {(id || m.subject || m.body) && <Btn outline onClick={() => { setMessage(EMPTY); setId(null); }}><Plus className="w-4 h-4" />Start a new one</Btn>}
          </div>
        </div>
      </div>

      <div className={`${card} xl:sticky xl:top-4 min-w-0`} style={line}>
        <h3 className="font-bold text-lg text-gray-900" style={OSWALD}>How it will look</h3>
        <p className="text-sm text-gray-700 my-2 break-words"><strong>Subject:</strong> {preview?.subject || '(no subject yet)'}</p>
        <iframe title="Email preview" sandbox="" srcDoc={preview?.html || ''} className="w-full rounded-lg border" style={{ height: 620, ...line }} />
      </div>

      {asking && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} onKeyDown={e => { if (e.key === 'Escape') setAsking(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="send-title" className="bg-white rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start"><h3 id="send-title" className="text-xl font-bold text-gray-900" style={OSWALD}>Send to {people(count)}?</h3><button type="button" autoFocus aria-label="Close" onClick={() => setAsking(false)}><X className="w-5 h-5 text-gray-600" /></button></div>
            <p className="text-sm text-gray-700 mt-2 break-words">"{preview?.subject}". An email that has gone out cannot be taken back.</p>
            {count > overview.dailyLimit - overview.sentToday && <p className="text-sm mt-3" style={{ color: '#9a3412' }}>The daily limit is {overview.dailyLimit}, so this will go out over about {Math.ceil(count / overview.dailyLimit)} or more days.</p>}
            <label className={`${labelCls} mt-4`}>Send later (optional)<input type="datetime-local" value={later} onChange={e => setLater(e.target.value)} className={input} /></label>
            {m.kind === 'notice' && (
              <label className="flex items-start gap-2 mt-4 text-sm text-gray-800"><input type="checkbox" checked={notNews} onChange={e => setNotNews(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0" style={{ accentColor: GREEN }} />This is a notice about membership or party work. It does not ask for votes or money.</label>
            )}
            <div className="flex justify-end gap-3 mt-6"><Btn outline onClick={() => setAsking(false)}>Cancel</Btn><Btn color={RED} busy={busy === 'send'} disabled={m.kind === 'notice' && !notNews} onClick={send}>{later ? 'Plan it' : 'Send now'}</Btn></div>
          </div>
        </div>
      )}
    </div>
  );
}

const STATUS: Record<Campaign['status'], [string, string]> = { draft: ['Draft', '#4b5563'], sending: ['Sending', '#1d4ed8'], paused: ['Paused', '#c2410c'], stopped: ['Stopped', '#991b1b'], sent: ['Sent', GREEN] };

function History({ campaigns, act, open }: { campaigns: Campaign[]; act: Act; open: (m: Message, id: string | null) => void }) {
  if (!campaigns.length) return <div className={`${card} text-center text-sm text-gray-600 py-12`} style={line}>No emails yet. Your drafts and sent emails will be listed here.</div>;
  return (
    <div className="space-y-3">
      {campaigns.map(c => {
        const waiting = c.status === 'sending' && !c.cursor && c.scheduledAt && new Date(c.scheduledAt) > new Date();
        const [label, color] = waiting ? ['Planned', '#6d28d9'] : STATUS[c.status];
        const done = c.total ? Math.round(((c.cursor || 0) / c.total) * 100) : 0;
        return (
          <div key={c.id} className={card} style={line}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-bold px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: color }}>{label}</span>
                <p className="font-semibold text-gray-900 mt-2 break-words">{c.subject || '(no subject)'}</p>
                <p className="text-xs text-gray-600 mt-1">{c.kind === 'news' ? 'Campaign news' : 'Important notice'}{c.province && `, ${c.province}`} · {waiting ? `goes out ${when(c.scheduledAt)}` : when(c.finishedAt || c.updatedAt)} · {c.startedBy || c.createdBy}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.status === 'draft' && <Btn outline onClick={() => open(c, c.id)}><Pencil className="w-4 h-4" />Edit</Btn>}
                {c.status === 'draft' && <Btn outline color={RED} onClick={() => { if (window.confirm('Delete this draft?')) act(async () => { await api('DELETE', `/campaigns/${c.id}`); return 'Draft deleted.'; }); }}><Trash2 className="w-4 h-4" />Delete</Btn>}
                {c.status !== 'draft' && <Btn outline onClick={() => open(c, null)}><Copy className="w-4 h-4" />Use again</Btn>}
                {c.status === 'paused' && <Btn onClick={() => act(async () => { await api('POST', `/campaigns/${c.id}/resume`); return 'Sending again.'; })}>Continue</Btn>}
                {(c.status === 'sending' || c.status === 'paused') && <Btn color={RED} onClick={() => { if (window.confirm('Stop sending? People who already got it keep it.')) act(async () => { await api('POST', `/campaigns/${c.id}/stop`); return 'Stopped.'; }); }}>Stop</Btn>}
              </div>
            </div>
            {!!c.total && (
              <>
                <div className="h-2 rounded-full mt-4 overflow-hidden" style={{ backgroundColor: '#e5efe9' }} role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full" style={{ width: `${done}%`, backgroundColor: color }} /></div>
                <p className="text-xs text-gray-700 mt-2">{c.sent} of {c.total} sent{c.failedCount ? `, ${c.failedCount} refused` : ''}{c.skipped ? `, ${c.skipped} skipped because they unsubscribed` : ''}</p>
              </>
            )}
            {c.note && <p className="text-xs mt-1" style={{ color: '#9a3412' }}>{c.note}</p>}
            {!!c.failed?.length && <details className="text-xs text-gray-700 mt-2"><summary className="cursor-pointer">Addresses that were refused</summary><ul className="mt-1 space-y-0.5">{c.failed.map(f => <li key={f.email} className="break-words">{f.email}: {f.error}</li>)}</ul></details>}
          </div>
        );
      })}
    </div>
  );
}

const SUB: Record<Subscriber['status'], [string, string]> = { subscribed: ['On the list', GREEN], pending: ['Waiting to confirm', '#9a3412'], unsubscribed: ['Unsubscribed', '#6b7280'] };

function NewsList({ overview, act }: { overview: Overview; act: Act }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [data, setData] = useState<{ total: number; subscribers: Subscriber[] }>({ total: 0, subscribers: [] });
  const [text, setText] = useState('');
  const [how, setHow] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [limit, setLimit] = useState(String(overview.dailyLimit));

  const load = useCallback(() => api<typeof data>('GET', `/subscribers?search=${encodeURIComponent(search)}&status=${status}`).then(setData).catch(() => {}), [search, status]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  const add = () => act(async () => {
    const r = await api<{ added: number; already: number; unsubscribed: number; invalid: string[] }>('POST', '/subscribers', { text, how, agreed });
    setText(''); setAgreed(false); await load();
    return [`${people(r.added)} added.`, r.already && `${r.already} already on the list.`, r.unsubscribed && `${r.unsubscribed} left out because they unsubscribed.`, r.invalid.length && `Not an email address: ${r.invalid.slice(0, 5).join(', ')}.`].filter(Boolean).join(' ');
  });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
      <div className={`${card} min-w-0`} style={line}>
        <h3 className="font-bold text-lg text-gray-900 mb-3" style={OSWALD}>People ({data.total})</h3>
        <div className="flex flex-col sm:flex-row gap-2 mb-3">
          <span className="relative flex-1"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" /><input aria-label="Search people" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or email" className={`${input.replace('mt-1.5 ', '')} !pl-9`} /></span>
          <select aria-label="Show" value={status} onChange={e => setStatus(e.target.value)} className={`${input.replace('mt-1.5 ', '')} sm:!w-48`}><option value="">Everyone</option>{Object.entries(SUB).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        </div>
        {!data.subscribers.length && <p className="text-sm text-gray-600 py-6 text-center">Nobody here yet.</p>}
        <ul className="divide-y divide-gray-200">
          {data.subscribers.map(s => (
            <li key={s.email} className="py-3 flex items-center justify-between gap-3">
              <span className="min-w-0"><span className="block text-sm font-semibold text-gray-900 break-words">{s.name || s.email}</span>{s.name && <span className="block text-xs text-gray-600 break-all">{s.email}</span>}<span className="block text-xs text-gray-600"><b style={{ color: SUB[s.status][1] }}>{SUB[s.status][0]}</b> · {s.source}{s.consentAt && `, ${when(s.consentAt)}`}</span></span>
              {s.status !== 'unsubscribed' && <button type="button" className="text-xs font-semibold underline shrink-0" style={{ color: '#b91c1c' }} onClick={() => { if (window.confirm(`Stop sending news to ${s.email}?`)) act(async () => { await api('POST', '/subscribers/remove', { email: s.email }); await load(); return `${s.email} will not get news any more.`; }); }}>Unsubscribe</button>}
            </li>
          ))}
        </ul>
        {data.total > 200 && <p className="text-xs text-gray-600 mt-2">Showing the first 200. Use the search to find others.</p>}
      </div>
      <div className="space-y-5 min-w-0">
        <div className={`${card} space-y-4`} style={line}>
          <h3 className="font-bold text-lg text-gray-900" style={OSWALD}>Add people who agreed</h3>
          <label className={labelCls}>One person per line<textarea rows={6} value={text} onChange={e => setText(e.target.value)} className={input} placeholder={'Mary Banda, mary@example.com\njohn@example.com'} /></label>
          <label className={labelCls}>How did they agree?<input value={how} onChange={e => setHow(e.target.value)} maxLength={40} className={input} placeholder="Signed the paper form at the Lusaka rally" /></label>
          <label className="flex items-start gap-2 text-sm text-gray-800"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0" style={{ accentColor: GREEN }} />Each of these people agreed to get campaign news from Build One Zambia by email.</label>
          <Btn disabled={!text.trim() || !how.trim() || !agreed} onClick={add}><Plus className="w-4 h-4" />Add to the list</Btn>
        </div>
        <div className={card} style={line}>
          <h3 className="font-bold text-lg text-gray-900 mb-2" style={OSWALD}>Daily limit</h3>
          <p className="text-sm text-gray-700 mb-3">The free Resend plan allows 100 emails a day for the whole website, login codes and receipts included. Raise this only after you upgrade the plan.</p>
          <div className="flex gap-2"><input aria-label="Emails a day" type="number" min={1} value={limit} onChange={e => setLimit(e.target.value)} className={`${input.replace('mt-1.5 ', '')} !w-32`} /><Btn outline onClick={() => act(async () => { await api('PUT', '/settings', { dailyLimit: Number(limit) }); return 'Daily limit saved.'; })}>Save</Btn></div>
        </div>
      </div>
    </div>
  );
}
