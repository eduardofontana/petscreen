# Revisão de segurança e retenção de memória

Revisão do código e testes locais em 26/11/2026, antes da publicação desta atualização. A suíte completa passou em **30 grupos de testes**; resultados reproduzíveis em `test-results/results.json`.

## Problemas reproduzidos e corrigidos

| Área | Problema observado | Correção |
| --- | --- | --- |
| Configuração | Chaves herdadas, como `constructor` e `__proto__`, causavam exceções ao serem confundidas com configurações conhecidas. | Consultas limitadas às propriedades próprias das tabelas de configurações e intervalos. |
| Comandos e estados | Comandos desconhecidos com nomes do protótipo podiam causar exceção; estados herdados podiam ser aceitos. | Comandos, aliases e animações aceitam somente chaves explicitamente cadastradas. |
| Ciclo de vida | O listener de `pagehide` registrado pelo aplicativo não era removido quando o motor era destruído manualmente. | Listener identificado e removido em `destroy()`; destruição idempotente, sem reativação por `spawn()` nem novo RAF após descarte durante atualização. |
| Mensagens longas | A truncagem criava um array de todos os caracteres antes de aplicar o limite, podendo gerar alocação desnecessária para entradas grandes. | Iteração Unicode limitada ao tamanho configurado, antes de validar e enfileirar; comandos limitam texto e quantidade de argumentos. |
| Retenção de texto | Um balão expirado podia manter a última mensagem invisível no conteúdo e no título do elemento. | Expiração e remoção limpam conteúdo, título, origem e cache textual do balão. |

As primeiras falhas eram de validação/robustez da API. Não foi observado acesso remoto ao motor nem modificação do protótipo global nos casos examinados. A versão atual não tem integração de chat conectada, autenticação ou servidor próprio.

## Proteções verificadas

- Nomes, mensagens e emojis usam `textContent`; entradas HTML/SVG foram exibidas literalmente, sem criar elementos executáveis.
- Cores aceitam somente hexadecimal de seis dígitos; acessórios e reações têm listas explícitas.
- Nomes usados como `__proto__`, `constructor` e `toString` são tratados como identificadores pelo `Map` de mascotes.
- Fila individual limitada a cinco mensagens e texto limitado a 120 pontos de código Unicode por padrão. Testadas saturação e truncagem de entrada com um milhão de emojis, sem quebrar pares substitutos.
- Overlay, preview e folha de poses têm política CSP: scripts locais, sem scripts inline, objetos embutidos, alteração de URL-base, envio de formulários ou conexões de rede pelo aplicativo. Estilos inline permanecem permitidos para posicionamento e animação.
- Scripts inline, alteração de base e conexão de teste `data:` produziram violações CSP e foram bloqueados no navegador de teste. O teste de conexão não enviou dados a um servidor externo.
- Nenhuma requisição HTTP/HTTPS de página observada na suíte. O runtime não contém `eval`, `new Function`, inserção de HTML de espectadores ou armazenamento de conversas em `localStorage`/`sessionStorage`.
- Perfis temporários do navegador e pastas de empacotamento não são enviados ao GitHub. Arquivos de fonte selecionados passam por uma busca de padrões de tokens e chaves privadas antes do envio; isso não equivale a um scanner universal de segredos.

## Testes de memória e limpeza

No Chrome headless, com coleta de lixo solicitada pelo DevTools, foram executados 400 ciclos de aquecimento e mais **1.200 criações/remoções de mascotes**, incluindo mensagens e reações.

| Ponto da medição | Heap JavaScript usado | Elementos DOM restantes | Mascotes restantes |
| --- | ---: | ---: | ---: |
| Após aquecimento | 1.403.740 bytes | 345 | 0 |
| Após mais 400 ciclos | 1.488.116 bytes | 345 | 0 |
| Após mais 800 ciclos | 1.487.688 bytes | 345 | 0 |
| Após mais 1.200 ciclos | 1.487.880 bytes | 345 | 0 |

O crescimento inicial foi de aproximadamente 82 KiB, seguido de estabilização: as três últimas amostras ficaram próximas de 1,49 MB decimais. Partículas e ações pendentes retornaram a zero. Não houve crescimento sustentado de heap ou acúmulo de elementos nessa sequência.

Também foram criadas e destruídas 30 instâncias de `MascotManager`, cada uma com listener de página e um mascote. As **30 instâncias foram coletadas**, verificadas por `WeakRef` após GC; nenhuma deixou RAF pendente. As contagens de listeners de visibilidade, atividade do OBS e fechamento da página permaneceram iguais antes e depois. Chamadas repetidas de destruição não recriaram recursos, e `spawn()` após destruição foi recusado.

Reproduzir com `node tools/test.mjs --security`. Os testes de CSP provocam violações intencionais, registradas como resultados do teste; não são erros de funcionamento normal da página.

## Limites desta revisão

Esta é uma revisão local com testes direcionados, não uma auditoria independente nem garantia de ausência de vulnerabilidades. Não foram medidos vazamentos de memória nativa/VRAM, execução de várias horas, jogo concorrente ou OBS/CEF real. As medições de CPU/RAM em `test-results/RESOURCE-REPORT.md` são anteriores às atualizações de emojis e segurança.

O motor espera que os arquivos locais e os scripts que chamam sua API sejam confiáveis. A API não é uma fronteira de autenticação. Futuras integrações com plataformas ou serviços de IA precisam revisar autenticação, limites de entrada e permissões de rede; a CSP atual bloqueia conexões por padrão. Os helpers de teste usam Chrome isolado sem sandbox interno para funcionar no ambiente restrito; isso não altera configurações de segurança do OBS nem adiciona esses argumentos ao overlay.
