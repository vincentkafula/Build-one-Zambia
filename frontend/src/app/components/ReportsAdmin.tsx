import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, Btn, Card, Empty, Field, field, GREEN, Loading, Notice, OSWALD, useAct } from './social/kit';

interface Report {
  from: string; to: string; days: { date: string; visits: number; sales: number; applications: number }[];
  website: { visits: number; pages: { page: string; visits: number }[] };
  sales: { orders: number; paid: number; revenue: number; products: { name: string; sold: number; revenue: number }[] };
  stock: { counted: number; soldOut: string[]; low: { name: string; stock: number }[] };
  membership: { applications: number; approved: number; pending: number; rejected: number; provinces: { province: string; applications: number }[] };
  social: { published: number; problems: number; platforms: { platform: string; posts: number; views: number | null; reach: number | null; likes: number | null; comments: number | null; shares: number | null }[] };
  assistant: { conversations: number; waiting: number; applications: number; topics: Record<string, number> };
}
const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return day(d); };
const nice = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const TOPIC: Record<string, string> = { membership: 'Joining', application: 'Application status', order: 'Orders', shop: 'Shop', events: 'Events', policies: 'Policies', contact: 'Contact details', question: 'Other questions', unanswered: 'Could not be answered', person: 'Asked for a person' };
type Table = [string, (string | number)[], (string | number)[][]];
const val = (n: number | null) => (n == null ? '' : n);
const tables = (r: Report): Table[] => [
  ['Summary', ['What', 'Number'], [['Page visits', r.website.visits], ['Orders', r.sales.orders], ['Paid orders', r.sales.paid], ['Sales (K)', r.sales.revenue], ['Membership applications', r.membership.applications], ['Approved', r.membership.approved], ['Pending', r.membership.pending], ['Not approved', r.membership.rejected], ['Posts published', r.social.published], ['Posts with a problem', r.social.problems], ['Assistant conversations', r.assistant.conversations], ['Applications through the assistant', r.assistant.applications]]],
  ['By day', ['Date', 'Page visits', 'Sales (K)', 'Applications'], r.days.map(d => [d.date, d.visits, d.sales, d.applications])],
  ['Pages', ['Page', 'Visits'], r.website.pages.map(p => [p.page, p.visits])],
  ['Products', ['Product', 'Sold', 'Sales (K)'], r.sales.products.map(p => [p.name, p.sold, p.revenue])],
  ['Provinces', ['Province', 'Applications'], r.membership.provinces.map(p => [p.province, p.applications])],
  ['Social media', ['Platform', 'Posts', 'Views', 'Reach', 'Likes', 'Comments', 'Shares'], r.social.platforms.map(p => [p.platform, p.posts, val(p.views), val(p.reach), val(p.likes), val(p.comments), val(p.shares)])],
  ['Assistant', ['Topic', 'Conversations'], Object.entries(r.assistant.topics).map(([k, v]) => [TOPIC[k] || k, v])],
];
const give = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); };
/** A cell that starts with = + - @ would run as a formula in Excel. */
const cell = (v: string | number) => (typeof v === 'number' ? String(v) : `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`);

