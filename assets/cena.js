/* =========================================================
   janelAI · cena 3D do hero
   A janela em arco do logo, com o painel de cima à direita aceso
   em verde e a faísca da IA. Editais soltos vêm do fundo girando
   à toa, atravessam a janela e saem do outro lado alinhados,
   como a busca faz com os editais. Tudo procedural (sem GLB).
   ========================================================= */
import * as THREE from 'three';

const TEMAS = {
  claro: {
    fundo: '#f5ecdc',
    moldura: '#4a3526',
    vidro: '#bcd7c4',
    aceso: '#5cbf8a',
    brilho: 'rgba(92, 191, 138, 0.55)',
    faisca: '#fffaf0',
    papel: ['#fffaf0', '#fffaf0', '#fffaf0', '#fbf3e3', '#dff1e4', '#f8e0d4'],
    luzHemi: ['#fff6e6', '#cbb999', 1.6],
    luzChave: 2.2,
    exposicao: 1.0,
  },
  escuro: {
    fundo: '#0e1411',
    moldura: '#d6c9ae',
    vidro: '#2c4a3a',
    aceso: '#74d2a3',
    brilho: 'rgba(116, 210, 163, 0.5)',
    faisca: '#0e1411',
    papel: ['#efe6d4', '#efe6d4', '#e6dcc6', '#e6dcc6', '#cfeedd', '#f3cfc2'],
    luzHemi: ['#c9d8cf', '#0b0f0d', 0.9],
    luzChave: 1.6,
    exposicao: 1.05,
  },
};

/* ---------- Aleatório determinístico (a cena é sempre igual) ---------- */
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function texturaCanvas(w, h, desenhar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function texturaRadial(cor) {
  return texturaCanvas(256, 256, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, cor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });
}

// Folha de edital: cabeçalho, linhas de texto e um carimbo no canto
function texturaEdital() {
  return texturaCanvas(192, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(59, 42, 30, 0.75)';
    g.fillRect(18, 22, 104, 10);
    g.fillStyle = 'rgba(59, 42, 30, 0.28)';
    const rand = mulberry32(3);
    for (let y = 50; y < h - 26; y += 13) {
      g.fillRect(18, y, (w - 36) * (0.55 + rand() * 0.45), 5);
    }
    g.strokeStyle = 'rgba(58, 107, 58, 0.8)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(w - 34, 34, 16, 0, Math.PI * 2);
    g.stroke();
  });
}

/* ---------- Formas da janela (medidas do logo × 0,1) ---------- */
const R = 1.8;      // raio do arco = meia largura
const H = 2.6;      // altura da parte reta
const TRAVESSA = 1.8;

function formaArco(r, base) {
  const s = new THREE.Shape();
  s.moveTo(-r, base);
  s.lineTo(-r, H);
  s.absarc(0, H, r, Math.PI, 0, true);
  s.lineTo(r, base);
  s.lineTo(-r, base);
  return s;
}

function formasPaineis() {
  const bl = new THREE.Shape();
  bl.moveTo(-R, 0); bl.lineTo(0, 0); bl.lineTo(0, TRAVESSA); bl.lineTo(-R, TRAVESSA); bl.lineTo(-R, 0);
  const br = new THREE.Shape();
  br.moveTo(0, 0); br.lineTo(R, 0); br.lineTo(R, TRAVESSA); br.lineTo(0, TRAVESSA); br.lineTo(0, 0);
  const tl = new THREE.Shape();
  tl.moveTo(-R, TRAVESSA); tl.lineTo(0, TRAVESSA); tl.lineTo(0, H + R);
  tl.absarc(0, H, R, Math.PI / 2, Math.PI, false);
  tl.lineTo(-R, TRAVESSA);
  const tr = new THREE.Shape();
  tr.moveTo(0, TRAVESSA); tr.lineTo(R, TRAVESSA); tr.lineTo(R, H);
  tr.absarc(0, H, R, 0, Math.PI / 2, false);
  tr.lineTo(0, TRAVESSA);
  return { bl, br, tl, tr };
}

