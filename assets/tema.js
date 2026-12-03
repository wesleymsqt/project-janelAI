// ============================================================
//  janelAI: seletor de tema (Automático / Claro / Escuro)
//  O mesmo componente na landing e no painel. A escolha fica salva
//  em localStorage ("janela:tema") e vale para as duas páginas.
//  Marcação esperada: .tema > #tema-botao + fieldset#tema-menu com
//  inputs name="tema" (auto | claro | escuro) e <use id="tema-icone">.
// ============================================================

const CHAVE = 'janela:tema';
const TEMAS = {
  auto: { icone: 'auto', nome: 'automático' },
  claro: { icone: 'sol', nome: 'claro' },
  escuro: { icone: 'lua', nome: 'escuro' },
};
const escuroSistema = window.matchMedia('(prefers-color-scheme: dark)');

const ler = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
const gravar = (v) => { try { localStorage.setItem(CHAVE, v); } catch { /* modo privado */ } };

/** Tema efetivo na tela agora: 'claro' ou 'escuro'. */
export function temaEfetivo() {
  const t = document.documentElement.dataset.tema;
  if (t === 'claro' || t === 'escuro') return t;
  return escuroSistema.matches ? 'escuro' : 'claro';
}

/**
 * Liga o seletor.
 * @param {object} opcoes
 * @param {string} opcoes.corVar  variável CSS do fundo, usada na barra do navegador no celular
 * @param {(efetivo: 'claro'|'escuro') => void} [opcoes.aoMudar]  chamado a cada troca (inclusive do sistema)
 */
export function ligarTema({ corVar = '--papel', aoMudar } = {}) {
  const raiz = document.documentElement;
  const botao = document.getElementById('tema-botao');
  const menu = document.getElementById('tema-menu');
  const icone = document.getElementById('tema-icone');
  const corMeta = [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m, m.content]);
  let escolhido = 'auto';

  function aplicar(tema, salvar = true) {
    if (!TEMAS[tema]) tema = 'auto';
    escolhido = tema;
    if (tema === 'auto') delete raiz.dataset.tema; else raiz.dataset.tema = tema;
    if (salvar) gravar(tema);
    // Barra do navegador no celular acompanha o tema escolhido.
    for (const [m, original] of corMeta) {
      m.content = tema === 'auto' ? original : getComputedStyle(raiz).getPropertyValue(corVar).trim();
    }
    icone?.setAttribute('href', `#i-${TEMAS[tema].icone}`);
    botao?.setAttribute('aria-label', `Tema: ${TEMAS[tema].nome}. Mudar tema`);
    for (const r of menu?.querySelectorAll('input[name="tema"]') || []) r.checked = r.value === tema;
    aoMudar?.(temaEfetivo());
  }

  if (botao && menu) {
    const abrir = (sim) => {
      menu.hidden = !sim;
      botao.setAttribute('aria-expanded', String(sim));
      if (sim) menu.querySelector('input:checked')?.focus();
    };
    botao.addEventListener('click', () => abrir(menu.hidden));
    menu.addEventListener('change', (e) => aplicar(e.target.value));
    // Clique com mouse/toque escolhe e fecha; setas do teclado só trocam.
    menu.addEventListener('pointerup', (e) => {
      if (e.target.closest('.tema-opcao')) setTimeout(() => { abrir(false); botao.focus(); }, 120);
    });
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); abrir(false); botao.focus(); }
    });
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.tema')) abrir(false); });
    menu.addEventListener('focusout', (e) => {
      if (!e.relatedTarget || !e.relatedTarget.closest('.tema')) abrir(false);
    });
  }

  // No modo automático, acompanha a troca de tema do sistema.
  escuroSistema.addEventListener('change', () => { if (escolhido === 'auto') aoMudar?.(temaEfetivo()); });

  aplicar(ler() || 'auto', false);
}