export function ReportsAdmin() {
  const [range, setRange] = useState({ from: ago(29), to: ago(0) });
  const [r, setR] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [show, setShow] = useState<'visits' | 'sales' | 'applications'>('visits');
  const { act, busy, shown } = useAct();
  const load = useCallback(() => { setError(''); api<Report>('GET', `/reports?from=${range.from}&to=${range.to}`).then(setR).catch(e => setError(e.message)); }, [range]);
  useEffect(() => { load(); }, [load]);
  const file = `boz-report-${range.from}-to-${range.to}`;
  const csv = () => act('csv', async () => { if (r) give(new Blob(['\ufeff', tables(r).filter(t => t[2].length).map(([n, h, rows]) => [cell(n), h.map(cell).join(','), ...rows.map(x => x.map(cell).join(','))].join('\r\n')).join('\r\n\r\n')], { type: 'text/csv' }), `${file}.csv`); });
  const excel = () => act('xlsx', async () => { const X = await import('xlsx'); const b = X.utils.book_new(); for (const [n, h, rows] of tables(r!)) X.utils.book_append_sheet(b, X.utils.aoa_to_sheet([h, ...rows]), n); X.writeFile(b, `${file}.xlsx`); });
  const pdf = () => act('pdf', async () => { const [{ jsPDF }, { default: auto }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]); const d = new jsPDF(); d.setFontSize(18); d.setTextColor(0, 127, 61); d.text('Build One Zambia: report', 14, 18); d.setFontSize(10); d.setTextColor(60); d.text(`${range.from} to ${range.to}`, 14, 25); let y = 32; for (const [n, h, rows] of tables(r!)) { if (!rows.length) continue; auto(d, { startY: y, head: [[{ content: n, colSpan: h.length, styles: { fillColor: [0, 127, 61] } }], h.map(String)], body: rows.map(x => x.map(String)), headStyles: { fillColor: [60, 90, 72] }, styles: { fontSize: 9 } }); y = (d as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8; } d.save(`${file}.pdf`); });
  const label = { visits: 'Page visits', sales: 'Sales (K)', applications: 'Applications' };
  const table = (t: Table) => (!t[2].length ? <Empty>Nothing in these dates.</Empty> : <div className="overflow-x-auto"><table className="w-full text-sm text-gray-900"><thead><tr>{t[1].map((h, i) => <th key={i} className={`py-2 pr-3 font-semibold text-gray-700 ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead><tbody>{t[2].map((x, i) => <tr key={i} className="border-t border-gray-100">{x.map((c, j) => <td key={j} className={`py-2 pr-3 ${j ? 'text-right tabular-nums' : 'break-words capitalize-first'}`}>{c === '' ? 'n/a' : typeof c === 'number' ? c.toLocaleString() : c}</td>)}</tr>)}</tbody></table></div>);
  return (
    <div style={{ fontFamily: 'Open Sans, sans-serif' }}>
      <h2 className="text-2xl font-bold text-gray-900" style={OSWALD}>Reports</h2>
      <p className="text-sm text-gray-600 mt-1 mb-5">Totals only. No report says who a person is or what they think. Page visits are counted from the day this was switched on.</p>
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}{shown}
      <div className="flex flex-wrap items-end gap-3 mb-5">
        <Field label="From"><input type="date" className={field} value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} /></Field>
        <Field label="To"><input type="date" className={field} value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} /></Field>
        <div className="flex gap-2">{[[7, '7 days'], [30, '30 days'], [365, '1 year']].map(([n, l]) => <Btn key={n} outline small onClick={() => setRange({ from: ago(Number(n) - 1), to: ago(0) })}>{l}</Btn>)}</div>
        <div className="flex gap-2 ml-auto"><Btn small disabled={!r} busy={busy === 'xlsx'} onClick={excel}><Download className="w-4 h-4" />Excel</Btn><Btn small disabled={!r} onClick={csv}>CSV</Btn><Btn small disabled={!r} busy={busy === 'pdf'} onClick={pdf}>PDF</Btn></div>
      </div>
      {!r ? !error && <Loading /> : <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{([['Page visits', r.website.visits.toLocaleString()], ['Sales', `K${r.sales.revenue.toLocaleString()}`], ['Membership applications', r.membership.applications.toLocaleString()], ['Assistant conversations', r.assistant.conversations.toLocaleString()]] as const).map(([l, v]) => <div key={l} className="bg-white rounded-xl p-4 border" style={{ borderColor: '#cfe5d8' }}><p className="text-2xl font-bold" style={{ ...OSWALD, color: GREEN }}>{v}</p><p className="text-xs text-gray-700">{l}</p></div>)}</div>
        <Card title={`${label[show]} by day`} action={<select aria-label="Show in the chart" className={`${field} !w-auto`} value={show} onChange={e => setShow(e.target.value as typeof show)}>{Object.entries(label).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}>
          <div style={{ height: 260 }}><ResponsiveContainer><BarChart data={r.days} margin={{ left: -10, right: 8 }}><CartesianGrid vertical={false} stroke="#e5efe9" /><XAxis dataKey="date" tickFormatter={nice} tick={{ fontSize: 12, fill: '#4b5563' }} tickLine={false} axisLine={{ stroke: '#cfe5d8' }} minTickGap={24} /><YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4b5563' }} tickLine={false} axisLine={false} /><Tooltip labelFormatter={v => nice(String(v))} formatter={(v: number) => [v.toLocaleString(), label[show]]} cursor={{ fill: '#eef7f1' }} /><Bar dataKey={show} fill={GREEN} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
        </Card>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card title="Membership">{table(['', ['Applications', 'Number'], [['Approved', r.membership.approved], ['Pending', r.membership.pending], ['Not approved', r.membership.rejected]]])}<div className="mt-4">{table(tables(r)[4])}</div></Card>
          <Card title="Shop">{table(tables(r)[3])}<p className="text-sm text-gray-700 mt-3">{r.stock.counted ? `${r.stock.soldOut.length} sold out${r.stock.low.length ? `. Low: ${r.stock.low.map(l => `${l.name} (${l.stock})`).join(', ')}` : ''}.` : 'No stock numbers entered yet. Add them under Stock.'}</p></Card>
          <Card title="Social media">{table(tables(r)[5])}<p className="text-xs text-gray-600 mt-3">Numbers come from the platforms every six hours. "n/a" means the platform gives none.</p></Card>
          <Card title="Website assistant">{table(tables(r)[6])}</Card>
          <Card title="Most visited pages" className="lg:col-span-2">{table(tables(r)[2])}</Card>
        </div>
      </div>}
    </div>
  );
}