function formaFaisca(r) {
  const s = new THREE.Shape();
  const k = r * 0.16;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 2;
    const px = Math.cos(a) * r; const py = Math.sin(a) * r;
    const b = a + Math.PI / 4;
    const cx = Math.cos(b) * k; const cy = Math.sin(b) * k;
    const na = a + Math.PI / 2;
    const nx = Math.cos(na) * r; const ny = Math.sin(na) * r;
    if (i === 0) s.moveTo(px, py);
    s.quadraticCurveTo(cx, cy, nx, ny);
  }
  return s;
}

const suave = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* =========================================================
   API pública
   ========================================================= */
export function criarCena(canvas, { leve = false, movimentoReduzido = false, tema = 'claro' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !leve, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, leve ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog('#000', 12, 26);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 80);
  const alvo = new THREE.Vector3();

  const texturas = [];
  const guardar = (t) => { texturas.push(t); return t; };

  /* ---------- Materiais ---------- */
  const M = {
    moldura: new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 }),
    vidro: new THREE.MeshStandardMaterial({
      transparent: true, opacity: 0.16, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false,
    }),
    aceso: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    faisca: new THREE.MeshBasicMaterial(),
    papel: new THREE.MeshStandardMaterial({ map: guardar(texturaEdital()), roughness: 0.9 }),
    sombra: new THREE.MeshBasicMaterial({
      map: guardar(texturaRadial('rgba(40, 28, 18, 0.35)')), transparent: true, depthWrite: false,
    }),
    brilho: new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false }),
  };

  /* ---------- Luzes ---------- */
  const hemi = new THREE.HemisphereLight('#fff', '#000', 1);
  scene.add(hemi);
  const chave = new THREE.DirectionalLight('#fff3e0', 2);
  chave.position.set(-5, 8, 7);
  scene.add(chave);
  // Luz verde que "vem do outro lado" da janela e tinge os editais que passam
  const verde = new THREE.PointLight('#74d2a3', 6, 9, 1.6);
  verde.position.set(0.9, 3, -1.2);
  scene.add(verde);

  /* ---------- Janela ---------- */
  const janela = new THREE.Group();
  scene.add(janela);

  const ESP = 0.17; // espessura da moldura
  const molduraForma = formaArco(R + ESP, -ESP);
  molduraForma.holes.push(formaArco(R, 0));
  const extrusao = { depth: 0.32, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: leve ? 28 : 48 };
  const moldura = new THREE.Mesh(new THREE.ExtrudeGeometry(molduraForma, extrusao), M.moldura);
  moldura.position.z = -0.16;
  janela.add(moldura);

  const vertical = new THREE.Mesh(new THREE.BoxGeometry(0.1, H + R, 0.2), M.moldura);
  vertical.position.set(0, (H + R) / 2, 0);
  const horizontal = new THREE.Mesh(new THREE.BoxGeometry(2 * R, 0.1, 0.2), M.moldura);
  horizontal.position.set(0, TRAVESSA, 0);
  const peitoril = new THREE.Mesh(new THREE.BoxGeometry(2 * R + 0.9, 0.16, 0.7), M.moldura);
  peitoril.position.set(0, -ESP - 0.08, 0.12);
  janela.add(vertical, horizontal, peitoril);

  const paineis = formasPaineis();
  ['bl', 'br', 'tl'].forEach((k) => {
    const p = new THREE.Mesh(new THREE.ShapeGeometry(paineis[k], 24), M.vidro);
    janela.add(p);
  });
  const painelAceso = new THREE.Mesh(new THREE.ShapeGeometry(paineis.tr, 24), M.aceso);
  painelAceso.position.z = -0.01;
  janela.add(painelAceso);

  // Faísca de quatro pontas (posição da faísca no logo)
  const faisca = new THREE.Mesh(
    new THREE.ExtrudeGeometry(formaFaisca(0.42), { depth: 0.05, bevelEnabled: false, curveSegments: 10 }),
    M.faisca,
  );
  faisca.position.set(0.9, 2.93, 0.04);
  janela.add(faisca);

  // Brilho atrás do painel aceso e sombra de contato sob o peitoril
  const brilho = new THREE.Sprite(M.brilho);
  brilho.position.set(0.9, 3.0, -0.6);
  brilho.scale.set(7, 7, 1);
  janela.add(brilho);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 2.2), M.sombra);
  sombra.position.set(0, -0.42, 0.1);
  janela.add(sombra);

  /* ---------- Editais em voo (InstancedMesh) ---------- */
  const N = leve ? 34 : 78;
  const folhas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.68, 0.01), M.papel, N);
  folhas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(folhas);

  const rand = mulberry32(21);
  const PAINEL = [[-0.9, 0.9], [0.9, 0.9], [-0.95, 2.55], [0.95, 2.55]];
  const dados = Array.from({ length: N }, (_, i) => {
    const [px, py] = PAINEL[i % 4];
    const lado = px < 0 ? -1 : 1;
    return {
      fase: rand(),
      vel: 0.028 + rand() * 0.02,
      ini: [(rand() - 0.5) * 20, -1.5 + rand() * 9.5],
      meio: [px + (rand() - 0.5) * 0.7, py + (rand() - 0.5) * 0.6],
      fim: [lado * (2.6 + rand() * 4.5), py * 1.25 - 1 + rand() * 3],
      giro: [rand() * 6, rand() * 6, rand() * 6],
      rot: [(rand() - 0.5) * 2.4, (rand() - 0.5) * 2.4, (rand() - 0.5) * 1.6],
      inclinacao: lado * (0.12 + rand() * 0.2),
      cor: rand(),
    };
  });

  const tmp = new THREE.Object3D();
  const cor = new THREE.Color();
  const PASSA = 0.68; // ponto da viagem em que o edital cruza a janela

  function moverFolhas(t) {
    for (let i = 0; i < N; i++) {
      const d = dados[i];
      const u = (d.fase + t * d.vel) % 1;
      const z = THREE.MathUtils.lerp(-15, 7, u);
      let x; let y;
      if (u < PASSA) {
        const k = suave(0, 1, u / PASSA);
        x = THREE.MathUtils.lerp(d.ini[0], d.meio[0], k);
        y = THREE.MathUtils.lerp(d.ini[1], d.meio[1], k);
        const solto = 1 - suave(0.5, 1, u / PASSA);
        tmp.rotation.set(
          d.giro[0] + t * d.rot[0] * solto,
          d.giro[1] * solto + t * d.rot[1] * solto,
          d.giro[2] * solto + t * d.rot[2] * solto,
        );
      } else {
        const k = suave(0, 1, (u - PASSA) / (1 - PASSA));
        x = THREE.MathUtils.lerp(d.meio[0], d.fim[0], k);
        y = THREE.MathUtils.lerp(d.meio[1], d.fim[1], k);
        // Do outro lado da janela, alinhados e de frente
        tmp.rotation.set(0, d.inclinacao * k, 0);
      }
      const escala = suave(0, 0.07, u) * (1 - suave(0.93, 1, u));
      tmp.position.set(x, y, z);
      tmp.scale.setScalar(Math.max(escala, 0.0001));
      tmp.updateMatrix();
      folhas.setMatrixAt(i, tmp.matrix);
    }
    folhas.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Tema ---------- */
  function aplicarTema(nome) {
    const T = TEMAS[nome] || TEMAS.claro;
    scene.background.set(T.fundo);
    scene.fog.color.set(T.fundo);
    M.moldura.color.set(T.moldura);
    M.vidro.color.set(T.vidro);
    M.aceso.color.set(T.aceso);
    M.faisca.color.set(T.faisca);
    verde.color.set(T.aceso);
    M.brilho.map?.dispose();
    M.brilho.map = guardar(texturaRadial(T.brilho));
    M.brilho.needsUpdate = true;
    M.sombra.opacity = nome === 'escuro' ? 0.9 : 1;
    hemi.color.set(T.luzHemi[0]);
    hemi.groundColor.set(T.luzHemi[1]);
    hemi.intensity = T.luzHemi[2];
    chave.intensity = T.luzChave;
    renderer.toneMappingExposure = T.exposicao;
    for (let i = 0; i < N; i++) {
      const lista = T.papel;
      folhas.setColorAt(i, cor.set(lista[Math.floor(dados[i].cor * lista.length)]));
    }
    folhas.instanceColor.needsUpdate = true;
  }
  aplicarTema(tema);

  /* ---------- Câmera ---------- */
  const rig = { intro: 0 };
  const ponteiro = { x: 0, y: 0, sx: 0, sy: 0 };
  let rolagem = 0;
  let desloc = 0;        // fração da largura para empurrar a janela à direita
  let distancia = 1;     // multiplicador da distância no retrato
  let descer = 0;        // no retrato, a janela sobe na tela
  let largura = 1; let altura = 1;

  function atualizarCamera(t) {
    ponteiro.sx += (ponteiro.x - ponteiro.sx) * 0.06;
    ponteiro.sy += (ponteiro.y - ponteiro.sy) * 0.06;
    const ocioso = movimentoReduzido ? 0 : Math.sin(t * 0.25) * 0.12;
    const s = suave(0, 1, rolagem);
    // Antes de rolar: vista frontal; ao rolar, a câmera entra pelo painel aceso
    const z = THREE.MathUtils.lerp(12.6 * distancia + rig.intro * 6, 1.1, s);
    const x = THREE.MathUtils.lerp(ponteiro.sx * 0.9 + ocioso, 0.9, s);
    const y = THREE.MathUtils.lerp(2.5 + ponteiro.sy * 0.5 + rig.intro * 1.5, 2.95, s);
    camera.position.set(x, y, z);
    alvo.set(THREE.MathUtils.lerp(0, 0.9, s), THREE.MathUtils.lerp(2.05 - descer, 2.95, s), 0);
    camera.lookAt(alvo);
    janela.rotation.y = ponteiro.sx * 0.18 * (1 - s);
    janela.rotation.x = -ponteiro.sy * 0.05 * (1 - s);

    const off = desloc * (1 - s);
    if (off !== 0) camera.setViewOffset(largura, altura, -largura * off, 0, largura, altura);
    else camera.clearViewOffset();
  }

  function resize() {
    largura = canvas.clientWidth || window.innerWidth;
    altura = canvas.clientHeight || window.innerHeight;
    renderer.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    if (camera.aspect >= 1.05) {
      desloc = camera.aspect > 1.5 ? 0.2 : 0.14;
      distancia = 1;
      descer = 0;
    } else if (camera.aspect >= 0.8) {
      desloc = 0;
      distancia = 1.35;
      descer = 1.3;
    } else {
      // Retrato: a janela fica menor, no alto da tela, acima do texto
      desloc = 0;
      distancia = 2.45;
      descer = 5.0;
    }
    // A névoa acompanha a distância da câmera (senão a janela some no celular)
    scene.fog.near = 12 * distancia;
    scene.fog.far = 26 * distancia;
    camera.updateProjectionMatrix();
  }
  resize();

  /* ---------- Loop (chamado pelo ticker do GSAP) ---------- */
  let tempo = movimentoReduzido ? 9 : 0;
  function render(dt = 1 / 60) {
    if (!movimentoReduzido) tempo += dt;
    moverFolhas(tempo);
    if (!movimentoReduzido) {
      faisca.rotation.z = Math.sin(tempo * 0.6) * 0.18;
      const pulso = 1 + Math.sin(tempo * 1.6) * 0.06;
      faisca.scale.setScalar(pulso);
      brilho.material.opacity = 0.85 + Math.sin(tempo * 1.6) * 0.15 + rolagem * 0.3;
    }
    atualizarCamera(tempo);
    renderer.render(scene, camera);
  }

  /* ---------- Limpeza ---------- */
  function dispose() {
    scene.traverse((obj) => {
      obj.geometry?.dispose();
      if (obj.isInstancedMesh) obj.dispose();
    });
    Object.values(M).forEach((m) => m.dispose());
    texturas.forEach((t) => t.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return {
    rig,
    render,
    resize,
    dispose,
    tema: aplicarTema,
    setPonteiro(x, y) { ponteiro.x = x; ponteiro.y = y; },
    setRolagem(p) { rolagem = p; },
  };
}
