// ============================================================
//  janelAI: interface
// ============================================================
import CONFIG from '../config.js';
import { montarItens, ordenar, normalizar, inicioDoDia, prepararAreas, extrairSites, lerCSV } from './dados.js';
import { ligarTema } from './tema.js';

const DIAS_URGENTE = CONFIG.diasUrgente ?? 3;
const DIAS_BREVE = CONFIG.diasEmBreve ?? 7;
const AREAS = prepararAreas(CONFIG.areas);
const NOME_AREA = Object.fromEntries(AREAS.map((a) => [a.id, a.nome]));
// Três arquivos (fontes) em /dados alimentam as cinco abas. As abas
// aparecem sempre; uma fonte faltando no config.js vira aviso de erro.
const FONTES = ['pos', 'vagas', 'concursos'];
const NOME_FONTE = { pos: 'os editais de pós-graduação', vagas: 'as vagas e seleções', concursos: 'os concursos públicos' };
const ABAS = {
  doutorado: { fonte: 'pos', nome: 'Doutorado', filtro: (it) => it.niveis.includes('doutorado'), abertos: 'Inscrições abertas', vazio: 'Nenhum edital de doutorado por enquanto.' },
  mestrado: { fonte: 'pos', nome: 'Mestrado', filtro: (it) => it.niveis.includes('mestrado'), abertos: 'Inscrições abertas', vazio: 'Nenhum edital de mestrado por enquanto.' },
  especializacao: { fonte: 'pos', nome: 'Pós/Especialização', filtro: (it) => it.niveis.includes('especializacao'), abertos: 'Inscrições abertas', vazio: 'Nenhum edital de especialização por enquanto.' },
  vagas: { fonte: 'vagas', nome: 'Vagas', filtro: () => true, abertos: 'Abertas', vazio: 'Nenhuma vaga ou seleção por enquanto.' },
  concursos: { fonte: 'concursos', nome: 'Concursos', filtro: () => true, abertos: 'Inscrições abertas', vazio: 'Nenhum concurso aberto encontrado ainda. A busca diária visita os sites de concursos todo dia às 6h.' },
};
const LISTA_ABAS = Object.keys(ABAS);
const ehPos = (aba) => ABAS[aba].fonte === 'pos';

