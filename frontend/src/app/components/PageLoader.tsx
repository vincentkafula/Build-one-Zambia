interface PageLoaderProps {
  message?: string;
  variant?: 'dark' | 'light';
}

export function PageLoader({ message = 'Loading…', variant = 'light' }: PageLoaderProps) {
  const isDark = variant === 'dark';
  return (
    <div
      role="status"
      className={`min-h-screen flex flex-col items-center justify-center ${isDark ? '' : 'bg-background'}`}
      style={isDark ? { backgroundColor: '#007F3D' } : undefined}
    >
      <div className="boz-loader flex flex-col items-center gap-5">
        <div className="boz-loader-bars" aria-hidden="true"><i /><i /><i /></div>
        <div className="text-center">
          <div
            className={`mb-1 ${isDark ? 'text-white' : 'text-foreground'}`}
            style={{ fontFamily: 'Oswald, sans-serif', fontWeight: 600, letterSpacing: '0.12em' }}
          >
            BUILD ONE ZAMBIA
          </div>
          <div className={`text-sm ${isDark ? 'text-white/80' : 'text-muted-foreground'}`}>{message}</div>
        </div>
      </div>
    </div>
  );
}

export function InlineLoader({ className = '' }: { className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={`flex items-center justify-center py-16 ${className}`}>
      <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );
}
