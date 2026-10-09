# Tobbit: velocidade, estabilidade e escala

## Contrato de produto

Canais continuam sendo perfis AT Protocol existentes, associados pelos follows. A inbox mostra atualizacoes originais, sem reposts, quotes ou replies. Nenhum cadastro paralelo de canais foi criado.

## Mudancas implementadas

- Rede: limitador com seis vagas, fila limitada, cancelamento de tarefas enfileiradas e liberacao de capacidade apos falhas. Follows paginados, deadlines e protecao contra cursor repetido.
- Heads: cache por conta/perfil, validade de dez minutos, resultados progressivos, reaproveitamento da timeline e preservacao de resultados parciais. Busca limitada a tres paginas de dez registros por perfil, sem posts fixados.
- Polling: agendador compartilhado serial, jitter, backoff e Retry-After preservado durante background/resume. Inbox, mensagens e read state abortam trabalho no cleanup e suspendem polling no background.
- Mensagens: bootstrap do cursor seguido de deltas; revisoes dos eventos consumidos controlam o progresso. Criacoes atualizam caches completos; alteracoes que exigem reconciliacao invalidam os caches correspondentes.
- Persistencia: heads validados, no maximo 250 entradas, um milhao de caracteres no total e 32 mil por snapshot. React Query persiste apenas preferencias com chave por conta. Dados de outra conta nao aparecem durante a troca de sessao.
- Startup: referencia a SpaceMono removida, pois a fonte nao era utilizada e o arquivo havia sido removido do checkout.
- BFF: handler, agregador e cache separados; quatro paginas de cinquenta registros, budget upstream de dois segundos, cursor da ultima pagina concluida e respostas parciais sem cache. Redirects nao sao seguidos.
- Cache de backend: single-flight por instancia, TTL de dez segundos, LRU de 256 entradas, quatro milhoes de caracteres, payload individual de ate um milhao e 64 trabalhos distintos pendentes. Sobrecarga responde 503 com Retry-After. Chaves incluem digest da sessao, parametros e PDS; dados privados nao sao reutilizados entre sessoes.
- Instrumentacao: Server-Timing, X-Tobbit-Upstream-Calls e X-Tobbit-Cache, sem registrar tokens.
- CI: diretorio reconhecido pelo GitHub, Node 22, Jest sem watch, TypeScript do app/backend e testes, carga local e exports nas tres plataformas.

## Cache compartilhado opcional

O adaptador Redis REST e configurado somente no servidor por TOBBIT_CACHE_REST_URL e TOBBIT_CACHE_REST_TOKEN. Nunca use prefixo EXPO_PUBLIC para essas credenciais. O armazenamento deve ser privado e confiavel: contem respostas autenticadas de timeline. Operacoes usam GET/SET com PX e timeout de 200 ms; falhas/corrupcao fazem fallback para o upstream.

Protocolo do adaptador: https://upstash.com/docs/redis/features/restapi

A camada compartilhada reaproveita respostas concluidas entre instancias. Single-flight e cooldown continuam locais a cada instancia; nao existe lock distribuido para misses simultaneos. O budget de dois segundos comeca antes da consulta ao cache; gravacao remota pode acrescentar ate 200 ms a resposta. Nenhum Redis real foi provisionado ou conectado nesta execucao.

## Evidencias e reproducao

Veja OPTIMIZATION_TASKS.md para o resultado final. Comandos: npx tsc --noEmit; npx tsc --project tsconfig.tests.json --noEmit; npm test -- --watchAll=false --runInBand; node scripts/load-inbox.mjs; npm run build:web; npx expo export --platform android --output-dir .expo/validation/android; npx expo export --platform ios --output-dir .expo/validation/ios.

O script de carga roda em processo unico com fetch simulado: nao envia trafego a usuarios ou PDS reais. As assercoes verificam coalescencia, isolamento e sobrecarga, nao capacidade de infraestrutura.

## Limites e capacidade para milhoes

Um milhao de clientes ativos com polling da inbox a cada 60 segundos implica cerca de 16.667 solicitacoes por segundo, antes de latencia e jitter. Mensagens a cada 15 segundos implicam cerca de 66.667 ciclos por segundo; dentro de conversas o intervalo e cinco segundos. Esses ciclos podem gerar varias chamadas upstream. Suspensao, cache e backoff reduzem carga real, mas nao eliminam esse custo.

A certificacao de escala exige ambiente distribuido, limites/contratos do upstream e medicao de p95/p99, erros, memoria, saturacao, hit rate e custo sob carga realista. Antes disso, infraestrutura de leitura publica por DID pode reutilizar os mesmos perfis e posts; campos privados do viewer devem continuar separados. Um indice compartilhado por perfil nao foi implementado nem provisionado nesta etapa.

O bootstrap ainda consulta perfis quando seu cache expira. A busca limitada pode nao encontrar um post original atras de mais de trinta registros filtrados. O limite de 250 snapshots protege startup/armazenamento e nao limita follows nem a lista em memoria. POST autenticado com Cache-Control private nao representa cache de CDN compartilhado.

A validacao de URLs bloqueia HTTPS invalido, credenciais, redirects e varios destinos locais literais. Ela nao substitui protecao de egress/DNS contra destinos privados resolvidos por hostname. Exports nao comprovam instalacao, autenticacao real, UX em aparelhos ou binarios assinados. A auditoria de dependencias tem resultado separado no checklist; ela nao representa auditoria completa de seguranca.
