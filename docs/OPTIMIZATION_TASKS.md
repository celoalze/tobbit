# Plano de otimizacao e confiabilidade

Contrato: canais sao perfis existentes. Reposts, quotes e replies continuam fora da inbox. Nenhum sistema paralelo de canais foi criado.

- [x] 1. Desbloquear startup/build removendo carregamento de fonte sem uso e referencia a arquivo removido.
- [x] 2. Limitar e cancelar filas de rede; evitar tarefas antigas ocupando vagas.
- [x] 3. Preservar cooldown/backoff entre reinicios de workers e integrar polling da inbox ao agendador compartilhado.
- [x] 4. Validar e limitar persistencia; separar dados privados por conta e reduzir snapshots/caches desnecessarios.
- [x] 5. Reaproveitar resultados de timeline nos caches por perfil e impedir substituicao por heads antigos.
- [x] 6. Refatorar BFF em camadas tipadas, com coalescencia, cache limitado, armazenamento compartilhado opcional e instrumentacao sem tokens.
- [x] 7. Adicionar regressao, carga local reproduzivel e verificacao de TypeScript para backend e testes.
- [x] 8. Executar testes e exports web/Android/iOS; registrar evidencias e limites de infraestrutura/dispositivos.
- [x] 9. Aplicar correcoes de dependencias dentro das faixas compativeis e repetir a validacao afetada.

## Resultado final em 2026-10-09

| Verificacao | Resultado |
| --- | --- |
| TypeScript app + backend | Aprovado |
| TypeScript testes | Aprovado |
| Jest | 102 testes, 22 suites, todos aprovados |
| Export web | Aprovado em dist |
| Export Android | Aprovado em .expo/validation/android |
| Export iOS | Aprovado em .expo/validation/ios |
| Diff whitespace | Aprovado |
| Dependencias | Zero alertas criticos; permanecem 47 altos e 16 moderados |

Os exports foram repetidos depois das atualizacoes compativeis de dependencias. A CI foi configurada para reproduzir os checks; sua execucao remota nao foi verificada. Nenhum componente visual central foi alterado nesta fase; a suite existente nao possui snapshots.

## Carga local

| Cenario | Pedidos | Chamadas upstream | Resultado |
| --- | --- | --- | --- |
| Mesma sessao | 1.000 | 1 | 1.000 respostas 200; 999 pedidos coalescidos |
| 16 sessoes isoladas | 400 | 16 | 400 respostas 200; sem mistura entre contextos |
| 128 trabalhos distintos simultaneos | 128 | 64 | 64 respostas 200 e 64 respostas 503 controladas |

Script: scripts/load-inbox.mjs. Resultado estruturado: VALIDATION_RESULTS.json. Processo unico, upstream simulado e nenhuma carga contra servicos reais. Todas as filas pendentes terminaram vazias.

## Pendencias de validacao e infraestrutura

- [ ] Provisionar cache distribuido privado e validar Redis REST real, latencia, custos e indisponibilidade. O adaptador esta implementado/testado; nenhum servico foi conectado.
- [ ] Validar multiplas instancias sob carga realista, limites do PDS, p95/p99, egress/DNS, capacidade e custo. O cache compartilhado nao fornece lock distribuido para misses simultaneos.
- [ ] Validar autenticacao, retomada e navegacao em aparelhos reais nas tres plataformas; gerar binarios assinados quando for preparar distribuicao.
- [ ] Tratar os 63 alertas de dependencias restantes em uma revisao de compatibilidade do SDK/toolchain. npm audit fix sem force foi aplicado; alternativas propostas incluem mudancas de SDK e ate downgrade do Expo para 44. Nao representam correcoes automaticamente seguras para Expo 57.

Aviso de build remanescente: multiformats/sha2-browser.js usa fallback de resolucao por arquivo. Os exports concluem, mas o aviso nao foi escondido com uma alteracao global do resolver.

A capacidade para milhoes de usuarios simultaneos nao foi certificada. SCALE_AND_RELIABILITY.md descreve o custo do polling e as fronteiras atuais do cache, da persistencia e do bootstrap.
