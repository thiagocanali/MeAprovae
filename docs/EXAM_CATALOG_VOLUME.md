# Medição reproduzível de volume — 28/11/2026

`pnpm test:catalog-volume` cria **um PostgreSQL 17 novo e descartável**, aplica o schema proposto e gera somente fixtures: 2.000 modelos multidisciplinares em draft, 5.000 questões, 40.000 itens e 50 lotes de procedência sintética. Não aceita URL de banco existente, não acessa Supabase hospedado e remove apenas o próprio contêiner ao terminar. Precisa de Docker local e Node; não depende de Chromium ou credenciais externas.

O ensaio consulta a RPC de qualidade como `authenticated` com papel editorial no banco. Confere os resultados esperados do cenário: sete outros modelos com os mesmos IDs e 39 com famílias de origem compartilhadas. A própria linhagem permanece excluída. As fixtures não têm revisão humana, direitos verificados ou conteúdo resolvível/publicável; não são um novo banco de questões do produto.

Após aquecimento, executa três `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` e salva planos e resumo no diretório temporário informado na saída. A execução local do script versionado mediu **166,454 / 199,238 / 196,977 ms** de execução PostgreSQL. Um ensaio manual anterior mediu 189–201 ms. São amostras locais, aquecidas, com distribuição controlada: não medem latência de API, Auth, rede, tráfego simultâneo, cold cache, custo hospedado ou SLA. Não extrapolar linearmente para milhões de questões.

Não há limite de tempo rígido para aprovação: evitar testes intermitentes por hardware da CI. Contagens e correção são obrigatórias; os tempos ficam como evidência. A CI executa o cenário após o fluxo integrado e anexa somente resumos/planos sintéticos, sem JWTs, cookies ou credenciais.

Artefatos locais: `/workspace/work/catalog-phase11-2026-11-28`. Continuar a homologação com volume e distribuição representativos, concorrência real e métricas de ambiente autorizado antes de implantar. As restrições de publicação e revisão de schema/RLS da #71 continuam vigentes, e a #66 não é modificada por este teste.

Validação remota: [CI #457](https://github.com/thiagocanali/MeAprovae/actions/runs/46193885013) aprovada sobre `8c600b1`, com execução do cenário e artefatos publicados no próprio run. Isso é evidência de teste em infraestrutura de CI, não homologação de produção.
