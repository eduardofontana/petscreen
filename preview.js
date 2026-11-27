(function () {
  'use strict';
  const m = window.mascots, U = MascotUtils, $ = id => document.getElementById(id);
  const labels = { idle: 'Observar', walking: 'Caminhar', running: 'Correr', jumping: 'Pular', sitting: 'Sentar', sleeping: 'Dormir', talking: 'Falar', laughing: 'Rir', angry: 'Irritar', confused: 'Confundir', dancing: 'Dançar', flying: 'Voar', spawning: 'Entrar', despawning: 'Sair' };
  const icons = ['◉', '⇢', '»', '↑', '⌁', '☾', '…', '⌣', 'ϟ', '?', '♫', '⌁', '+', '−'];
  let selected = m.getAll()[0]?.username || '', lastNames = '', toastUntil = 0, lastStats = 0;
  function notify(text) { $('toast').textContent = text; $('toast').classList.add('visible'); toastUntil = performance.now() + 2600; }
  function choose(name) { selected = name; $('selected-mascot').value = name; const a = m.get(name); if (a) { $('identity-color').value = a.color; $('accessory').value = a.accessory; } updateRoster(true); }
  function updateRoster(force) {
    const list = m.getAll(), key = list.map(a => a.username).join('\0');
    if (key !== lastNames || force) {
      lastNames = key; if (!m.get(selected)) selected = list[0]?.username || '';
      $('roster').replaceChildren(); $('selected-mascot').replaceChildren();
      for (const a of list) {
        const option = U.element('option', '', $('selected-mascot')); option.value = a.username; option.textContent = a.username;
        const btn = U.element('button', a.username === selected ? 'selected' : '', $('roster')); btn.type = 'button';
        const dot = U.element('span', 'color-dot', btn); dot.style.background = a.color;
        U.element('span', 'roster-name', btn).textContent = a.username;
        const state = U.element('span', 'roster-state', btn); state.textContent = labels[a.state];
        btn.addEventListener('click', () => choose(a.username));
      }
      $('selected-mascot').value = selected;
    }
    [...$('roster').children].forEach((btn, i) => { const a = list[i]; if (a) { btn.querySelector('.roster-state').textContent = labels[a.state]; btn.querySelector('.color-dot').style.background = a.color; } });
    $('count').textContent = $('roster-count').textContent = list.length;
    const empty = !m.get(selected); $('identity-color').disabled = $('accessory').disabled = empty;
    for (const [id, key] of toggles) $(id).checked = m.config[key];
    for (const btn of $('animation-buttons').children) btn.disabled = empty;
    for (const btn of $('reaction-buttons').children) btn.disabled = empty || !m.config.SHOW_REACTIONS;
  }
  Object.entries(labels).forEach(([state, label], i) => {
    const btn = U.element('button', '', $('animation-buttons')); btn.type = 'button'; U.element('span', '', btn).textContent = icons[i]; btn.append(document.createTextNode(label)); btn.dataset.state = state;
    btn.addEventListener('click', () => {
      const a = m.get(selected); if (!a) return notify('Adicione um espectador primeiro.');
      if (state === 'despawning') m.remove(selected);
      else if (state === 'spawning') { a.animation.setState('idle'); a.state = 'idle'; a.setState('spawning', .7); }
      else if (state === 'talking') m.say(selected, 'Não fui eu. Provavelmente.');
      else m.emote(selected, state);
      notify(label + ' · ' + selected);
    });
  });
  $('selected-mascot').addEventListener('change', e => choose(e.target.value));
  $('spawn-form').addEventListener('submit', e => { e.preventDefault(); const name = U.username($('new-name').value); if (m.get(name)) return notify('Esse espectador já está no palco.'); const a = m.spawn(name); if (a) { choose(a.username); $('new-name').value = ''; notify(a.username + ' entrou no palco.'); } else notify('Não foi possível adicionar. Limite: ' + m.config.MAX_MASCOTS + ' mascotes.'); });
  $('chat-form').addEventListener('submit', e => { e.preventDefault(); const text = $('message').value; const ok = text.trim().startsWith('!') ? platformAdapter.command(selected, text) : m.say(selected, text); if (ok) { $('message').value = ''; notify('Enviado para ' + selected); } else notify('Selecione um mascote, confira o comando ou aguarde a fila.'); });
  $('identity-color').addEventListener('input', e => { m.setColor(selected, e.target.value); updateRoster(); });
  $('accessory').addEventListener('change', e => m.setAccessory(selected, e.target.value));
  const controls = [['size', 'MASCOT_SIZE', 1, v => v + ' px'], ['speed', 'ANIMATION_SPEED', .01, v => v.toFixed(1) + '×'], ['glow', 'GLOW_INTENSITY', .01, v => Math.round(v * 100) + '%']];
  for (const [id, key, factor, format] of controls) $(id).addEventListener('input', e => { const value = Number(e.target.value) * factor; m.setConfig({ [key]: value }); $(id + '-value').textContent = format(value); });
  const toggles = [['show-names', 'SHOW_NAMES'], ['show-bubbles', 'SHOW_SPEECH_BUBBLES'], ['show-reactions', 'SHOW_REACTIONS'], ['enable-glow', 'ENABLE_GLOW'], ['demo-mode', 'DEMO_MODE'], ['enable-props', 'ENABLE_PROPS']];
  for (const [id, key] of toggles) { $(id).checked = m.config[key]; if (id !== 'enable-props') $(id).addEventListener('change', e => { m.setConfig({ [key]: e.target.checked }); updateRoster(); }); }
  const reactionLabels = ['Tédio', 'Travessura', 'Inocente', 'Sono', 'Descanso', 'Confusão', 'Risada'];
  MascotReaction.emojis.forEach((emoji, index) => {
    const button = U.element('button', '', $('reaction-buttons')); button.type = 'button'; button.textContent = emoji;
    button.title = reactionLabels[index]; button.setAttribute('aria-label', reactionLabels[index]); button.dataset.emoji = emoji;
    button.addEventListener('click', () => { if (m.react(selected, emoji)) notify(emoji + ' · ' + reactionLabels[index]); else notify('Selecione um mascote e ative as reações.'); });
  });
  $('names-interactions').addEventListener('change', e => m.setConfig({ NAMES_MODE: e.target.checked ? 'interactions' : 'always' }));
  for (const btn of document.querySelectorAll('[data-bg]')) btn.addEventListener('click', () => { document.querySelector('.scene').dataset.background = btn.dataset.bg; document.querySelectorAll('[data-bg]').forEach(b => b.classList.toggle('active', b === btn)); });
  for (const btn of document.querySelectorAll('[data-event]')) btn.addEventListener('click', () => { m.triggerEvent(btn.dataset.event); notify(btn.textContent.replace('↗', '').trim() + ' · 10 segundos'); });
  for (const btn of document.querySelectorAll('[data-prop-action]')) btn.addEventListener('click', () => {
    const labels = { mug: 'Uma caneca de absolutamente nada.', button: 'Ele vai apertar. É claro que vai.', pillow: 'Problemas? Melhor dormir.' };
    const type = btn.dataset.propAction;
    if (m.paused) return notify('Retome o palco para iniciar uma interação.');
    if (m.interact(selected, type)) notify(labels[type]);
    else notify('Ative os objetos e aguarde: ele precisa estar acordado, no chão e sem outra cena ou fala.');
  });
  $('enable-props').checked = m.config.ENABLE_PROPS;
  $('enable-props').addEventListener('change', e => { m.setConfig({ ENABLE_PROPS: e.target.checked }); $('prop-status').textContent = e.target.checked ? 'A próxima travessura vem por aí.' : 'Objetos desativados.'; });
  $('clear').addEventListener('click', () => { m.clear(); updateRoster(true); notify('Palco livre.'); });
  $('reset').addEventListener('click', () => {
    m.clear(); m.setConfig(MASCOT_DEFAULTS); m.resume(); m.startDemo(); selected = 'Lucifer';
    for (const [id, key, factor, format] of controls) { $(id).value = m.config[key] / factor; $(id + '-value').textContent = format(m.config[key]); }
    for (const [id, key] of toggles) $(id).checked = m.config[key];
    $('names-interactions').checked = false; $('pause').textContent = 'Ⅱ Pausar'; choose(selected); notify('Elenco e configurações restaurados.');
  });
  $('pause').addEventListener('click', () => { if (m.paused) m.resume(); else m.pause(); $('pause').textContent = m.paused ? '▷ Retomar' : 'Ⅱ Pausar'; });
  const expand = () => { const shell = document.querySelector('.preview-shell'); const on = shell.classList.toggle('expanded'); $('enlarge').textContent = on ? '↙ Recolher palco' : '↗ Ampliar palco'; $('enlarge').setAttribute('aria-expanded', String(on)); };
  $('enlarge').addEventListener('click', expand); document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.preview-shell.expanded')) expand(); });
  const rig = new SvgRig($('rig-inspector')), controller = new AnimationController(0);
  for (const [state, label] of Object.entries(labels)) { const option = U.element('option', '', $('inspect-state')); option.value = state; option.textContent = label; }
  function inspect() { const state = $('inspect-state').value, t = Number($('inspect-time').value) / 1000 * MascotAnimations[state].duration; rig.setDebug($('inspect-joints').checked); rig.render(controller.sample(state, t, t / MascotAnimations[state].duration, 0, false), t, 1); $('inspect-time-value').textContent = t.toFixed(2) + ' s'; }
  for (const id of ['inspect-state', 'inspect-time', 'inspect-joints']) $(id).addEventListener('input', inspect);
  const originalUpdate = m.onUpdate;
  m.onUpdate = dt => { originalUpdate(dt); if (m.time - lastStats > .4) { lastStats = m.time; updateRoster(); $('fps').textContent = Math.round(m.fps); $('resolution').textContent = Math.round(m.width) + ' × ' + Math.round(m.height); const scene = m.props.active; $('prop-status').textContent = scene ? ({mug:'Caneca vazia',button:'Botão vermelho',pillow:'Almofada'}[scene.type] + ' · ' + (scene.phase === 'approach' ? 'Lá vai ele…' : scene.phase === 'leaving' ? 'Nada para ver aqui.' : 'Travessura em andamento.')) : m.config.ENABLE_PROPS ? 'A próxima travessura vem por aí.' : 'Objetos desativados.'; } if (toastUntil && performance.now() > toastUntil) { $('toast').classList.remove('visible'); toastUntil = 0; } };
  updateRoster(true); choose(selected); inspect();
}());
