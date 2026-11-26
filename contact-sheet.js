(function () {
  'use strict';
  const U = MascotUtils, controller = new AnimationController(0), labels = ['Observar', 'Caminhar', 'Correr', 'Pular', 'Sentar', 'Dormir', 'Falar', 'Rir', 'Irritar', 'Confundir', 'Dançar', 'Voar', 'Entrar', 'Sair'];
  Object.entries(MascotAnimations).forEach(([state, spec], index) => {
    const section = U.element('section', '', document.getElementById('contact-sheet'));
    U.element('h2', '', section).textContent = String(index + 1).padStart(2, '0') + ' / ' + labels[index] + ' · ' + state;
    const row = U.element('div', 'poses', section);
    for (let i = 0; i < spec.samples; i++) {
      const figure = U.element('figure', '', row), host = U.element('div', 'sample', figure), rig = new SvgRig(host);
      const phase = i / (spec.loop ? spec.samples : spec.samples - 1), t = phase * spec.duration;
      rig.render(controller.sample(state, t, phase, 0, false), t, 1);
      U.element('figcaption', '', figure).textContent = t.toFixed(2) + ' s';
    }
  });
}());
