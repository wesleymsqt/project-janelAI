// ============================================================
//  janelAI: leitura e escrita dos CSVs em /dados (Node)
//  Os mesmos arquivos que o site lê. O parser vem de assets/dados.js,
//  então o site e os scripts entendem o CSV do mesmo jeito.
// ============================================================
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { lerCSV, normalizar } from '../assets/dados.js';

export { normalizar };

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DADOS = path.join(RAIZ, 'dados');

export const CABECALHO_ITENS = ['Data encontrada', 'Site', 'Título', 'Situação / detalhe', 'Link'];
export const CABECALHO_SITES = ['Adicionado em', 'Nome', 'Endereço', 'Tipo', 'Observação', 'Origem'];

/** Tipo da aba "Sites monitorados" → arquivo de dados. */
export const ARQUIVO_DO_TIPO = {
  'pos-graduacao': 'pos.csv',
  'vagas e selecoes': 'vagas.csv',
  concursos: 'concursos.csv',
};
export const TIPOS = { pos: 'Pós-graduação', vagas: 'Vagas e seleções', concursos: 'Concursos' };

export function arquivoDoTipo(tipo) {
  const t = normalizar(tipo);
  if (t.includes('concurso')) return ARQUIVO_DO_TIPO.concursos;
  if (t.includes('vaga')) return ARQUIVO_DO_TIPO['vagas e selecoes'];
  return ARQUIVO_DO_TIPO['pos-graduacao'];
}

export async function lerTabela(arquivo, cabecalho) {
  let texto = '';
  try { texto = await readFile(path.join(DADOS, arquivo), 'utf8'); } catch { /* arquivo novo */ }
  const linhas = lerCSV(texto);
  if (linhas.length && normalizar(linhas[0][0]) === normalizar(cabecalho[0])) linhas.shift();
  return linhas.map((l) => cabecalho.map((_, i) => (l[i] ?? '').trim()));
}

const campo = (v) => {
  let s = String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim();
  // Impede que o texto vire fórmula se alguém abrir o CSV numa planilha.
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function gravarTabela(arquivo, cabecalho, linhas) {
  const texto = [cabecalho, ...linhas].map((l) => l.map(campo).join(',')).join('\n') + '\n';
  await writeFile(path.join(DADOS, arquivo), texto, 'utf8');
}

export function hojeBR(d = new Date()) {
  const p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' });
  return p.format(d);
}

export function chaveUrl(u) {
  return String(u || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
}
