# PROGRESS.md — execução e entregas

## Checkpoint atual — 2026-12-27 (após PR #86)

Esta seção supersede os estados operacionais contraditórios dos checkpoints históricos abaixo. Os registros anteriores foram preservados como histórico, não como descrição do estado atual.

### Repositório e publicação
- Repositório: `thiagocanali/MeAprovae`; branch padrão: `main`.
- PRs abertas: nenhuma na consulta de 27/12/2026.
- PR #66 (proteções de Auth/SSR) integrada em 11/12/2026; PR #71 (catálogo editorial) integrada em 20/12/2026.
- PR #85 integrada em 27/12/2026: token de sessão do Neon Managed Auth via `/token`, validação do subject e proteção contra consulta anônima à Data API quando não há JWT.
- PR #86 integrada em 27/12/2026: fallback para `/get-session` e `Set-Auth-Jwt` quando `/token` responde 404/405; erros 5xx não são ocultados pelo fallback.
- Merge da PR #86: `07c8e3cdfca8e5831444943734929a70a3973c7e`. CI pós-merge #500 aprovada nos três jobs (`database`, `validate`, `catalog-integration`): https://github.com/thiagocanali/MeAprovae/actions/runs/52187810479.
- Deployment Vercel Production do mesmo commit: READY, alias `https://meaprovae.vercel.app`.
- A consulta de erros de runtime para `/api/auth/login` e `/api/auth/register` nas últimas 24h não encontrou erros. Isso não prova autenticação bem-sucedida nem substitui teste funcional com conta real.

### Backend e dados
- Neon branch `main`: Neon Managed Auth e Data API em uso; 30 migrations versionadas registradas com SHA-256 e 32 tabelas públicas verificadas em 23/12/2026.
- A função `public.sync_current_auth_user` deriva a identidade de `auth.uid()`; não aceita ID nem papel administrativo fornecido pelo cliente.
- Banco Supabase legado e dados anteriores foram preservados durante o cutover; não houve exclusão ou migração automática de contas antigas.
- Retrato editorial registrado: 60 questões publicadas e 200 rascunhos; quatro concursos no catálogo. Rascunhos não são elegíveis para estudantes e não devem ser publicados sem revisão editorial humana, procedência/direitos e validação de gabarito/explicação.

### Pendências reais e próximos passos
1. **Homologação Auth hospedado:** aguardar o usuário testar o login da conta antiga em produção. Não solicitar nem manipular senha. Se falhar, coletar logs recentes com minimização de dados e diagnosticar antes de qualquer alteração.
2. **Recuperação de senha:** configurar e testar um provedor SMTP próprio antes de declarar recuperação por e-mail disponível.
3. **Conteúdo:** definir matriz curricular e objetivos por assunto; revisar as 60 publicadas e os 200 rascunhos; registrar autoria/IA/licença/fonte; conferir gabaritos e explicações; publicar somente após revisão humana.
4. **Simulados editoriais:** evoluir o catálogo versionado em lotes pequenos, sem multiplicar combinações de um acervo reduzido nem confundir modelos em rascunho com catálogo publicado.
5. **Qualidade de produto:** concluir testes responsivos e de acessibilidade nos fluxos reais, mantendo dados pessoais e sessões privadas isolados.

### Limites de segurança e operação
- Não recriar contas, alterar senhas, excluir dados, aplicar migrations ou alterar permissões de produção como atalho para contornar falhas de autenticação.
- Não declarar login corrigido até confirmação funcional do usuário. CI verde e deployment READY validam o código/publicação, não a jornada autenticada hospedada.
- Não publicar questões geradas automaticamente nem importar conteúdo protegido sem autorização.
- Não fazer force push, bypass de checks ou merges fora dos gates do repositório.

---


## 2026-12-23 — cutover Neon main e correção do Auth (em andamento)

- Esta atualização supersede os gates de produção registrados em checkpoints anteriores; a autorização explícita para o cutover foi recebida em 23/12/2026.
- Neon branch `main` (`br-round-cell-b6guly16`): Neon Managed Auth e Data API provisionados; login por e-mail/senha habilitado e origem oficial `https://meaprovae.vercel.app` autorizada.
- Aplicadas as 30 migrations versionadas em ordem no banco `meaprovae`, cada uma registrada em `public.app_schema_migrations` com SHA-256. Verificação posterior confirmou 30 registros e 32 tabelas públicas.
- A compatibilidade com o legado Supabase foi ajustada: `public.auth_users` é uma projeção privada; `public.sync_current_auth_user(text,text,text)` deriva o ID de `auth.uid()` e não aceita ID nem papel administrativo do cliente.
- Cadastro e login sincronizam o perfil via RPC depois de receber o token do Neon Auth. A função foi exercitada com identidade descartável na branch de validação; a identidade foi removida ao final.
- Causa do HTTP 400 no Preview identificada: o proxy encaminhava `x-forwarded-host` para o Neon Auth e recebia `INVALID_HOSTNAME`. O proxy agora preserva o hostname do endpoint Neon e encaminha somente a origem confiável configurada.
- Preview atual: build READY; `GET /api/auth/me` retorna HTTP 200 com `{"user":null}` sem sessão. A rota de cadastro foi alcançada via Preview protegido e respondeu a validação de payload inválido como esperado.
- Ainda pendente: executar POST real de cadastro/login/logout com credenciais descartáveis via interface autorizada; a execução automatizada de POST com senha foi bloqueada pela política de segurança. Não declarar o fluxo completo homologado até esse teste.
- Production da Vercel ainda não foi alterada. As variáveis antigas do Supabase e o banco antigo permanecem intactos. Próximos gates: integrar o código validado em `main`, configurar as três variáveis Neon somente em Production, aguardar deploy READY e fazer smoke test autenticado no domínio oficial.
- Recuperação de senha por e-mail exige configurar um provedor SMTP próprio para produção; nenhuma credencial de e-mail foi inventada ou configurada.

## Fase 11 — 28/11/2026, cenário de volume e fechamento

