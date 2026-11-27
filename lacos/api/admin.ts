import { createHash, timingSafeEqual } from 'crypto';
import { HttpError, db, derangement, drawState, endpoint, hashCode, newCode, sign, verify } from './_lib';

const sha = (s: string) => createHash('sha256').update(s).digest();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default endpoint(async (req, b) => {
  const sb = db();

  if (b.action === 'login') {
    const pw = process.env.ADMIN_PASSWORD;
    if (!pw || pw.length < 8) throw new HttpError(500, 'Servidor não configurado.');
    if (!timingSafeEqual(sha(String(b.password || '')), sha(pw))) {
      await sleep(800);
      throw new HttpError(401, 'Senha incorreta.');
    }
    return { token: sign({ role: 'a' }, 8 * 3600) };
  }

  verify(req, 'a');
  const state = await drawState(sb);
  const requireOpen = () => { if (state.draw_done) throw new HttpError(409, 'O sorteio já foi realizado. Alterações bloqueadas.'); };

  switch (b.action) {
    case 'overview': {
      const { data, error } = await sb.from('participants').select('id,name,code_hash,revealed_at').order('seq');
      if (error) throw new HttpError(500, 'Erro ao carregar participantes.');
      const participants = data!.map((p) => ({ id: p.id, name: p.name, hasCode: !!p.code_hash, revealed: !!p.revealed_at }));
      return { participants, drawDone: state.draw_done, drawnAt: state.drawn_at, revealedCount: participants.filter((p) => p.revealed).length };
    }
    case 'add': {
      requireOpen();
      const name = String(b.name || '').trim().replace(/\s+/g, ' ');
      if (name.length < 2 || name.length > 40) throw new HttpError(400, 'O nome deve ter de 2 a 40 caracteres.');
      const { error } = await sb.from('participants').insert({ name });
      if (error?.code === '23505') throw new HttpError(409, 'Já existe um participante com esse nome.');
      if (error) throw new HttpError(500, 'Não foi possível adicionar o participante.');
      return { ok: true };
    }
    case 'remove': {
      requireOpen();
      const { error } = await sb.from('participants').delete().eq('id', String(b.id || ''));
      if (error) throw new HttpError(500, 'Não foi possível remover o participante.');
      return { ok: true };
    }
    case 'code': {
      const code = newCode();
      const { error } = await sb.from('participants')
        .update({ code_hash: hashCode(code), failed_attempts: 0, locked_until: null }).eq('id', String(b.id || ''));
      if (error) throw new HttpError(500, 'Não foi possível gerar o código.');
      return { code };
    }
    case 'codes_missing': {
      const { data } = await sb.from('participants').select('id,name').is('code_hash', null).order('seq');
      const out: { id: string; name: string; code: string }[] = [];
      for (const p of data || []) {
        const code = newCode();
        const { error } = await sb.from('participants').update({ code_hash: hashCode(code) }).eq('id', p.id).is('code_hash', null);
        if (!error) out.push({ id: p.id, name: p.name, code });
      }
      return { codes: out };
    }
    case 'draw': {
      requireOpen();
      if (b.confirm !== true) throw new HttpError(400, 'Confirmação necessária.');
      const { data } = await sb.from('participants').select('id,code_hash').order('seq');
      const list = data || [];
      if (list.length < 3) throw new HttpError(400, 'São necessários pelo menos 3 participantes.');
      if (list.some((p) => !p.code_hash)) throw new HttpError(400, 'Gere o código de todos os participantes antes do sorteio.');
      const ids = list.map((p) => p.id as string);
      const receivers = derangement(ids);
      // Validação final antes de salvar
      if (new Set(receivers).size !== ids.length || receivers.some((r, i) => r === ids[i]))
        throw new HttpError(500, 'Sorteio inválido. Nada foi salvo.');
      const pairs = ids.map((giver, i) => ({ giver, receiver: receivers[i] }));
      const { error } = await sb.rpc('run_draw', { pairs });
      if (error) {
        if (error.message.includes('DRAW_DONE')) throw new HttpError(409, 'O sorteio já foi realizado.');
        throw new HttpError(500, 'Não foi possível salvar o sorteio. Nada foi salvo.');
      }
      return { ok: true }; // o mapeamento nunca sai do servidor
    }
    default:
      throw new HttpError(400, 'Ação inválida.');
  }
});
