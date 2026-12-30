import { useEffect, useState } from 'react';

/**
 * Loads a list once and gives the figure to show for it: "…" while loading,
 * "—" if it could not be loaded, otherwise the real count.
 */
export function useLoadedList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let cancelled = false;
    load()
      .then(list => { if (!cancelled) { setItems(list ?? []); setState('ready'); } })
      .catch(() => { if (!cancelled) setState('failed'); });
    return () => { cancelled = true; };
    // Loaded once per visit; `load` is written inline by callers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const count = (n: number = items.length): number | string =>
    state === 'loading' ? '…' : state === 'failed' ? 'N/A' : n;

  return { items, state, count };
}
