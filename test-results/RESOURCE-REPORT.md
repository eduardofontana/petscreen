# Consumo medido — um mascote com props

Esta medição foi realizada antes da atualização que oculta nomes e adiciona emojis. O benchmark de CPU/memória não foi reexecutado para essa atualização; os números abaixo documentam aquela versão.

Medição local realizada em 26/11/2026 com `node tools/benchmark.mjs`. Dados completos e amostras de aproximadamente um segundo: [resource-benchmark.json](resource-benchmark.json).

## Ambiente

- AMD Ryzen 5 5600X, 12 threads lógicos; 31,91 GiB de RAM identificados.
- Windows 10.0.26300; Chrome 158.0.8127.89 headless, **sem aceleração de GPU**.
- Overlay aberto por `file://`, em 1920 × 300; um mascote de 96 px, aura 0,35.
- Instância de Chrome com perfil isolado. Não foi medido dentro do OBS nem junto de um jogo.
- Caminhada contínua controlada; cada caso de prop inclui aproximação, uso, saída e eventual caminhada no tempo restante. Não são médias somente dos instantes em que o objeto está na mão.
- Casos de 6–15 segundos, após 1,2 s de preparação por caso. Uma rodada; resultados não são uma garantia para sessões longas ou outras cargas do computador.

## CPU e fluidez

Os percentuais abaixo usam a capacidade total dos **12 threads**. 100% equivale à ocupação total de todos eles; não são percentuais de apenas um núcleo.

| Condição | Janela | CPU média | Maior amostra de ~1 s | Atualizações/s | Intervalo p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Overlay sem mascote | 6 s | 0,184% | 0,286% | 59,9 | 17,9 ms |
| Caminhada com aura | 12 s | 1,461% | 1,809% | 60,0 | 17,9 ms |
| Caneca | 10 s | 1,419% | 1,761% | 60,0 | 17,9 ms |
| Botão | 10 s | 1,314% | 1,433% | 60,1 | 18,0 ms |
| Almofada | 15 s | 1,039% | 1,462% | 60,0 | 17,9 ms |
| Fonte oculta | 6 s | 0,141% | 0,162% | 0,0 | — |
| Caminhada sem aura | 10 s | 1,039% | 1,240% | 60,0 | 17,7 ms |
| Caminhada com aura, teto de 30 FPS | 10 s | 0,816% | 0,975% | 30,0 | 34,3 ms |

“Atualizações/s” conta atualizações reais do motor; é uma indicação de cadência, não uma contagem de frames apresentados pelo compositor do OBS. O valor de 60,1 decorre da janela curta e dos limites de contagem. P95 é o intervalo entre atualizações abaixo do qual ficaram aproximadamente 95% das amostras.

A caminhada com aura usou cerca de 1,28 ponto percentual de CPU a mais que o overlay vazio nesta rodada. Desligar a aura e reduzir a cadência mostraram redução de CPU, mas as condições foram medidas em sequência, sem repetições estatísticas; não interpretar as diferenças como uma economia garantida.

O teste inicial de navegador vazio capturou atividade de inicialização: 1,256% de CPU média. Não foi usado como referência de custo incremental; o overlay vazio, medido depois, é o controle mais próximo.

## Memória

| Condição | Memória privada comprometida de todos os processos do Chrome isolado | Parte dos renderizadores | Heap JavaScript ao final | Maior heap JS amostrado |
| --- | ---: | ---: | ---: | ---: |
| Overlay sem mascote | 214,6 MiB | 130,9 MiB | 1,55 MiB | 1,55 MiB |
| Caminhada com aura | 241,0 MiB | 157,0 MiB | 1,35 MiB | 2,00 MiB |
| Caneca | 194,8 MiB | 111,5 MiB | 2,02 MiB | 2,22 MiB |
| Botão | 211,4 MiB | 128,1 MiB | 2,09 MiB | 2,40 MiB |
| Almofada | 212,8 MiB | 132,3 MiB | 1,77 MiB | 2,52 MiB |
| Fonte oculta | 211,3 MiB | 130,9 MiB | 1,19 MiB | 1,19 MiB |

**Esses valores não significam que o desenho do personagem usa sozinho 241 MiB de RAM.** A memória privada inclui navegador, renderizador, processo de renderização gráfica por software e utilitários. É memória comprometida, não uma medida de RAM física exclusivamente residente. O heap JavaScript é apenas uma parte do consumo; não inclui toda a memória nativa de DOM, SVG e pintura.

O somatório dos working sets dos processos ficou entre 447 e 548 MiB nos casos ativos, mas pode contar as mesmas páginas compartilhadas várias vezes. Portanto, esse somatório **não deve ser apresentado como a RAM física exclusiva do aplicativo**. Os números brutos foram preservados no JSON.

As leituras de memória privada foram feitas no final de cada caso; não são picos. O heap foi amostrado aproximadamente a cada segundo, sem forçar coleta de lixo. Recolhimento de memória e mudanças dos processos explicam por que uma cena posterior pode terminar com menos memória que uma anterior. Essa rodada curta não permite concluir ausência de vazamento durante horas.

## Método e limites

CPU: soma das diferenças de tempo de CPU dos processos informados pelo Chrome, dividida pelo tempo real e pelos 12 processadores lógicos. A medição usa a API [SystemInfo do Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/tot/SystemInfo/). Node e PowerShell do instrumento não entram nessa soma. A instrumentação ainda pode produzir alguma interferência na execução.

Heap e durações de tarefas: [Performance do Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/tot/Performance/), sem a leitura arredondada de `performance.memory` usada no teste antigo. Memória dos processos: propriedades `PrivateMemorySize64` e `WorkingSet64` do Windows.

Consumo de GPU, VRAM, impacto no FPS de um jogo, codificação de vídeo e utilização real dentro de `obs-browser` **não foram medidos**. Nenhuma configuração permanente do overlay foi alterada por essa medição. Não há IA ou modelo de linguagem executando no projeto atual.
