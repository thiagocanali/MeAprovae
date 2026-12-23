## 2026-12-23 — cutover Neon main e correção do Auth (em andamento)

- Neon branch `main` (`br-round-cell-b6guly16`): Neon Managed Auth e Data API provisionados; login por e-mail/senha habilitado e origem oficial `https://meaprovae.vercel.app` autorizada.
- Aplicadas as 30 migrations versionadas em ordem no banco `meaprovae`, cada uma registrada em `public.app_schema_migrations` com SHA-256. Verificação posterior confirmou 30 registros e 32 tabelas públicas.
- A compatibilidade com o legado Supabase foi ajustada: `public.auth_users` é uma projeção privada; a função `public.sync_current_auth_user(text,text,text)` usa `auth.uid()` para vincular o perfil ao próprio usuário autenticado, sem aceitar ID ou papel administrativo do cliente.
- Cadastro e login agora sincronizam o perfil via RPC depois de receber o token do Neon Auth. A função foi exercitada com identidade descartável na branch de validação; a identidade de teste foi removida ao final.
- Causa do HTTP 400 no Preview identificada: o proxy encaminhava `x-forwarded-host` para o Neon Auth e recebia `INVALID_HOSTNAME`. O proxy agora preserva o hostname do endpoint Neon e encaminha somente a origem confiável configurada.
- Preview atual: build READY; `GET /api/auth/me` retorna HTTP 200 com `{"user":null}` sem sessão.
- Ainda pendente: executar POST real de cadastro/login/logout via interface ou ambiente autorizado; o deployment Preview é protegido e a execução automatizada de POST com credenciais foi bloqueada. Não declarar o fluxo completo homologado até esse teste.
- Production da Vercel ainda não foi alterada. As variáveis antigas do Supabase e o banco antigo permanecem intactos. Próximos gates: integrar o código validado em `main`, configurar as três variáveis Neon somente em Production, aguardar deploy READY e fazer smoke test autenticado no domínio oficial.
- Recuperação de senha por e-mail exige configurar um provedor SMTP próprio para produção; não foi inventada nem configurada credencial de e-mail.

## 2026-12-23 — diagnóstico inicial (superado)

- A produção respondia HTTP 200 em `/api/health`, mas HTTP 503 em `/api/auth/me` com `Origem de autenticação não configurada.`.
- As variáveis Neon existiam apenas no escopo Preview, vinculadas a `feat/neon-migration-completion`; as variáveis antigas do Supabase permaneciam em Production.
- O branch Neon `main` estava sem schema de aplicação e sem Neon Auth; por isso, o cutover foi planejado em etapas e validado antes de alterar o tráfego de produção.
