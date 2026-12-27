# Me Aprovaê

> Um ecossistema de aprendizagem, organização e evolução para quem se prepara para concursos públicos no Brasil.

O **Me Aprovaê** é uma plataforma EdTech que reúne organização de editais, trilhas de estudo, banco de questões, simulados, revisão inteligente, acompanhamento de desempenho e gamificação em uma experiência integrada.

## Objetivo

Ajudar cada estudante a entender **o que estudar, o que revisar, onde está errando e como está evoluindo** até estar preparado para sua prova.

## Princípios do produto

- Aprendizagem real acima de métricas de vaidade.
- Progresso transparente, mensurável e persistente.
- Experiência acessível, responsiva e consistente.
- Gamificação que recompensa consistência e domínio, não cliques.
- Conteúdo com origem, qualidade e direitos de uso verificáveis.
- Privacidade, segurança e conformidade com a LGPD desde a concepção.
- Nenhuma funcionalidade deve ser apresentada como operacional se ainda for demonstrativa ou estiver pendente.

## Aplicação

A aplicação usa **Nuxt 4 + Vue 3 + TypeScript**. Backend: Neon PostgreSQL, Neon Managed Better Auth e Neon Data API/PostgREST acessados no servidor. O código inclui catálogo e motor de questões, progresso, favoritos, revisão e área administrativa. A migration `0016` fornece o campo de dificuldade revisada; isso não significa que questões tenham sido revisadas editorialmente.

- Site: https://meaprovae.vercel.app
- Repositório: https://github.com/thiagocanali/MeAprovae
- Guia de deploy: [DEPLOYMENT.md](docs/DEPLOYMENT.md)

## Para quem está avaliando o projeto

- [Registrar uma tentativa](server/api/study/attempts.post.ts): identidade validada no servidor, UUIDs e chave de idempotência.
- [Acesso editorial](server/utils/admin.ts): papel consultado no banco, separado da autenticação.
- [Testes unitários](tests/unit/) e [CI](.github/workflows/ci.yml): regras de estudo e verificação SQL em PostgreSQL descartável.