const fmtData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtCurta = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const fmtHora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const fmtSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const fmtDia = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icone = (id) => `<svg aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// ---------- armazenamento seguro ----------
const armazem = {
  ler(area, k) { try { return window[area].getItem(k); } catch { return null; } },
  gravar(area, k, v) { try { window[area].setItem(k, v); } catch { /* modo privado */ } },
};

// ---------- vistos ----------
// Itens que a pessoa marcou como "já vi". Ficam só neste navegador
// (localStorage), no formato { idDoItem: 'AAAA-MM-DD' }. Sem servidor:
// não sincroniza entre aparelhos; para isso existe exportar/importar.
const K_VISTOS = 'janela:vistos';
const K_OCULTAR_VISTOS = 'janela:ocultarVistos';
const idValido = (k) => /^j[0-9a-z]{1,13}$/.test(k);
function limparMapaVistos(o) {
  const mapa = {};
  if (!o || typeof o !== 'object' || Array.isArray(o)) return mapa;
  for (const [k, v] of Object.entries(o)) if (idValido(k)) mapa[k] = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : iso(new Date());
  return mapa;
}
function lerVistos() {
  try { return limparMapaVistos(JSON.parse(armazem.ler('localStorage', K_VISTOS) || '{}')); } catch { return {}; }
}
const vistos = {
  mapa: lerVistos(),
  ocultar: armazem.ler('localStorage', K_OCULTAR_VISTOS) === '1',
  tem(id) { return Object.hasOwn(this.mapa, id); },
  quando(id) { const d = new Date(`${this.mapa[id]}T00:00`); return isNaN(d) ? null : d; },
  marcar(id, sim) {
    if (sim) this.mapa[id] = iso(new Date());
    else delete this.mapa[id];
    armazem.gravar('localStorage', K_VISTOS, JSON.stringify(this.mapa));
  },
  mudarOcultar(sim) {
    this.ocultar = sim;
    armazem.gravar('localStorage', K_OCULTAR_VISTOS, sim ? '1' : '0');
  },
};

// ---------- estado ----------
const filtroPadrao = () => ({ q: '', status: 'todos', inst: '', mod: '', area: '', novos: false, semana: false });

const abaValida = (a) => (a && Object.hasOwn(ABAS, a) ? a : null);
const estado = {
  hoje: inicioDoDia(),
  aba: abaValida(location.hash.slice(1)) || abaValida(armazem.ler('localStorage', 'janela:aba')) || LISTA_ABAS[0],
  fontes: Object.fromEntries(FONTES.map((f) => [f, { estado: 'carregando', itens: [], erro: null }])),
  filtros: Object.fromEntries(LISTA_ABAS.map((a) => [a, filtroPadrao()])),
  encerradosAbertos: {},
  // Lista de dados/sites.csv. 'off' = "sites" vazio no config.js.
  registro: { estado: 'carregando', sites: [] },
  ultimaVisita: null,
  atualizadoEm: null,
};
const fonteDe = (aba) => estado.fontes[ABAS[aba].fonte];
const itensDaAba = (aba) => fonteDe(aba).itens.filter(ABAS[aba].filtro);

// Última visita: o valor de antes desta sessão vira a base do "novo",
// assim recarregar a página não apaga as novidades.
(function prepararVisita() {
  const K_VISITA = 'janela:ultimaVisita';
  const K_BASE = 'janela:baseDaSessao';
  let base = armazem.ler('sessionStorage', K_BASE);
  if (base === null) {
    base = armazem.ler('localStorage', K_VISITA) || '';
    armazem.gravar('sessionStorage', K_BASE, base);
  }
  armazem.gravar('localStorage', K_VISITA, new Date().toISOString());
  const d = base ? new Date(base) : null;
  estado.ultimaVisita = d && !isNaN(d) ? d : null;
})();

const ehNovo = (it) => !!(estado.ultimaVisita && it.encontrado && it.encontrado > inicioDoDia(estado.ultimaVisita));
const venceEmBreve = (it, dias) => it.status !== 'encerrado' && it.diasRestantes !== null && it.diasRestantes >= 0 && it.diasRestantes <= dias;

// ---------- carregamento ----------
class ErroFonte extends Error {
  constructor(tipo, detalhe) { super(tipo); this.tipo = tipo; this.detalhe = detalhe; }
}

const MENSAGENS = {
  rede: 'Não foi possível carregar os dados. Confira sua internet e tente de novo.',
  tempo: 'Os dados demoraram demais para chegar. Tente de novo em instantes.',
  http: (s) => s === 404
    ? 'O arquivo de dados não foi encontrado (erro 404). Confira o caminho em config.js.'
    : `O servidor respondeu com erro ${s}. Tente de novo em instantes.`,
  html: 'O endereço abriu uma página em vez de um arquivo CSV. Confira o caminho em config.js.',
  vazio: 'O arquivo de dados veio vazio.',
  config: 'Esta aba não está no config.js. Atualize a página com Ctrl+Shift+R; se continuar, confira o bloco “fontes”.',
};
const mensagemDe = (e) => (e.tipo === 'http' ? MENSAGENS.http(e.detalhe) : MENSAGENS[e.tipo] || MENSAGENS.rede);

async function baixar(fonte) {
  const cfg = CONFIG.fontes?.[fonte];
  if (!cfg || !(cfg.url || cfg.exemplo)) throw new ErroFonte('config');
  const real = (cfg.url || '').trim();
  const url = real || cfg.exemplo;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CONFIG.tempoLimite || 15000);
  try {
    let resp;
    try { resp = await fetch(url, { cache: 'no-store', signal: ctrl.signal }); }
    catch (e) { throw new ErroFonte(e.name === 'AbortError' ? 'tempo' : 'rede'); }
    if (!resp.ok) throw new ErroFonte('http', resp.status);
    const texto = await resp.text();
    if (/^\s*<(!doctype|html)/i.test(texto)) throw new ErroFonte('html');
    if (!texto.trim()) throw new ErroFonte('vazio');
    if (real) armazem.gravar('localStorage', `janela:cache:${fonte}`, JSON.stringify({ texto, em: new Date().toISOString() }));
    return { itens: ordenar(montarItens(texto, estado.hoje, AREAS)), sites: extrairSites(texto), exemplo: !real };
  } finally { clearTimeout(timer); }
}

async function carregar(fonte) {
  const f = estado.fontes[fonte];
  f.estado = 'carregando'; f.erro = null; f.cache = null;
  if (ABAS[estado.aba].fonte === fonte) renderPainel();
  try {
    const r = await baixar(fonte);
    Object.assign(f, { estado: 'ok', itens: r.itens, sites: r.sites, exemplo: r.exemplo });
  } catch (e) {
    const erro = e instanceof ErroFonte ? e : new ErroFonte('rede');
    let salvo = null;
    try { salvo = JSON.parse(armazem.ler('localStorage', `janela:cache:${fonte}`) || 'null'); } catch { /* ignora */ }
    if (salvo?.texto) {
      Object.assign(f, { estado: 'ok', itens: ordenar(montarItens(salvo.texto, estado.hoje, AREAS)), sites: extrairSites(salvo.texto), cache: new Date(salvo.em), erro });
    } else {
      Object.assign(f, { estado: 'erro', itens: [], sites: [], erro });
    }
  }
  estado.atualizadoEm = new Date();
  renderTudo();
}

async function carregarTudo() {
  const botao = $('#recarregar');
  botao.setAttribute('aria-busy', 'true');
  botao.disabled = true;
  $('#atualizado').textContent = 'Carregando dados…';
  $('#stats').setAttribute('aria-busy', 'true');
  await Promise.allSettled([...FONTES.map(carregar), carregarRegistro()]);
  botao.removeAttribute('aria-busy');
  botao.disabled = false;
  $('#stats').setAttribute('aria-busy', 'false');
  renderCabecalho();
}

// ---------- cabeçalho e resumo ----------
function renderCabecalho() {
  const agora = new Date();
  const semana = fmtSemana.format(agora);
  // No celular o dia da semana some para caber ao lado dos botões.
  $('#hoje').innerHTML = `<span class="dia-semana">${semana[0].toUpperCase()}${semana.slice(1)}, </span>${fmtDia.format(agora)}`;
  const fs = FONTES.map((f) => estado.fontes[f]);
  const at = $('#atualizado');
  if (fs.some((f) => f.estado === 'carregando')) at.textContent = 'Carregando dados…';
  else if (fs.every((f) => f.estado === 'erro')) at.textContent = 'Sem dados no momento';
  else if (fs.some((f) => f.cache)) at.textContent = 'Mostrando dados salvos';
  else if (fs.some((f) => f.estado === 'erro')) at.textContent = `Uma das fontes não carregou · ${fmtHora.format(estado.atualizadoEm || new Date())}`;
  else at.textContent = `Atualizado às ${fmtHora.format(estado.atualizadoEm || new Date())}`;
  const ROTULO_FONTE = { pos: 'pós-graduação', vagas: 'vagas e seleções', concursos: 'concursos' };
  const exemplos = FONTES.filter((f) => estado.fontes[f].exemplo).map((f) => ROTULO_FONTE[f]);
  const aviso = $('#aviso-exemplo');
  aviso.hidden = !exemplos.length;
  if (exemplos.length) {
    aviso.innerHTML = `<strong>Dados de exemplo em ${esc(exemplos.join(', ').replace(/, ([^,]*)$/, ' e $1'))}.</strong> Preencha o <code>url</code> da fonte no <code>config.js</code> para ver os dados de verdade.`;
  }
}

function renderResumo() {
  const prontas = FONTES.filter((f) => estado.fontes[f].estado === 'ok');
  if (!prontas.length && FONTES.some((f) => estado.fontes[f].estado === 'carregando')) return;

  const conta = (fn) => Object.fromEntries(FONTES.map((f) => [f, estado.fontes[f].itens.filter(fn).length]));
  const soma = (o) => FONTES.reduce((t, f) => t + o[f], 0);
  const ok = (a) => estado.fontes[a].estado === 'ok';
  const ROTULO = { pos: 'pós', vagas: 'vagas', concursos: 'concursos' };
  const detalhar = (o) => FONTES.map((f) => `${ok(f) ? o[f] : '—'} ${ROTULO[f]}`).join(' · ');

  const abertos = conta((it) => it.status === 'aberto');
  const semana = conta((it) => venceEmBreve(it, DIAS_BREVE));
  const urgentes = soma(conta((it) => venceEmBreve(it, DIAS_URGENTE)));
  const novos = conta(ehNovo);

  const num = (id, v) => { const el = $(id); el.textContent = v; el.classList.toggle('tem-valor', v !== '—' && v > 0); };
  num('#st-abertos', soma(abertos));
  $('#st-abertos-sub').textContent = detalhar(abertos);

  $('#st-semana-rotulo').textContent = `Encerram em ${DIAS_BREVE} dias`;
  num('#st-semana', soma(semana));
  $('#st-semana-sub').textContent = urgentes
    ? `${plural(urgentes, 'vence', 'vencem')} em até ${DIAS_URGENTE} dias`
    : 'Nenhum vence nos próximos dias';

  if (estado.ultimaVisita) {
    num('#st-novos', soma(novos));
    $('#st-novos-sub').textContent = `Desde ${fmtCurta.format(estado.ultimaVisita)}, sua última visita`;
  } else {
    num('#st-novos', '—');
    $('#st-novos-sub').textContent = 'Primeira visita: a partir da próxima, marcamos o que é novo';
  }

  for (const a of LISTA_ABAS) {
    const n = itensDaAba(a).filter((it) => it.status === 'aberto').length;
    $(`#cont-${a}`).innerHTML = fonteDe(a).estado === 'ok' ? `${n}<span class="sr-only"> ${n === 1 ? 'aberto' : 'abertos'}</span>` : '';
  }
}

