# Deploy e ambientes

## Backend Neon

O runtime usa Neon Managed Better Auth para cadastro, login, sessão e recuperação de senha. As APIs de dados usam o Neon Data API/PostgREST com JWT da sessão, sempre no servidor Nuxt. O driver `pg` fica reservado ao runner de migrations. Nenhum componente Vue recebe credenciais.

Configure na Vercel, separadamente para Development, Preview e Production:

| Variável | Uso |
| --- | --- |
| `NEON_AUTH_BASE_URL` | Endpoint Better Auth do branch Neon correspondente |
| `NEON_DATA_API_URL` | URL base `/rest/v1` do Data API do mesmo branch |
| `AUTH_REDIRECT_ORIGIN` | Origem HTTPS exata do app autorizada no Neon Auth |
| `DATABASE_URL` | Connection string TLS do branch Neon; usada pelo runner de migrations, não por rotas web |

Não reutilize endpoints de um branch de validação em Production. O `.env.example` contém somente campos vazios. `DATABASE_URL` não deve ser exposta como variável pública `NUXT_PUBLIC_*`.

## Migrations

As migrations versionadas ficam em `database/migrations`. O comando de inspeção conecta e mostra pendências, sem alterar o banco:

```sh
pnpm db:migrate
```

Para aplicar, configure `DATABASE_URL` para o branch não produtivo correto e declare o nome explicitamente:

```sh
pnpm db:migrate:apply -- --branch meaprovae-neon-migration-validation
```

O runner usa advisory lock, transação e checksum por arquivo. Ele bloqueia nomes `main`/`production` e exige `--branch` em URLs Neon. Esse bloqueio é uma salvaguarda, não uma prova criptográfica da identidade do branch: confira o endpoint no console Neon antes de rodar. Nunca execute com uma URL de produção sem homologação específica. As migrations não removem nem truncam tabelas.

## Homologação e reversão

Antes de liberar tráfego, confira cadastro, login, sessão, logout, recuperação por e-mail, rotas protegidas e autorização editorial em Preview com domínio permitido pelo Neon. Testes com Auth local não provam entrega real de e-mail. Não registre tokens ou cookies.

O código pode ser revertido por commit/deploy Git. As migrations são aditivas e não têm rollback automático: reverta por uma migration corretiva revisada, sem `DROP`, `TRUNCATE` ou edição de histórico. Não aplique migrations em produção até validar schema, grants, RLS e fluxo Auth no branch de homologação.