A [apresentação pública](https://meaprovae.vercel.app) está disponível. As PRs [#66](https://github.com/thiagocanali/MeAprovae/pull/66) (proteções de Auth/SSR) e [#71](https://github.com/thiagocanali/MeAprovae/pull/71) (catálogo editorial) foram integradas à `main`; não são mais propostas em revisão. A homologação completa de todos os fluxos hospedados continua distinta da aprovação de CI e exige evidência de uso real.

## Executar localmente

Requer Node.js 22.12+ e pnpm 9.15.9, conforme `package.json` e lockfile.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
pnpm dev
```

No PowerShell, `Copy-Item .env.example .env` também pode ser usado. Configure `NEON_AUTH_BASE_URL`, `NEON_DATA_API_URL` e `AUTH_REDIRECT_ORIGIN` para o branch Neon autorizado; `DATABASE_URL` é usada pelo runner de migrations. Consulte [DEPLOYMENT.md](docs/DEPLOYMENT.md) antes de configurar Vercel ou aplicar migrations.

```sh
pnpm typecheck
pnpm test
pnpm build
```

Os testes unitários não substituem testes SQL nem homologação com Auth hospedado. A CI possui um job separado para migrations e isolamento editorial com PostgreSQL 17 descartável. Não use dados ou banco de produção nos testes.

## Documentação

| Documento | Finalidade |
|---|---|
| [Visão do produto](docs/PRODUCT_VISION.md) | Problema, público, proposta de valor e princípios |
| [Requisitos](docs/PRODUCT_REQUIREMENTS.md) | Escopo funcional e não funcional |
| [MVP](docs/MVP.md) | Primeira versão utilizável e critérios de aceite |
| [Roadmap](docs/ROADMAP.md) | Evolução planejada por etapas |
| [Arquitetura](docs/ARCHITECTURE.md) | Diretrizes e decisões técnicas |
| [Modelo de dados](docs/DATA_MODEL.md) | Entidades e relacionamentos conceituais |
| [Plano de implementação](docs/IMPLEMENTATION_PLAN.md) | Ordem sugerida de construção do MVP |
| [Deploy](docs/DEPLOYMENT.md) | Neon, migrations, ambientes e variáveis |
| [UX/UI](docs/UX_UI.md) | Navegação, experiência e identidade |
| [Aprendizagem](docs/LEARNING_EXPERIENCE.md) | Princípios pedagógicos e revisão |
| [Gamificação](docs/GAMIFICATION.md) | XP, níveis, conquistas e rankings |
| [Conteúdo e questões](docs/CONTENT_GOVERNANCE.md) | Curadoria, procedência e qualidade |
| [Auditoria editorial (07/11/2026)](docs/CONTENT_AUDIT_2026-11-07.md) | Diagnóstico estrutural corrigido do banco publicado |
| [Revisão inicial das 60 questões](docs/CONTENT_REVIEW_2026-11-07.md) | Triagem item a item, problemas prioritários e fontes de referência |
| [Tutor IA](docs/AI_TUTOR.md) | Escopo, limites e segurança da IA |
| [Segurança e LGPD](docs/SECURITY_AND_PRIVACY.md) | Proteção de dados e controles |
| [Monetização](docs/MONETIZATION.md) | Planos e preparação para assinaturas |
| [Contribuição](CONTRIBUTING.md) | Padrões de trabalho e colaboração |
| [Decisões técnicas](docs/decisions/README.md) | Registro de decisões arquiteturais |

## Status atual

**Fase:** backend principal em Neon PostgreSQL, Neon Managed Better Auth e Neon Data API. O cutover de produção foi realizado em 23/12/2026, com 30 migrations versionadas registradas por checksum e 32 tabelas públicas verificadas. O código de autenticação foi atualizado nas PRs #85 e #86 para obter o JWT de sessão pelo endpoint Managed Auth `/token`, validar seu subject e manter fallback compatível com `/get-session` somente quando a rota de token não estiver disponível (404/405). A PR #86 está integrada e publicada em produção.

O deploy de produção do commit `07c8e3c` está READY e a CI pós-merge correspondente passou nos jobs `database`, `validate` e `catalog-integration`. Isso comprova build/testes e publicação do código, mas **não comprova que todas as jornadas hospedadas de cadastro/login/logout foram homologadas com uma conta real**. O login da conta antiga ainda requer confirmação manual do usuário; não registrar credenciais em issues, logs ou conversas. A recuperação de senha por e-mail também depende de provedor SMTP próprio configurado para produção.

O código de catálogo editorial da PR #71 e as proteções de Auth/SSR da PR #66 foram integrados. O acervo documentado permanece com **60 questões publicadas e 200 rascunhos (260 no total)**; rascunhos não são conteúdo disponível a estudantes. As 100 questões autorais do lote de Matemática e os modelos temáticos continuam dependendo de revisão humana, direitos/procedência e critérios editoriais antes de publicação. O [importador](docs/CONTENT_IMPORT.md) recebe conteúdo como rascunho e não publica automaticamente.

Os simulados em modo estudo têm sessão persistida, retomada sem renovar o prazo, histórico e resultado privado. Veja [simulados persistidos](docs/EXAM_SESSIONS.md) e [evidências da entrega](docs/EXAM_SESSION_DELIVERY_2026-11-11.md). O [painel de desempenho](docs/PERFORMANCE_OVERVIEW.md) oferece 7/30/90 dias, fusos São Paulo/UTC e agregações de tentativas. A [comparação voluntária de prática](docs/STUDY_COMPARISON.md) usa amostra agregada mínima e não expõe dados individuais de terceiros.

Consulte [PROGRESS.md](PROGRESS.md) para o registro atual e os limites de validação. A documentação de deploy está em [DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Princípio sobre dados demonstrativos

Dados fictícios devem ser identificados como demonstração. Questões criadas para exemplo nunca devem ser atribuídas a bancas ou concursos reais. Integrações indisponíveis devem ser sinalizadas como pendentes.

## Plano mestre e evidências atuais

A [auditoria de retomada de 26/11](docs/MASTER_PLAN_AUDIT_2026-11-26.md) confere GitHub, configuração sem descriptografar segredos, contagens reais e dependências. Auth (#66) e schema do catálogo (#71) permanecem **em draft**, mesmo com CI verde; não são funcionalidades liberadas. A interface das 22 páginas já está [padronizada](docs/UNIFIED_INTERFACE.md). Os gates de homologação e o ponto de retomada estão no diagnóstico.

## Próximos passos

1. Corrigir os itens prioritários da triagem por fluxo editorial versionado, sem sobrescrever questões que já tenham tentativas.
2. Completar referências verificáveis para os 32 registros sem URL e validar as 28 URLs existentes.
3. Revisar direitos de uso, autoria, explicações e dificuldade item a item.
4. Expandir o banco em lotes revisados, sem copiar questões protegidas.
5. Completar validação ponta a ponta autenticada de cadastro, estudo, tentativas e indicadores.
6. Manter CI, migrations, RLS e deployments sincronizados antes de cada publicação.

---

Projeto em construção.