// ---------- abas ----------
function trocarAba(aba, focar = false) {
  if (!abaValida(aba)) return;
  estado.aba = aba;
  armazem.gravar('localStorage', 'janela:aba', aba);
  history.replaceState(null, '', `#${aba}`);
  for (const b of document.querySelectorAll('[role="tab"]')) {
    const sel = b.dataset.aba === aba;
    b.setAttribute('aria-selected', String(sel));
    b.tabIndex = sel ? 0 : -1;
    if (sel && focar) b.focus();
    // No celular as abas rolam na horizontal: mantém a ativa à vista.
    if (sel) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  $('#painel').setAttribute('aria-labelledby', `aba-${aba}`);
  preencherFormulario();
  renderPainel();
}

// ---------- filtros ----------
const form = () => $('#filtros');

function preencherFormulario() {
  const f = estado.filtros[estado.aba];
  const el = form().elements;
  el.q.value = f.q;
  for (const r of el.status) r.checked = r.value === f.status;
  el.mod.value = f.mod;
  el.novos.checked = f.novos;
  el.semana.checked = f.semana;
  el.ocultarVistos.checked = vistos.ocultar;
  const pos = ehPos(estado.aba);
  $('#campo-mod').hidden = !pos;
  $('.filtros-grade').classList.toggle('tres', pos);
  $('#f-semana-rotulo').textContent = `Vencem em até ${DIAS_BREVE} dias`;
  // Na primeira visita ainda não há base para "novo": o filtro some em vez de ficar desativado.
  $('#f-novos').closest('.toggle').hidden = !estado.ultimaVisita;
}

function lerFormulario() {
  const el = form().elements;
  const f = estado.filtros[estado.aba];
  f.q = el.q.value;
  f.status = el.status.value || 'todos';
  f.inst = el.inst.value;
  f.mod = ehPos(estado.aba) ? el.mod.value : '';
  f.area = el.area.value;
  f.novos = el.novos.checked;
  f.semana = el.semana.checked;
  // "Esconder os que já vi" vale para todas as abas e fica salvo.
  if (el.ocultarVistos.checked !== vistos.ocultar) vistos.mudarOcultar(el.ocultarVistos.checked);
}

const filtroAtivo = (f) => f.q.trim() || f.status !== 'todos' || f.inst || f.mod || f.area || f.novos || f.semana;

function atualizarInstituicoes(itens) {
  const sel = $('#f-inst');
  const f = estado.filtros[estado.aba];
  const contagem = new Map();
  for (const it of itens) contagem.set(it.instituicao, (contagem.get(it.instituicao) || 0) + 1);
  const nomes = [...contagem.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (f.inst && !contagem.has(f.inst)) f.inst = '';
  sel.innerHTML = `<option value="">Todas (${contagem.size})</option>` +
    nomes.map((n) => `<option value="${esc(n)}">${esc(n)} (${contagem.get(n)})</option>`).join('');
  sel.value = f.inst;
}

// Opções de área: só as que aparecem nesta aba, com contagem.
function atualizarAreas(itens) {
  const sel = $('#f-area');
  const f = estado.filtros[estado.aba];
  const contagem = new Map();
  let sem = 0;
  for (const it of itens) {
    if (!it.areas.length) sem++;
    for (const a of it.areas) contagem.set(a, (contagem.get(a) || 0) + 1);
  }
  if (f.area && f.area !== 'nd' && !contagem.has(f.area)) f.area = '';
  if (f.area === 'nd' && !sem) f.area = '';
  sel.innerHTML = '<option value="">Todas</option>' +
    AREAS.filter((a) => contagem.has(a.id)).map((a) => `<option value="${a.id}">${esc(a.nome)} (${contagem.get(a.id)})</option>`).join('') +
    (sem ? `<option value="nd">Sem área identificada (${sem})</option>` : '');
  sel.value = f.area;
}

function aplicarFiltros(itens, f) {
  const termos = normalizar(f.q).split(/\s+/).filter(Boolean);
  return itens.filter((it) => {
    if (f.status !== 'todos' && it.status !== f.status) return false;
    if (f.inst && it.instituicao !== f.inst) return false;
    if (f.mod && it.modalidade !== f.mod) return false;
    if (f.area && (f.area === 'nd' ? it.areas.length > 0 : !it.areas.includes(f.area))) return false;
    if (f.novos && !ehNovo(it)) return false;
    if (f.semana && !venceEmBreve(it, DIAS_BREVE)) return false;
    if (termos.length && !termos.every((t) => it.busca.includes(t))) return false;
    return true;
  });
}

function filtrarComVistos(itens, f) {
  const todos = aplicarFiltros(itens, f);
  if (!vistos.ocultar) return { filtrados: todos, ocultos: 0 };
  const filtrados = todos.filter((it) => !vistos.tem(it.id));
  return { filtrados, ocultos: todos.length - filtrados.length };
}

function textoContador(n, total, ocultos) {
  const base = n === total ? plural(total, 'item', 'itens') : `Mostrando ${n} de ${plural(total, 'item', 'itens')}`;
  return ocultos ? `${base} · ${plural(ocultos, 'visto escondido', 'vistos escondidos')}` : base;
}

// ---------- cards ----------
const SELO = {
  aberto: ['Aberto', 'aberto'],
  andamento: ['Em andamento', 'andamento'],
  atualizacao: ['Atualização', 'atualizacao'],
  encerrado: ['Encerrado', 'encerrado'],
};
const MODALIDADE = { ead: 'EaD', presencial: 'Presencial', hibrido: 'Semipresencial' };

function textoFalta(d) {
  if (d === 0) return 'Vence hoje';
  if (d === 1) return 'Vence amanhã';
  if (d <= DIAS_URGENTE) return `Vence em ${d} dias`;
  return `Faltam ${d} dias`;
}

function blocoPrazo(it) {
  if (it.vencido && it.prazo) {
    return `<p class="prazo prazo--vencido">${icone('calendario')}<span>Prazo encerrado em <time datetime="${iso(it.prazo)}">${fmtData.format(it.prazo)}</time></span></p>`;
  }
  if (it.status === 'encerrado') return '';
  if (!it.prazo) {
    return it.status === 'aberto'
      ? `<p class="prazo">${icone('calendario')}<span>Prazo não informado</span></p>`
      : '';
  }
  const d = it.diasRestantes;
  if (d < 0) {
    return `<p class="prazo prazo--vencido">${icone('calendario')}<span>Prazo encerrado em <time datetime="${iso(it.prazo)}">${fmtData.format(it.prazo)}</time></span></p>`;
  }
  const urgente = d <= DIAS_URGENTE;
  const rotulo = it.status === 'aberto' ? 'Inscrições até' : 'Prazo até';
  return `<p class="prazo${urgente ? ' prazo--urgente' : ''}">${icone(urgente ? 'alerta' : 'calendario')}` +
    `<span>${rotulo} <strong><time datetime="${iso(it.prazo)}">${fmtData.format(it.prazo)}</time></strong></span>` +
    `<span class="falta">${textoFalta(d)}</span></p>`;
}

function card(it) {
  const [rotulo, cls] = SELO[it.status];
  const urgente = venceEmBreve(it, DIAS_URGENTE);
  const idTitulo = `t-${it.id}`;
  const tags = [];
  const visto = vistos.tem(it.id);
  if (visto) {
    const quando = vistos.quando(it.id);
    tags.push(`<span class="tag tag--visto">${icone('feito')}Visto${quando ? ` em ${fmtCurta.format(quando)}` : ''}</span>`);
  } else if (ehNovo(it)) tags.push('<span class="tag tag--novo">Novo</span>');
  if (ehPos(estado.aba) && MODALIDADE[it.modalidade]) tags.push(`<span class="tag">${MODALIDADE[it.modalidade]}</span>`);

  const marcarVisto = `<button type="button" class="botao-visto" data-visto="${it.id}" aria-pressed="${visto}" aria-label="Já vi: ${esc(it.titulo)}" title="${visto ? 'Você marcou como visto. Clique para desmarcar' : 'Marcar como visto'}">${icone(visto ? 'feito' : 'visto')}</button>`;
  const botao = marcarVisto + (it.link
    ? `<button type="button" class="botao-compartilhar" data-compartilhar="${it.id}" aria-label="Compartilhar ou copiar link: ${esc(it.titulo)}" title="Compartilhar ou copiar link">${icone('compartilhar')}</button>` +
      `<a class="botao" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">Ver edital${icone('externo')}<span class="sr-only">: ${esc(it.titulo)} (abre em nova aba)</span></a>`
    : '<span class="botao" aria-disabled="true">Sem link</span>');

  return `<li><article class="card${urgente ? ' is-urgente' : ''}${it.status === 'encerrado' ? ' is-encerrado' : ''}${visto ? ' is-visto' : ''}" aria-labelledby="${idTitulo}">
    <div class="card-topo"><span class="selo selo--${cls}">${icone(cls)}${rotulo}</span>${tags.join('')}</div>
    <h3 class="card-titulo" id="${idTitulo}">${esc(it.titulo)}</h3>
    <p class="card-inst">${esc(it.instituicao)}</p>
    ${blocoPrazo(it)}
    ${it.detalhe ? `<p class="card-detalhe">${esc(it.detalhe)}</p>` : ''}
    <div class="card-rodape">
      <span class="encontrado">${it.encontrado ? `Encontrado em <time datetime="${iso(it.encontrado)}">${fmtData.format(it.encontrado)}</time>` : ''}</span>
      <div class="acoes">${botao}</div>
    </div>
  </article></li>`;
}

const grupoHTML = (titulo, itens) => !itens.length ? '' :
  `<section class="grupo" aria-label="${esc(titulo)}"><h2 class="grupo-titulo">${esc(titulo)} <span class="qtd">${itens.length}</span></h2>
   <ul class="cards">${itens.map(card).join('')}</ul></section>`;

// ---------- painel ----------
function skeleton(n = 6) {
  const um = `<li><div class="card card--sk" aria-hidden="true">
    <span class="sk sk-selo"></span><span class="sk sk-titulo"></span><span class="sk sk-titulo curto"></span>
    <span class="sk sk-linha" style="width:40%"></span><span class="sk sk-prazo"></span>
    <div class="card-rodape"><span class="sk sk-linha" style="width:35%"></span><span class="sk sk-botao"></span></div>
  </div></li>`;
  return `<span class="sr-only">Carregando ${ABAS[estado.aba].nome}…</span><div class="grupo"><span class="sk sk-linha" style="width:180px;height:20px;margin-bottom:14px"></span><ul class="cards">${um.repeat(n)}</ul></div>`;
}

function estadoHTML({ icone: ic = 'vazio', titulo, texto, acao = '', erro = false, extra = '' }) {
  return `<div class="estado${erro ? ' estado--erro' : ''}"${erro ? ' role="alert"' : ''}>${icone(ic)}<h3>${titulo}</h3><p>${texto}</p>${acao}${extra}</div>`;
}

function sincronizarAtalhos() {
  const f = estado.filtros[estado.aba];
  const ligado = { aberto: f.status === 'aberto', semana: f.semana, novos: f.novos };
  for (const b of document.querySelectorAll('.stat[data-atalho]')) b.setAttribute('aria-pressed', String(!!ligado[b.dataset.atalho]));
  $('.stat[data-atalho="novos"]').disabled = !estado.ultimaVisita;
  const extras = [f.inst, f.mod, f.area, f.novos, f.semana].filter(Boolean).length;
  $('#filtros-ativos').textContent = extras ? String(extras) : '';
}

function renderPainel() {
  const aba = estado.aba;
  sincronizarAtalhos();
  const fonte = fonteDe(aba);
  const lista = $('#lista');
  const contador = $('#contador');
  form().hidden = fonte.estado === 'erro';

  if (fonte.estado === 'carregando') {
    lista.setAttribute('aria-busy', 'true');
    contador.textContent = '';
    lista.innerHTML = skeleton();
    return;
  }
  lista.setAttribute('aria-busy', 'false');

  if (fonte.estado === 'erro') {
    contador.textContent = '';
    lista.innerHTML = estadoHTML({
      erro: true, icone: 'alerta',
      titulo: `Não deu para carregar ${NOME_FONTE[ABAS[aba].fonte]}`,
      texto: esc(mensagemDe(fonte.erro)),
      acao: `<button type="button" class="botao" data-acao="tentar" data-fonte="${ABAS[aba].fonte}">${icone('recarregar')}Tentar de novo</button>`,
    });
    return;
  }

  const itens = itensDaAba(aba);
  atualizarInstituicoes(itens);
  atualizarAreas(itens);
  const f = estado.filtros[aba];
  $('#limpar').hidden = !filtroAtivo(f);

  const avisoCache = fonte.cache
    ? `<div class="aviso" role="status"><strong>Não deu para atualizar agora.</strong> Mostrando a versão salva em ${fmtData.format(fonte.cache)} às ${fmtHora.format(fonte.cache)}. <button type="button" class="link-botao" data-acao="tentar" data-fonte="${ABAS[aba].fonte}">Tentar de novo</button></div>`
    : '';

  if (!itens.length) {
    contador.textContent = '';
    lista.innerHTML = avisoCache + estadoHTML({
      titulo: 'Nada por aqui ainda',
      texto: `${ABAS[aba].vazio} Quando a busca diária encontrar algo, aparece aqui.`,
    });
    return;
  }

  const { filtrados, ocultos } = filtrarComVistos(itens, f);
  contador.textContent = textoContador(filtrados.length, itens.length, ocultos);

  if (!filtrados.length && ocultos) {
    lista.innerHTML = avisoCache + estadoHTML({
      icone: 'visto',
      titulo: 'Você já viu tudo por aqui',
      texto: `${ocultos === 1 ? 'O único item desta lista está marcado' : `Os ${ocultos} itens desta lista estão marcados`} como visto e escondido.`,
      acao: '<button type="button" class="botao botao--secundario" data-acao="mostrar-vistos">Mostrar os que já vi</button>',
    });
    return;
  }

  if (!filtrados.length) {
    lista.innerHTML = avisoCache + estadoHTML({
      icone: 'busca',
      titulo: 'Nenhum resultado com esses filtros',
      texto: f.q.trim() ? `Nada encontrado para “${esc(f.q.trim())}”. Tente outra palavra ou afrouxe os filtros.` : 'Tente afrouxar os filtros para ver mais itens.',
      acao: '<button type="button" class="botao botao--secundario" data-acao="limpar">Limpar filtros</button>',
    });
    return;
  }

  const por = (s) => filtrados.filter((it) => it.status === s);
  const encerrados = por('encerrado');
  let html = avisoCache;

  if (f.status === 'encerrado') {
    html += grupoHTML('Encerrados', encerrados);
  } else {
    const ativos = filtrados.length - encerrados.length;
    html += grupoHTML(ABAS[aba].abertos, por('aberto'));
    html += grupoHTML('Em andamento', por('andamento'));
    html += grupoHTML('Atualizações', por('atualizacao'));
    if (encerrados.length) {
      const auto = !estado.encerradosAbertos[aba] && ativos === 0;
      const aberto = estado.encerradosAbertos[aba] || auto;
      html += `<details class="recolhido" id="encerrados"${aberto ? ' open' : ''}${auto ? ' data-auto="1"' : ''}>
        <summary>Encerrados <span class="qtd">${encerrados.length}</span><span class="dica" aria-hidden="true">${aberto ? 'Recolher' : 'Mostrar'}</span></summary>
        <ul class="cards">${encerrados.map(card).join('')}</ul></details>`;
    }
  }
  lista.innerHTML = html;

  const det = $('#encerrados');
  if (det) det.addEventListener('toggle', () => {
    // Abertura automática (só há encerrados no resultado) não vira preferência.
    if (det.dataset.auto) delete det.dataset.auto;
    else estado.encerradosAbertos[aba] = det.open;
    det.querySelector('.dica').textContent = det.open ? 'Recolher' : 'Mostrar';
  });
  animarConteudoLista();
}

function renderTudo() {
  renderCabecalho();
  renderResumo();
  renderPainel();
  renderSites();
  renderVistosNota();
}

// ---------- sites monitorados ----------
const SITES_URL = (CONFIG.sites || '').trim();
const REPO = (CONFIG.repo || '').trim();
const NOME_TIPO = { pos: 'Pós-graduação', vagas: 'Vagas e seleções', concursos: 'Concursos públicos' };
const tipoDe = (txt) => (/concurso/i.test(txt) ? 'concursos' : /vaga/i.test(txt) ? 'vagas' : 'pos');
const urlChave = (u) => String(u || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

async function carregarRegistro() {
  const reg = estado.registro;
  if (!SITES_URL) { reg.estado = 'off'; renderSites(); return; }
  reg.estado = 'carregando';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CONFIG.tempoLimite || 15000);
  try {
    const resp = await fetch(SITES_URL, { cache: 'no-store', signal: ctrl.signal });
    if (!resp.ok) throw new Error('http');
    const linhas = lerCSV(await resp.text());
    if (linhas.length && normalizar(linhas[0][1]) === 'nome') linhas.shift();
    const sites = linhas
      .map(([adicionado, nome, url, tipo, obs, origem]) => ({ adicionado, nome: (nome || '').trim(), url: (url || '').trim(), tipo, obs: (obs || '').trim(), origem }))
      .filter((s) => s.nome || s.url);
    Object.assign(reg, { estado: 'ok', sites });
  } catch {
    reg.estado = 'erro';
  } finally {
    clearTimeout(timer);
  }
  renderSites();
}

/** Junta dados/sites.csv com os sites que aparecem nos dados (contagem e última data). */
function montarListaSites() {
  const vistos = [];
  for (const fonte of FONTES) {
    for (const v of estado.fontes[fonte].sites || []) vistos.push({ ...v, tipo: fonte, usado: false });
  }
  const acharVisto = (nome, url) => vistos.find((v) => normalizar(v.nome) === normalizar(nome) || (url && v.url && urlChave(v.url) === urlChave(url)));

  const lista = [];
  if (estado.registro.estado === 'ok') {
    for (const r of estado.registro.sites) {
      const v = acharVisto(r.nome, r.url);
      if (v) v.usado = true;
      lista.push({
        nome: r.nome || dominio(r.url),
        url: r.url || v?.url || '',
        tipo: tipoDe(r.tipo),
        seu: /formul|issue/i.test(r.origem || ''),
        obs: r.obs || '',
        ultima: v?.ultima || null,
        itens: v ? v.itens : null,
      });
    }
  }
  for (const v of vistos) if (!v.usado) lista.push({ ...v, seu: false, obs: '' });
  return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function itemSite(s) {
  const nome = s.url
    ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.nome)}<span class="sr-only"> (abre em nova aba)</span></a>`
    : esc(s.nome);
  const tags = [];
  if (s.seu) tags.push('<span class="tag tag--seu">Adicionado por você</span>');
  if (s.itens === null) tags.push('<span class="tag tag--aguardando">Aguardando a 1ª busca</span>');
  const meta = [];
  if (s.url) meta.push(`<span class="dominio">${esc(dominio(s.url))}</span>`);
  if (s.itens !== null) {
    const rotulo = s.tipo === 'vagas' ? ['vaga ou seleção', 'vagas ou seleções'] : s.tipo === 'concursos' ? ['concurso', 'concursos'] : ['edital', 'editais'];
    meta.push(s.itens ? plural(s.itens, ...rotulo) : `nenhum ${rotulo[0].split(' ')[0]} ainda`);
  }
  if (s.ultima) meta.push(`visto em ${fmtCurta.format(s.ultima)}`);
  if (s.obs) meta.push(esc(s.obs));
  return `<li class="site-item">${icone('globo')}<div class="site-info">
    <div class="site-nome">${nome}${tags.join('')}</div>
    <p class="site-meta">${meta.join(' · ')}</p></div></li>`;
}

function renderSites() {
  const caixa = $('#sites-lista');
  const carregando = FONTES.some((f) => estado.fontes[f].estado === 'carregando') || estado.registro.estado === 'carregando';
  const lista = montarListaSites();

  if (!lista.length && carregando) {
    caixa.setAttribute('aria-busy', 'true');
    caixa.innerHTML = `<span class="sr-only">Carregando sites…</span>${'<span class="sk sk-linha" style="height:40px;margin-bottom:8px"></span>'.repeat(4)}`;
    return;
  }
  caixa.setAttribute('aria-busy', 'false');

  $('#sites-qtd').textContent = lista.length || '';
  $('#link-sites-texto').textContent = lista.length ? `${plural(lista.length, 'site monitorado', 'sites monitorados')}` : 'Sites monitorados';

  if (!lista.length) {
    caixa.innerHTML = estadoHTML({ icone: 'globo', titulo: 'Nenhum site na lista ainda', texto: 'Adicione o primeiro site com o botão acima.' });
    return;
  }

  const grupos = ['pos', 'vagas', 'concursos'].map((t) => {
    const doTipo = lista.filter((s) => s.tipo === t);
    return doTipo.length ? `<div class="sites-grupo"><h3>${NOME_TIPO[t]} · ${doTipo.length}</h3><ul>${doTipo.map(itemSite).join('')}</ul></div>` : '';
  }).join('');

  const nota = {
    off: 'Lista montada a partir dos dados coletados.',
    erro: 'Não deu para ler dados/sites.csv agora; mostrando os sites que aparecem nos dados.',
  }[estado.registro.estado];
  caixa.innerHTML = grupos + (nota ? `<p class="sites-nota">${nota}</p>` : '');
  animarConteudoSites();
}

// ---------- formulário "Adicionar site" ----------
// O site não grava nada sozinho: o formulário monta uma issue no GitHub
// (modelo .github/ISSUE_TEMPLATE/adicionar-site.yml) já preenchida, e a
// Action "Adicionar site" põe a linha em dados/sites.csv.
const ROTULO_TIPO_ISSUE = { pos: 'Pós-graduação', vagas: 'Vagas e seleções', concursos: 'Concursos' };

function normalizarEndereco(valor) {
  let u = valor.trim();
  if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const p = new URL(u);
    return /^https?:$/.test(p.protocol) && p.hostname.includes('.') ? p.href : '';
  } catch { return ''; }
}

function linkDaIssue({ nome, url, tipo, obs }) {
  const q = new URLSearchParams({ template: 'adicionar-site.yml', title: `Adicionar site: ${nome}`, nome, url, tipo: ROTULO_TIPO_ISSUE[tipo] || '' });
  if (obs) q.set('obs', obs);
  return `https://github.com/${REPO}/issues/new?${q}`;
}

function ligarFormularioSite() {
  const dialogo = $('#dialogo-site');
  const formSite = $('#form-site');
  const erro = $('#form-erro');
  const enviar = $('#enviar-site');
  const fechar = () => dialogo.close();

  $('#abrir-adicionar').addEventListener('click', () => {
    formSite.reset();
    erro.textContent = '';
    for (const c of formSite.querySelectorAll('[aria-invalid]')) c.removeAttribute('aria-invalid');
    $('#aviso-repo').hidden = !!REPO;
    enviar.disabled = !REPO;
    dialogo.showModal();
    $('#site-nome').focus();
  });
  $('#fechar-dialogo').addEventListener('click', fechar);
  $('#cancelar-dialogo').addEventListener('click', fechar);
  // Clicar fora da caixa fecha.
  dialogo.addEventListener('click', (e) => { if (e.target === dialogo) fechar(); });

  formSite.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!REPO) return;
    const el = formSite.elements;
    const nome = el.nome.value.trim();
    const url = normalizarEndereco(el.url.value);
    const marcar = (campo, invalido) => (invalido ? campo.setAttribute('aria-invalid', 'true') : campo.removeAttribute('aria-invalid'));
    marcar(el.nome, !nome);
    marcar(el.url, !url);
    if (!nome || !url) {
      erro.textContent = !nome ? 'Escreva o nome do site.' : 'Esse endereço não parece válido. Ex.: https://www.ifce.edu.br/editais';
      (!nome ? el.nome : el.url).focus();
      return;
    }
    if (estado.registro.sites.some((s) => urlChave(s.url) === urlChave(url))) {
      erro.textContent = 'Esse endereço já está na lista de sites monitorados.';
      el.url.focus();
      return;
    }
    erro.textContent = '';
    // Sem "noopener" nas opções: com ele o navegador devolve null e não dá
    // para saber se a aba foi bloqueada. O opener é cortado logo em seguida.
    const aberta = window.open(linkDaIssue({ nome, url, tipo: el.tipo.value, obs: el.obs.value.trim() }), '_blank');
    if (aberta) aberta.opener = null;
    fechar();
    avisar(aberta === null
      ? 'O navegador bloqueou a nova aba. Libere pop-ups para este site e tente de novo.'
      : 'Confira os dados no GitHub e clique em “Create”. O site entra na lista em cerca de um minuto.', aberta !== null);
  });
}

