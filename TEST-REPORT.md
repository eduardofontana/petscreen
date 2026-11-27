# Relatório de validação — Stream Mascots

**Data:** 26 de novembro de 2026. **Resultado:** 30 grupos da suíte completa aprovados, incluindo cinco grupos de segurança e memória. Zero exceções JavaScript e zero requisições HTTP/HTTPS observadas nas páginas. Violações CSP deliberadas foram bloqueadas nos testes de segurança.

A [revisão de segurança](SECURITY-REVIEW.md) descreve as falhas de validação corrigidas, a limpeza de listeners e os resultados de heap após coleta de lixo. Resultados de segurança da cópia extraída do pacote: `test-results/package-security.json`.

A configuração atual inicia apenas Lucifer e impede um segundo mascote. O nome fica oculto por padrão e após restaurar ajustes; o identificador continua na API e no seletor. Os braços permanecem relaxados no descanso e na caminhada. Há três cenas de objetos e sete reações com emoji acima da cabeça, uma reação por vez.

## Ambiente e método

Windows, Node.js 26.13.1 e Google Chrome headless. Páginas abertas diretamente por `file://`, sem servidor. O navegador de teste usou perfil isolado, renderização sem GPU e sandbox interno desativado para permitir a execução no ambiente restrito. Isso não representa o desempenho do OBS com aceleração gráfica.

Comandos desta atualização: `node tools/test.mjs`, `node tools/test.mjs --reactions` e `node tools/test.mjs --security`. Resultados em `test-results/results.json`, `test-results/reactions-results.json` e `test-results/security-results.json`; capturas desktop, mobile, overlay, folha de poses e três cenas ampliadas na mesma pasta. Todos os scripts de runtime também passaram por `node --check`. A exportação estática do rig base permanece a mesma, pois os emojis são elementos separados do SVG do personagem.

O ZIP foi extraído em pastas separadas. Houve 13 verificações de reações/props e, após as correções de segurança, nove verificações de segurança e funcionamento básico na cópia extraída. Evidências em `test-results/package-reactions.json` e `test-results/package-security.json`. O pacote final também tem os arquivos conferidos com SHA-256 contra o código-fonte.

## Testes efetivamente realizados

| Grupo | Resultado observado |
| --- | --- |
| Preview local e demo automático | Somente Lucifer; segundo mascote recusado; protocolo `file:`; rig composto de partes hierárquicas. |
| API, entradas e texto seguro | Todos os métodos públicos presentes; duplicação retorna a instância; nomes inválidos, usuário ausente e cores inválidas são tratados. HTML permanece texto; limite de 50 respeitado. |
| Animações e limites vetoriais | 280 poses dos 14 estados com valores finitos. Pontos amostrados nos caminhos transformados permaneceram dentro do `viewBox`, com margem para contorno. Não é uma prova matemática de todos os instantes possíveis. |
| Movimento e física | Caminhada desloca o personagem; salto atinge aproximadamente 49,8 px e aterrissa; voo temporário chega a cerca de 73 px e retorna ao chão. Sono interrompido por mensagem; fila limitada a cinco mensagens. |
| Comportamento autônomo | Simulação de 100 s apresenta caminhada, observação, corrida, saltos, descanso, sono, dança e confusão em momentos distintos. |
| Adaptador e eventos | Entrada/saída, comando de cor e cinco eventos coletivos exercitados; eventos expiram e partículas são removidas. |
| Pausa, retomada e resize | Relógio para e retoma; evento de fonte invisível suspende a atualização. Preview em 390 × 844 sem overflow horizontal, com mascotes dentro dos limites. |
| Controles do preview | Adição, seleção, mensagem, tamanho, fundo branco, asas no inspetor, limpeza e restauração exercitados. |
| Cadência reduzida e fonte inativa | Em teto de 15 FPS, 800 ms reais produziram 800 ms de simulação nesta execução. Fonte inativa congela o relógio. Cancelar salto durante antecipação impede impulso posterior. |
| Overlay | Fundo computado `rgba(0, 0, 0, 0)`, sem controles e sem barras de rolagem em 1920 × 300. |
| Carga | 1, 5, 20 e 50 mascotes criados e atualizados no navegador; métricas abaixo. |
| Nomes e balões sob carga | Nomes habilitados explicitamente para esse teste: com 50 mascotes, 23 nomes visíveis sem interseções e cinco balões Unicode dentro do palco. O padrão continua com nomes ocultos. |
| Limpeza de ciclo de vida | 20 ciclos de criação/remoção de 50 mascotes: DOM volta de 21 para 21 nós de base, sem mascotes, partículas ou ações coletivas pendentes. |
| Demo desativado | Inicialização de nova instância começa com zero mascotes. |
| Folha de contato | 14 linhas, 92 poses, sem IDs SVG duplicados. |
| Console e rede das páginas | Nenhuma exceção JavaScript; nenhuma requisição de página para HTTP/HTTPS. |
| Cenas de props | Caneca, botão e almofada concluídos nas duas direções, com frases e remoção do objeto ao final. |
| Contatos articulados | Na escala de 180 px, diferença máxima amostrada inferior a 0,01 px entre encaixe da caneca e mão, botão e palma, caneca e boca e apoio da cabeça na almofada. |
| Interrupções de props | Mensagem, salto, evento coletivo, desativação, remoção e limpeza interrompem caneca em uso sem deixar o objeto preso à mão. Mensagem também acorda a pose de almofada. |
| Limpeza de props | 30 ciclos de caneca segurada e remoção completa: DOM de preview retorna de 345 para 345 nós. |
| Agendamento e preview de props | Primeira tentativa dentro de 15–25 s; intervalo após cena dentro de 45–90 s; tipos consecutivos diferentes. Controles manuais e alternância exercitados. |
| Limites e acessibilidade de props | Os três objetos testados em 96 px nas duas bordas; direção escolhida para dentro da tela. Resize válido mantém cena; área estreita cancela e recusa nova cena. Fonte oculta congela a cena. Movimento reduzido remove o efeito do botão. |
| Nomes e controles de reações | Nome oculto ao abrir/restaurar; ativação opcional funciona. Botões de emoji, alternância de reações e restauração exercitados. |
| API e duração de reações | Sete emojis aceitos; entradas inválidas recusadas; substituição reutiliza o mesmo elemento e não interrompe caminhada. Reação expira após dois segundos e é limpa ao remover o mascote. |
| Emojis nos props e nos limites | Caneca 🙄, botão 😈/😇 e almofada 😴 verificados nas duas direções em 96 e 180 px. Balões e reações coexistem sem interseção; área insuficiente oculta a reação. Mensagens prioritárias limpam a reação do prop. |
| Relógio e movimento reduzido | Reação mantém posição/opacidade/tempo enquanto pausada ou com fonte oculta. Com cabeça fixa e movimento reduzido, não há flutuação adicional. Cooldown de 12 s para reações espontâneas exercitado. |
| Segurança e ciclo de vida | Consultas de chaves herdadas recusadas; HTML como texto; mensagens longas e filas limitadas; mensagem expirada apagada; CSP testada; 30 motores destruídos e coletados sem novos listeners/RAF; heap estabilizado após 1.200 ciclos adicionais. |

