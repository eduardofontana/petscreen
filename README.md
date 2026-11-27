# Stream Mascots

Um pequeno elenco de demônios vetoriais que habita o rodapé da transmissão. Cada espectador recebe um mascote com personalidade, nome, cor estável e comportamento independente.

**Abra `preview.html` para experimentar. Use `index.html` no OBS.** Nenhuma instalação, conexão, conta, servidor, Python, npm ou compilação é necessária para usar o projeto. O modo demonstrativo inicia somente com Lucifer, e a configuração padrão limita a tela a um mascote.

O nome abaixo do personagem fica **oculto por padrão**, inclusive depois de restaurar os ajustes. O identificador Lucifer continua disponível no seletor do preview e na API. Se quiser mostrar o nome novamente, ative **Nomes dos espectadores** ou `SHOW_NAMES`.

## Segurança e memória

Consulte [a revisão de segurança](SECURITY-REVIEW.md) para problemas corrigidos, testes de injeção, limites de mensagens e verificações de limpeza/heap. As páginas aceitam scripts locais e bloqueiam conexões por CSP; futuras integrações de rede precisarão ajustar essa política de forma explícita. Mensagens expiradas são apagadas do conteúdo e do título dos balões.

## Reações com emojis

Emojis aparecem por dois segundos acima da cabeça, acompanhando as poses e sem espelhar quando o mascote vira. São reações do próprio personagem, que continua sendo desenhado em SVG. Somente uma reação fica ativa por mascote; outra reação substitui a anterior.

- Caneca vazia: 🙄 junto da frase sarcástica.
- Botão vermelho: 😈 ao apertar e 😇 ao se afastar.
- Almofada: 😴 durante o descanso.
- Entradas em confusão e risada podem mostrar ❓ e 😂, com probabilidade de 35% e cooldown de 12 s para reações espontâneas.

O preview tem sete botões de reação e a opção **Reações com emojis**, independente de nomes e balões. A API aceita somente este conjunto: 🙄, 😈, 😇, 😴, 💤, ❓ e 😂.

```javascript
mascots.react('Lucifer', '😈'); // true se a reação foi aceita
mascots.setConfig({ SHOW_REACTIONS: false });
```

`react(username, emoji)` retorna `false` para usuário ausente, emoji não suportado, mascote saindo ou reações desligadas. Não interrompe a física nem a fala. Os emojis são texto Unicode com fontes do sistema; a aparência pode variar entre sistemas, sem downloads ou imagens externas.

Os balões reservam espaço para a reação e ajustam a posição conforme a cabeça se move. Se faltar espaço seguro acima dela, a reação fica oculta enquanto seu tempo continua. Pausa e fonte oculta congelam esse tempo. Com movimento reduzido, a reação usa somente opacidade, acompanhando a cabeça sem flutuação adicional. Interromper uma cena de prop limpa sua reação; a reação de inocência do botão pode terminar seus dois segundos após o encerramento normal da cena.

## Pequenos objetos, péssimas ideias

Um objeto por vez aparece ocasionalmente no chão. O Lucifer se aproxima, interage e depois segue a vida. Tudo usa SVG e animação procedural, sem IA ou áudio:

| Objeto | Travessura |
| --- | --- |
| Caneca vazia (`mug`) | Agacha, pega pela alça, tenta beber, olha para a câmera e devolve ao chão. “Excelente. Nada.” |
| Botão vermelho (`button`) | Observa, aperta, acompanha um pequeno efeito e se afasta. “Não fui eu.” |
| Almofada (`pillow`) | Ajeita, apoia a cabeça, tira uma soneca e levanta. “Me avisa quando acabar.” |

A primeira tentativa acontece após 15–25 s. Depois de cada cena, o intervalo é de 45–90 s; o mesmo objeto não é escolhido duas vezes seguidas. A tentativa aguarda um mascote acordado, no chão, sem fala ou evento coletivo. O tempo total de cada cena inclui a aproximação: aproximadamente 7–9 s para caneca/botão e 12–14 s para almofada.

No preview, a seção **Pequenos objetos. Péssimas ideias.** tem botões para testar as três cenas e a opção **Objetos ativados**. Desativar essa opção remove o objeto atual e impede cenas automáticas e manuais. O preview controla sua própria instância; para desativar no OBS, edite `ENABLE_PROPS` em `config.js` e atualize a fonte.

