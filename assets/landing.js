/* =========================================================
   janelAI · landing
   Three.js (cena) + GSAP/ScrollTrigger (timelines) + Lenis (scroll)
   e os números ao vivo, lidos das mesmas planilhas do painel.
   ========================================================= */
import CONFIG from '../config.js';
import { montarItens, ordenar, inicioDoDia, extrairSites, diasEntre } from './dados.js';
import { criarCena } from './cena.js';

const { gsap, ScrollTrigger, Lenis } = window;
const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = window.matchMedia('(max-width: 768px)').matches;
const fraco = (navigator.hardwareConcurrency || 8) <= 4;

const limpezas = [];
const ouvir = (alvo, tipo, fn, opts) => {
  alvo.addEventListener(tipo, fn, opts);
  limpezas.push(() => alvo.removeEventListener(tipo, fn, opts));
};
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Tema (compartilhado com o painel) ---------- */
const escuroSistema = window.matchMedia('(prefers-color-scheme: dark)');
const temaAtual = () => document.documentElement.dataset.tema || (escuroSistema.matches ? 'escuro' : 'claro');
function mostrarTema() {
  const t = temaAtual();
  $('#tema-icone').setAttribute('href', t === 'escuro' ? '#i-sol' : '#i-lua');
  $('#tema').setAttribute('aria-label', t === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro');
  cena?.tema(t);
  precisaRender = true;
}
ouvir($('#tema'), 'click', () => {
  const novo = temaAtual() === 'escuro' ? 'claro' : 'escuro';
  document.documentElement.dataset.tema = novo;
  try { localStorage.setItem('janela:tema', novo); } catch { /* modo privado */ }
  mostrarTema();
});
ouvir(escuroSistema, 'change', () => { if (!document.documentElement.dataset.tema) mostrarTema(); });

/* ---------- Cena 3D ---------- */
let cena = null;
let precisaRender = true;
const canvas = $('#cena');
try {
  cena = criarCena(canvas, { leve: mobile || fraco, movimentoReduzido, tema: temaAtual() });
} catch (err) {
  console.warn('WebGL indisponível, usando fundo estático.', err);
  document.documentElement.classList.add('sem-webgl');
  canvas.remove();
}
mostrarTema();

/* ---------- Lenis + ScrollTrigger (um único loop: o ticker do GSAP) ---------- */
gsap.registerPlugin(ScrollTrigger);
let lenis = null;
if (!movimentoReduzido) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
}

let heroVisivel = true;
let paginaVisivel = !document.hidden;

const tick = (time, deltaTime) => {
  lenis?.raf(time * 1000);
  if (!cena || !heroVisivel || !paginaVisivel) return;
  if (movimentoReduzido && !precisaRender) return; // render só quando algo muda
  cena.render(Math.min(deltaTime / 1000, 0.05));
  precisaRender = false;
};
gsap.ticker.add(tick);
gsap.ticker.lagSmoothing(0);
limpezas.push(() => gsap.ticker.remove(tick));

ouvir(document, 'visibilitychange', () => { paginaVisivel = !document.hidden; });

const hero = $('#hero');
const observador = new IntersectionObserver(([e]) => { heroVisivel = e.isIntersecting; }, { threshold: 0 });
observador.observe(hero);
limpezas.push(() => observador.disconnect());

let raf;
ouvir(window, 'resize', () => {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => { cena?.resize(); precisaRender = true; });
});

// A janela acompanha o cursor (ou o dedo, no toque)
if (!movimentoReduzido) {
  const aoMover = (e) => {
    if (!heroVisivel) return;
    cena?.setPonteiro((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  };
  ouvir(window, 'pointermove', aoMover, { passive: true });
  ouvir(hero, 'pointerdown', aoMover, { passive: true });
  ouvir(document.documentElement, 'pointerleave', () => cena?.setPonteiro(0, 0));
}

/* ---------- Cabeçalho ---------- */
const topo = $('.topo');
const aoRolar = () => topo.classList.toggle('rolou', window.scrollY > 40);
ouvir(window, 'scroll', aoRolar, { passive: true });
aoRolar();

/* ---------- Âncoras com Lenis ---------- */
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  ouvir(a, 'click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(el, { offset: id === '#topo' ? 0 : -60 });
    else el.scrollIntoView();
    if (id !== '#topo') history.replaceState(null, '', id);
    if (id === '#conteudo') el.focus?.();
  });
});

