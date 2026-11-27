import assert from 'node:assert/strict';
import { derangement, hashCode, checkCode, newCode, sign, verify } from '../api/_lib';

// 1) Derangement: nunca ponto fixo, sempre permutação
for (const n of [3, 4, 8, 8, 8, 12]) {
  for (let t = 0; t < 3000; t++) {
    const ids = Array.from({ length: n }, (_, i) => 'id' + i);
    const r = derangement(ids);
    assert.equal(new Set(r).size, n);
    assert.ok(r.every((x, i) => x !== ids[i]));
    assert.deepEqual([...r].sort(), [...ids].sort());
  }
}
// distribuição razoável (n=3 → 2 derangements possíveis, ~50% cada)
const c: Record<string, number> = {};
for (let t = 0; t < 4000; t++) { const k = derangement(['a', 'b', 'c']).join(''); c[k] = (c[k] || 0) + 1; }
assert.equal(Object.keys(c).length, 2);
assert.ok(Object.values(c).every((v) => v > 1700 && v < 2300));

// 2) Hash de código
const code = newCode();
assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
const h = hashCode(code);
assert.ok(!h.includes(code));
assert.ok(checkCode(code.toLowerCase(), h));
assert.ok(!checkCode('XXXXXX', h));

// 3) Tokens
process.env.SESSION_SECRET = 'x'.repeat(40);
const mk = (t: string) => ({ headers: { authorization: 'Bearer ' + t } }) as any;
const tok = sign({ role: 'p', id: 'abc' }, 60);
assert.equal(verify(mk(tok), 'p').id, 'abc');
assert.throws(() => verify(mk(tok), 'a'));
assert.throws(() => verify(mk(tok.slice(0, -2) + 'zz'), 'p'));
assert.throws(() => verify(mk(sign({ role: 'p', id: 'abc' }, -10)), 'p'));
console.log('OK: todos os testes passaram');
