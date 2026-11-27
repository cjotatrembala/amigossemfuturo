import { useCallback, useEffect, useState } from 'react';
import { ApiError, call } from './api';

type Row = { id: string; name: string; hasCode: boolean; revealed: boolean };
type Overview = { participants: Row[]; drawDone: boolean; drawnAt: string | null; revealedCount: number };
const TK = 'lacos:admin';

export function Admin() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TK) || '');
  const out = () => { sessionStorage.removeItem(TK); setToken(''); };
  return token
    ? <Panel token={token} onLogout={out} />
    : <Login onOk={(t) => { sessionStorage.setItem(TK, t); setToken(t); }} />;
}

function Login({ onOk }: { onOk: (t: string) => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try { onOk((await call<{ token: string }>('admin', { action: 'login', password: pw })).token); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto w-full max-w-md fade-up">
      <a href="#" className="btn-ghost mb-6 !px-4 !py-2 text-sm" onClick={() => (location.hash = '')}>← Início</a>
      <form onSubmit={submit} className="card p-6 text-center sm:p-8">
        <h1 className="font-display text-3xl font-bold text-wine-700">Área do organizador</h1>
        <p className="mt-2 text-wine-800/80">Acesso restrito.</p>
        <input type="password" className="input mt-6" placeholder="Senha" aria-label="Senha do organizador" autoFocus
          value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        {err && <p role="alert" className="mt-4 rounded-2xl bg-wine-700/10 px-4 py-3">{err}</p>}
        <button className="btn-primary mt-6 w-full" disabled={busy || !pw}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>
  );
}

function Panel({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [ov, setOv] = useState<Overview | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const act = useCallback(async <T,>(body: Record<string, unknown>): Promise<T | null> => {
    setMsg(null); setBusy(true);
    try { return await call<T>('admin', body, token); }
    catch (e) {
      if ((e as ApiError).status === 401) onLogout();
      else setMsg({ ok: false, text: (e as Error).message });
      return null;
    } finally { setBusy(false); }
  }, [token, onLogout]);

  const refresh = useCallback(async () => { const d = await act<Overview>({ action: 'overview' }); if (d) setOv(d); }, [act]);
  useEffect(() => { refresh(); }, [refresh]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act({ action: 'add', name })) { setName(''); setMsg({ ok: true, text: 'Participante adicionado.' }); refresh(); }
  };
  const remove = async (r: Row) => {
    if (!window.confirm(`Remover ${r.name}?`)) return;
    if (await act({ action: 'remove', id: r.id })) { refresh(); }
  };
  const gen = async (r: Row) => {
    if (r.hasCode && !window.confirm(`${r.name} já tem um código. Gerar um novo invalida o anterior. Continuar?`)) return;
    const d = await act<{ code: string }>({ action: 'code', id: r.id });
    if (d) { setCodes((c) => ({ ...c, [r.id]: d.code })); refresh(); }
  };
  const genMissing = async () => {
    const d = await act<{ codes: { id: string; code: string }[] }>({ action: 'codes_missing' });
    if (d) { setCodes((c) => Object.fromEntries([...Object.entries(c), ...d.codes.map((x) => [x.id, x.code])])); refresh(); }
  };
  const draw = async () => {
    if (await act({ action: 'draw', confirm: true })) { setConfirm(false); setMsg({ ok: true, text: 'Sorteio realizado com sucesso! Os participantes já podem revelar seus amigos.' }); refresh(); }
    else setConfirm(false);
  };
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => setMsg({ ok: true, text: 'Código copiado.' }));

  if (!ov) return <p className="mt-10 text-center">{msg?.text || 'Carregando…'}</p>;
  const missing = ov.participants.filter((p) => !p.hasCode).length;
  const canDraw = !ov.drawDone && ov.participants.length >= 3 && missing === 0;

  return (
    <div className="fade-up space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold text-wine-700">Painel do organizador</h1>
        <button className="btn-ghost !px-4 !py-2 text-sm" onClick={onLogout}>Sair</button>
      </div>

      {msg && <p role="alert" className={`rounded-2xl px-4 py-3 ${msg.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-wine-700/10 text-wine-800'}`}>{msg.text}</p>}

      <section className="card p-5">
        <h2 className="font-display text-xl text-wine-700">Situação do sorteio</h2>
        {ov.drawDone ? (
          <p className="mt-2">✅ Sorteio concluído{ov.drawnAt && ` em ${new Date(ov.drawnAt).toLocaleString('pt-BR')}`}. <strong>{ov.revealedCount}</strong> de {ov.participants.length} já revelaram o resultado.</p>
        ) : (
          <p className="mt-2">⏳ Ainda não realizado. {ov.participants.length} participantes, {missing} sem código.</p>
        )}
        {!ov.drawDone && !confirm && <button className="btn-primary mt-4" disabled={!canDraw || busy} onClick={() => setConfirm(true)}>Realizar sorteio oficial</button>}
        {!ov.drawDone && !canDraw && <p className="mt-2 text-sm text-wine-800/70">{ov.participants.length < 3 ? 'São necessários ao menos 3 participantes.' : 'Gere o código de todos antes de sortear.'}</p>}
        {confirm && (
          <div className="mt-4 rounded-2xl border border-gold-500 bg-gold-300/20 p-4">
            <p className="font-semibold">Tem certeza? O sorteio é definitivo: não poderá ser refeito nem os participantes alterados.</p>
            <div className="mt-3 flex gap-3">
              <button className="btn-primary" disabled={busy} onClick={draw}>{busy ? 'Sorteando…' : 'Sim, sortear agora'}</button>
              <button className="btn-ghost" onClick={() => setConfirm(false)}>Cancelar</button>
            </div>
          </div>
        )}
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl text-wine-700">Participantes</h2>
          {missing > 0 && <button className="btn-gold !py-2 text-sm" disabled={busy} onClick={genMissing}>Gerar códigos pendentes ({missing})</button>}
        </div>
        <p className="mt-1 text-sm text-wine-800/70">Cada código só aparece uma vez, no momento em que é gerado. Anote e envie a cada pessoa.</p>
        <ul className="mt-4 divide-y divide-wine-700/10">
          {ov.participants.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-[8rem] flex-1">
                <p className="font-semibold">{p.name}</p>
                <p className="text-xs text-wine-800/70">
                  {p.hasCode ? '🔑 Código gerado' : '⚠️ Sem código'}{ov.drawDone && (p.revealed ? ' · 🎁 Já revelou' : ' · ⌛ Ainda não revelou')}
                </p>
                {codes[p.id] && (
                  <p className="mt-1 flex items-center gap-2">
                    <code className="rounded-lg bg-gold-300/30 px-2 py-1 font-mono text-lg tracking-widest">{codes[p.id]}</code>
                    <button className="text-sm underline" onClick={() => copy(codes[p.id])}>Copiar</button>
                  </p>
                )}
              </div>
              <button className="btn-ghost !px-4 !py-2 text-sm" disabled={busy} onClick={() => gen(p)}>{p.hasCode ? 'Novo código' : 'Gerar código'}</button>
              {!ov.drawDone && <button className="btn-ghost !px-4 !py-2 text-sm text-wine-700" disabled={busy} onClick={() => remove(p)}>Remover</button>}
            </li>
          ))}
        </ul>
        {!ov.drawDone ? (
          <form onSubmit={add} className="mt-4 flex gap-2">
            <input className="input !py-2" placeholder="Nome do novo participante" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-label="Nome do novo participante" />
            <button className="btn-primary !px-5 !py-2" disabled={busy || name.trim().length < 2}>Adicionar</button>
          </form>
        ) : <p className="mt-4 text-sm text-wine-800/70">🔒 Lista de participantes bloqueada após o sorteio.</p>}
      </section>
      <a href="#" className="block text-center text-sm underline" onClick={() => (location.hash = '')}>← Voltar ao início</a>
    </div>
  );
}
