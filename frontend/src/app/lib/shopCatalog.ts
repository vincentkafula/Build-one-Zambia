import { useEffect, useState } from 'react';
import { API_BASE } from './apiBase';

/** One product as the shop page renders it — branded (hard-coded) or CJ. */
export interface ShopItem {
  id: number;
  name: string;
  price: string;
  priceNum: number;
  tag: string;
  desc: string;
  img: string;
  sizes?: string[];
  colors?: { name: string; swatch: string; img?: string }[];
  /** 'cj' for products synced from CJ Dropshipping; undefined for branded BOZ items. */
  source?: 'cj';
  cjPid?: string;
  cjCategory?: string;
  images?: string[];
  /** Set these only from genuine customer reviews. Without them, no stars are shown. */
  rating?: number;
  reviewCount?: number;
}

// Module-level cache so every component (cards, detail modal, rows) shares
// one request instead of each fetching on its own.
let cache: ShopItem[] | null = null;
let inflight: Promise<ShopItem[]> | null = null;
const listeners = new Set<(p: ShopItem[]) => void>();

function loadCj(): Promise<ShopItem[]> {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = fetch(`${API_BASE}/shop/cj/products`)
    .then(r => (r.ok ? r.json() : { products: [] }))
    .then((j: { products?: ShopItem[] }) => {
      cache = Array.isArray(j.products) ? j.products : [];
      listeners.forEach(fn => fn(cache!));
      return cache;
    })
    .catch(() => {
      // CJ being down must never break the shop — branded products still show.
      cache = [];
      return cache;
    })
    .finally(() => { inflight = null; });
  return inflight;
}

/** CJ products fetched from our backend (the CJ key never reaches the browser). */
export function useCjProducts() {
  const [products, setProducts] = useState<ShopItem[]>(cache ?? []);
  const [loading, setLoading] = useState(cache === null);

  useEffect(() => {
    const fn = (p: ShopItem[]) => { setProducts(p); setLoading(false); };
    listeners.add(fn);
    loadCj().then(fn);
    return () => { listeners.delete(fn); };
  }, []);

  return { cjProducts: products, loading };
}