```javascript
mascots.interact('Lucifer', 'mug');
mascots.interact('Lucifer', 'button');
mascots.interact('Lucifer', 'pillow');
mascots.setConfig({ ENABLE_PROPS: false });
```

`interact(username, propType)` retorna `true` quando a cena começa e `false` para usuário/tipo inválido, objetos desligados, outra cena em andamento, falta de espaço, fala/evento ativo ou mascote indisponível (dormindo, surgindo, saindo ou no ar). Não há fila de cenas. Mensagens, comandos de ação e eventos coletivos interrompem a interação atual e têm prioridade. Remoção, limpeza e desativação também removem a caneca que estiver na mão.

O controlador participa do mesmo loop e relógio da simulação: pausar ou ocultar a fonte congela a cena. Redimensionamento reposiciona os objetos; uma área pequena demais cancela a cena. Com movimento reduzido, o efeito do botão é omitido e a respiração fica mais suave. As frases dos objetos respeitam a opção de mostrar balões. As falas aleatórias do demo são suspensas durante as cenas.

Os eventos internos `prop_start` e `prop_end` incluem `{ username, propType }`; `prop_end` também inclui o motivo do término em `reason`.

## Instalação no OBS

1. Extraia `stream-mascots.zip` e mantenha a pasta completa.
2. No OBS Studio, adicione uma fonte **Navegador / Browser Source**.
3. Marque **Arquivo local / Local file** e selecione `index.html` da pasta extraída.
4. Configure **largura 1920**, **altura 300** e, se disponível, FPS personalizado em **60**.
5. Posicione a fonte no rodapé da cena. Para 1440p ou 4K, ajuste a largura da fonte e a altura proporcionalmente, ou escale a fonte inteira. O desenho permanece vetorial.
6. Ajuste tamanho e opções em `config.js`; atualize a fonte depois de salvar. Para começar sem personagens, altere `DEMO_MODE` para `false`.
7. Teste comandos e ações em `preview.html`, ou pelo console do navegador com `window.mascots`.

`index.html` tem fundo transparente, não toca áudio, não pede permissões e não contém controles administrativos. O fundo colorido do playground é somente uma ajuda visual. O painel e a fonte no OBS possuem instâncias independentes: o painel não controla uma fonte já aberta no OBS.

