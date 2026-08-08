# Gym Circle — Gate 0 e auditoria de capacidade para 1.000 usuários simultâneos

Data da captura: 8 de agosto de 2026

Escopo: produção Vercel + Supabase, checkout local e caminhos críticos do app

Status do release atual: **verde**

Status da capacidade de 1.000 usuários: **não comprovada**

Status para publicar a frente local de importação de corrida: **bloqueado**

## Resumo executivo

O incidente de build que mantinha a produção em um commit antigo foi corrigido e o
release atual está saudável. `main` e `origin/main` estão alinhados em `f04823c`, o
deployment de produção está `READY`, o feed autenticado abriu sem erros de console e
as rotas `/` e `/reset-password` responderam normalmente.

Isso fecha o **Gate 0 de recuperação do release**. Não fecha ainda o gate técnico de
migrations/types nem certifica capacidade. O banco atual é pequeno, mas o aplicativo
amplifica cada abertura e cada evento Realtime em chamadas demais. O primeiro limite
provável para 1.000 usuários ativos é o Supabase/Realtime, e não a Vercel.

Os principais bloqueadores são:

1. aproximadamente 30–35 operações Supabase num boot/refresh completo;
2. 18 assinaturas `postgres_changes`, 17 sem filtro de usuário/entidade;
3. dez tipos de mudança capazes de disparar novamente a hidratação completa;
4. feed e perfil carregando rota e séries completas em superfícies de lista;
5. `user_stats_live` recalculando estatísticas por usuário através de uma função
   lateral em leituras frequentes;
6. `database.types.ts` muito atrás do schema de produção;
7. histórico local/remoto de migrations divergente, inviabilizando `db push` amplo;
8. 16,54 GiB no bucket de posts, dos quais 16,24 GiB são vídeos;
9. 34 vulnerabilidades registradas pelo `npm audit`, incluindo duas críticas
   transitivas, que exigem triagem e upgrades controlados;
10. importação de corrida ainda pode persistir texto OCR não mapeado e não está pronta
    para a migration de proveniência.

Nenhum teste de carga foi disparado contra produção, nenhum dado foi alterado e
nenhuma migration foi aplicada nesta auditoria.

## 1. Gate 0 — release atual

### 1.1 Causa do build quebrado

O commit publicado exportava três módulos de corrida que existiam apenas no worktree
local e não estavam versionados. Em checkout limpo a Vercel não conseguia resolver:

- `running-import-dictionary`;
- `running-prescription`;
- `running-prescription-parser`.

O hotfix `f04823c` removeu somente esses exports do commit publicado. Os exports foram
mantidos como alteração local não commitada para não quebrar o trabalho em andamento.

### 1.2 Evidências do release

- commit publicado: `f04823c` (`fix(build): isolate unpublished running imports`);
- deployment: `dpl_F1P6uTXNf3HYZ54SAwvtZ2wG6YEP`;
- estado: `READY`;
- aliases de produção apontando para o deployment novo;
- `npm run check:main`: aprovado;
- TypeScript web: aprovado;
- lint: aprovado;
- testes: 106 arquivos e 816 testes aprovados;
- build em checkout limpo com as variáveis públicas de runtime presentes: aprovado;
- `git diff --check`: aprovado;
- smoke autenticado: feed, stories, posts, check-ins, mapa e carrosséis carregaram;
- console no smoke: zero erros e zero warnings;
- Vercel nos últimos sete dias: 5.331 respostas observadas, todas HTTP 200 e nenhum
  cluster de runtime error.

### 1.3 Reprodutibilidade ainda amarela

Sem `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`, o build limpo tenta
pré-renderizar `/reset-password`; o root não instala o provider e o hook de autenticação
lança. Produção tem as variáveis e a rota está saudável. O menor hardening futuro é um
`layout.tsx` server-side nessa rota com `dynamic = "force-dynamic"`.

Esse ajuste não é bloqueador do release atual, mas deve entrar no próximo hotfix de
infra para o build falhar por configuração ausente de forma previsível.

## 2. Estado protegido do worktree

O checkout continua propositalmente sujo. Não foi usado `git add .` e ficaram fora do
release:

- importação e ontologia de corrida;
- redesign do recap;
- Edge Function e migration de limpeza de legendas;
- arquivo Xcode com `DEVELOPMENT_TEAM` local;
- `android/.idea/`;
- `ios/App/App/config 2.xml` e `config 3.xml`;
- documentos e fixtures ainda não versionados.

Há callers tracked que dependem de módulos untracked. Um build do checkout sujo pode
passar enquanto a Vercel falha. Cada frente deve ser publicada como conjunto coerente:
caller, módulos, testes, dependência e migration correspondente.

