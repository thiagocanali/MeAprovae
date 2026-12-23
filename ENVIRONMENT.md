# Ambientes

O runtime usa Neon Managed Better Auth e Neon Data API. Nenhuma configuração Supabase é necessária.

| Variável | Obrigatória | Exposição |
| --- | --- | --- |
| `NEON_AUTH_BASE_URL` | Sim, Auth | Apenas servidor |
| `NEON_DATA_API_URL` | Sim, APIs de dados | Apenas servidor |
| `AUTH_REDIRECT_ORIGIN` | Sim, exceto localhost em desenvolvimento | Apenas servidor |
| `DATABASE_URL` | Para migrations | Segredo, apenas servidor/CLI |
| `NODE_ENV` | Gerenciada pelo runtime | Não é segredo |

Use endpoints Auth e Data API do mesmo branch Neon. Configure cada ambiente da Vercel com seu próprio branch e adicione a origem exata à allowlist do Neon Auth. Não exponha as URLs como `NUXT_PUBLIC_*` e não copie credenciais do Neon para logs, Git ou chat.

## Aplicar migrations

As migrations estão em `database/migrations` e são executadas em ordem lexical pelo runner versionado:

```sh
pnpm db:migrate
pnpm db:migrate:apply -- --branch <branch-neon-nao-produtivo>
```

O primeiro comando só mostra pendências. O segundo requer `DATABASE_URL`, obtém lock advisory e registra checksum/aplicação em `public.app_schema_migrations`. Antes de aplicar, confirme no console Neon que a URL pertence ao branch de homologação informado. O runner bloqueia nomes `main`/`production`, mas não consegue provar o branch a partir da URL.

## Estado da migração

O runtime e as migrations foram adaptados para Neon. Typecheck, 313 testes unitários, build Vercel e suíte PostgreSQL/integração editorial descartável passaram localmente. A integração com Better Auth hospedado, entrega de e-mail e configuração Vercel ainda dependem de homologação/configuração nos ambientes do usuário. Não declarar o cutover operacional até confirmar cadastro/login/recuperação hospedados e apontar Preview para um branch Neon homologado. Não executar migrations em produção sem aprovação específica.
