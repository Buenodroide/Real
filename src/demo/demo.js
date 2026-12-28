// Versão de demonstração do Real para gravar o tutorial: as mesmas telas aprovadas, com a família
// de exemplo do protótipo, sem servidor e sem dados de ninguém. Não é publicada.
import { Component as PreactComponent, h, render } from 'preact';
import { makeCore } from '../core/real-core.cjs';
import { renderTemplate } from '../ui/render.js';
import TEMPLATE from '../ui/template.gen.json';
import { ligarVoltar } from '../ui/voltar.js';

class Tela extends PreactComponent {
  render() { return renderTemplate(TEMPLATE, this.renderVals()); }
}
const core = makeCore(Tela);

class Demo extends core.Component {
  componentDidMount() { if (super.componentDidMount) super.componentDidMount(); this._voltar = ligarVoltar(() => this.voltar()); window.__demo = this; }
  renderVals() {
    const v = super.renderVals();
    v.vozTit = 'Fale o valor'; v.vozTxt = ''; v.vozBtn = 'Aguardando…'; v.vozOk = () => {};
    v.conta = {
      txt: 'maria@exemplo.com · Titular da Família Exemplo',
      seg: () => this.toast('Segurança e verificação em duas etapas'),
      inst: () => this.toast('Instalar o app'), podeInst: true,
      json: () => this.toast('Exportação dos dados (JSON) baixada.'),
      csv: () => this.toast('Planilha CSV baixada.'),
      sair: () => {},
    };
    return v;
  }
}

render(h(Demo, { startOnboarding: new URLSearchParams(location.search).has('onb'), admin: new URLSearchParams(location.search).has('admin'), adminOk: false, frameH: '100vh', eu: { role: 'titular', email: 'maria@exemplo.com', family_name: 'Família Exemplo' } }), document.getElementById('app'));