## 3. Migrations e tipos

### 3.1 Divergência de migrations

Produção possui o modelo de corrida `20260723191546`, mas não possui a migration local
`20260723194102_running_workout_import_source_metadata.sql`. A RPC live ainda grava
`source = 'manual'` e `source_metadata = {}`.

Também há versões remotas particionadas das migrations de captions e uma versão remota
de purge diferente da versão local. Portanto:

- não executar `supabase db push` amplo;
- não executar `migration repair` por aproximação;
- mapear cada objeto e checksum;
- aplicar somente uma migration revisada e testada por vez.

### 3.2 Tipos de banco estão desatualizados

Uma geração read-only contra produção encontrou 130 objetos tipáveis entre tabelas,
views e funções. O arquivo atual reconhece 49; 81 objetos live não aparecem no contrato
versionado. Entre eles estão feed, running plans, modalidades, conversas, catálogo e
workspaces.

O arquivo deve ser regenerado numa entrega isolada **depois** de reconciliar migrations,
seguida por TypeScript, testes e revisão dos callers. Não substituir o arquivo no mesmo
commit de features.

### 3.3 Bloqueadores da importação de corrida

Antes de aplicar a migration de `source_metadata`:

- remover `sourceText` e `unparsedLines` do payload persistente ou armazená-los apenas
  mediante consentimento/contrato explícito;
- evitar que a AST fique obsoleta quando um plano importado é reaberto e editado;
- definir como `professional` e `ai` são validados sem tornar esses planos impossíveis
  de editar;
- adicionar testes SQL/RLS com duas contas, tamanho máximo e update;
- testar XLSX real e OCR no browser/WebView; os testes atuais não comprovam esses casos.

## 4. Baseline de produção

Os dados abaixo são leituras pontuais ou acumuladas; não representam um teste de carga.

### 4.1 Produto e banco

| Métrica | Valor |
|---|---:|
| Perfis ativos | 41 |
| Posts | 309 |
| Atividades | 64 |
| Follows | 205 |
| Stories | 261 |
| Mensagens diretas | 138 |
| Usuários com atividade em 30 dias | 15 |
| Tamanho do banco | 67,71 MiB |
| `max_connections` | 90 |
| Conexões no snapshot | 33 |
| Ativas no snapshot | 2 |
| Idle/ClientRead no snapshot | 29 |
| Deadlocks acumulados | 0 |

As conexões idle aguardando `ClientRead` não são locks. O snapshot não mostra saturação,
mas a cardinalidade atual é pequena demais para extrapolar 1.000 usuários.

Desde 30 de abril, `pg_stat_database` acumulou aproximadamente 119,65 GiB em 33.042
arquivos temporários. É necessário medir o delta por cenário para descobrir quais RPCs
fazem spill; o acumulado não permite atribuição segura.

### 4.2 Consultas acumuladas

`pg_stat_statements` foi resetado em 6 de maio e mistura versões antigas e atuais. Ele
serve para priorização, não para certificar a latência atual.

| Operação | Calls | Média acumulada |
|---|---:|---:|
| `get_profile_posts` (variante 1) | 54.120 | 1.174 ms |
| `get_profile_posts` (variante 2) | 35.070 | 1.076 ms |
| `get_home_feed` | 981 | 313 ms |
| `get_home_checkins` | 1.844 | 161 ms |
| `get_home_activities` | 1.681 | 158 ms |
| `get_user_suggestions` | 2.156 | 127 ms |
| `get_story_tray_lightweight` | 3.037 | 69 ms |

Há sinais fortes de amplificação:

- `profiles`, com poucas dezenas de linhas, acumulou mais de 50 milhões de scans
  sequenciais;
- `gyms`, com cerca de 30 linhas, acumulou aproximadamente 3,8 milhões;
- `activities`, com 64 linhas, acumulou aproximadamente 1,39 milhão;
- `user_stats_live` chama `private.calc_user_stats` via lateral em cada usuário
  retornado, tornando leituras de feed/perfil dependentes de recálculo histórico.

### 4.3 Logs recentes

Na amostra mais recente de 100 requests da API Supabase não houve 4xx/5xx. Nos 100
logs Postgres mais recentes havia 53 erros:

- 49 tentativas com UUID de fixture inválido (`user-edu`);
- 3 violações do contrato de reply de story em mensagens;
- 1 chamada inválida de `round(double precision, integer)`.

Esses erros não derrubaram o release, mas devem ser eliminados para não poluir alertas
e para evitar retry/ruído em teste de capacidade.