Os sinais `visibilitychange`, `obsSourceVisibleChanged` e `obsSourceActiveChanged` suspendem a simulação quando a fonte fica oculta/inativa; a retomada reinicia a referência de tempo para evitar saltos. Os eventos de fonte seguem a [documentação oficial do obs-browser](https://github.com/obsproject/obs-browser#events). Se o OBS estiver configurado para desligar ou recarregar a fonte ao ocultá-la, o estado será recriado no próximo carregamento.

## Arquitetura e referência artística

A referência oficial é a imagem **Mischievous Demon Mascot Rig Sheet** fornecida com o pedido. A anatomia foi redesenhada com caminhos Bézier: corpo preto esguio, focinho horizontal, dois chifres, olho branco em perfil, três garras, dentes e cauda em S. Asas aparecem somente durante voo. Cor individual é aplicada ao nome, à aura, aos acessórios e às partículas; o corpo permanece preto.

O rig possui grupos hierárquicos de quadril, tronco, cabeça, mandíbula, olho, pupila, braços, antebraços, mãos, coxas, pernas, pés e asas. As pernas usam cinemática inversa de dois segmentos; a fase da passada acompanha a distância percorrida, com apoio linear e recuperação suave. A cauda tem curvas com oscilações defasadas e movimento independente das mudanças de estado. O contorno branco é aplicado à silhueta composta para evitar costuras brancas entre peças.

Um único `requestAnimationFrame` atualiza todos os personagens. As poses são funções contínuas de tempo e fase; transições interpolam a pose atual em 220 ms. Movimento e animação são independentes. Não existem sprites, sheets PNG, Pillow ou geração Python. O `viewBox` é de 256 × 256 unidades, com âncora de chão em `(128, 236)`; os pés mantêm essa linha durante o apoio, salvo deformações sutis nas transições.

| Arquivo / grupo | Responsabilidade |
| --- | --- |
| `index.html`, `style.css`, `app.js`, `config.js` | Overlay, configuração, API global e demonstração |
| `src/SvgRig.js`, `src/Animations.js`, `src/AnimationController.js` | Desenho canônico, catálogo, articulação, expressões e mistura de poses |
| `src/Mascot.js`, `src/MascotManager.js`, `src/BehaviorController.js` | Espectadores, física, filas, eventos, personalidades e encontros |
| `src/Utils.js`, `src/PlatformAdapter.js` | Validação, cor por hash, comandos e interface de integração |
| `src/PropController.js` | Objetos SVG, agendamento e cenas com contato nas mãos/cabeça; atualizado pelo loop do manager |
| `src/MascotReaction.js` | Reação reutilizável, ancoragem na cabeça, tempo de exibição e cooldown |
| `preview.html`, `preview.css`, `preview.js` | Playground usando o mesmo motor, com inspeção ampliada |
| `contact-sheet.html`, `contact-sheet.js` | Folha vetorial com 92 poses, seis ou oito por ação |
| `assets/mascot.svg` | Exportação vetorial estática do rig base para inspeção/reutilização; o motor usa o desenho canônico em JavaScript |
| `tools/test.mjs`, `tools/package.ps1` | Testes de desenvolvimento e empacotamento opcional |
| `TEST-REPORT.md`, `test-results/` | Resultados e capturas dos testes realizados |

Os scripts são clássicos, carregados em ordem, sem `fetch`, módulos ES ou referências SVG a arquivos externos. Cada instância recebe IDs SVG próprios para filtros e recortes.

## API pública

Disponível em `window.mascots` depois do carregamento da página:

```javascript
const viewer = mascots.spawn('Espectador', {
  color: '#9b5de5',
  personality: 'mischievous',
  role: 'viewer',
  accessory: 'none'
});
mascots.say('Espectador', 'Do it!');
mascots.jump('Espectador');
mascots.triggerEvent('dance_party', { duration: 10000 });
```

| Método | Comportamento / retorno |
| --- | --- |
| `spawn(username, options = {})` | Retorna o mascote criado; se já existir, retorna a mesma instância. Nome vazio/inválido ou limite atingido retorna `null`. |
| `remove(username)` | Inicia saída de 650 ms; retorna booleano. A remoção termina quando a simulação está ativa. |
| `say(username, message)` | Enfileira texto não vazio; retorna `false` para usuário inexistente, saída em andamento, entrada inválida ou fila cheia. |
| `jump`, `walk`, `run`, `sit`, `sleep`, `wake`, `dance`, `fly`, `laugh` `(username)` | Dispara a ação; retorna booleano. Salto adicional durante o ar retorna `false`. Sono explícito dura até despertar; as outras ações retornam ao comportamento autônomo. |
| `emote(username, emotion)` | Aceita estados abaixo e aliases `walk`, `run`, `jump`, `sit`, `sleep`, `talk`, `laugh`, `dance`, `fly`; duração padrão de 3 s, sono indefinido. Entrada/saída ficam reservadas ao ciclo de vida. |
| `setColor(username, '#rrggbb')` | Aplica cor hexadecimal de seis dígitos ao nome/aura/acessório; retorna booleano. |
| `setAccessory(username, accessory)` | `none`, `crown`, `halo` ou `bow`; retorna booleano. |
| `interact(username, propType)` | Inicia uma cena com `mug`, `button` ou `pillow`; retorna booleano e mantém somente um prop ativo. |
| `react(username, emoji)` | Mostra uma das sete reações por dois segundos, substituindo a anterior; retorna booleano. |
| `get(username)` / `getAll()` | Instância ou `null` / novo array das instâncias. Os objetos retornados são vivos; use os métodos públicos para controlá-los. |
| `clear()` | Remove imediatamente todos os mascotes, partículas e ações coletivas pendentes. |
| `pause()` / `resume()` | Congela/retoma relógio, filas, física e ações. |
| `setConfig(options)` | Atualiza chaves conhecidas, valida tipos e limita valores. Retorna booleano. |
| `triggerEvent(eventName, { duration })` | Inicia evento temporário; duração em ms, de 500 a 120000. Retorna `false` para evento desconhecido. Um novo evento substitui o anterior. |

`spawn` aceita `x` opcional em pixels, `role` textual e os perfis `mischievous`, `mysterious`, `hyperactive`, `curious` e `lazy`. Sem perfil, os traços são aleatórios. Nomes são aparados e limitados a 80 caracteres Unicode; o identificador é sensível a maiúsculas. Cores são determinísticas por nome, sem armazenamento local. Se a exibição opcional do nome estiver ligada, o texto é reduzido a 22 caracteres; o identificador completo continua acessível na API.

Estados: `idle`, `walking`, `running`, `jumping`, `sitting`, `sleeping`, `talking`, `laughing`, `angry`, `confused`, `dancing`, `flying`, `spawning`, `despawning`. Ações terrestres recebidas durante um salto/voo aguardam a aterrissagem; a última ação pendente prevalece. Mensagens acordam imediatamente quem está dormindo, animam a boca e retomam o comportamento autônomo depois.

Eventos coletivos: `dance_party`, `mass_jump`, `chaos_mode`, `sleep_mode`, `celebration`. São escalonados com pequenos intervalos. O evento termina automaticamente; movimentos aéreos concluem a aterrissagem. Não alteram permanentemente as configurações.

Nomes e mensagens usam `textContent`. Filas são limitadas e aplicam cooldown individual após cada mensagem. Balões têm largura máxima discreta e podem ser temporariamente ocultados por falta de espaço; a fila continua para não acumular mensagens antigas. Nomes sem espaço suficiente também são ocultados. Não há execução de HTML de espectadores.

## Comandos e integração futura

O objeto global `platformAdapter` é uma instância de `PlatformAdapter`. Não abre conexões nem exige autenticação.

```javascript
platformAdapter.receive('viewer_join', { username: 'Ghost' });
platformAdapter.receive('chat_message', { username: 'Ghost', message: 'Olá 😊' });
platformAdapter.receive('chat_message', { username: 'Ghost', message: '!dance' });
platformAdapter.receive('custom_event', {
  eventName: 'celebration', options: { duration: 7000 }
});
platformAdapter.receive('viewer_leave', { username: 'Ghost' });

// Eventos DOM internos do manager, sem dependência de plataforma:
mascots.addEventListener('chat_message', event => console.log(event.detail));
```

Comandos: `!jump`, `!sit`, `!sleep`, `!wake`, `!dance`, `!run`, `!walk`, `!fly`, `!laugh`, `!angry`, `!color #rrggbb`. `platformAdapter.command(username, text)` também funciona isoladamente.

Eventos aceitos: `viewer_join`, `viewer_leave`, `chat_message`, `follow`, `subscription`, `membership`, `donation`, `raid`, `channel_points`, `custom_event`. Os três primeiros usam `{ username, options? / message? }`; follow/subscription/membership/donation usam `{ username }` e fazem uma reação individual; raid comemora coletivamente; channel_points usa `{ username, command }`; custom_event usa `{ eventName, options }`.

Para integrar Twitch, YouTube ou Kick, derive `PlatformAdapter`, implemente `connect()` e `disconnect()` e traduza eventos para `receive()`. Autenticação e credenciais devem ficar na integração futura, fora do desenho e da física. Nenhum servidor ou comunicação entre janelas está incluído nesta versão. Somente o demo cria espectadores automaticamente ao abrir o overlay; `chat_message` pode criar um espectador ausente quando uma integração o encaminhar.

## Configurações

Edite `config.js`, ou chame `mascots.setConfig({ MASCOT_SIZE: 120 })`. Valores iniciais e unidades:

| Configuração | Padrão | Unidade / significado |
| --- | --- | --- |
| `DEMO_MODE` / `DEMO_MASCOT_COUNT` | `true` / `1` | Demo ao iniciar / quantidade inicial. Alterar quantidade em execução não recria elenco; use restaurar no preview ou recarregue. |
| `MAX_MASCOTS` | `1` | Limite de novos mascotes. Configurado para somente um na tela; o motor suporta até 50 se esse valor for aumentado. Reduzir não remove os existentes. |
| `MASCOT_SIZE` | `96` | Lado do SVG em px, de 32 a 256. |
| `GROUND_OFFSET` / `EDGE_MARGIN` | `12` / `16` | Recuo do chão / margem lateral, px. |
| `WALK_AREA_HEIGHT` | `32` | Variação de profundidade no rodapé, px. |
| `WALK_SPEED_MIN` / `WALK_SPEED_MAX` | `18` / `55` | Intervalo individual de caminhada, px/s. |
| `RUN_SPEED` | `110` | Corrida, px/s. |
| `GRAVITY` / `JUMP_FORCE` | `650` / `260` | Gravidade em px/s² / impulso em px/s. |
| `ANIMATION_SPEED` | `1` | Multiplicador de ciclos expressivos. A passada continua ligada à distância e a física mantém suas unidades. |
| `TARGET_FPS` | `60` | Teto pretendido de atualização; não garante desempenho do equipamento. |
| `SHOW_NAMES` / `NAMES_MODE` | `false` / `always` | Nomes ocultos por padrão; modo opcional `always` ou `interactions` quando habilitados. |
| `SHOW_REACTIONS` | `true` | Emojis acima da cabeça; desligar limpa a reação atual. |
| `SHOW_SPEECH_BUBBLES` | `true` | Visibilidade dos balões; mensagens ainda animam o mascote. |
| `ENABLE_GLOW` / `GLOW_INTENSITY` | `true` / `0.35` | Aura ligada / intensidade entre 0 e 1. |
| `ENABLE_SOCIAL_INTERACTIONS` | `true` | Encontros por proximidade, com cooldown de 12–24 s. |
| `ENABLE_RANDOM_JUMPS` / `ENABLE_RANDOM_SLEEP` | `true` / `true` | Habilitam ações autônomas; comandos explícitos permanecem disponíveis. |
| `ENABLE_RANDOM_FLIGHT` | `false` | Voo espontâneo; `fly()` continua disponível. |
| `ENABLE_PROPS` | `true` | Habilita objetos automáticos e testes manuais; desligar cancela a cena atual. |
| `PROP_INTERVAL_MIN` / `PROP_INTERVAL_MAX` | `45000` / `90000` | Intervalo após cada cena, ms; primeira tentativa ao abrir em 15–25 s. |
| `CHAT_MAX_LENGTH` | `120` | Caracteres Unicode por mensagem. |
| `CHAT_COOLDOWN` | `3000` | Espera depois de exibir cada mensagem, ms. |
| `CHAT_QUEUE_LIMIT` | `5` | Mensagens pendentes por mascote. |
| `MAX_VISIBLE_BUBBLES` | `5` | Limite coletivo; interseções visuais também reduzem a exibição. |
| `MAX_PARTICLES` | `36` | Limite global de partículas. |
| `IDLE_TIME_MIN` / `IDLE_TIME_MAX` | `2000` / `8000` | Duração de observação, ms. |
| `DEMO_CHAT_INTERVAL_MIN` / `DEMO_CHAT_INTERVAL_MAX` | `8000` / `20000` | Intervalo entre falas automáticas, ms. |
| `EVENT_DURATION` | `10000` | Duração padrão dos eventos coletivos, ms. |
| `ENABLE_SOUND` | `false` | Reservado para expansão; não há áudio implementado nesta versão. |
| `DEBUG_MODE` | `false` | Mostra pivôs e conexões; somente para inspeção, tem custo adicional. |
| `RESPECT_REDUCED_MOTION` | `true` | Respeita preferência do sistema: gestos menores, dança suave e sem partículas. |

Com mais de 15 e 30 mascotes, a aura é reduzida progressivamente. Para diminuir custo, desligue `ENABLE_GLOW`, mantenha `DEBUG_MODE: false`, reduza tamanho e partículas. Em telas muito baixas, use mascotes menores e menos profundidade; o motor limita o salto à altura disponível. Excesso de espectadores em pouca largura reduz a separação possível e a visibilidade de nomes.

## Desenvolvimento e verificação

Para rodar a suíte opcional: **Node.js 22+** e Chrome instalado. Não são dependências do overlay.

```powershell
node tools/test.mjs
# Conferir somente props e verificações básicas:
node tools/test.mjs --props
# Conferir reações, nomes e cenas dos props:
node tools/test.mjs --reactions
# Verificações de segurança, descarte de instâncias e heap após GC:
node tools/test.mjs --security
# Reexportar também o SVG estático a partir do rig canônico:
node tools/test.mjs --export-assets
# Chrome em outro caminho:
$env:CHROME_PATH = 'C:\caminho\chrome.exe'
node tools/test.mjs
# Montar o ZIP após testes/documentação:
powershell -ExecutionPolicy Bypass -File tools/package.ps1
```

A suíte abre um Chrome headless isolado, sem GPU e sem sandbox interno do Chrome, para funcionar no ambiente de teste restrito; esse processo visita somente arquivos locais deste projeto. Não muda seu perfil pessoal. Os perfis descartáveis ficam em `test-results/browser-profile-*` e não entram no ZIP. Capturas PNG em `test-results/` são evidências de teste, não assets ou frames do personagem.

Consulte `TEST-REPORT.md` para resultados efetivos e limitações. A meta é 60 FPS com até 50 mascotes, mas não há garantia de 60 FPS em todos os equipamentos. OBS/CEF e execução de várias horas precisam de validação no computador de transmissão.
