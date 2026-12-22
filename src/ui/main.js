// Ponto de entrada do app: o motor aprovado (src/core) desenhado com o modelo de telas aprovado.
import { Component as PreactComponent, h, render } from 'preact';
import { makeCore } from '../core/real-core.cjs';
import { renderTemplate } from './render.js';
import TEMPLATE from './template.gen.json';

class Tela extends PreactComponent {
  render() { return renderTemplate(TEMPLATE, this.renderVals()); }
}
const core = makeCore(Tela);

render(h(core.Component, { startOnboarding: true, admin: true, frameH: '100vh' }), document.getElementById('app'));
