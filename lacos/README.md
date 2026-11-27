# Laços da Sorte 🎁

Site de amigo oculto (React + TypeScript + Vite + Tailwind + Supabase), pronto para GitHub e Vercel.

## Configurar
1. **Supabase**: crie um projeto, abra *SQL Editor* e execute `supabase/migrations/001_init.sql` (cria tabelas, RLS, travas e os 8 participantes).
2. **Variáveis** (Vercel > Settings > Environment Variables, ou `.env` local): veja `.env.example` — `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `SESSION_SECRET`.
3. **Deploy**: suba o repositório no GitHub, importe na Vercel (preset Vite) e publique.
4. **Uso**: acesse `/#/admin`, entre com `ADMIN_PASSWORD`, gere os códigos, envie um a um e clique em *Realizar sorteio oficial*.

## Desenvolvimento local
`npm install` · `npx vercel dev` (roda o site e as funções em `/api`) · `npm test` (testa sorteio, hashes e sessões).
