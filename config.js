// ============================================================
//  janelAI: configuração
//  Os dados ficam no próprio repositório, na pasta /dados, e são
//  atualizados todo dia pela GitHub Action "Coletar editais".
//  Se o "url" de uma fonte ficar vazio, o painel mostra os dados de
//  exemplo (arquivo "exemplo") com um aviso no topo.
// ============================================================

export default {
  // Repositório no GitHub (dono/nome). O botão "Adicionar site" abre
  // uma issue nele com o formulário .github/ISSUE_TEMPLATE/adicionar-site.yml.
  repo: 'wesleymsqt/project-janelAI',

  fontes: {
    pos: {
      url: 'dados/pos.csv',
      exemplo: 'dados/exemplo-pos.csv',
    },
    vagas: {
      url: 'dados/vagas.csv',
      exemplo: 'dados/exemplo-vagas.csv',
    },
    concursos: {
      url: 'dados/concursos.csv',
      exemplo: 'dados/exemplo-concursos.csv',
    },
  },

  // Lista de sites visitados pela busca diária.
  sites: 'dados/sites.csv',

  // Prazos que vencem em até X dias recebem destaque vermelho.
  diasUrgente: 3,

  // Período usado no resumo "encerram nos próximos X dias".
  diasEmBreve: 7,

  // Tempo máximo (ms) para esperar cada arquivo antes de mostrar erro.
  tempoLimite: 15000,

  // Filtro por área. Cada item vira uma opção do filtro "Área".
  // "palavras" são começos de palavra procurados no título e na situação,
  // sem acento e sem diferença de maiúsculas: "eletric" pega elétrica, elétrico, eletricista.
  // Um edital pode cair em mais de uma área. Adicione, remova ou ajuste à vontade.
  areas: [
    { id: 'ti', nome: 'TI e computação', palavras: ['computa', 'informatica', 'software', 'dados', 'inteligencia artificial', 'ia', 'ai', 'tecnologia da informacao', 'ti', 'sistemas de informacao', 'desenvolvedor', 'programacao', 'programador', 'front end', 'back end', 'fullstack', 'appsec', 'seguranca da informacao', 'ciberseg', 'redes de computadores', 'jogos digitais', 'teste de software', 'flutter', 'webrtc', 'cloud', 'devops', 'machine learning'] },
    { id: 'eletrica', nome: 'Elétrica e eletrônica', palavras: ['eletric', 'eletronic', 'eletrotecnic', 'automacao', 'telecomunica', 'energ', 'robotic', 'sistemas embarcados', 'controle e automacao', 'mecatronic'] },
    { id: 'engenharias', nome: 'Engenharias', palavras: ['engenharia', 'engenheir', 'civil', 'mecanic', 'engenharia de producao', 'ciencia dos materiais', 'estruturas'] },
    { id: 'saude', nome: 'Saúde', palavras: ['saude', 'enfermag', 'medicin', 'residencia', 'hospital', 'farmac', 'nutric', 'odontolog', 'fisioterap', 'psicolog', 'biomedic', 'butantan', 'fiocruz'] },
    { id: 'educacao', nome: 'Educação e ensino', palavras: ['educa', 'ensino', 'docencia', 'professor', 'pedagog', 'licenciatura', 'formacao de professores', 'libras', 'surdos', 'material didatico', 'mediador pedagogic', 'inclusiv'] },
    { id: 'gestao', nome: 'Gestão e negócios', palavras: ['gestao', 'administra', 'negocio', 'mba', 'contab', 'econom', 'marketing', 'inovacao', 'empreend', 'financ', 'logistic', 'recursos humanos'] },
    { id: 'exatas', nome: 'Ciências exatas', palavras: ['matematic', 'fisica', 'estatistic', 'quimica', 'ciencias exatas'] },
    { id: 'humanas', nome: 'Humanas, letras e comunicação', palavras: ['letras', 'sociolog', 'histori', 'filosof', 'comunica', 'jornalis', 'politicas publicas', 'cultura', 'artes', 'design', 'tradutor', 'direito', 'juridic'] },
    { id: 'agrarias', nome: 'Agrárias e ambiente', palavras: ['agro', 'agronom', 'ambient', 'viticultura', 'zootecn', 'veterinar', 'florest', 'sociobiodiversidade', 'gastronom', 'alimentos', 'aquicultura'] },
  ],
};