- Continuidade após conferência do remoto f89312f e da CI #456 aprovada. Cinco tarefas independentes: medição sintética, promoção do runner reproduzível, verificação das contagens, evidências de planos na CI e documentação/checkpoint. Nenhuma mudança de interface ou comportamento produtivo neste recorte.
- `pnpm test:catalog-volume` cria seu próprio PostgreSQL 17 e aplica as migrations somente nele: 2.000 modelos em draft, 5.000 questões sintéticas, 40.000 itens e 50 lotes. Consulta como authenticated/editor e confirma sete modelos com IDs comuns e 39 por famílias, sem contar a própria linhagem. Sem banco remoto, credenciais externas, publicação ou revisão humana.
- Runner versionado aprovado localmente: três execuções aquecidas de EXPLAIN ANALYZE/BUFFERS, 166,454 / 199,238 / 196,977 ms de PostgreSQL. Não mede SLA, rede, Auth, cold cache ou concorrência hospedada. CI recebe cenário e resumos/planos como artefatos; sem limiar de tempo que gere intermitência.
- Artefatos e script manual preservados em /workspace/work/catalog-phase11-2026-11-28; guia reproduzível em docs/EXAM_CATALOG_VOLUME.md. Typecheck/build, 276 unitários, SQL completo, integração real e matriz de 192 combinações do código funcional já aprovados no lote anterior/CI #456.
- Cenário versionado em 8c600b1. [CI #457](https://github.com/thiagocanali/MeAprovae/actions/runs/46193885013) sobre esse commit aprovada nos três jobs, incluindo integração real, volume e envio de artefatos. O fechamento documental posterior não altera a aplicação; seu HEAD e sua CI ficam identificados na descrição da mesma PR. Retomada: homologação humana/Auth hospedado autorizados, validação dos alertas e objetivos/taxonomias por editores e medição com distribuição real/concorrência. Scanner Advisors não foi declarado aprovado. Preservar #71 draft, #66 intocada e gates de schema/RLS/publicação; nenhum merge ou deploy manual.

## Fase 11 — 28/11/2026, famílias de origem e contrato de publicação (draft)

- Sincronização repetida após reinício: main 887c8d5, PRs abertas #71/#66 em draft; remoto da #71 em 9475112 antes do lote e em 24f8705 após o primeiro push. Nenhuma alteração de outro agente sobrescrita. AGENTS e documentos de catálogo/API/staging conferidos. O lote anterior ficou registrado em 9b55e70 e 24f8705, com CI #455 aprovada nos três jobs.
- Seis tarefas complementares: classificação de origem existente, cobertura conhecida/desconhecida, sobreposição por famílias sem IDs comuns, aviso simétrico de quase duplicação, distinção de evidência/estimativa na UI e testes/documentação. Sem taxonomia paralela: usa release_items e manifest.checks existentes.
- Famílias só entram na análise com correspondência única de externalId, identificação/hash do lote coerentes e sem UPDATE/DELETE auditado no conteúdo. Nomes iguais em lotes/matérias diferentes não são unidos. Cobertura desconhecida e ausência de objetivos confiáveis ficam explícitas; sem inferência de revisão humana, direitos ou equivalência pedagógica.
- Quase duplicação por IDs exige pelo menos 80% de coincidência em ambas as composições. Sobreposição por famílias é separada e pode existir sem IDs iguais. Alertas são consultivos; reutilização legítima não é automaticamente bloqueada.
- Validado: 276 testes/32 arquivos (13 além da base 9475112), typecheck, build Vercel, suíte PostgreSQL completa e integração real Nuxt/PostgREST/Chromium. Fonte editada/manifesto ambíguo descartados, paginação das duas listas, RLS, revogação, CAS 200/409, clone isolado e snapshots preservados. Claro/escuro em celular/desktop sem overflow/pageerrors, capturas conferidas. Artefatos em /workspace/work/catalog-phase11-2026-11-28.
- Contrato de publicação futura documentado sem habilitar estados produtivos. Documentos históricos reconciliados com o código e os 20 modelos estáticos ainda draft. Nenhuma migration produtiva, publicação, merge, deploy manual ou alteração da #66.
- Limite de ferramenta: advisors CLI foi tentado somente no PostgreSQL descartável, sem conexão produtiva; não concluiu porque exigiu TLS não disponível nesse servidor bruto. Não declarar advisors aprovados. A revisão de schema/RLS continua gate para Supabase completo autorizado, além dos testes reais já aprovados.
- Complemento registrado em f89312f na mesma PR. [CI #456](https://github.com/thiagocanali/MeAprovae/actions/runs/46165031383) aprovada nos três jobs, incluindo integração real. Retomada: homologação humana e Auth hospedado em ambiente autorizado, avaliação dos alertas por editores, mapeamento revisado de objetivos/taxonomias e medição com volume representativo. Publicação e #66 permanecem bloqueadas pelos gates específicos.

## Continuação de 27/11/2026 — integração real e qualidade do catálogo (draft)

- Retomada exata em 9475112, CI #454 aprovada, main 887c8d5. Oito tarefas: runner descartável, fluxo completo, permissões/RLS, concorrência/integridade, sobreposição, diversidade/alertas, metas multidisciplinares e CI/documentação. Mesma PR #71; #66 intocada.
- Nuxt/API reais ↔ PostgREST 12.2.3 ↔ PostgreSQL 17 ↔ Chromium, sem APIs editoriais interceptadas. Provedor de identidade é fixture local; cookies usam SSR real, roles/RLS vêm do banco. Declaração sintética changes_requested com direitos unverified: nenhuma revisão humana real ou aprovação de conteúdo foi criada.
- Correção encontrada pelo teste real: 40001 em conflitos permanentes fazia o PostgREST repetir transações. Conflitos de negócio agora usam PT409, mantendo HTTP 409 e o tratamento de serialização/deadlock reais. Regressões SQL/HTTP atualizadas, sem reescrever os testes anteriores.
- Endpoint quality readonly/no-store/editorial: sobreposição por UUID com a última versão de cada outro modelo, excluindo a própria linhagem, paginação e porcentagem sobre itens salvos. Diversidade por matéria/assunto, lacunas, concentração e alerta heurístico de variantes numéricas, sem inferir equivalência pedagógica ou direitos.
- Metas subjectDistribution opcionais e compatíveis com payloads anteriores; FKs, RLS, auditoria, bloqueio em revisão, validação exata antes da transição, cópia sem aprovação e inclusão no snapshot/fingerprint. UI existente ampliada com metas e painel de qualidade; recarga corrigida e histórico preservado.
- Validação local: 273 testes/32 arquivos (dez novos), typecheck, build Vercel, suíte PostgreSQL completa e fluxo integrado aprovados. Concorrência 200/409, rollback de FK, replay canônico, revogação com mesmo JWT, anônimo/estudante, escrita direta negada, clone editável sem modificar versão/snapshot anteriores. Claro/escuro, 320/1440 px, sem overflow ou pageerrors; capturas conferidas. Matriz de regressão com 24 páginas/192 combinações também aprovada; instalação frozen-lockfile conferida. Artefatos: /workspace/work/catalog-quality-2026-11-27.
- Novo job catalog-integration na CI. Commits 9b55e70 (qualidade/metas/correção de transporte) e 24f8705 (integração real/CI) enviados à mesma branch. [CI #455](https://github.com/thiagocanali/MeAprovae/actions/runs/46164484871) aprovada nos jobs validate, database e catalog-integration. Documentação, limites e reversão em docs/EXAM_CATALOG_INTEGRATION_QUALITY.md. Sem migrations produtivas, merge, publicação ou deploy manual.
- Próximo checkpoint: homologação controlada com pessoas autorizadas (incluindo revisão humana real e Auth hospedado), avaliação editorial dos alertas e medição com catálogo de volume representativo. Não liberar publicação ou estudantes antes dos gates específicos; #71 permanece draft e #66 bloqueada.

## Continuação de 27/11/2026 — D, composição e versões na interface editorial (draft)

- Backend C2 registrado em 0d906f7. Oito tarefas de interface: lista/criação, filtros/paginação, composição ordenável e busca, salvamento com revisão esperada, validação/transições, parecer/direitos explícitos, versões/clonagem/histórico e estados/responsividade.
- Novas telas /admin/simulados e /admin/simulados/[id]/[version] usam o workspace e os temas existentes. Navegação durante escrita bloqueada; alterações/pareceres não enviados protegidos ao navegar, recarregar ou trocar estado; conflito preserva o formulário e mudança de fingerprint limpa declarações. Clonar não herda aprovação.
- Validação local: 263 testes/31 arquivos, typecheck, build Vercel e verificadores matemáticos aprovados. PostgreSQL 17 descartável: suíte completa, revisão independente/imutabilidade/direitos/revogação/concorrência aprovadas. PostgREST local confirmou RPCs e isolamento com identidades sintéticas.
- Chromium: fluxo editorial completo, 24 páginas × 2 temas × 4 larguras = 192 combinações, concursos, provas oficiais e oito cenários de prática aprovados; nenhum pageerror. Capturas desktop/celular conferidas. APIs de navegador são fixtures; não representam Auth hospedado ou revisão humana real.
- Checkpoint: C2 e D implementados na proposta da #71; preservar draft. Próximo recorte independente: automatizar API Nuxt↔PostgREST↔UI em ambiente isolado, comparar sobreposição e ampliar cobertura multidisciplinar. Publicação, migrations produtivas e merge seguem bloqueados por homologação/autorizações específicas; #66 intocada. Detalhes e reversão: docs/EXAM_CATALOG_REVIEW_AND_UI.md. Commits 0d906f7 (C2) e 4dfd287 (D) enviados à mesma branch. [CI #453](https://github.com/thiagocanali/MeAprovae/actions/runs/45992790986), sobre 4dfd287, aprovada: validate (typecheck, unitários, verificadores e dois builds consecutivos) e database. Fechamento documental posterior não modifica código; sua CI será conferida separadamente na mesma PR. Banco/PostgREST locais com fixtures foram removidos ao concluir, sem dados produtivos.

## Continuação de 27/11/2026 — C2, pareceres e direitos rastreáveis (draft)

- Base eaff534 da PR #71, main 887c8d5 confirmadas; #75 preservada e #66 sem alteração/merge. Novo ledger append-only com snapshot integral, SHA-256 conferido por constraint, identidade/role obtidas no banco e pareceres independentes de autores/editores conhecidos.
- Evidência por questão, declarações explícitas versionadas, fingerprint/revisão esperados, replay e proteção contra mudança de conteúdo, revogação de papel e alteração de histórico. Registro não publica nem altera flags legadas; nenhum parecer humano real foi fabricado.
- Novos endpoints de contexto, registro, histórico e snapshot protegido; contratos anteriores preservados. Testes HTTP/unitários e PostgreSQL descartável cobrem autorrevisão, estudante/metadados forjados, direitos incompletos, imutabilidade e fonte alterada. Concorrência confirma snapshot preservado e parecer desatualizado após nova edição.
- Validação C2: 263 testes/31 arquivos, suíte PostgreSQL 17 completa e concorrência aprovados. PostgREST 12.2.3 local confirmou contexto/registro/replay e bloqueios RLS/escrita direta, com JWTs sintéticos; Auth hospedado e revisão humana real permanecem pendentes.
- Migration criada pelo CLI e aplicada somente em banco descartável. Schema/RPCs seguem draft, sem produção ou publicações. Decisões, limites, rollback e continuidade em docs/EXAM_CATALOG_REVIEW_AND_UI.md; resultados finais de CI na mesma PR.

## Plano mestre de 27/11/2026 — API editorial de rascunhos, em homologação

- Manutenção #75 integrada em 887c8d5, CI #449 aprovada e deploy automático READY; health/login 200 e API protegida 401 sem sessão. Auth #66 e schema #71 não foram integrados por esse deploy.
- Frente #71 reconciliada com a manutenção; API editorial para consulta, validação estrutural, criação/edição/clonagem de rascunhos, transições draft/in_review e auditoria paginada. RPC valida editor no banco, impede campos de aprovação enviados pelo cliente e usa revisão esperada/locks/replay/rollback.
- Testes HTTP/contratos e PostgreSQL descartável cobrem permissões, corpo/origem, concorrência, auditoria e preservação da versão anterior. PostgREST local conferiu filtros JSON/projeções e isolamento com JWTs sintéticos. Nenhum teste substitui Auth hospedado ou revisão humana.
- Migrations/RPCs continuam draft e não instaladas. Parecer humano, direitos, UI editorial e publicação permanecem pendentes. Contratos, evidências, limites e ponto de retomada C2/D em docs/EXAM_CATALOG_EDITORIAL_API.md; resultados finais/SHAs na PR #71.

## Plano mestre de 26/11/2026 — lote B, catálogo isolado

- PR #71 reconciliada com main 1751c05; mantida draft sem aplicação remota. Adicionados metadados por versão, matéria explícita nos itens, composição completa/contígua para solicitar revisão e proteção contra alterações/cascade durante in_review.
- Mutações de itens serializam com revisão; auditoria reutiliza o mecanismo existente sem inventar ator humano. Matriz de grants ampliada para anon, estudante, editor e owner; nenhuma escrita de navegador nem publicação liberada.
- Testes de schema/RLS/integridade e concorrência em PostgreSQL 17 descartável. Limites de snapshots, próximas RPCs, rollout e reversão em docs/EXAM_CATALOG_POSTGRES_STAGING.md; CI/SHAs na PR #71. Não equivale a catálogo disponível para estudantes.

## Plano mestre de 26/11/2026 — lote A, segurança em homologação

- Retomada da main 1751c05; PR #66 reconciliada sem reescrever histórico e preservando #72–#74. Mantida draft: AUTH_REDIRECT_ORIGIN ausente nos três ambientes Vercel, allowlist não verificada e duas contas/caixas controladas indisponíveis.
- Corrigida exceção HTTP local fora de desenvolvimento, aplicado no-store a respostas pessoais/Auth/SSR e headers do bridge Supabase; novos contratos HTTP e testes SSR/isolamento descartável. Guardas libpq impedem redirecionar o executor SQL para outro host.
- Consultas somente leitura: 60 publicadas, 200 rascunhos, quatro concursos, todas as tabelas públicas com RLS; catálogo experimental ausente. Advisor de senhas vazadas continua pendente; grants privilegiados revisados por função, sem alteração em produção.
- Diagnóstico, backlog, dependências e gates em docs/MASTER_PLAN_AUDIT_2026-11-26.md. Testes sintéticos não encerram #57; CI e commits registrados na PR. Prosseguir nas frentes independentes de catálogo e patches de dependências.

## Plano mestre de 26/11/2026 — auditoria, lotes protegidos e manutenção

- Estado inicial main 1751c05, produção READY. Lote A na #66 (0e12e69/CI #447) e lote B na #71 (3516dd4/CI #448) validados e mantidos draft. Não integrar sem homologação e aprovação específicas; não houve alteração de secrets, grants ou dados de produção.
- Frente independente atualiza Nuxt 4.6.4, fixa pnpm 9.15.9/toolchain compatível e aplica correção transitiva restrita de minimatch. Audit passou de nove moderados/dois baixos para zero alertas. Scripts de testes preparam tipos Nuxt antes de Vitest.
- Guardas libpq e teste SQL de isolamento promovidos separadamente, sem incorporar lógica Auth ou schema experimental. Matriz Chromium de 176 combinações pós-patch aprovada; resultados finais de unitários/build/SQL/CI/deploy na PR de manutenção.
- Diagnóstico e checkpoint em docs/MASTER_PLAN_AUDIT_2026-11-26.md; documentação de deploy/segurança atualizada para distinguir implementação, proposta e homologação. Próximo: API editorial transacional de rascunhos na frente #71, preservando bloqueio de publicação; Auth hospedado depende de ambiente/contas/caixas controladas.

## Padronização de 25/11/2026 — todas as telas

- Aplicada a identidade aprovada em Concursos às 22 páginas existentes e ao erro global: layouts público/acesso/workspace, menu comum e expansível no celular, tema claro/escuro, formulários, cartões, botões, alertas e gráficos.
- Mantidos endpoints, handlers, middleware, permissões e dados; comparação, histórico, favoritas, revisão e objetivo acessíveis no menu compartilhado. Sem novas dependências ou mudanças de banco.
- Matriz Chromium cobre o inventário real de rotas, dois temas e quatro larguras; inclui fluxos com APIs sintéticas. Regressões de concursos, biblioteca oficial e oito cenários da prática também exercitadas. Detalhes, limites, comandos e reversão em docs/UNIFIED_INTERFACE.md; resultados finais de CI/deploy na PR.

## Ampliação de 25/11/2026 — fontes oficiais e autorais

- Frente de concursos integrada na #72 após reconciliação com tema claro/escuro, CI #441 aprovada e produção READY.
- Biblioteca /app/provas-oficiais com 36 referências de CNU 2024/2025, TRF1 2024 e Enem 2021–2025; 21 pares de PDFs distintos conferidos, 15 referências somente pela fonte após falha de download. Não são questões externas importadas ou notas interativas.
- Instalados três concursos históricos e 100 autorais do release matemática 002, transacionalmente e sem modificar as existentes. Supabase: 60 publicadas, 200 rascunhos e quatro concursos publicados. Human review continua pendente.
- Vinte modelos temáticos em rascunho com cinco UUIDs reais cada, composição fixa, 30 minutos e sem sobreposição entre modelos. Não publicados; schema da #71 permanece isolado.
- Homologação PostgreSQL 17 confirmou contagens, replay sem duplicação e preservação em colisões. Detalhes, direitos, fontes, recibo e reversão em docs/CONTENT_EXPANSION_2026-11-25.md. CI/deploy do lote registrados no PR.

## Prioridade de 21/11/2026 — frontend de concursos

- Por orientação do usuário, frontend passa à frente das demais expansões, começando por catálogo/detalhe de concursos. As demais telas ainda precisam de revisão de experiência; não considerar todo o frontend concluído.
- Catálogo com busca/filtros/paginação na URL, objetivo atual, concursos acompanhados e estados completos. Detalhe com editais, cargos, fontes, disciplinas e ações reais de acompanhamento e objetivo, além de links de estudo contextualizados.
- Corrigido contrato ausente de cargos no detalhe; APIs pessoais no-store e filtros explícitos de filhos publicados, sem migration ou publicação de conteúdo.
- 147 testes unitários, typecheck, build Vercel, fluxo Chromium simulado de concursos e oito regressões da prática aprovados. Layout sem overflow em 320/390/768/1440; teclado e capturas conferidos.
- Escopo, limites de dados/validação e próximos passos em docs/CONTEST_FRONTEND.md; CI e deploy registrados no PR.

## Retomada de 21/11/2026 — estado real e filtros da prática

- Revisão do histórico disponível, código e Git remoto identificou a base local em #45 e a main atual em #61. Entregas intermediárias foram incorporadas sem refazer funcionalidades.
- Rascunho de filtros na URL preservado e reaplicado; orientações de dificuldade da #47 mantidas. Disciplina/assunto/dificuldade passam a acompanhar navegação e links; limpeza conjunta preserva concurso e questão específica.
- Consulta somente leitura confirmou 60 questões publicadas e 100 rascunhos; Vercel READY em c044978 antes desta entrega. Expansão editorial e Auth hospedado integral continuam pendentes.
- Diagnóstico, commits, arquitetura efetiva e limites em docs/RESUMPTION_2026-11-21.md. Evidências finais de testes, CI e deploy no PR.
- Typecheck, 140 testes unitários, dois checkers editoriais, build Vercel e oito cenários Chromium móvel aprovados localmente. Navegador com APIs simuladas; Auth hospedado não exercitado.

## Continuação de 12/11/2026 — resolução sem respostas obsoletas

- Troca de filtro, lista ou questão invalida operações anteriores de resposta, favorito e paginação. Resultados, erros e finalizações antigos não afetam a nova visualização.
- Retorno à mesma questão e reenvio incerto preservam a chave de idempotência; uma confirmação antiga não libera o envio atual.
- Regressão reproduzida na versão anterior e sete cenários Chromium móvel aprovados com APIs inteiramente simuladas, sem dados remotos. 114 testes unitários, typecheck e build Vercel aprovados.
- Sem alteração de schema, APIs ou regras de pontuação. Detalhes e execução em docs/QUESTION_PRACTICE_REQUESTS.md; CI e implantação no PR.

## Continuação de 12/11/2026 — comparação voluntária de prática

- /app/comparar com adesão explícita e retirada, desativada por padrão. Caderno mensal fixo de 20 questões do mesmo concurso; primeira resposta no mês; média apenas com dez outros participantes completos/aderentes.
- Não retorna nomes, IDs de participantes, notas individuais, ranking ou número exato de membros. Média arredondada a múltiplos de cinco pontos; estados insuficientes sem valores fictícios.
- Preferências com RLS própria e somente leitura direta; cadernos/implementação em schema privado; wrappers públicos invoker; no-store e ausência de filtros de terceiros.
- Migrations aplicadas ao Supabase; conferência inicial zero preferências, sem inclusão automática ou fixtures remotas.
- 114 testes unitários, suites SQL completas, build Vercel e fluxo local Chromium/PostgREST aprovados. Limites de privacidade/integridade e evidências em docs/STUDY_COMPARISON.md.

## Continuação de 11/11/2026 — desempenho exato por período

- /app/desempenho passa a oferecer 7/30/90 dias e fusos São Paulo/UTC, com prática, disciplinas e simulados no mesmo intervalo.
- Agregação no banco remove a amostragem das mil tentativas. Questões arquivadas não fazem seus registros desaparecerem dos totais.
- Gráfico e tabela dos últimos 20 resultados de simulados; média, melhor nota e contagem consideram todos os encerrados no período. Sessões ativas ficam fora da média.
- Migration student_performance_overview aplicada ao Supabase. Não altera tentativas, sessões ou conteúdo editorial.
- 106 testes unitários, suite PostgreSQL com mais de mil tentativas, fronteiras de fuso e isolamento, e fluxo local Chromium/PostgREST aprovados. Evidências e limites em docs/PERFORMANCE_OVERVIEW.md e na descrição do PR.

## Continuação de 11/11/2026 — fila editorial paginada

- /admin/revisao e API editorial com filtros por status, disciplina, lote, dificuldade pendente e trecho literal do enunciado.
- Contagem exata, ordenação por data/ID, 20 ou 50 itens por página, filtros na URL e abertura direta no editor. Atalho por lote no acervo.
- Não altera questões nem publica/reclassifica conteúdo; nenhuma migration ou mudança de grants necessária.
- Regras e limites em docs/EDITORIAL_REVIEW_QUEUE.md. Evidências de CI, navegador e implantação na descrição do PR.

## Continuação de 11/11/2026 — primeiro lote de expansão original

- Lote matematica-original-001: 100 questões, 20 famílias com 5 variantes, assuntos, alternativas, gabaritos e explicações. Assistência de IA declarada; revisão humana e dificuldade revisada pendentes.
- Arquivo e manifesto versionados com SHA-256, gerador determinístico e checker independente; 100/100 gabaritos conferidos automaticamente.
- Registro de releases com instalação administrativa transacional e idempotente em rascunho, sem assumir identidade de editor nem publicar automaticamente. Schema original_content_releases aplicado ao Supabase; instalação do conteúdo registrada na descrição do PR após integração.
- /admin/acervo e links diretos para revisão no editor adicionados. Teste local com navegador, PostgREST e PostgreSQL aprovou abertura do lote e isolamento entre editor/estudante.
- 83 testes unitários e suites SQL de importação, simulados e releases aprovados; checker do conteúdo também executa no CI.
- Detalhes: docs/ORIGINAL_MATH_RELEASE_001.md. As 60 questões publicadas de origem não foram alteradas por esse lote.

## Continuação de 11/11/2026 — simulados persistidos

- Sessões privadas, retomada, histórico e resultados persistidos implementados; prazo e nota calculados no servidor.
- Migration persistent_exam_sessions aplicada ao Supabase. Questões utilizadas em sessões passam a exigir nova versão para alterar conteúdo; arquivamento continua permitido.
- Typecheck, 81 testes, build Vercel local, suites PostgreSQL e fluxo Chromium com PostgREST real/adaptador Auth local aprovados.
- Não houve inserção de conteúdo ou sessões fictícias no banco remoto. Comparações entre perfis e expansão editorial continuam pendentes.
- Evidências e limites em docs/EXAM_SESSION_DELIVERY_2026-11-11.md e docs/EXAM_SESSIONS.md.

## Continuação de 11/11/2026 — importação editorial

- PR #38 integrado em main (`1ac7241`); CI #232 e deploys Preview/Production READY.
- Importador transacional em rascunho implementado, com validação, direitos, deduplicação, idempotência e histórico dos lotes. Migration question_batch_import aplicada ao Supabase.
- Testes PostgreSQL de isolamento/rollback e navegador com APIs simuladas aprovados. Fluxo autenticado completo em Supabase continua pendente.
- Nenhuma questão adicionada/publicada no acervo real nesta etapa; a ampliação depende de lotes originais ou licenciados revisados.
- Detalhes e limites em docs/CONTENT_IMPORT.md e docs/AUDIT_2026-11-11.md.

## Entrega de 11/11/2026

Atualização mais recente; substitui os itens de divergência de schema registrados em 08/11 abaixo.

- Migration existente 0016 aplicada e verificada no Supabase: ledger `20261111120703 / reviewed_question_difficulty`. Coluna presente; 60 questões publicadas, zero dificuldades revisadas.
- Página de desempenho, gráfico diário acessível, API privada e testes de agregação adicionados.
- Validador JSONL para lotes editoriais e plano de importação documentados. Acervo ainda não ampliado; comparação entre perfis ainda pendente.
- Typecheck e 55 testes passaram; build passou; proteção sem sessão validada em Chromium e API 401.
- Auditoria e limites: `docs/AUDIT_2026-11-11.md`. Contrato editorial: `docs/CONTENT_IMPORT.md`.


## Estado atual verificado — 08/11/2026

> Esta seção substitui os status históricos abaixo quando houver divergência. Os registros antigos foram preservados como histórico de execução.

### Repositório e entregas integradas

- Repositório: https://github.com/thiagocanali/MeAprovae
- Branch principal: `main`.
- Stack: Nuxt 4.6.3, Vue 3, TypeScript, Supabase SSR, Vitest e Vercel.
- PR #33 (suporte à dificuldade revisada) integrada à `main`, merge commit `453d3af7bd13c7f6234d2f7b6a20c2689c969a46`.
- PR #34 (sincronização do status no README) integrada à `main`, merge commit `e4024b202856ab0709ad1f8c85d2371481dbc414`.
- CI do PR #33 foi reportado anteriormente como aprovado em typecheck, testes unitários e build. A falha de Preview Vercel reportada foi por limite externo de deploy.
- Preview da PR #34 observado como Ready antes do merge.
- Nenhum teste autenticado ponta a ponta foi executado nesta etapa.

### Estado confirmado do Supabase em 08/11/2026

Consultas somente leitura ao projeto `gbwhjlyxrtncfgpdmluf`:

- Ledger contém `20261107011259 / question_difficulty`.
- `public.study_questions.difficulty` existe como text, NOT NULL, default `medium`.
- A coluna `difficulty_reviewed` não existe.
- O ledger não contém a migration `reviewed_question_difficulty` (0016).
- O código integrado pela PR #33 consulta/grava uma coluna ainda ausente no banco auditado. Não declarar o suporte à dificuldade revisada operacional até sincronizar schema e validar rotas.
- A migration 0015 já aplicada não deve ser reaplicada. Conferir o ledger antes de qualquer operação.
- Criar a migration 0016 com `supabase migration new reviewed_question_difficulty`, conforme orientação do Supabase CLI. Não inventar timestamp nem aplicar SQL manual improvisado.
- Nenhuma DDL foi aplicada nesta auditoria.

### Conteúdo editorial

- Auditoria estrutural anterior encontrou 60 questões publicadas em 9 disciplinas.
- 32/60 sem URL de fonte; 28/60 com URL ainda precisam validação.
- As 60 questões têm dificuldade `medium` por default; não há classificação individual revisada comprovada.
- Explicações ficam em `study_question_editorial_details`, protegidas por RLS; sua existência não comprova qualidade pedagógica individual.
- Uma questão tem tentativa registrada (conflito de interesses); não editar seu conteúdo in-place. Criar nova versão preservando histórico.
- Seguir `docs/CONTENT_GOVERNANCE.md`, `docs/MVP.md` e `docs/CONTENT_REVIEW_2026-11-07.md`. Criar conteúdo original e verificar direitos.

### Segurança observada

- Advisor Supabase de 08/11 sinalizou seis funções `SECURITY DEFINER` executáveis por `authenticated`. As definições consultadas usam `search_path = ''` e funções sensíveis verificam autenticação e/ou papel internamente; revisar grants e superfície de exposição função a função antes de alterar.
- Advisor também sinalizou Leaked Password Protection desabilitada. Habilitação deve ser feita pelo proprietário no painel Auth do Supabase.
- Não revogar permissões em lote nem alterar RLS sem testes de regressão.
- Não consultar nem expor chaves service-role, senhas ou segredos.

### Próximas prioridades

1. Resolver a divergência de schema da migration 0016 com o Supabase CLI e aplicar apenas após revisar o ledger e o SQL gerado.
2. Validar em Preview/ambiente seguro as rotas de listagem e administração de questões, incluindo comportamento de dificuldade não revisada.
3. Atualizar documentação de ambiente/migrations após evidência de aplicação e execução.
4. Revisar as seis funções SECURITY DEFINER e a configuração de proteção de senhas.
5. Executar revisão editorial individual, referências verificáveis e classificação pedagógica das 60 questões.
6. Expandir o banco em lotes de questões originais, com gabarito e explicação revisados, procedência e direitos registrados.

---

## Histórico de execução

O conteúdo abaixo registra decisões e entregas anteriores. Datas e estados nele descritos refletem o momento de cada anotação e não devem ser interpretados como status atual quando contradizem a seção acima.


## Estado geral

**Status em 04/11/2026:** núcleo de estudo e painel do estudante preparados em branch; execução real continua bloqueada pelo provisionamento/aplicação do Supabase e pela validação de deploy. Não considerar os fluxos operacionais antes desses testes.

### Entregas verificadas
- [x] Repositório GitHub público e branch principal `main` identificados.
- [x] Nuxt 4.6.3 + Vue 3 + TypeScript configurados.
- [x] Landing page publicada.
- [x] Endpoint `GET /api/health` implementado.
- [x] Build de produção Vercel READY no commit `8167a400be57eaa6bf0d5d69b772364a0ac5e5b1`.
- [x] Integração Vercel ↔ GitHub confirmada pelos metadados do deployment.
- [x] Auditoria inicial registrada em [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

### Base de qualidade adicionada na branch de trabalho
- [x] Adicionar Vitest e scripts `test` / `test:watch`.
- [x] Criar regra de domínio isolada para avaliar uma resposta de alternativa.
- [x] Criar cinco testes unitários para a regra de avaliação.
- [x] Criar workflow GitHub Actions para typecheck, testes e build.
- [ ] Aguardar e revisar execução do GitHub Actions; os testes ainda não foram executados nesta sessão.
- [ ] Conectar a regra ao fluxo de resolução persistido; ainda não é funcionalidade disponível ao estudante.

### Não implementado
- [ ] PostgreSQL, ORM e migrações.
- [ ] Autenticação, sessão, recuperação de senha e RBAC.
- [ ] Perfil, onboarding e objetivo de estudo.
- [ ] Concursos, editais, disciplinas e assuntos.
- [ ] Questões, tentativas, favoritos e cadernos.
- [ ] Dashboard e progresso reais.
- [ ] Gamificação, simulados, flashcards e cronograma.
- [ ] Comunidade, IA e painel administrativo.
- [ ] Testes automatizados e CI.

## Registro de entregas

### 2026-11-04 — Base inicial de qualidade e regra de domínio
- **Arquivos:** `package.json`, `vitest.config.ts`, `shared/domain/questions/evaluate-answer.ts`, `tests/unit/evaluate-answer.test.ts`, `.github/workflows/ci.yml`.
- **Commits:** `90e9a4f`, `7668682`, `d80c201`, `d269543`, `14021ec` (na branch `feat/project-audit-foundation`).
- **Testes:** cinco casos escritos; execução pendente do Actions.
- **Push:** commits publicados no GitHub pela API de conteúdo.
- **Deploy:** preview aguardando atualização/validação.


### 2026-11-04 — Auditoria técnica inicial
- **Alterações:** criação de `PROJECT_AUDIT.md`, atualização do plano, registro do progresso e documentação de ambiente.
- **Testes:** auditoria remota do GitHub e consulta de deployment/variáveis Vercel. Sem execução local de comandos.
- **Commit:** será registrado após o push.
- **Push:** pendente até a confirmação do commit GitHub.
- **Deploy:** documentação; alterações apenas documentais não alteram comportamento da aplicação.

## Dependências externas pendentes
- Provisionar PostgreSQL e fornecer `DATABASE_URL` em Vercel Preview/Production e ambiente local.
- Escolher/configurar provedor de autenticação e suas chaves públicas/servidor.
- Configurar e-mail transacional para recuperação de senha quando necessário.
- Credencial de IA somente quando a fase do tutor for iniciada.

## Regra de atualização
Uma tarefa só será marcada como concluída quando código, persistência, autorização, testes pertinentes, documentação e deploy (quando aplicável) forem verificados. Commits e pushes devem ser registrados com SHA e link.


### 2026-11-04 — Implementação inicial de identidade Supabase
- **Código adicionado:** cliente SSR server-only, endpoints de registro/login/logout/sessão, callback PKCE, middleware de proteção, telas de cadastro/login/área do estudante e estilos responsivos.
- **Banco:** migração SQL inicial para `student_profiles`, trigger de criação e RLS por usuário.
- **Dependências:** `@supabase/ssr` e `@supabase/supabase-js` adicionados.
- **Credenciais:** ausentes na Vercel; o fluxo não pode autenticar até configurar `NUXT_SUPABASE_URL` e `NUXT_SUPABASE_ANON_KEY`.
- **Migração:** criada no GitHub; ainda não aplicada a um projeto Supabase.
- **Testes:** build/CI pós-alteração pendentes; cadastro/login não testados contra serviço real.
- **Commit/push:** commits individuais publicados na branch; ver histórico da branch para SHAs.
- **Deploy:** previews em andamento/pendentes; produção não foi alterada.


### 2026-11-04 — Validação isolada de entradas de autenticação
- **Arquivos:** `shared/domain/auth/validation.ts`, `tests/unit/auth-validation.test.ts`, endpoints de registro e login.
- **Alteração:** normalização e validação de e-mail, nome e senha extraídas para funções puras e reutilizadas nos endpoints.
- **Testes:** 16 casos novos; total de 21 casos unitários escritos entre avaliação de questão e autenticação.
- **Branch:** `feat/auth-validation`, PR #4 para `feat/project-audit-foundation`.
- **CI:** não foi possível confirmar um run para o HEAD mais recente pela integração; o run anterior passou antes do código Supabase. Não declarar typecheck/build do código de autenticação aprovados.
- **Vercel:** status Vercel no commit atual falhou por limite de builds do plano (build-rate-limit). Nenhuma alteração em produção.


### 2026-11-04 — Recuperação e redefinição de senha
- **Código:** endpoint de solicitação de recuperação com resposta genérica, callback PKCE com destino local permitido, endpoint autenticado de atualização de senha e telas de recuperação/redefinição.
- **Segurança:** o destino de callback é allowlist fixa (`/redefinir-senha` ou `/app`), a redefinição exige usuário validado no servidor e a resposta de solicitação não revela se o e-mail possui conta.
- **Dependência:** configuração de Auth/SMTP e allowlist de redirects no Supabase ainda ausentes.
- **Testes:** implementação não validada em runtime; CI do HEAD atual não confirmado.


### 2026-11-04 — Catálogo e motor de questões (código preparado)
- **Branch:** `feat/study-question-engine`, baseada em `feat/auth-validation`.
- **Migração:** `supabase/migrations/0002_study_catalog_and_question_attempts.sql` — concursos, editais, disciplinas, tópicos, questões, alternativas, gabaritos privados, concursos acompanhados, tentativas, índices, RLS, grants mínimos, triggers de publicação e RPC idempotente.
- **APIs:** catálogo/detalhe de concursos, follow/unfollow, listagem de questões, submissão via RPC e histórico privado.
- **Interface:** páginas de concursos, detalhe, prática de questões e histórico; dashboard com navegação para os módulos.
- **Testes adicionados:** sete casos unitários de UUID; total de 28 casos escritos (5 de avaliação, 16 de auth, 7 de UUID).
- **Persistência real:** não validada; migração ainda não aplicada e projeto/credenciais Supabase ausentes.
- **Conteúdo:** nenhuma questão de demonstração foi inserida. O catálogo vazio é um estado real esperado até cadastro editorial.
- **Build/CI:** pendente. Vercel reporta `build-rate-limit`; não há evidência de CI aprovado para este HEAD.
- **Deploy:** nenhuma alteração na produção.


### Atualização de integração na branch principal
- PR #3 e PR #4 foram mesclados em `main`; documentação, CI, autenticação Supabase SSR e migração de perfil estão agora na branch principal.
- O deploy de produção posterior à integração falhou no typecheck devido ao uso de middleware nomeado como string em `definePageMeta`.
- Correção implementada no PR #5: importar o guard como função tipada nas páginas protegidas.
- Estado de produção observado: último deployment associado ao commit `acb07c340059accb672932336fb0c1b9eca3b2a7` está **ERROR**.
- O Preview do PR #5 está bloqueado por `build-rate-limit`; não há build atualizado para validar a correção.


### 2026-11-04 — CI e hotfix de produção
- **CI do motor de questões:** GitHub Actions run #117 — `npm install`, `nuxt typecheck`, Vitest (28/28) e `nuxt build` concluídos com sucesso.
- **Ajuste encontrado pelo teste:** um UUID v7 estava incorretamente listado como inválido; o teste foi corrigido porque o validador já aceitava corretamente UUID v7.
- **Hotfix:** PR #6 mesclado em `main`; commit `a1d696df01a180823365cfb1363d39ef4fca23ea`; CI run #118 também verde.
- **Deploy:** nenhum deployment Vercel novo confirmado após o merge; o último deployment observado ainda é o erro anterior. Não declarar produção corrigida até deployment READY e teste HTTP.
- **PR #5:** permanece aberto; CI verde para o código atual do módulo, porém sem banco real e sem Preview.


### 2026-11-04 — Objetivo de estudo e dashboard conectado ao histórico (código preparado)
- **Migração:** `0003_student_goals_and_dashboard.sql` cria cargos, objetivos ativos/arquivados, índice de um objetivo ativo por usuário e RLS.
- **RPCs:** `set_student_study_goal` valida concurso/edital/cargo e substitui objetivo ativo; `get_student_dashboard` agrega tentativas reais, acertos, taxa de acerto, objetivo e atividades recentes.
- **APIs:** GET/POST de objetivo e GET de dashboard.
- **Interface:** onboarding para selecionar concurso/edital/cargo; dashboard com indicadores e atividade recente; detalhes de concurso exibem cargos.
- **Persistência real:** ainda não validada; migração 0003 não aplicada e sem projeto Supabase/credenciais.
- **Conteúdo:** não há concursos/cargos publicados; estados vazios são intencionais.
- **Testes:** CI run #117 passou no motor de questões antes desta nova entrega; a alteração de objetivos/dashboard precisa de nova execução de typecheck/testes/build.


### 2026-11-04 — Favoritos de questões (código preparado)
- **Migração:** `0004_question_favorites.sql`, com RLS por usuário, unicidade por questão/estudante e validação de questão publicada.
- **APIs:** listagem, inclusão idempotente e remoção de favoritos.
- **Interface:** botão de salvar/remover na prática e página `/app/favoritas`; link no dashboard.
- **Persistência:** ainda não testada; aplicar migração 0004 após as anteriores.
- **CI:** executar novamente no HEAD atual; o run #133 validou o módulo de objetivos/dashboard antes desta entrega.


### 2026-11-04 — CI verde após favoritos
- **GitHub Actions run #143:** instalação, typecheck, 28 testes unitários e build de produção passaram no commit `ad6121be0a058d006ef9607a4fb928b68dfc6704`.
- **Escopo coberto:** autenticação preparada, catálogo, motor de questões, objetivos, dashboard e favoritos.
- **Ainda pendente:** aplicar migrações 0001–0004 e validar RLS, RPCs, idempotência e isolamento entre contas em Supabase real.
- **Deploy:** Preview Vercel indisponível por `build-rate-limit`; produção ainda sem deployment READY posterior ao hotfix #6.


### 2026-11-04 — Desempenho por disciplina e fila de revisão (código preparado)
- **Migração:** `0005_subject_performance_and_wrong_questions.sql`, com RPCs de agregação por disciplina e seleção da tentativa mais recente incorreta.
- **APIs:** dashboard inclui desempenho por disciplina; endpoint de questões erradas/revisão.
- **Interface:** dashboard mostra acertos/taxa por disciplina; página `/app/erros` lista questões cuja tentativa mais recente foi incorreta e permite reabri-las para nova tentativa.
- **Persistência:** migração 0005 não aplicada; teste real depende do Supabase.
- **CI:** executar no HEAD atual para validar typecheck, testes e build.


### 2026-11-04 — CI verde para desempenho e revisão de erros
- **GitHub Actions run #155:** instalação, typecheck, 28 testes e build passaram no commit `bda023fc61232e60133cf4ecfe57eca858835145`.
- **Escopo:** migração 0005, agregação por disciplina, fila da tentativa mais recente incorreta, dashboard e página de revisão.
- **Banco:** migração 0005 não aplicada; integração Supabase real e testes RLS continuam pendentes.


### 2026-11-04 — Fundação de administração editorial e RBAC (código preparado)
- Migração: supabase/migrations/0006_editorial_admin_and_audit.sql cria papéis owner/editor, função has_platform_role, políticas RLS para operações editoriais e tabela de auditoria.
- Segurança: autorização administrativa é verificada no banco; a interface não é a barreira de autorização. Gabaritos permanecem privados para estudantes e acessíveis apenas a editores via RLS.
- Auditoria: alterações em concursos, editais, cargos, disciplinas, assuntos, vínculos, questões, alternativas e gabaritos geram registros com ator, operação, tabela, ID e dados anterior/novo.
- Servidor: requirePlatformEditor valida sessão e papel por RPC; GET /api/admin/overview devolve contagens e últimas alterações apenas para editores.
- Interface: /admin apresenta indicadores editoriais e histórico recente. Formulários CRUD/publicação ainda não foram entregues.
- Bootstrap: primeiro owner deve ser atribuído manualmente no SQL Editor do Supabase após a conta Auth confirmada existir; não há autoelevação ou usuário presumido.
- Validação: migração 0006 ainda não aplicada; RLS, triggers e permissões precisam ser testados no Supabase real. CI do novo HEAD ainda precisa ser consultado.
- Branch: feat/study-question-engine; PR #5 foi integrado à main no commit db37823eb855db865d0adc8419f7d4e942e25d5a. A migração 0007 e sua documentação seguem no PR #7, em draft.


### 2026-11-04 — Integridade do ciclo editorial e concorrência de objetivos (código preparado)
- Migração 0007: revalida vínculos de publicação ao alterar concurso/edital/questão; impede alterar alternativas, gabaritos ou disciplinas de edital enquanto publicados; exige arquivamento antes de excluir registros publicados.
- Concorrência: RPC set_student_study_goal passa a bloquear a linha do usuário durante a substituição do objetivo, serializando mudanças concorrentes.
- Dependência: aplicar 0007 após 0006. Nenhuma migração foi executada em Supabase real.
- CI: run #168 passou em instalação, typecheck, 28 testes e build para o HEAD anterior (antes da migração 0007); o novo HEAD ainda precisa de CI.


### 2026-11-04 — CI verde da proteção de ciclo editorial (PR #7)
- GitHub Actions run #169 passou integralmente no HEAD f93026925213fe47015ecb2dcdea9963515f9b6e: instalação, typecheck, 28 testes unitários e build de produção.
- PR #7 aberto em modo draft para integrar a migração 0007 e a documentação complementar; não mesclado.
- O CI não executa migrações nem substitui os testes de integração/RLS no Supabase real.


### 2026-11-04 — Gestão inicial de editais (PR #8)
- **APIs:** GET /api/admin/notices (com filtro por concurso), POST para criar edital em rascunho e PATCH para editar metadados, publicar, arquivar ou reabrir.
- **Validação:** UUID, título, versão, data de publicação e URL HTTP/HTTPS da fonte oficial; conflitos de versão retornam 409.
- **Interface:** formulário de edital no painel /admin, associação obrigatória a concurso, fonte oficial e controles de status; estados vazios e mensagens de erro/sucesso.
- **Segurança:** todas as rotas exigem papel editorial no servidor; RLS e triggers do banco continuam como fronteira final.
- **PR:** #8 em draft; CI run #173 iniciado, aguardando conclusão.
- **Persistência:** não testada contra Supabase real; não há banco provisionado confirmado nem dados editoriais reais inseridos.


### 2026-11-04 — Disciplinas e vínculo com edital
- APIs administrativas protegidas por `requirePlatformEditor` para listar e cadastrar disciplinas.
- API para consultar disciplinas vinculadas a um edital e sincronizar a seleção em uma única RPC transacional.
- Migração `0008_notice_subject_assignment.sql`: bloqueio de alteração quando o edital está publicado, validação de papel editorial, lock da linha do edital e substituição atômica dos vínculos.
- Painel `/admin` com cadastro de disciplinas e associação múltipla a editais.
- Código preparado na branch do PR #8; CI e validação SQL em Supabase real ainda pendentes.


### 2026-11-05 — Cargos e vínculo cargo-edital
- Criada a migração `0009_notice_position_assignment.sql` para associar cargos reutilizáveis do concurso a editais específicos, preservando o vínculo de concurso por FK composta.
- Criadas APIs editoriais para listar/cadastrar cargos, alterar metadados/status e listar/sincronizar cargos de um edital.
- A sincronização usa RPC `set_notice_positions`, com papel editorial, lock do edital, validação de pertencimento ao concurso e substituição atômica.
- O painel `/admin` agora cadastra cargos e permite associá-los a editais; editais publicados continuam bloqueados para alterações estruturais.
- Nenhum cargo, concurso ou edital fictício foi inserido.
- A migração e as políticas ainda não foram executadas contra Supabase real; CI/deploy do novo branch precisam ser verificados antes de considerar a entrega validada.


### 2026-11-05 — Editor inicial de questões
- Criadas APIs editoriais para listar/criar/editar questões.
- Criada API para substituir alternativas e definir o gabarito.
- A edição de alternativas usa RPC transacional `set_question_options`, com lock da questão e bloqueio para questões publicadas.
- A estrutura existente de banco continua exigindo edital/disciplina válidos e, para publicação, alternativas suficientes e gabarito.

### 2026-11-05 — Interface do editor de questões
- O painel `/admin` agora cria e edita questões, alternativas e gabarito usando as APIs editoriais.
- O editor filtra assuntos/subassuntos pela disciplina selecionada e permite até 10 alternativas.
- Questões existentes podem ser abertas para revisão e passar pelo ciclo rascunho → publicado → arquivado.

- Checklist visual de publicação adicionado: concurso e edital publicados, disciplina vinculada, alternativas preenchidas e gabarito definido. O banco continua como validação final.
- Corrigido o retorno da RPC de alternativas para usar nomes de campos consistentes com a API (`question_id`, `option_label`).
- Corrigido bloco CSS que fazia o build de produção falhar.

## 2026-11-05 — PR #10 integrado e validação de produção

- PR #10 (`feat: iniciar editor editorial de questões`) foi mesclado à `main` no commit `cd1f6393394c8b8875660daf765bb66c8e82904b`.
- CI da branch: typecheck, testes unitários e build de produção concluídos com sucesso.
- Deployment de produção associado ao merge commit está `READY` e aponta para `https://meaprovae.vercel.app`.
- A verificação atual da Vercel retornou zero variáveis de ambiente e zero variáveis ocultas. Portanto, o deploy não comprova autenticação nem persistência Supabase funcionais.
- Próximo bloqueio P0: provisionar/configurar Supabase, adicionar as variáveis públicas SSR necessárias, aplicar migrações 0001–0011 e validar RLS/RPCs com duas contas.

## 2026-11-05 — PR #11 integrado

- PR #11 (`fix: preservar gabarito ao substituir alternativas`) foi mesclado à `main` no commit `1fd30bf049c547213f528edbb5153ce11f194ae1`.
- CI run `42034208681`: instalação, typecheck, testes unitários e build de produção passaram.
- Migração 0011, correção do PATCH de edital e ação de despublicação segura foram integradas.
- Deployment Preview recusado pela Vercel por limite diário de deployments do plano (`api-deployments-free-per-day`); não houve Preview novo para validar.
- A migração 0011 ainda não foi aplicada em banco real. Supabase/variáveis continuam sendo o bloqueio P0.


## 2026-11-05 — proteção do histórico de questões (em revisão)

- Auditoria estática das migrações identificou que `question_attempts` mantém FK para as alternativas respondidas; substituir alternativas apagando as antigas pode falhar após existirem tentativas.
- Criada a migração `0012_lock_question_history.sql`: bloqueia mudanças no conteúdo estrutural de questões com tentativas e bloqueia inserção/edição/exclusão de alternativas e gabaritos após o primeiro registro de resposta.
- Transições de status editorial continuam permitidas. Para corrigir questão respondida, a regra passa a ser criar uma nova questão/versão.
- Branch: `fix/lock-question-history`. Migração ainda não aplicada nem testada em PostgreSQL/Supabase real.
- CI e revisão SQL ainda pendentes; não considerar a proteção operacional até aplicar a migração 0012.


## 2026-11-05 — PR #12 integrado e estado de validação

- PR #12 (`fix: proteger histórico de questões respondidas`) foi mesclado à `main` via squash no commit `c83d8657df1225acb43dcbbd692c341ec462cacc`.
- O CI do HEAD do PR passou em instalação, typecheck, testes unitários e build de produção antes do merge.
- O check `Supabase Preview` associado ao commit integrado foi **ignorado (`skipped`)** porque a criação de branches Preview está desabilitada. Ele não confirma conexão nem execução de migrações; aplicação do schema e testes reais continuam pendentes.
- A migração 0012 agora está na `main`; sua aplicação e validação funcional continuam pendentes.
- A Vercel recusou o deployment do commit integrado por limite diário do plano (`api-deployments-free-per-day`). O deployment de produção READY ainda observado corresponde ao commit anterior `cd1f6393394c8b8875660daf765bb66c8e82904b`.
- A consulta de variáveis Vercel retornou zero variáveis configuradas e zero variáveis ocultas. Configurar `NUXT_SUPABASE_URL` e `NUXT_SUPABASE_ANON_KEY` continua necessário para a aplicação Nuxt usar o Supabase em cada ambiente.
- Próximos passos: confirmar no dashboard Supabase o estado do projeto/branch preview e das migrações; configurar variáveis Vercel; aplicar/validar 0001–0012 no ambiente correto; testar RLS/RPCs com contas estudante e editor.

### 2026-11-06 — auditoria de privilégios e proteção de gabarito
- Encontrada falha de privilégio na migração 0006: authenticated recebeu SELECT em nível de tabela em study_questions, tornando ineficaz a intenção de expor apenas colunas públicas definida em 0002. Isso poderia revelar explicações antes da resposta.
- Preparada migração 0013 para separar explicações em study_question_editorial_details, aplicar RLS exclusiva de editores, preservar explicações existentes e retornar feedback via RPC de submissão.
- Endpoints de administração de questões adaptados para a nova tabela protegida.
- Corrigida também a falta de grants DML em platform_admins; as policies de owner de 0006 permanecem como barreira.
- Criado script SQL de diagnóstico somente leitura em supabase/diagnostics/phase-2-read-only-audit.sql.
- Alterações em revisão na branch fix/admin-role-table-grants; ainda não aplicadas ao Supabase real.

### 2026-11-06 — auditoria do PR #20 e simulados no PR #21
- **PR #20:** integrado em `main` no merge commit `821a9f5`. A migração 0013 e as alterações de isolamento de explicação estão no branch principal. Auditoria desta sessão foi estática; aplicação da migration e teste de vazamento no Supabase continuam não validados.
- **PR #21:** branch `feat/user-exam-simulado` parte do `main` atual e inclui a migração 0013. A auditoria identificou que retries no simulado geravam uma nova chave de idempotência e que a nota ignorava questões não respondidas após o timer; a revisão também não mostrava a resposta escolhida nem a correta.
- **Correções locais:** chave de idempotência estável por questão/alternativa nos fluxos de questões e simulados; nota calculada sobre o total; resumo de questões não respondidas; revisão com resposta marcada e gabarito; interface identifica explicitamente o simulador como modo estudo.
- **Embaralhamento:** substituído `sort(() => Math.random() - 0.5)` por Fisher–Yates para questões e alternativas; teste determinístico cobre preservação dos itens e da lista de entrada.
- **Timer:** extraído para lógica testável; cobertura de contagem, expiração em zero, reinício sem intervalos duplicados e cancelamento no teardown.
- **Validação local:** `nuxt typecheck` passou; Vitest passou com 37 testes em 7 arquivos; `nuxt build` passou. Foram observados avisos de import dinâmico e tempo de callbacks Vite, sem falha.
- **Produção/Preview:** GET `/api/health` respondeu HTTP 200. O Preview do PR #21 em `b5ffc9e` concluiu; não é produção e não valida autenticação, Supabase, RLS, conteúdo ou fluxo de estudo. O HEAD local posterior ainda não tem deploy.
- **API protegida em produção:** GET sem sessão a `/api/study/questions` respondeu HTTP 401 com a mensagem esperada. Login, sessão autenticada, leitura de dados e submissão não foram testados.
- **Banco/segurança:** migrations 0001–0013 estão versionadas, mas aplicação/ledger, grants efetivos, RLS, RPC e isolamento entre estudante/editor não foram validados em banco real. Nenhum conteúdo real foi confirmado.
- **Git/CI:** commits `b5ffc9e`, `4297646`, `aee125a` e `1a2f790` foram enviados ao PR #21. CI e Vercel Preview passaram para `1a2f790`; o Preview não é produção. O `package-lock.json` preexistente não foi incluído.
- **Próximo bloqueio:** obter CI/deploy do HEAD final e executar auditoria SQL/testes de perfis quando houver acesso não privilegiado apropriado ao Supabase; não solicitar service role.
# 2026-12-23 — Neon migration: foundation and verification checkpoint

- Started isolated branch `feat/neon-backend-migration` from `main` at `a02805c` (after PR #78); PR #71 was already merged. Initial commit `ea19cfa` is in draft PR #79.
- Read-only Supabase check: `meaprovae` is `INACTIVE`, so its Auth/database tables could not be queried. `meaprovae-staging` is active but has **0 Auth users, 0 sessions, and no public tables**. Existing account state on the inactive project remains unverified; no migration or write was attempted.
- Added `pg` and Better Auth dependencies and a server-only PostgreSQL pool foundation in `server/utils/database.ts`. It requires `DATABASE_URL`, verifies TLS certificates for remote hosts, caps each serverless pool at five connections, and exposes transaction helpers that set the authenticated database role and request identity locally.
- Added four tests for remote TLS, local disposable PostgreSQL, TLS downgrade rejection, and URL validation. Corrected the existing login HTTP fixture to include its `invalid_credentials` provider code.
- Validation on this branch: Vitest **332/332 passed**; Nuxt typecheck exited successfully with a Vue language plugin resolution warning; production build passed. There is no ESLint script/dependency in `package.json`. No Neon connection or migration execution was possible without a `DATABASE_URL`.
- Remaining migration scope: server endpoints still contain Supabase/PostgREST calls; Supabase Auth endpoints and callback remain in place; SQL migrations still live in `supabase/migrations` and use Supabase roles/Auth. Better Auth is installed but not wired to routes or a versioned schema migration. Supabase removal is **not complete**.
- Next checkpoint: implement the Better Auth PostgreSQL schema and safe versioned migration runner, then convert authenticated server data access to the centralized PostgreSQL layer. Preserve authorization with RLS role context and verify against a disposable PostgreSQL database before removing Supabase dependencies. Do not deploy or apply migrations to a remote database.
- CI run #476 exposed that pnpm 11 had removed the root lockfile `overrides` block while updating dependencies; frozen install failed. Restored the declared overrides in the lockfile. Follow-up CI is pending.

## 2026-12-23 — Neon cutover investigation and blocking data-preservation gate

- User asked to make the Supabase-to-Neon migration functional after reporting `POST /api/auth/register` returns 503. No production request or write was sent.
- Root cause is confirmed: Vercel's configured Supabase URL and PostgreSQL host point to the `meaprovae` Supabase project, which management reported as `INACTIVE`. The deployed register handler still calls Supabase Auth; the new `DATABASE_URL` pool foundation is not used by the auth or domain routes. The 503 is therefore expected from the inactive identity provider.
- Read-only Neon check: project `meaprovae` has a ready `main` branch with no visible application tables. `migration-app-staging` has the application schema, Neon Managed Better Auth, and zero rows in its Auth and application user/data tables. Its Auth configuration is staging-only; it does not make production signup work.
- Attempted to restore the inactive Supabase project for read-only inspection of legacy user/session counts. Supabase rejected the restore because the account reached its active free-project limit. No other project was paused or deleted, and production user/session counts remain unknown.
- **Data-preservation gate:** do not cut over, recreate Auth, or point production to an empty Neon branch until the inactive Supabase project can be restored/read or the owner explicitly confirms its data can be abandoned. Supabase password hashes also cannot be transferred to Managed Better Auth, so the account re-registration/reset strategy must be recorded before cutover.
- No migration code, production configuration, remote schema, or application data was changed in this investigation. The reported 503 remains unresolved until a safe source-data decision and a production Neon branch/configuration are available.
- Next checkpoint: resolve Supabase project recovery/account quota without deleting or pausing another project; then create a dedicated Neon migration branch, port the versioned schema and authorization layer, wire Managed Better Auth while preserving the current UI/API contracts, run disposable-PostgreSQL and end-to-end tests, and stage Vercel variables. Keep production/cutover separate from code validation.

## 2026-12-23 — Neon application cutover implementation

- User confirmed the former Supabase project had no data and authorized Neon as the only backend target. This supersedes the data-preservation blocker above; no legacy accounts or sessions are migrated and no Supabase database write was made.
- Replaced server routes' Supabase SDK calls with centralized `server/utils/neon-data.ts` (Neon Data API/PostgREST + short-lived Managed Auth JWT) and `server/utils/neon-auth.ts` (server proxy for sign-up, sign-in, session, sign-out and password reset). Removed Supabase SSR/client Auth dependencies and stale `supabase/` configuration/diagnostics. Retained only `@supabase/postgrest-js`, the standalone PostgREST protocol client; it does not connect to Supabase services. Removed unused self-managed `better-auth` package; Neon supplies managed Auth.
- Ported all 29 SQL files to `database/migrations`, converted browser anonymous role references to Neon Data API's `anonymous` role, and added the identity bridge from Neon `public.auth_users` to private-compatible `auth.users` FKs expected by existing application schema. Bridge denies browser access, syncs auth projection rows and preserves existing student profile trigger behavior. No account rows or synthetic human review were added to Neon.
- Added `scripts/migrate-neon.mjs`: default dry-run, explicit `--apply`, explicit non-production branch label for remote Neon, TLS certificate verification, advisory lock, per-file transactions and SHA-256 ledger. Blocks branch labels `main`/`production`; operators must independently verify the connection endpoint because a label cannot prove database identity. No remote migrations were run.
- Auth recovery/reset UI and endpoints now use Managed Better Auth semantics. Runtime requires `NEON_AUTH_BASE_URL`, `NEON_DATA_API_URL`, `AUTH_REDIRECT_ORIGIN`; `DATABASE_URL` is used by the migration runner. README, environment and deployment guides now describe Neon and the manual Preview/Auth hosted gate. The prior configured branch-specific Neon service endpoints are validation resources, not production credentials.
- Verification: **313 unit tests / 36 files passed**, Nuxt typecheck passed, production build with `NITRO_PRESET=vercel` passed. Complete SQL suite passed in disposable PostgreSQL 17; real Nuxt ↔ PostgREST 12.2.3 ↔ PostgreSQL 17 ↔ Chromium editorial flow passed with no API mocks: create model, compose, validate, transition, synthetic `changes_requested`, clone/history/snapshot, RLS, write denial, concurrency 200/409, integrity and diverse/overlap diagnostics. The local fixture is explicitly synthetic; `hostedAuth=false`, `realHumanReview=false`.
- Migration runner was tested against a fresh disposable PostgreSQL 17 database: all 29 files applied successfully, and second application verified every checksum and returned `Schema já está atualizado.` No Neon production branch was changed.
- One test-only runtime issue found and fixed: local HTTP URLs on 127.0.0.1 now receive the same dev-only exception as localhost. Remote endpoints still require HTTPS. Build has the existing non-blocking `INEFFECTIVE_DYNAMIC_IMPORT` warning in admin middleware.
- Tool limitations: local package-manager wrapper attempted an automatic install and failed because its home/cache directory is unavailable. Corepack could not download pnpm 9.15.9 because registry network connections were refused, so lock regeneration was unavailable locally. GitHub CI's pinned pnpm install with `--frozen-lockfile` passed; no lockfile update is needed. No ESLint script is defined.
- Configured encrypted Vercel variables `NEON_AUTH_BASE_URL`, `NEON_DATA_API_URL` and `AUTH_REDIRECT_ORIGIN` only for Preview deployments on `feat/neon-migration-completion`, pointing to the isolated validation branch. Production and Development variables were not changed; no `DATABASE_URL` was added and no deployment was manually created. Neon Auth already trusts the configured canonical app origin.
- Still requires hosted verification: wait for/inspect the automatic Vercel Preview (currently no deployment record exists), then test signup/signin/session/logout/reset email with controlled accounts. The Neon DB connection string is privileged and was not fetched or logged. Do not call production cutover complete before this gate.
- CI #480 completed successfully on `6005812` (validate, database and catalog-integration jobs). No automatic Vercel Preview deployment exists yet for this branch, despite branch-scoped Preview variables being ready. Next checkpoint: inspect/enable the normal Git Preview path or await its creation; verify hosted Auth without real-user data and record exact deployment results. Do not set Production variables or apply production migrations without separate approval.