Nas Edge Functions recentes:

- `send-push`: média aproximada de 476 ms;
- `media-cleanup`: média aproximada de 2,80 s e máximo de 3,86 s;
- amostra sem respostas de erro.

### 4.4 Advisors do Supabase

O advisor de performance retornou 65 itens informativos: 64 índices ainda não usados e
um aviso de que o Auth está configurado com teto absoluto de dez conexões. Índice não
usado não deve ser removido automaticamente; primeiro é preciso medir a janela atual e
identificar índices recém-criados ou destinados a fluxos pouco frequentes.

O advisor de segurança retornou:

- duas tabelas com RLS e nenhuma policy (`gym_place_external_refs` e
  `push_delivery_logs`), o que pode ser deny-all intencional, mas requer validação de
  grants e acesso backend;
- dez funções `SECURITY DEFINER` executáveis por `authenticated`. Várias são RPCs
  self-service intencionais, portanto não se deve revogar em lote. Cada uma precisa de
  auditoria de `auth.uid()`, ownership, `search_path` e grants.

## 5. Storage e mídia

| Classe | Objetos | Volume | p50 | p95 | Máximo |
|---|---:|---:|---:|---:|---:|
| Vídeos em posts | 233 | 16,24 GiB | 57,01 MiB | 171,72 MiB | 385,78 MiB |
| Imagens em posts | 811 | 0,31 GiB | 0,09 MiB | 1,83 MiB | 7,22 MiB |

Vídeo já é um gargalo concreto. A aplicação envia o arquivo integral e gera apenas o
poster localmente. Antes de escala, é necessário:

- teto de upload menor por modalidade de mídia;
- transcodificação para codec, resolução e bitrate conhecidos;
- poster/thumbnail confiável no servidor;
- upload multipart/resumível quando necessário;
- budgets de storage e egress;
- limpeza incremental, sem varrer todo o bucket indefinidamente.

## 6. Amplificação no cliente e Realtime

### 6.1 Boot

Uma abertura/refresh completo dispara aproximadamente 30–35 operações Supabase:
perfil, estatísticas, follows, três superfícies de feed, stories, bloqueios, mutes,
streak, catálogos, sugestões, gyms, dias ativos, mídia, notificações e conversas.

Mil cold boots concentrados podem representar 30–35 mil operações antes de imagens,
vídeos e eventos Realtime.

### 6.2 Realtime

O hook social mantém 18 bindings `postgres_changes`; 17 são amplos. Dez tabelas podem
disparar uma nova hidratação crítica/secundária completa. Uma única publicação visível
a 1.000 clientes pode produzir:

1. autorização/fanout para cada assinante;
2. callback em cada cliente;
3. dezenas de leituras novas por cliente.

Esse é o risco P0 de escala. A meta deve ser:

- canal filtrado por usuário/conversa/entidade;
- atualização local do item afetado;
- invalidação somente da superfície necessária;
- Broadcast privado ou re-streaming para eventos amplos, em vez de Postgres Changes
  global;
- no máximo 4–8 operações para entregar o shell/feed útil.

