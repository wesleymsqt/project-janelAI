// ============================================================
//  janelAI: adiciona um site a dados/sites.csv a partir de uma issue
//
//  Roda na GitHub Action .github/workflows/adicionar-site.yml quando
//  alguém abre uma issue com o formulário "Adicionar site".
//  O texto da issue chega pela variável ISSUE_BODY (nunca pelo shell).
//
//  Variáveis: ISSUE_BODY, ISSUE_NUMBER, RESULTADO (arquivo onde a
//  mensagem para o comentário da issue é escrita).
//  Sai com código 0 se adicionou, 2 se recusou (dados inválidos ou repetidos).
// ============================================================
import { writeFile } from 'node:fs/promises';
import { CABECALHO_SITES, TIPOS, lerTabela, gravarTabela, hojeBR, chaveUrl, normalizar } from './planilhas.mjs';

/** Lê as seções "### Título" do corpo gerado pelo formulário de issue. */
export function lerFormulario(corpo) {
  const campos = {};
  let atual = null;
  for (const linha of String(corpo || '').replace(/\r/g, '').split('\n')) {
    const m = linha.match(/^###\s+(.+?)\s*$/);
    if (m) { atual = normalizar(m[1]); campos[atual] = []; continue; }
    if (atual) campos[atual].push(linha);
  }
  const pegar = (...nomes) => {
    for (const n of nomes) {
      const v = campos[normalizar(n)];
      if (v) {
        const t = v.join(' ').replace(/\s+/g, ' ').trim();
        return t === '_No response_' || t === '_Sem resposta_' ? '' : t;
      }
    }
    return '';
  };
  return {
    nome: pegar('Nome', 'Nome do site'),
    url: pegar('Endereço da página', 'Endereço', 'URL'),
    tipo: pegar('Tipo'),
    obs: pegar('Observação', 'Observação (opcional)'),
  };
}

export function validarEndereco(valor) {
  let u = String(valor || '').trim().replace(/^<|>$/g, '');
  if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const p = new URL(u);
    if (!/^https?:$/.test(p.protocol) || !p.hostname.includes('.')) return '';
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(p.hostname)) return '';
    return p.href;
  } catch { return ''; }
}

function tipoCanonico(t) {
  const n = normalizar(t);
  if (n.includes('concurso')) return TIPOS.concursos;
  if (n.includes('vaga')) return TIPOS.vagas;
  if (n.includes('pos')) return TIPOS.pos;
  return '';
}

async function principal() {
  const numero = process.env.ISSUE_NUMBER || '?';
  const saida = process.env.RESULTADO;
  const responder = async (texto, codigo) => {
    console.log(texto);
    if (saida) await writeFile(saida, texto + '\n', 'utf8');
    process.exitCode = codigo;
  };

  const f = lerFormulario(process.env.ISSUE_BODY);
  const nome = f.nome.slice(0, 80);
  const url = validarEndereco(f.url);
  const tipo = tipoCanonico(f.tipo);
  const obs = f.obs.slice(0, 300);

  const problemas = [];
  if (!nome) problemas.push('o **nome** do site está vazio');
  if (!url) problemas.push('o **endereço** não parece um link válido (ex.: `https://www.ifce.edu.br/editais`)');
  if (!tipo) problemas.push('o **tipo** precisa ser Pós-graduação, Vagas e seleções ou Concursos');
  if (problemas.length) {
    return responder(`Não deu para adicionar: ${problemas.join('; ')}. Edite a issue e marque de novo o rótulo \`aprovado\`, ou abra outra.`, 2);
  }

  const sites = await lerTabela('sites.csv', CABECALHO_SITES);
  const repetido = sites.find((s) => chaveUrl(s[2]) === chaveUrl(url));
  if (repetido) return responder(`Esse endereço já está na lista, como **${repetido[1]}** (${repetido[3]}). Nada foi alterado.`, 2);

  sites.push([hojeBR(), nome, url, tipo, obs, `Issue #${numero}`]);
  await gravarTabela('sites.csv', CABECALHO_SITES, sites);
  return responder(`Pronto: **${nome}** (${tipo}) entrou em \`dados/sites.csv\` e passa a ser visitado na próxima busca automática.`, 0);
}

if (import.meta.url === `file://${process.argv[1]}`) principal();
