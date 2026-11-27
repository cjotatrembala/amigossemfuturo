export async function call<T = any>(endpoint: 'app' | 'admin', body: Record<string, unknown>, token?: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/api/' + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body)
    });
  } catch {
    throw new ApiError(0, 'Sem conexão. Verifique sua internet e tente novamente.');
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, d.error || 'Algo deu errado. Tente novamente.');
  return d as T;
}
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
