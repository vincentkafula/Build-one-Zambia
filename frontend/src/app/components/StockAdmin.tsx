import { useEffect, useState } from 'react';
import { api, Btn, Card, field, GREEN, Loading, OSWALD, RED, useAct } from './social/kit';

interface P { name: string; slug: string; price: number; stock: number | null }
/** How many of each branded product are left. */
export function StockAdmin() {
  const [list, setList] = useState<P[] | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [q, setQ] = useState('');
  const { act, busy, shown } = useAct();
  useEffect(() => { api<{ products: P[] }>('GET', '/shop/stock/admin').then(r => setList(r.products)).catch(() => setList([])); }, []);
  const save = (p: P) => act(p.slug, async () => { const v = edit[p.slug].trim(); const r = await api<{ products: P[] }>('PUT', '/shop/stock/admin', { name: p.name, stock: v === '' ? null : Number(v) }); setList(r.products); const { [p.slug]: _x, ...rest } = edit; setEdit(rest); return `${p.name} saved.`; });
  return (
    <div style={{ fontFamily: 'Open Sans, sans-serif' }}>
      <h2 className="text-2xl font-bold text-gray-900" style={OSWALD}>Stock</h2>
      <p className="text-sm text-gray-600 mt-1 mb-5">Enter how many you have. The number goes down when an order is paid. At 0 the shop shows "Sold out". Leave it empty for products you make to order.</p>
      {shown}
      <Card>
        <input aria-label="Search products" className={`${field} mb-3`} placeholder="Search products" value={q} onChange={e => setQ(e.target.value)} />
        {!list ? <Loading /> : <ul className="divide-y divide-gray-100">{list.filter(p => p.name.toLowerCase().includes(q.toLowerCase())).map(p => <li key={p.slug} className="flex flex-wrap items-center justify-between gap-3 py-2.5"><span className="text-sm text-gray-900 min-w-0">{p.name}<span className="block text-xs text-gray-600">K{p.price} · <b style={{ color: p.stock === 0 ? RED : GREEN }}>{p.stock === null ? 'Not counted' : p.stock === 0 ? 'Sold out' : `${p.stock} left`}</b></span></span><form className="flex gap-2" onSubmit={e => { e.preventDefault(); save(p); }}><input type="number" min={0} aria-label={`Stock of ${p.name}`} className={`${field} !w-24`} value={edit[p.slug] ?? (p.stock ?? '')} onChange={e => setEdit({ ...edit, [p.slug]: e.target.value })} /><Btn small type="submit" busy={busy === p.slug} disabled={edit[p.slug] === undefined}>Save</Btn></form></li>)}</ul>}
      </Card>
    </div>
  );
}
