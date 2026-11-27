import { HttpError, checkCode, db, drawState, endpoint, sign, verify } from './_lib';

export default endpoint(async (req, b) => {
  const sb = db();
  switch (b.action) {
    case 'list': {
      const { data, error } = await sb.from('participants').select('id,name').order('seq');
      if (error) throw new HttpError(500, 'Erro ao carregar participantes.');
      return { participants: data, drawDone: (await drawState(sb)).draw_done };
    }
    case 'login': {
      const id = String(b.id || ''), code = String(b.code || '');
      if (!id || !code.trim()) throw new HttpError(400, 'Informe seu código de acesso.');
      const { data: p } = await sb.from('participants')
        .select('id,name,code_hash,failed_attempts,locked_until').eq('id', id).maybeSingle();
      if (!p) throw new HttpError(404, 'Participante não encontrado.');
      if (p.locked_until && new Date(p.locked_until) > new Date())
        throw new HttpError(429, 'Muitas tentativas incorretas. Aguarde alguns minutos.');
      if (!p.code_hash) throw new HttpError(403, 'Seu código ainda não foi gerado. Fale com o organizador.');
      if (!checkCode(code, p.code_hash)) {
        const f = p.failed_attempts + 1;
        await sb.from('participants').update(
          f >= 5 ? { failed_attempts: 0, locked_until: new Date(Date.now() + 5 * 60_000).toISOString() } : { failed_attempts: f }
        ).eq('id', id);
        throw new HttpError(401, 'Código incorreto.');
      }
      await sb.from('participants').update({ failed_attempts: 0, locked_until: null }).eq('id', id);
      return { token: sign({ role: 'p', id: p.id }, 7 * 86400), name: p.name };
    }
    case 'status': {
      const { id } = verify(req, 'p');
      const { data: p } = await sb.from('participants').select('name,revealed_at').eq('id', id!).maybeSingle();
      if (!p) throw new HttpError(401, 'Sessão expirada. Entre novamente.');
      return { name: p.name, revealed: !!p.revealed_at, drawDone: (await drawState(sb)).draw_done };
    }
    case 'reveal': {
      const { id } = verify(req, 'p');
      if (!(await drawState(sb)).draw_done) throw new HttpError(409, 'O sorteio ainda não foi realizado.');
      // Só lê o resultado do próprio participante (id vem do token assinado, nunca do corpo da requisição).
      const { data: r } = await sb.from('draw_results').select('receiver_id').eq('giver_id', id!).maybeSingle();
      if (!r) throw new HttpError(404, 'Resultado não encontrado.');
      const { data: f } = await sb.from('participants').select('name').eq('id', r.receiver_id).single();
      if (!f) throw new HttpError(500, 'Erro ao carregar o resultado.');
      await sb.from('participants').update({ revealed_at: new Date().toISOString() }).eq('id', id!).is('revealed_at', null);
      return { friend: f.name };
    }
    default:
      throw new HttpError(400, 'Ação inválida.');
  }
});