/* ---------- Animações ---------- */
let heroSaida = null;
if (!movimentoReduzido) {
  if (cena) {
    cena.rig.intro = 1;
    gsap.to(cena.rig, { intro: 0, duration: 2.6, ease: 'power3.out' });
  }
  gsap.from('.hero__conteudo > *', {
    y: 34, opacity: 0, duration: 1.05, ease: 'power3.out', stagger: 0.09, delay: 0.15,
    onComplete: () => heroSaida?.progress(0).progress(heroSaida.scrollTrigger.progress),
  });
  gsap.from('.topo', { y: -20, opacity: 0, duration: 0.8, ease: 'power3.out', delay: 0.1 });

  // Rolar o hero leva a câmera para dentro do painel aceso
  ScrollTrigger.create({
    trigger: hero, start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: (self) => cena?.setRolagem(self.progress),
  });
  // fromTo explícito: o from() da intro deixa os elementos em opacity 0 quando este nasce
  heroSaida = gsap.fromTo('.hero__conteudo', { yPercent: 0, opacity: 1 }, {
    yPercent: -18, opacity: 0, ease: 'none', immediateRender: false,
    scrollTrigger: { trigger: hero, start: 'top top', end: '55% top', scrub: true },
  });
  gsap.to('.hero__dica', {
    opacity: 0, ease: 'none',
    scrollTrigger: { trigger: hero, start: 'top top', end: '15% top', scrub: true },
  });

  gsap.set('[data-revelar]', { opacity: 0, y: 32 });
  ScrollTrigger.batch('[data-revelar]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, overwrite: true }),
  });

  gsap.to('.passos__linha span', {
    scaleX: 1, ease: 'none',
    scrollTrigger: { trigger: '.passos', start: 'top 80%', end: 'bottom 55%', scrub: true },
  });

  gsap.fromTo('.cta__janela', { rotate: -6, y: 30 }, {
    rotate: 4, y: -30, ease: 'none',
    scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true },
  });
}

/* =========================================================
   Dados ao vivo (as mesmas planilhas e o mesmo cache do painel)
   ========================================================= */
const hoje = inicioDoDia();