// ---------- compartilhar ----------
let timerToast;
function avisar(texto, ok = true, acao = null) {
  const t = $('#toast');
  t.innerHTML = `${icone(ok ? 'ok' : 'alerta')}<span>${esc(texto)}</span>`;
  t.classList.toggle('com-acao', !!acao);
  if (acao) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'toast-acao', textContent: acao.rotulo });
    b.addEventListener('click', () => { t.classList.remove('visivel', 'com-acao'); clearTimeout(timerToast); acao.fn(); });
    t.append(b);
  }
  t.classList.add('visivel');
  clearTimeout(timerToast);
  timerToast = setTimeout(() => t.classList.remove('visivel', 'com-acao'), acao ? 6000 : 2600);
}

// ---------- marcar como visto ----------
const todosItens = () => FONTES.flatMap((f) => estado.fontes[f].itens);

function focarVisto(id) { $(`[data-visto="${id}"]`, $('#lista'))?.focus(); }

function alternarVisto(id, botao) {
  const li = botao.closest('li');
  const marcar = !vistos.tem(id);
  vistos.marcar(id, marcar);
  renderVistosNota();
  if (marcar && vistos.ocultar) {
    const desfazer = () => { vistos.marcar(id, false); renderPainel(); renderVistosNota(); focarVisto(id); };
    esconderCard(li);
    avisar('Marcado como visto e escondido', true, { rotulo: 'Desfazer', fn: desfazer });
    return;
  }
  // Troca só este card: re-renderizar a lista inteira faria todos animarem de novo.
  const it = itensDaAba(estado.aba).find((i) => i.id === id);
  if (!it || !li) { renderPainel(); return; }
  li.outerHTML = card(it);
  focarVisto(id);
}

