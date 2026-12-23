## 2026-12-23 — diagnóstico hospedado de cadastro e login

- Produção foi consultada somente por GET: `/api/health` retorna 200; `/api/auth/me` retorna 503 com `Origem de autenticação não configurada.`.
- Confirmado no Vercel: `NEON_AUTH_BASE_URL`, `NEON_DATA_API_URL` e `AUTH_REDIRECT_ORIGIN` existem apenas como variáveis Preview vinculadas a `feat/neon-migration-completion`; nenhuma está configurada para Production. As variáveis antigas do Supabase permanecem em Production.
- Confirmado no Neon: o branch de validação `meaprovae-neon-migration-validation` possui schema da aplicação, Neon Auth ativo e Data API ativo. O branch Neon `main` não possui schema da aplicação e não tem Neon Auth. Não apontar tráfego de produção para o branch de validação nem habilitar cutover com o branch principal vazio.
- Próximo gate: gerar Preview para a branch já configurada, testar signup/signin/session/logout com conta descartável e verificar cookies/rotas protegidas. Manter Production e banco Neon main intocados até concluir homologação e planejar a instalação do schema em branch produtivo.
- Nenhuma conta foi criada, nenhuma migration remota foi aplicada e nenhuma variável Production foi alterada neste diagnóstico.