## Desempenho observado

Leitura aproximada após 1,8 s por quantidade, na fonte de 1920 × 300, sem GPU:

| Mascotes | FPS aproximado | Nós DOM totais |
| ---: | ---: | ---: |
| 1 | 60 | 88 |
| 5 | 60 | 356 |
| 20 | 60 | 1.361 |
| 50 | 46 | 3.371 |

A meta de 60 FPS **não foi atingida com 50 mascotes neste ambiente sem GPU**. As auras já diminuem progressivamente sob carga. Para reduzir custo adicional, desligue a aura, reduza tamanho e limite partículas; o contorno branco permanece disponível.

O valor de heap disponibilizado pelo Chrome foi arredondado para 10 MB em todas as amostras e não permite concluir estabilidade de memória. O teste de ciclos comprova a limpeza dos elementos e das coleções examinadas; não substitui um perfil de memória prolongado.

## Inspeção visual e limitações

As capturas desktop, mobile, folha de poses e cenas dos três props foram inspecionadas. A silhueta preserva corpo preto, cabeça grande, focinho alongado, chifres, olho branco, garras e cauda de seta. Caneca e botão foram posicionados à frente dos pés; o personagem agacha e inclina o tronco para alcançar. A caneca é filha da articulação da mão durante o uso, com dedos na frente do objeto. Na almofada, o ponto de apoio da cabeça acompanha a superfície do objeto.

As capturas atuais também mostram a ausência do nome abaixo do personagem e reações coloridas acima da cabeça. A aparência dos emojis depende das fontes do sistema. Os números de CPU/memória em `test-results/RESOURCE-REPORT.md` são de uma medição anterior a esta atualização; esse benchmark não foi repetido.

- **OBS Studio/CEF real não testado.** A fonte local e os eventos de visibilidade/atividade foram exercitados em Chrome; é necessário conferir no computador usado para transmitir.
- Não foi executada sessão de várias horas nem benchmark em 1440p/4K ou em outros navegadores.
- Não há autenticação, integração real com streaming, sincronização entre painel e OBS, persistência de sessões ou áudio.
- Os props são cenas procedurais, sem IA nem um sistema geral de colisões para objetos. A duração total varia com a aproximação. Em telas pequenas demais, a interação é adiada ou cancelada.
- A folha de contato é vetorial e estática. Mostra articulações do salto/voo; a trajetória física deve ser observada no preview.
- Balões mostram até cinco linhas; o texto completo continua disponível na mensagem interna e no atributo de título. Há limites de fila e quantidade visível para preservar o espaço da transmissão.
- Com excesso de espectadores em largura pequena, nomes são ocultados e a separação física disponível diminui. Tamanhos maiores pedem fonte mais alta e ajustes de quantidade/profundidade.

As capturas PNG são evidências de teste. O personagem e suas animações em execução usam exclusivamente SVG e JavaScript.
