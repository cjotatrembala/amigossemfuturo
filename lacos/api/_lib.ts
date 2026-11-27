import { createClient } from '@supabase/supabase-js';
import { randomBytes, randomInt, scryptSync, timingSafeEqual, createHmac } from 'crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const db = () => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError(500, 'Servidor não configurado.');
  return createClient(url, key, { auth: { persistSession: false } });
};

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new HttpError(500, 'Servidor não configurado.');
  return s;
};

// ---- Códigos de acesso (hash com scrypt + sal) ----
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 símbolos, sem I/O/0/1
export const newCode = () => Array.from(randomBytes(6), (b) => ALPHABET[b % 32]).join('');
const norm = (c: string) => c.trim().toUpperCase().replace(/[\s-]/g, '');
export function hashCode(code: string) {
  const salt = randomBytes(16);
  return salt.toString('hex') + ':' + scryptSync(norm(code), salt, 32).toString('hex');
}
export function checkCode(code: string, stored: string) {
  const [s, h] = stored.split(':');
  if (!s || !h) return false;
  const calc = scryptSync(norm(code), Buffer.from(s, 'hex'), 32);
  const ref = Buffer.from(h, 'hex');
  return calc.length === ref.length && timingSafeEqual(calc, ref);
}

// ---- Sessões assinadas (HMAC-SHA256) ----
const mac = (body: string) => createHmac('sha256', secret()).update(body).digest('base64url');
export function sign(payload: Record<string, unknown>, ttlSec: number) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec })).toString('base64url');
  return body + '.' + mac(body);
}
export function verify(req: VercelRequest, role: 'p' | 'a'): { id?: string } {
  const h = String(req.headers.authorization || '');
  const [body, sig] = (h.startsWith('Bearer ') ? h.slice(7) : '').split('.');
  const bad = new HttpError(401, 'Sessão expirada. Entre novamente.');
  if (!body || !sig) throw bad;
  const a = Buffer.from(sig), b = Buffer.from(mac(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw bad;
  let p: { role?: string; id?: string; exp?: number };
  try { p = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { throw bad; }
  if (p.role !== role || !p.exp || p.exp < Date.now() / 1000) throw bad;
  return { id: p.id };
}

// ---- Sorteio: embaralhamento Fisher-Yates + rejeição de pontos fixos (derangement uniforme) ----
export function derangement(ids: string[]): string[] {
  const n = ids.length;
  if (n < 2) throw new HttpError(400, 'Participantes insuficientes.');
  for (let t = 0; t < 10000; t++) {
    const p = [...ids];
    for (let i = n - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [p[i], p[j]] = [p[j], p[i]];
    }
    if (p.every((v, i) => v !== ids[i])) return p;
  }
  throw new HttpError(500, 'Não foi possível gerar um sorteio válido.');
}

// ---- Wrapper dos endpoints ----
export function endpoint(fn: (req: VercelRequest, body: Record<string, any>) => Promise<unknown>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (req.method !== 'POST') throw new HttpError(405, 'Método não permitido.');
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      res.status(200).json(await fn(req, body));
    } catch (e) {
      if (e instanceof HttpError) res.status(e.status).json({ error: e.message });
      else { console.error(e); res.status(500).json({ error: 'Erro interno. Tente novamente.' }); }
    }
  };
}

export async function drawState(sb: ReturnType<typeof db>) {
  const { data, error } = await sb.from('draw_settings').select('draw_done,drawn_at').eq('id', 1).single();
  if (error || !data) throw new HttpError(500, 'Erro ao consultar o sorteio.');
  return data as { draw_done: boolean; drawn_at: string | null };
}