O plano Pro inclui [franquia de 500 conexões Realtime de
pico](https://supabase.com/docs/guides/realtime/pricing); ultrapassar isso tem cobrança
adicional e limites operacionais precisam ser confirmados antes do teste.

## 7. Mudanças necessárias antes do teste de 1.000

### P0 — reduzir amplificação

1. Fatiar `useSupabaseSocial` por domínio: feed, stories, chat, notificações e perfil.
2. Remover refresh global causado por Realtime.
3. Criar bootstrap agregado e paginado com 4–8 operações críticas.
4. Adiar sugestões, notificações, chat, catálogo de gyms e histórico completo até a
   tela correspondente ou idle time.
5. Usar cursores compostos `(created_at, id)` e aplicar cursor também em fallbacks.
6. Criar RPCs de card sem `route` e sem `strength_sets`; carregar detalhe sob demanda.
7. Materializar ou atualizar incrementalmente likes, comentários e previews.
8. Substituir cálculo live de streak/estatísticas nas listas por dados incrementais
   consistentes.

### P1 — treino, mídia e jobs

1. Evitar reconstruir todo o histórico de streak/PR em cada finalização.
2. Cachear catálogo de exercícios/modalidades e estatísticas derivadas.
3. Implementar transcodificação e limites reais de vídeo.
4. Tornar `media-cleanup` incremental com cursor/fila.
5. Corrigir os três grupos de erro Postgres observados.
6. Triar dependências: o audit atual reporta 34 vulnerabilidades (1 low, 10 moderate,
   21 high e 2 critical), sem executar `audit fix --force`.

### P2 — Vercel e Places

1. Tornar compartilhados cache, rate limit e circuit breaker de Places; hoje são mapas
   em memória por instância.
2. Mockar Nominatim/Overpass no teste; nunca gerar carga artificial nesses serviços.
3. Avaliar shell estático/edge cache onde a personalização não for necessária.
4. Centralizar telemetria de RPC, payload, cache, fanout e upload.

## 8. Plano de teste controlado

### 8.1 Ambiente

- branch/projeto Supabase dedicado, schema igual e sem dados pessoais;
- deployment staging separado;
- fixtures sintéticas com cardinalidade representativa;
- mocks para Places, APNs e terceiros;
- confirmação de plano, spend cap, quotas Realtime e budget;
- autorização prévia para qualquer carga volumétrica na Vercel.

O [checklist de produção do
Supabase](https://supabase.com/docs/guides/deployment/going-into-prod) recomenda carga
em staging com ferramentas como k6. A [política de load testing da
Vercel](https://vercel.com/kb/guide/what-s-vercel-s-policy-regarding-load-testing-deployments)
permite load test volumétrico apenas em Enterprise ou mediante coordenação comercial;
portanto o teste não deve apontar para produção nem ser executado sem aprovação.

### 8.2 Dataset mínimo sugerido

- 10 mil perfis;
- 1 milhão de follows com distribuição assimétrica;
- 500 mil posts;
- 5 milhões de likes;
- 1 milhão de comentários;
- 500 mil atividades com payload p50/p95;
- 2 milhões de dias ativos;
- stories, conversas e notificações proporcionais;
- mídia sintética pequena, com teste de vídeo separado.

### 8.3 Rampas e cenários

1. microbenchmark de cada RPC quente;
2. rampas de 25, 50, 100, 250, 500, 750 e 1.000 usuários;
3. cold boot 0→1.000 em dez minutos;
4. burst 0→1.000 em 60 segundos;
5. 1.000 sockets por 60 minutos;
6. fanout social com 1, 5 e 10 writes/s;
7. feed, perfil, stories e chat;
8. finalização idempotente de treino;
9. uploads controlados em execução separada;
10. soak de quatro horas após o teste de 60 minutos passar.

Mix inicial até existir telemetria real:

- 35% feed/scroll;
- 20% treino ao vivo;
- 15% stories;
- 10% perfil;
- 10% chat;
- 5% likes/comentários/follows;
- 5% Places/upload mockado.

## 9. Critérios para afirmar capacidade

| Dimensão | Gate |
|---|---|
| Feed útil | p95 ≤ 2,5 s aquecido; ≤ 4 s frio |
| RPC feed | p95 ≤ 500 ms; p99 ≤ 1 s |
| Perfil | p95 ≤ 800 ms; p99 ≤ 1,5 s |
| Writes sociais | p95 ≤ 800 ms |
| Finalização | p95 ≤ 1,5 s; idempotência 100% |
| Sucesso | ≥ 99,5%; timeout < 0,1% |
| Realtime | 1.000 conexões estáveis por 60 min |
| Entrega Realtime | p95 ≤ 2 s; perda/duplicação < 0,1% |
| Banco | CPU sustentada < 70%; pools < 70%; deadlocks zero |
| Amplificação | boot ≤ 8 operações; sem refresh global por write |
| Cliente | INP p75 < 200 ms; LCP p75 < 2,5 s |
| Soak | 4 h sem crescimento de latência, filas ou conexões |

Abortar se por três minutos CPU passar de 85%, pool superar 80%, p99 passar de 5 s,
erros passarem de 2%, Realtime indicar excesso de conexões ou lag superar 5 s.

## 10. Decisão do gate

### Fechado

- recuperação do build e deployment;
- alinhamento `main == origin/main`;
- validação automatizada limpa;
- smoke autenticado de produção;
- preservação das frentes locais fora do release.

### Aberto antes da próxima publicação ampla

- reconciliar migrations por objeto/checksum;
- regenerar tipos numa entrega isolada;
- corrigir privacidade/proveniência da importação de corrida;
- eliminar amplificação P0 de boot e Realtime;
- triagem de dependências;
- QA físico específico das frentes que ainda aguardam publicação.

### Capacidade

O Gym Circle **não pode ser anunciado hoje como pronto para 1.000 usuários simultâneos**.
O objetivo fica aceito como meta mensurável. O gate só muda para aprovado depois de
1.000 conexões, mix realista e todos os SLOs sustentados por pelo menos 60 minutos em
ambiente autorizado, seguidos por soak de quatro horas.
