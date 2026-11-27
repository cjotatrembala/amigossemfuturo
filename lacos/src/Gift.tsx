import { useRef, useState } from 'react';
import { fireConfetti } from './confetti';

type Phase = 'idle' | 'shake' | 'open' | 'done';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function GiftBox({ phase }: { phase: Phase }) {
  return (
    <div className={`relative mx-auto h-56 w-56 sm:h-64 sm:w-64 ${phase === 'shake' ? 'gift-shake' : ''}`} aria-hidden>
      {(phase === 'open' || phase === 'done') && (
        <div className="gift-glow absolute left-1/2 top-6 h-40 w-40 -translate-x-1/2 rounded-full bg-gold-300/80 blur-2xl" />
      )}
      {/* corpo */}
      <div className="absolute bottom-0 left-1/2 h-36 w-44 -translate-x-1/2 rounded-b-2xl bg-gradient-to-b from-wine-600 to-wine-800 shadow-xl sm:h-40 sm:w-48">
        <div className="absolute left-1/2 top-0 h-full w-7 -translate-x-1/2 bg-gradient-to-b from-gold-300 to-gold-500" />
      </div>
      {/* tampa */}
      <div className={`absolute left-1/2 top-[52px] w-52 -translate-x-1/2 sm:top-[60px] sm:w-56 ${phase === 'open' || phase === 'done' ? 'gift-lid-open' : ''}`}>
        <div className="relative h-14 rounded-2xl bg-gradient-to-b from-wine-600 to-wine-700 shadow-lg">
          <div className="absolute left-1/2 top-0 h-full w-7 -translate-x-1/2 bg-gradient-to-b from-gold-300 to-gold-500" />
          <span className="absolute -top-7 left-1/2 -translate-x-[110%] -rotate-12 text-5xl">🎀</span>
        </div>
      </div>
    </div>
  );
}

/** onReveal busca o resultado JÁ SALVO no servidor. A animação é só visual e não influencia o resultado. */
export function Reveal({ onReveal, seenBefore }: { onReveal: () => Promise<string>; seenBefore: boolean }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [friend, setFriend] = useState('');
  const [err, setErr] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);

  async function start() {
    setErr('');
    setPhase('shake');
    try {
      const [name] = await Promise.all([onReveal(), sleep(1800)]);
      setFriend(name);
      setPhase('open');
      await sleep(650);
      if (canvas.current) fireConfetti(canvas.current);
      setPhase('done');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Algo deu errado.');
      setPhase('idle');
    }
  }

  return (
    <div className="text-center">
      <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-50 h-full w-full" aria-hidden />
      <GiftBox phase={phase} />
      <div className="mt-8 min-h-[9rem]" aria-live="polite">
        {phase === 'idle' && (
          <>
            <button className="btn-gold text-lg" onClick={start}>Revelar meu amigo</button>
            {seenBefore && <p className="mt-3 text-sm text-wine-800/70">Você já revelou antes. O resultado é sempre o mesmo. 😉</p>}
          </>
        )}
        {phase === 'shake' && <p className="font-display text-2xl text-wine-700">Preparando a surpresa…</p>}
        {(phase === 'open' || phase === 'done') && (
          <div>
            <p className="font-display text-xl text-wine-800">Seu amigo oculto é...</p>
            {phase === 'done' && (
              <>
                <p className="name-in mt-2 font-display text-5xl font-bold text-wine-700 sm:text-6xl">{friend}</p>
                <p className="fade-up mt-4 text-lg text-wine-800" style={{ animationDelay: '.6s' }}>Prepare seu presente e guarde o segredo!</p>
              </>
            )}
          </div>
        )}
        {err && <p role="alert" className="mt-4 rounded-2xl bg-wine-700/10 px-4 py-3 text-wine-800">{err}</p>}
      </div>
    </div>
  );
}