function esconderCard(li) {
  const ul = li.parentElement;
  const vizinho = li.nextElementSibling || li.previousElementSibling;
  const tirar = () => {
    li.remove();
    if (!ul.children.length) { renderPainel(); $('#painel').focus(); return; }
    const qtd = ul.closest('.grupo, .recolhido')?.querySelector('.qtd');
    if (qtd) qtd.textContent = ul.children.length;
    const { filtrados, ocultos } = filtrarComVistos(itensDaAba(estado.aba), estado.filtros[estado.aba]);
    $('#contador').textContent = textoContador(filtrados.length, itensDaAba(estado.aba).length, ocultos);
    vizinho?.querySelector('[data-visto]')?.focus();
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { tirar(); return; }
  li.classList.add('saindo');
  setTimeout(tirar, 220);
}

function renderVistosNota() {
  const ids = new Set(todosItens().map((it) => it.id));
  const n = Object.keys(vistos.mapa).filter((id) => ids.has(id)).length;
  $('#vistos-resumo').textContent = n
    ? `${plural(n, 'item marcado', 'itens marcados')} como visto. A marcação fica salva só neste navegador; para levar a outro aparelho, exporte e importe.`
    : 'Marque com o olho os itens que você já viu. A marcação fica salva só neste navegador.';
  $('#exportar-vistos').hidden = !Object.keys(vistos.mapa).length;
}

function exportarVistos() {
  const dados = { app: 'janelAI', tipo: 'vistos', versao: 1, exportadoEm: new Date().toISOString(), vistos: vistos.mapa };
  const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `janelai-vistos-${iso(new Date())}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  avisar('Arquivo de vistos baixado');
}

async function importarVistos(arquivo) {
  let novos;
  try {
    const json = JSON.parse(await arquivo.text());
    novos = limparMapaVistos(json?.vistos ?? json);
  } catch { novos = {}; }
  const ids = Object.keys(novos);
  if (!ids.length) { avisar('Esse arquivo não tem vistos do janelAI', false); return; }
  let somados = 0;
  for (const id of ids) {
    // Junta com o que já existe; se o item já estava marcado, fica a data mais antiga.
    if (!vistos.tem(id)) somados++;
    if (!vistos.tem(id) || novos[id] < vistos.mapa[id]) vistos.mapa[id] = novos[id];
  }
  armazem.gravar('localStorage', K_VISTOS, JSON.stringify(vistos.mapa));
  renderPainel();
  renderVistosNota();
  avisar(somados ? `${plural(somados, 'visto importado', 'vistos importados')}` : 'Nada novo: esses itens já estavam marcados');
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Alternativa para navegadores sem a API de área de transferência.
    const ta = Object.assign(document.createElement('textarea'), { value: texto });
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* sem suporte */ }
    ta.remove();
    return ok;
  }
}

// No celular abre a folha de compartilhamento do sistema (WhatsApp, e-mail…);
// no computador copia o link direto.
async function compartilhar({ titulo, texto, url, rotulo }) {
  const toque = matchMedia('(pointer: coarse)').matches;
  if (toque && navigator.share) {
    try { await navigator.share({ title: titulo, text: texto, url }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  if (await copiar(url)) { avisar(`${rotulo} copiado`); return; }
  // Último recurso: mostra o link selecionado para copiar à mão.
  avisar('Copie o link na caixa aberta', false);
  window.prompt(`${rotulo}:`, url);
}

function compartilharItem(id) {
  const it = FONTES.flatMap((f) => estado.fontes[f].itens).find((i) => i.id === id);
  if (!it?.link) return;
  const prazo = it.prazo && it.status !== 'encerrado' ? ` · inscrições até ${fmtData.format(it.prazo)}` : '';
  compartilhar({ titulo: it.titulo, texto: `${it.titulo} (${it.instituicao})${prazo}`, url: it.link, rotulo: 'Link do edital' });
}

// ---------- eventos ----------
function ligarEventos() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  for (const t of tabs) {
    t.addEventListener('click', () => trocarAba(t.dataset.aba));
    t.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(t);
      let alvo = null;
      if (e.key === 'ArrowRight') alvo = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') alvo = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') alvo = tabs[0];
      else if (e.key === 'End') alvo = tabs[tabs.length - 1];
      if (alvo) { e.preventDefault(); trocarAba(alvo.dataset.aba, true); }
    });
  }

  let espera;
  form().addEventListener('input', (e) => {
    clearTimeout(espera);
    const rodar = () => { lerFormulario(); renderPainel(); };
    if (e.target.type === 'search') espera = setTimeout(rodar, 140);
    else rodar();
  });
  form().addEventListener('change', (e) => { if (e.target.type !== 'search') { lerFormulario(); renderPainel(); } });

  const limpar = () => {
    estado.filtros[estado.aba] = filtroPadrao();
    preencherFormulario();
    renderPainel();
    $('#f-busca').focus();
  };
  $('#limpar').addEventListener('click', limpar);

  $('#lista').addEventListener('click', (e) => {
    const comp = e.target.closest('[data-compartilhar]');
    if (comp) { compartilharItem(comp.dataset.compartilhar); return; }
    const visto = e.target.closest('[data-visto]');
    if (visto) { alternarVisto(visto.dataset.visto, visto); return; }
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    if (b.dataset.acao === 'limpar') limpar();
    if (b.dataset.acao === 'mostrar-vistos') {
      vistos.mudarOcultar(false);
      preencherFormulario();
      renderPainel();
      $('#painel').focus();
    }
    if (b.dataset.acao === 'tentar') {
      // Depois de tentar de novo, o foco volta ao painel (o botão some com o re-render).
      carregar(b.dataset.fonte).then(() => $('#painel').focus());
    }
  });

  $('#exportar-vistos').addEventListener('click', exportarVistos);
  $('#importar-vistos').addEventListener('click', () => $('#arquivo-vistos').click());
  $('#arquivo-vistos').addEventListener('change', (e) => {
    const arq = e.target.files?.[0];
    e.target.value = '';
    if (arq) importarVistos(arq);
  });
  // Outra aba do painel marcou/desmarcou algo: acompanha.
  window.addEventListener('storage', (e) => {
    if (e.key === K_VISTOS) { vistos.mapa = lerVistos(); renderPainel(); renderVistosNota(); }
    if (e.key === K_OCULTAR_VISTOS) { vistos.ocultar = e.newValue === '1'; preencherFormulario(); renderPainel(); }
  });

  $('#recarregar').addEventListener('click', carregarTudo);
  $('#compartilhar-site').addEventListener('click', () => compartilhar({
    titulo: 'janelAI',
    texto: 'janelAI: editais de pós-graduação, vagas e concursos abertos, com o prazo sempre à vista.',
    url: location.origin + location.pathname,
    rotulo: 'Link do janelAI',
  }));
  ligarTema({ corVar: '--papel' });
  ligarFormularioSite();

  // "Mais filtros" (só aparece no celular)
  $('#mais-filtros').addEventListener('click', (e) => {
    const aberto = e.currentTarget.getAttribute('aria-expanded') !== 'true';
    e.currentTarget.setAttribute('aria-expanded', String(aberto));
    $('#filtros-extra').classList.toggle('aberto', aberto);
  });

  // Números do resumo funcionam como atalhos de filtro na aba atual.
  for (const b of document.querySelectorAll('.stat[data-atalho]')) {
    b.addEventListener('click', () => {
      const f = estado.filtros[estado.aba];
      const ligado = b.getAttribute('aria-pressed') === 'true';
      if (b.dataset.atalho === 'aberto') f.status = ligado ? 'todos' : 'aberto';
      if (b.dataset.atalho === 'semana') f.semana = !ligado;
      if (b.dataset.atalho === 'novos') f.novos = !ligado;
      preencherFormulario();
      renderPainel();
      const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('.abas').scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' });
    });
  }
  window.addEventListener('hashchange', () => trocarAba(location.hash.slice(1)));
  // Some o degradê das abas quando já se chegou ao fim da rolagem.
  const barra = $('.abas');
  const marcarFim = () => barra.classList.toggle('no-fim', barra.scrollLeft + barra.clientWidth >= barra.scrollWidth - 4);
  barra.addEventListener('scroll', marcarFim, { passive: true });
  window.addEventListener('resize', marcarFim);
  marcarFim();
  // Atalho: "/" foca a busca.
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/input|select|textarea/i.test(document.activeElement?.tagName || '')) {
      e.preventDefault(); $('#f-busca').focus();
    }
  });
}

// ---------- animações GSAP ----------
let gsapNormalAtivo = false;
let batchesGsap = [];
let batchesCards = [];
let batchesSites = [];

function matarBatchesGsap() {
  for (const batch of batchesGsap) {
    for (const trigger of batch) trigger.kill();
  }
  batchesGsap = [];
  batchesCards = [];
  batchesSites = [];
}

function criarBatchGsap(seletor, onEnter, intervalo = 0.08, tipo = 'geral') {
  if (!gsapNormalAtivo || !seletor) return;
  const novos = ScrollTrigger.batch(seletor, {
    interval: intervalo,
    batchMax: 6,
    once: true,
    start: 'top 88%',
    onEnter: (elements) => {
      elements.forEach((element) => element.classList.add('gsap-reveal-ready'));
      onEnter(elements);
    },
  });
  batchesGsap.push(novos);
  if (tipo === 'cards') batchesCards.push(novos);
  if (tipo === 'sites') batchesSites.push(novos);
}

function matarBatches(lista) {
  for (const batch of lista) {
    for (const trigger of batch) trigger.kill();
  }
  for (const batch of lista) {
    const indice = batchesGsap.indexOf(batch);
    if (indice >= 0) batchesGsap.splice(indice, 1);
  }
}

function animarConteudoLista() {
  if (!gsapNormalAtivo) return;
  requestAnimationFrame(() => {
    matarBatches(batchesCards);
    batchesCards = [];
    criarBatchGsap('.cards > li .card:not(.card--sk)', (elements) => {
      gsap.fromTo(elements, {
        autoAlpha: 0,
        y: 18,
      }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
        onComplete: () => elements.forEach((element) => element.classList.remove('gsap-reveal-ready')),
      });
    }, 0.08, 'cards');
    criarBatchGsap('.grupo-titulo', (elements) => {
      gsap.fromTo(elements, {
        autoAlpha: 0,
        y: 10,
      }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.42,
        stagger: 0.06,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
        onComplete: () => elements.forEach((element) => element.classList.remove('gsap-reveal-ready')),
      });
    }, 0.08, 'cards');
    ScrollTrigger.refresh();
  });
}

function animarConteudoSites() {
  if (!gsapNormalAtivo) return;
  requestAnimationFrame(() => {
    matarBatches(batchesSites);
    batchesSites = [];
    criarBatchGsap('.site-item', (elements) => {
      gsap.fromTo(elements, {
        autoAlpha: 0,
        x: -12,
      }, {
        autoAlpha: 1,
        x: 0,
        duration: 0.48,
        stagger: 0.06,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
        onComplete: () => elements.forEach((element) => element.classList.remove('gsap-reveal-ready')),
      });
    }, 0.08, 'sites');
    criarBatchGsap('.sites-cabeca', (elements) => {
      gsap.fromTo(elements, {
        autoAlpha: 0,
        y: 14,
      }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.5,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
        onComplete: () => elements.forEach((element) => element.classList.remove('gsap-reveal-ready')),
      });
    }, 0.08, 'sites');
    ScrollTrigger.refresh();
  });
}

function iniciarAnimacoesGsap() {
  if (!window.gsap || !window.ScrollTrigger) return;

  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ duration: 0.5, ease: 'power2.out' });

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    gsapNormalAtivo = true;

    const entrada = gsap.timeline({
      defaults: { duration: 0.62, ease: 'power3.out' },
    });
    entrada
      .from('.linha-data', { autoAlpha: 0, y: -8 })
      .from('.controles', { autoAlpha: 0, y: -8 }, '<0.08')
      .from('.marca', { autoAlpha: 0, y: 20, scale: 0.985 }, '<0.12')
      .from('.lema', { autoAlpha: 0, y: 10 }, '<0.12')
      .from('.resumo', { autoAlpha: 0, y: 12 }, '<0.14')
      .from('.abas', { autoAlpha: 0, y: 8 }, '<0.10');

    animarConteudoLista();
    animarConteudoSites();

    return () => {
      entrada.kill();
      gsapNormalAtivo = false;
      matarBatchesGsap();
    };
  });

  mm.add('(prefers-reduced-motion: reduce)', () => {
    gsapNormalAtivo = false;
    matarBatchesGsap();
  });

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
}

// ---------- início ----------
ligarEventos();
trocarAba(estado.aba);
renderCabecalho();
iniciarAnimacoesGsap();
carregarTudo();
