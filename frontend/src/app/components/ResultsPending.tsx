import { WifiOff } from 'lucide-react';

/** Placeholder cards while figures load. No names or numbers, so nothing can be mistaken for a result. */
export function ResultsSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div role="status" aria-label="Loading results" className="grid grid-cols-2 xl:grid-cols-4 gap-4">
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="rounded-2xl p-5 border border-border bg-card animate-pulse">
          <div className="w-24 h-24 rounded-full bg-muted mb-3" />
          <div className="h-4 w-4/5 rounded bg-muted mb-2" />
          <div className="h-3 w-1/3 rounded bg-muted mb-4" />
          <div className="h-6 w-1/2 rounded bg-muted mb-3" />
          <div className="h-2 w-full rounded-full bg-muted" />
        </div>
      ))}
    </div>
  );
}

/** Shown when the server can't be reached, instead of a list of zeros. */
export function ResultsUnavailable() {
  return (
    <div role="alert" className="text-center py-12 px-6 rounded-xl border border-dashed border-border bg-muted/30">
      <WifiOff className="w-6 h-6 mx-auto mb-3 text-muted-foreground" />
      <p className="text-foreground font-semibold mb-1">Results could not be loaded</p>
      <p className="text-sm text-muted-foreground mb-4">Please check your internet connection and try again.</p>
      <button
        onClick={() => window.location.reload()}
        className="text-sm font-semibold px-5 py-2 rounded-full text-white"
        style={{ background: '#007F3D' }}
      >
        Try again
      </button>
    </div>
  );
}
