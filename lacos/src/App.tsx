import { useEffect, useState } from 'react';
import { ApiError, call } from './api';
import { Logo, Shell } from './Shell';
import { Reveal } from './Gift';
import { Admin } from './Admin';

type P = { id: string; name: string };
type Session = { token: string; name: string };
type View = 'home' | 'pick' | 'code' | 'me';
const KEY = 'lacos:sessao';

const loadSession = (): Session | null => {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
};

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => setHash(location.hash);
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return <Shell>{hash === '#/admin' ? <Admin /> : <Participant />}</Shell>;
}

function Participant() {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [view, setView] = useState<View>('home');
  const [chosen, setChosen] = useState<P | null>(null);

  const logout = () => { localStorage.removeItem(KEY); setSession(null); setView('pick'); };

  return (
    <>
      {view === 'home' && <Home onStart={() => setView(session ? 'me' : 'pick')} />}
      {view === 'pick' && <Pick onBack={() => setView('home')} onPick={(p) => { setChosen(p); setView('code'); }} />}
      {view === 'code' && chosen && (
        <Code participant={chosen} onBack={() => setView('pick')}
          onOk={(s) => { localStorage.setItem(KEY, JSON.stringify(s)); setSession(s); setView('me'); }} />
      )}
      {view === 'me' && session && <Me session={session} onLogout={logout} />}
    </>
  );
}

function Home({ onStart }: { onStart: () => void }) {
  const steps = [
    ['1', 'Escolha seu nome', 'Selecione quem você é na lista de participantes.'],
    ['2', 'Digite seu código', 'Cada pessoa tem um código secreto e individual.'],
    ['3', 'Revele seu amigo', 'Abra o presente e descubra quem você tirou. Só você vê!']
  ];
  return (
    <div className="flex flex-1 flex-col items-center text-center fade-up">
      <div className="mt-4 flex items-center gap-3"><Logo /><h1 className="font-display text-4xl font-bold text-wine-700 sm:text-5xl">Laços da Sorte</h1></div>
      <p className="mt-5 max-w-md font-display text-xl text-wine-800 sm:text-2xl">A amizade fica ainda melhor quando compartilhamos surpresas!</p>
      <div className="relative my-8 text-8xl sm:text-9xl" aria-hidden>🎁<span className="absolute -right-6 -top-2 text-4xl float">✨</span><span className="absolute -left-8 bottom-2 text-4xl float" style={{ animationDelay: '1s' }}>🎀</span></div>
      <button className="btn-primary text-lg" onClick={onStart}>Participar do sorteio</button>
      <section className="card mt-12 w-full p-6 text-left sm:p-8">
        <h2 className="font-display text-2xl text-wine-700">Como funciona</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {steps.map(([n, t, d]) => (
            <li key={n} className="rounded-2xl bg-cream-100 p-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-wine-700 font-semibold text-cream-50">{n}</span>
              <p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-wine-800/80">{d}</p>
            </li>
          ))}
        </ol>
      </section>
      <a href="#/admin" className="mt-10 text-sm text-wine-800/60 underline-offset-4 hover:underline">Área do organizador</a>
    </div>
  );
}

function Pick({ onPick, onBack }: { onPick: (p: P) => void; onBack: () => void }) {
  const [list, setList] = useState<P[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    call<{ participants: P[] }>('app', { action: 'list' }).then((d) => setList(d.participants)).catch((e) => setErr(e.message));
  }, []);
  return (
    <div className="fade-up">
      <button className="btn-ghost mb-6 !px-4 !py-2 text-sm" onClick={onBack}>← Voltar</button>
      <h1 className="text-center font-display text-4xl font-bold text-wine-700">Quem é você?</h1>
      <p className="mt-2 text-center text-wine-800/80">Toque no seu nome para continuar.</p>
      {err && <p role="alert" className="mt-6 rounded-2xl bg-wine-700/10 p-4 text-center">{err}</p>}
      {!list && !err && <p className="mt-8 text-center">Carregando…</p>}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {list?.map((p) => (
          <button key={p.id} onClick={() => onPick(p)}
            className="card group flex flex-col items-center gap-2 p-5 transition hover:-translate-y-1 hover:border-gold-500 hover:shadow-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-gold-400/60">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-wine-600 to-wine-800 font-display text-2xl text-gold-300">{p.name[0]}</span>
            <span className="text-lg font-semibold">{p.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Code({ participant, onOk, onBack }: { participant: P; onOk: (s: Session) => void; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const d = await call<Session>('app', { action: 'login', id: participant.id, code });
      onOk({ token: d.token, name: d.name });
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto w-full max-w-md fade-up">
      <button className="btn-ghost mb-6 !px-4 !py-2 text-sm" onClick={onBack}>← Trocar nome</button>
      <form onSubmit={submit} className="card p-6 text-center sm:p-8">
        <h1 className="font-display text-3xl font-bold text-wine-700">Olá, {participant.name}!</h1>
        <p className="mt-2 text-wine-800/80">Digite seu código de acesso individual.</p>
        <input className="input mt-6 text-center font-mono uppercase tracking-[.3em]" value={code} autoFocus autoComplete="off"
          autoCapitalize="characters" maxLength={12} placeholder="••••••" aria-label="Código de acesso"
          onChange={(e) => setCode(e.target.value)} />
        {err && <p role="alert" className="mt-4 rounded-2xl bg-wine-700/10 px-4 py-3 text-wine-800">{err}</p>}
        <button className="btn-primary mt-6 w-full" disabled={busy || !code.trim()}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>
  );
}

function Me({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [st, setSt] = useState<{ name: string; revealed: boolean; drawDone: boolean } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    call('app', { action: 'status' }, session.token).then(setSt).catch((e: ApiError) => {
      if (e.status === 401) onLogout(); else setErr(e.message);
    });
  }, []); // eslint-disable-line
  return (
    <div className="fade-up text-center">
      <h1 className="font-display text-3xl font-bold text-wine-700">Olá, {session.name}!</h1>
      {err && <p role="alert" className="mt-6 rounded-2xl bg-wine-700/10 p-4">{err}</p>}
      {!st && !err && <p className="mt-8">Carregando…</p>}
      {st && !st.drawDone && (
        <div className="card mx-auto mt-8 max-w-md p-8">
          <p className="text-6xl" aria-hidden>⏳</p>
          <p className="mt-4 font-display text-2xl text-wine-700">O sorteio ainda não aconteceu</p>
          <p className="mt-2 text-wine-800/80">Volte aqui assim que o organizador realizar o sorteio.</p>
        </div>
      )}
      {st?.drawDone && (
        <div className="mt-6">
          <Reveal seenBefore={st.revealed}
            onReveal={async () => (await call<{ friend: string }>('app', { action: 'reveal' }, session.token)).friend} />
        </div>
      )}
      <button className="mt-10 text-sm text-wine-800/60 underline-offset-4 hover:underline" onClick={onLogout}>Não sou {session.name} · Sair</button>
    </div>
  );
}