async function lerFonte(fonte) {
  const cfg = CONFIG.fontes[fonte];
  const real = (cfg.url || '').trim();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CONFIG.tempoLimite || 15000);
  try {
    const resp = await fetch(real || cfg.exemplo, { cache: 'no-store', signal: ctrl.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const texto = await resp.text();
    if (!texto.trim() || /^\s*<(!doctype|html)/i.test(texto)) throw new Error('não é CSV');
    if (real) {
      try { localStorage.setItem(`janela:cache:${fonte}`, JSON.stringify({ texto, em: new Date().toISOString() })); } catch { /* cheio */ }
    }
    return { texto, exemplo: !real, cache: false };
  } catch (e) {
    try {
      const salvo = JSON.parse(localStorage.getItem(`janela:cache:${fonte}`) || 'null');
      if (salvo?.texto) return { texto: salvo.texto, exemplo: false, cache: true };
    } catch { /* ignora */ }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

const fmtNum = new Intl.NumberFormat('pt-BR');
function contar(el, fim) {
  if (movimentoReduzido) { el.textContent = fmtNum.format(fim); return; }
  const obj = { v: 0 };
  gsap.to(obj, {
    v: fim, duration: 1.6, ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    onUpdate: () => { el.textContent = fmtNum.format(Math.round(obj.v)); },
  });
}

function textoPrazo(d) {
  if (d === 0) return 'Vence hoje';
  if (d === 1) return 'Vence amanhã';
  return `Faltam ${d} dias`;
}

function mostrarPrazos(itens) {
  const lista = $('#prazos-lista');
  const proximos = itens
    .filter((it) => it.status === 'aberto' && it.diasRestantes !== null && it.diasRestantes >= 0)
    .sort((a, b) => a.diasRestantes - b.diasRestantes)
    .slice(0, 3);
  lista.removeAttribute('aria-busy');
  if (!proximos.length) {
    lista.innerHTML = '<li class="prazos__vazio">Nenhum prazo com data nas planilhas agora. Veja tudo o que está aberto no painel.</li>';
    return;
  }
  const urgente = CONFIG.diasUrgente ?? 3;
  const fmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
  lista.innerHTML = proximos.map((it) => `
    <li class="edital${it.diasRestantes <= urgente ? ' edital--urgente' : ''}">
      <span class="edital__prazo">${textoPrazo(it.diasRestantes)} · ${esc(fmt.format(it.prazo).replace('.', ''))}</span>
      <span class="edital__inst">${esc(it.instituicao)}</span>
      <h3>${esc(it.titulo)}</h3>
      ${it.link
        ? `<a class="edital__link" href="${esc(it.link)}" target="_blank" rel="noopener">Abrir edital <svg aria-hidden="true"><use href="#i-externo"/></svg><span class="sr-only"> de ${esc(it.titulo)} (abre em nova aba)</span></a>`
        : '<a class="edital__link" href="painel.html">Ver no painel <svg aria-hidden="true"><use href="#i-seta"/></svg></a>'}
    </li>`).join('');
  if (!movimentoReduzido) {
    gsap.from(lista.children, {
      y: 30, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08, clearProps: 'all',
      scrollTrigger: { trigger: lista, start: 'top 88%', once: true },
    });
  }
}

function mostrarFontes(nomes) {
  const trilho = $('#faixa-trilho');
  const lista = $('#fontes-lista');
  if (!nomes.length) { $('#faixa').hidden = true; return; }
  const itens = nomes.map(([nome, qtd]) => `<span class="faixa__item">${esc(nome)}${qtd ? `<b>${qtd}</b>` : ''}</span>`).join('');
  // Duas cópias para o loop contínuo (a segunda some no movimento reduzido)
  trilho.innerHTML = itens + `<span data-copia style="display:contents">${itens}</span>`;
  lista.innerHTML = nomes.map(([nome]) => `<li>${esc(nome)}</li>`).join('');
  const duracao = Math.max(30, nomes.length * 3.2);
  trilho.style.animationDuration = `${duracao}s`;
}

async function carregarDados() {
  const resultados = await Promise.allSettled(['pos', 'vagas'].map(lerFonte));
  const ok = resultados.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  const selo = $('#selo-vivo-texto');
  $('#numeros').removeAttribute('aria-busy');

  if (!ok.length) {
    selo.textContent = 'Editais e vagas atualizados todos os dias';
    $('#numeros-nota').textContent = 'Não foi possível ler as planilhas agora. Os números aparecem no painel quando a conexão voltar.';
    mostrarPrazos([]);
    mostrarFontes([]);
    return;
  }

  const itens = ordenar(ok.flatMap((r) => montarItens(r.texto, hoje, [])));
  const sites = ok.flatMap((r) => extrairSites(r.texto));
  const breve = CONFIG.diasEmBreve ?? 7;

  const abertos = itens.filter((it) => it.status === 'aberto').length;
  const semana = itens.filter((it) => it.status === 'aberto' && it.diasRestantes !== null && it.diasRestantes >= 0 && it.diasRestantes <= breve).length;
  const novos = itens.filter((it) => it.encontrado && diasEntre(it.encontrado, hoje) <= 7).length;

  // Instituições: nome → quantos itens abertos ela tem agora
  const porInst = new Map();
  sites.forEach((s) => { if (!porInst.has(s.nome)) porInst.set(s.nome, 0); });
  itens.forEach((it) => {
    if (it.instituicao === 'Instituição não informada') return;
    porInst.set(it.instituicao, (porInst.get(it.instituicao) || 0) + (it.status === 'aberto' ? 1 : 0));
  });
  const instituicoes = [...porInst.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));

  const valores = { abertos, semana, instituicoes: instituicoes.length, novos };
  document.querySelectorAll('[data-num]').forEach((el) => contar(el, valores[el.dataset.num]));

  selo.textContent = abertos === 1 ? '1 inscrição aberta agora' : `${fmtNum.format(abertos)} inscrições abertas agora`;
  const exemplo = ok.some((r) => r.exemplo);
  const cache = ok.some((r) => r.cache);
  $('#numeros-nota').textContent = exemplo
    ? 'Dados de exemplo: cole os links das planilhas em config.js para ver os números reais.'
    : cache
      ? 'Sem conexão com as planilhas agora: números da última leitura salva neste navegador.'
      : 'Números lidos agora das planilhas de monitoramento.';

  mostrarPrazos(itens);
  mostrarFontes(instituicoes.slice(0, 28));
  ScrollTrigger.refresh();
}
carregarDados();

$('#ano').textContent = new Date().getFullYear();
document.fonts?.ready.then(() => ScrollTrigger.refresh());

/* ---------- Limpeza ao sair da página ---------- */
function destruir() {
  ScrollTrigger.getAll().forEach((t) => t.kill());
  gsap.killTweensOf('*');
  lenis?.destroy();
  limpezas.forEach((fn) => fn());
  cena?.dispose();
  cena = null;
}
ouvir(window, 'pagehide', (e) => { if (!e.persisted) destruir(); });

window.__janelai = { destruir };
