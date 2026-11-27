import type { ReactNode } from 'react';

const sparks = [
  ['6%', '12%', '✦', '0s'], ['90%', '8%', '🎁', '1s'], ['14%', '70%', '✨', '2s'], ['84%', '62%', '✦', '.5s'],
  ['48%', '4%', '✨', '3s'], ['72%', '88%', '🎀', '1.5s'], ['30%', '92%', '✦', '2.5s'], ['94%', '34%', '✨', '3.5s']
];

export function Logo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#8b1020" />
      <rect x="14" y="27" width="36" height="23" rx="3" fill="#fff8ec" />
      <rect x="10" y="20" width="44" height="9" rx="3" fill="#dcb65f" />
      <rect x="29" y="20" width="6" height="30" fill="#c9a24b" />
      <path d="M32 20c-8-9-16-3-9 1 3 1 6 0 9-1zm0 0c8-9 16-3 9 1-3 1-6 0-9-1z" fill="none" stroke="#dcb65f" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_top,#fff3d6,transparent_60%),radial-gradient(ellipse_at_bottom,#f6d9d6,transparent_55%)]">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {sparks.map(([l, t, c, d], i) => (
          <span key={i} className="float absolute text-xl text-gold-500 select-none" style={{ left: l, top: t, animationDelay: d }}>{c}</span>
        ))}
      </div>
      <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 py-8 sm:py-12">{children}</main>
    </div>
  );
}
