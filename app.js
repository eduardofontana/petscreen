(function () {
  'use strict';
  const stage = document.getElementById('mascot-stage'); if (!stage) return;
  const m = window.mascots = new MascotManager(stage, CONFIG);
  window.platformAdapter = new PlatformAdapter(m);
  const demo = [
    ['Lucifer', '#ff6978', 'mischievous'], ['Shadow', '#b491ff', 'mysterious'],
    ['Chaos', '#ffab68', 'hyperactive'], ['Ghost', '#5adbea', 'curious'], ['Sloth', '#8ce5a1', 'lazy']
  ];
  const phrases = ['Do it!', 'Estou de olho…', 'Que tédio.', 'Excelente.', 'Não fui eu.', 'Caos!', 'Zzz…', 'Isso vai dar errado.', 'Eu avisei.', 'Cadê o streamer?'];
  let nextChat = 8;
  m.startDemo = function () {
    for (let i = 0; i < Math.min(m.config.DEMO_MASCOT_COUNT, m.config.MAX_MASCOTS); i++) {
      const d = demo[i % demo.length], name = d[0] + (i >= 5 ? ' ' + (i + 1) : '');
      const a = m.spawn(name, { color: d[1], personality: d[2], x: m.width * (i + 1) / (Math.min(m.config.DEMO_MASCOT_COUNT, m.config.MAX_MASCOTS) + 1) });
      if (a) { a.depth = i % 3 * Math.min(10, m.config.WALK_AREA_HEIGHT / 2); a.stateUntil += i * .15; }
    }
    nextChat = m.time + 8;
  };
  m.onUpdate = function () {
    if (!m.config.DEMO_MODE || m.time < nextChat) return;
    nextChat = m.time + MascotUtils.random(m.config.DEMO_CHAT_INTERVAL_MIN, m.config.DEMO_CHAT_INTERVAL_MAX) / 1000;
    if (m.props.active) return;
    const list = m.getAll().filter(a => a.state !== 'despawning');
    if (list.length) m.say(list[Math.floor(Math.random() * list.length)].username, phrases[Math.floor(Math.random() * phrases.length)]);
  };
  if (m.config.DEMO_MODE) m.startDemo();
  m.onPageHide = () => m.destroy();
  window.addEventListener('pagehide', m.onPageHide, { once: true });
}());
