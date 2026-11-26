/*
 * JS_reconhecimento.js
 * Reconhece sinais de Libras pela câmera, no navegador.
 *
 * Fluxo, a cada instante:
 *   câmera -> MediaPipe Holistic (JavaScript) -> vetor de 1662 números por quadro
 *   -> janela dos últimos 30 quadros -> modelo LSTM (TensorFlow.js) -> palavra + voz
 *
 * O MODELO FOI TREINADO EM PYTHON (utils_mediapipe.py). Por isso este arquivo precisa gerar
 * EXATAMENTE o mesmo vetor: pose (33 x 4), rosto (468 x 3), mão esquerda (21 x 3),
 * mão direita (21 x 3), nessa ordem, com zeros nas partes não detectadas.
 * E a imagem NÃO pode ser espelhada na entrada do MediaPipe (o espelho aqui é só visual, via CSS).
 */
'use strict';

/* ============================== CONFIGURAÇÃO ============================== */
const CONFIG = {
    CAMINHO_MODELO: 'MODELO_TFJS/model.json',
    CAMINHO_SINAIS: 'MODELO_TFJS/sinais.txt',

    QUADROS: 30,        // tamanho da sequência (igual ao treino)
    KEYPOINTS: 1662,    // números por quadro (igual ao treino)

    // CALIBRAR: quantos segundos a barra "GRAVANDO" levava para encher na coleta (30 quadros).
    // O site amostra 1 quadro a cada DURACAO/30 s, para a velocidade do gesto ficar igual à do treino.
    DURACAO_SEQUENCIA_S: 2.5,

    LIMIAR: 0.80,               // confiança mínima para aceitar uma previsão
    ESTAVEIS: 4,                // previsões seguidas iguais exigidas
    MIN_QUADROS_COM_MAO: 6,     // sem mãos na imagem, não tenta adivinhar (o modelo não tem classe "nada")
    PAUSA_FALA_MS: 2000,        // intervalo mínimo entre duas falas
    EXIBIR_PALAVRA_MS: 3500,    // por quanto tempo a palavra fica na tela

    LARGURA: 640,               // mesma proporção (4:3) da coleta em Python
    ALTURA: 480,
    MP_VERSAO: '0.5.1675471629' // versão fixa do MediaPipe Holistic
};

/* Como mostrar/falar cada sinal (acentos e espaços). O que não estiver aqui usa o nome da pasta. */
const ROTULOS = {
    agua: 'água', cafe: 'café', pao: 'pão', cachaca: 'cachaça',
    nao: 'não', nao_entendi: 'não entendi', nao_quero: 'não quero', nao_ter: 'não ter',
    tres: 'três', informacao: 'informação', com_licenca: 'com licença',
    por_favor: 'por favor', me_ajuda: 'me ajuda', quanto_custa: 'quanto custa',
    boa_noite: 'boa noite', boa_tarde: 'boa tarde', bom_dia: 'bom dia'
};

/* Ligações entre os 21 pontos da mão (só para desenhar o esqueleto). */
const LIGACOES_MAO = [
    [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11],
    [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]
];

/* ============================== FUNÇÕES PURAS (testáveis) ============================== */

/** Converte uma lista de pontos do MediaPipe em números, preenchendo com zeros se ela não existir. */
function achatar(lista, quantidade, comVisibilidade) {
    const porPonto = comVisibilidade ? 4 : 3;
    const saida = new Float32Array(quantidade * porPonto);
    if (!lista) return saida;
    const n = Math.min(lista.length, quantidade);
    let i = 0;
    for (let k = 0; k < n; k++) {
        const p = lista[k];
        saida[i++] = p.x;
        saida[i++] = p.y;
        saida[i++] = p.z;
        if (comVisibilidade) saida[i++] = (p.visibility === undefined || p.visibility === null) ? 0 : p.visibility;
    }
    return saida;
}

/** Vetor de 1662 números de um quadro. MESMA ordem do extrair_keypoints() do Python. */
function extrairKeypoints(resultados) {
    const v = new Float32Array(CONFIG.KEYPOINTS);
    v.set(achatar(resultados.poseLandmarks, 33, true), 0);          // 0..131
    v.set(achatar(resultados.faceLandmarks, 468, false), 132);      // 132..1535
    v.set(achatar(resultados.leftHandLandmarks, 21, false), 1536);  // 1536..1598
    v.set(achatar(resultados.rightHandLandmarks, 21, false), 1599); // 1599..1661
    return v;
}

/** 'obrigado__2' / 'ajuda_1' -> 'obrigado' / 'ajuda'; 'agua' -> 'água'. */
function nomeParaExibir(nome) {
    const base = nome.replace(/__.*$/, '').replace(/_\d+$/, '');
    if (Object.prototype.hasOwnProperty.call(ROTULOS, base)) return ROTULOS[base];
    return base.replace(/_/g, ' ');
}

function indiceDoMaior(vetor) {
    let melhor = 0;
    for (let i = 1; i < vetor.length; i++) if (vetor[i] > vetor[melhor]) melhor = i;
    return melhor;
}

/* ============================== ESTADO ============================== */
const estado = {
    modelo: null,
    sinais: [],
    holistic: null,
    stream: null,
    cameraAtiva: false,
    processando: false,
    predizendo: false,
    ultimoResultado: null,
    janela: [],
    maos: [],
    recentes: [],
    ultimaAceitaEm: 0,
    ultimaFalaEm: 0,
    ultimaPalavra: '',
    vozAtiva: true,
    voz: null,
    timerAmostra: null,
    fps: { contagem: 0, inicio: 0 }
};

const el = {};   // elementos da página (preenchido em iniciar())

/* ============================== INTERFACE ============================== */
function mostrarStatus(texto, tipo) {
    el.status.textContent = texto;
    el.status.className = 'status' + (tipo ? ' ' + tipo : '');
}

function mostrarPalavra(palavra, confianca) {
    el.palavra.textContent = palavra || '—';
    if (confianca === null || confianca === undefined) {
        el.barra.style.width = '0%';
        el.confianca.textContent = 'Confiança: —';
    } else {
        el.barra.style.width = Math.round(confianca * 100) + '%';
        el.confianca.textContent = 'Confiança: ' + Math.round(confianca * 100) + '%';
    }
}

function mostrarTop3(probs) {
    const pares = Array.from(probs).map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).slice(0, 3);
    el.top3.innerHTML = '';
    pares.forEach(([p, i]) => {
        const li = document.createElement('li');
        li.textContent = nomeParaExibir(estado.sinais[i]) + ' — ' + Math.round(p * 100) + '%';
        el.top3.appendChild(li);
    });
}

function preencherListaDeSinais() {
    const nomes = Array.from(new Set(estado.sinais.map(nomeParaExibir))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    el.listaSinais.innerHTML = '';
    nomes.forEach(n => {
        const li = document.createElement('li');
        li.className = 'chip';
        li.textContent = n;
        el.listaSinais.appendChild(li);
    });
    el.contadorSinais.textContent = '(' + nomes.length + ')';
}

/* ============================== VOZ ============================== */
function escolherVoz() {
    if (!('speechSynthesis' in window)) { el.tecVoz.textContent = 'não suportada'; return; }
    const vozes = window.speechSynthesis.getVoices();
    estado.voz = vozes.find(v => v.lang === 'pt-BR') || vozes.find(v => v.lang && v.lang.toLowerCase().startsWith('pt')) || null;
    el.tecVoz.textContent = estado.voz ? estado.voz.name : 'nenhuma encontrada (só texto)';
}

function falar(texto) {
    if (!estado.vozAtiva || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const fala = new SpeechSynthesisUtterance(texto);
    fala.lang = 'pt-BR';
    if (estado.voz) fala.voice = estado.voz;
    fala.rate = 0.95;
    window.speechSynthesis.speak(fala);
}

/* ============================== MODELO ============================== */
async function carregarModelo() {
    mostrarStatus('Carregando o modelo…');

    const resposta = await fetch(CONFIG.CAMINHO_SINAIS, { cache: 'no-cache' });
    if (!resposta.ok) throw new Error('Não achei o sinais.txt (' + resposta.status + '). Confira a pasta MODELO_TFJS.');
    const texto = (await resposta.text()).replace(/^﻿/, '');
    estado.sinais = texto.split(/\r?\n/).map(s => s.trim()).filter(Boolean);

    await tf.ready();
    estado.modelo = await tf.loadLayersModel(CONFIG.CAMINHO_MODELO);

    const entrada = estado.modelo.inputs[0].shape;     // [null, 30, 1662]
    const saidas = estado.modelo.outputs[0].shape[1];  // número de sinais
    if (entrada[1] !== CONFIG.QUADROS || entrada[2] !== CONFIG.KEYPOINTS) {
        throw new Error('O modelo espera entrada ' + JSON.stringify(entrada) + ', mas o site envia [30, 1662].');
    }
    if (saidas !== estado.sinais.length) {
        throw new Error('O modelo tem ' + saidas + ' saídas, mas o sinais.txt tem ' + estado.sinais.length +
            ' sinais. Copie o model.json, o .bin e o sinais.txt do MESMO treino.');
    }

    // Aquecimento: a primeira previsão é lenta (compila o processamento)
    tf.tidy(() => estado.modelo.predict(tf.zeros([1, CONFIG.QUADROS, CONFIG.KEYPOINTS])));
    el.tecBackend.textContent = tf.getBackend();
}

/* ============================== CÂMERA E MEDIAPIPE ============================== */
function criarHolistic() {
    const h = new Holistic({
        locateFile: arquivo => 'https://cdn.jsdelivr.net/npm/@mediapipe/holistic@' + CONFIG.MP_VERSAO + '/' + arquivo
    });
    // Mesmos valores padrão do Python (model_complexity=1, confiança 0.5, 468 pontos de rosto)
    h.setOptions({
        modelComplexity: 1,
        smoothLandmarks: true,
        enableSegmentation: false,
        smoothSegmentation: false,
        refineFaceLandmarks: false,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
        selfieMode: false
    });
    h.onResults(aoReceberResultados);
    return h;
}

function desenhar(resultados) {
    const ctx = el.canvas.getContext('2d');
    const L = el.canvas.width, A = el.canvas.height;
    ctx.clearRect(0, 0, L, A);

    const pontos = (lista, cor, raio) => {
        if (!lista) return;
        ctx.fillStyle = cor;
        for (const p of lista) { ctx.beginPath(); ctx.arc(p.x * L, p.y * A, raio, 0, 2 * Math.PI); ctx.fill(); }
    };
    const esqueletoMao = (lista, cor) => {
        if (!lista) return;
        ctx.strokeStyle = cor; ctx.lineWidth = 3;
        for (const [a, b] of LIGACOES_MAO) {
            ctx.beginPath(); ctx.moveTo(lista[a].x * L, lista[a].y * A); ctx.lineTo(lista[b].x * L, lista[b].y * A); ctx.stroke();
        }
    };

    pontos(resultados.poseLandmarks, 'rgba(255,255,255,0.8)', 3);
    esqueletoMao(resultados.leftHandLandmarks, '#7df9c1');
    esqueletoMao(resultados.rightHandLandmarks, '#ffb86b');
    pontos(resultados.leftHandLandmarks, '#2ee59d', 4);
    pontos(resultados.rightHandLandmarks, '#ff9a2e', 4);
}

function aoReceberResultados(resultados) {
    estado.ultimoResultado = resultados;
    desenhar(resultados);

    estado.fps.contagem++;
    const agora = performance.now();
    if (!estado.fps.inicio) estado.fps.inicio = agora;
    if (agora - estado.fps.inicio >= 1000) {
        el.tecFps.textContent = (estado.fps.contagem * 1000 / (agora - estado.fps.inicio)).toFixed(1);
        estado.fps.contagem = 0;
        estado.fps.inicio = agora;
    }
}

async function cicloDeQuadros() {
    if (!estado.cameraAtiva) return;
    if (el.video.readyState >= 2 && !estado.processando) {
        estado.processando = true;
        try {
            await estado.holistic.send({ image: el.video });   // imagem SEM espelhar
        } catch (erro) {
            console.error('Falha no MediaPipe:', erro);
        }
        estado.processando = false;
    }
    requestAnimationFrame(cicloDeQuadros);
}

async function ligarCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Este navegador não deu acesso à câmera. Abra a página por https:// ou pelo localhost.');
    }
    el.btnCamera.disabled = true;
    mostrarStatus('Pedindo acesso à câmera…');

    estado.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: CONFIG.LARGURA }, height: { ideal: CONFIG.ALTURA }, facingMode: 'user' },
        audio: false
    });
    el.video.srcObject = estado.stream;
    await el.video.play();
    el.canvas.width = el.video.videoWidth;
    el.canvas.height = el.video.videoHeight;
    el.palcoAviso.hidden = true;

    mostrarStatus('Carregando o detector de mãos e corpo (na primeira vez demora alguns segundos)…');
    if (!estado.holistic) {
        estado.holistic = criarHolistic();
        await estado.holistic.initialize();
    }

    estado.janela = []; estado.maos = []; estado.recentes = [];
    estado.cameraAtiva = true;
    reiniciarAmostragem();
    requestAnimationFrame(cicloDeQuadros);

    el.btnCamera.textContent = 'Desligar câmera';
    el.btnCamera.disabled = false;
    mostrarStatus('Pronto! Faça um sinal diante da câmera.');
}

function desligarCamera() {
    estado.cameraAtiva = false;
    clearInterval(estado.timerAmostra);
    if (estado.stream) estado.stream.getTracks().forEach(t => t.stop());
    estado.stream = null;
    el.video.srcObject = null;
    el.canvas.getContext('2d').clearRect(0, 0, el.canvas.width, el.canvas.height);
    el.palcoAviso.hidden = false;
    estado.ultimoResultado = null;
    el.btnCamera.textContent = 'Ligar câmera';
    mostrarPalavra('', null);
    mostrarStatus('Câmera desligada.');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

/* ============================== AMOSTRAGEM E PREVISÃO ============================== */
function reiniciarAmostragem() {
    clearInterval(estado.timerAmostra);
    estado.timerAmostra = setInterval(amostrar, (CONFIG.DURACAO_SEQUENCIA_S * 1000) / CONFIG.QUADROS);
}

function baixarSequencia() {
    if (estado.janela.length < CONFIG.QUADROS) { mostrarStatus('Ligue a câmera e espere alguns segundos antes de baixar.', 'erro'); return; }
    const dados = { duracao_s: CONFIG.DURACAO_SEQUENCIA_S, quadros: estado.janela.map(v => Array.from(v)) };
    const blob = new Blob([JSON.stringify(dados)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sequencia_site.json';
    a.click();
    URL.revokeObjectURL(a.href);
}

function amostrar() {
    if (!estado.cameraAtiva || !estado.ultimoResultado) return;
    const r = estado.ultimoResultado;

    estado.janela.push(extrairKeypoints(r));
    estado.maos.push((r.leftHandLandmarks || r.rightHandLandmarks) ? 1 : 0);
    if (estado.janela.length > CONFIG.QUADROS) { estado.janela.shift(); estado.maos.shift(); }

    if (estado.janela.length === CONFIG.QUADROS) prever();
}

async function prever() {
    if (estado.predizendo) return;
    estado.predizendo = true;
    try {
        const plano = new Float32Array(CONFIG.QUADROS * CONFIG.KEYPOINTS);
        estado.janela.forEach((v, i) => plano.set(v, i * CONFIG.KEYPOINTS));

        const entrada = tf.tensor3d(plano, [1, CONFIG.QUADROS, CONFIG.KEYPOINTS]);
        const saida = estado.modelo.predict(entrada);
        const probs = await saida.data();
        entrada.dispose();
        saida.dispose();

        const quadrosComMao = estado.maos.reduce((a, b) => a + b, 0);
        el.tecMaos.textContent = quadrosComMao + ' de ' + CONFIG.QUADROS;
        mostrarTop3(probs);
        el.palpite.textContent = 'Palpite bruto: ' + nomeParaExibir(estado.sinais[indiceDoMaior(probs)]) + ' (' + Math.round(Math.max(...probs) * 100) + '%)';

        const agora = Date.now();

        if (quadrosComMao < CONFIG.MIN_QUADROS_COM_MAO) {
            estado.recentes = [];
        } else {
            const melhor = indiceDoMaior(probs);
            const confianca = probs[melhor];
            estado.recentes.push(confianca >= CONFIG.LIMIAR ? melhor : -1);
            if (estado.recentes.length > CONFIG.ESTAVEIS) estado.recentes.shift();

            const estavel = estado.recentes.length === CONFIG.ESTAVEIS &&
                estado.recentes.every(x => x === estado.recentes[0]) && estado.recentes[0] !== -1;

            if (estavel) {
                const palavra = nomeParaExibir(estado.sinais[melhor]);
                estado.ultimaAceitaEm = agora;
                mostrarPalavra(palavra, confianca);
                if (palavra !== estado.ultimaPalavra || agora - estado.ultimaFalaEm > CONFIG.PAUSA_FALA_MS * 2) {
                    if (agora - estado.ultimaFalaEm > CONFIG.PAUSA_FALA_MS) {
                        falar(palavra);
                        estado.ultimaFalaEm = agora;
                    }
                }
                estado.ultimaPalavra = palavra;
            }
        }

        if (agora - estado.ultimaAceitaEm > CONFIG.EXIBIR_PALAVRA_MS) {
            mostrarPalavra('', null);
            estado.ultimaPalavra = '';
        }
    } catch (erro) {
        console.error('Falha na previsão:', erro);
        mostrarStatus('Erro na previsão: ' + erro.message, 'erro');
    } finally {
        estado.predizendo = false;
    }
}

/* ============================== INICIALIZAÇÃO ============================== */
function textoDoErro(erro) {
    if (erro && erro.name === 'NotAllowedError') return 'Você não permitiu o uso da câmera. Libere nas permissões do navegador e tente de novo.';
    if (erro && erro.name === 'NotFoundError') return 'Nenhuma câmera foi encontrada neste aparelho.';
    if (erro && erro.name === 'NotReadableError') return 'A câmera está sendo usada por outro programa. Feche-o e tente de novo.';
    return (erro && erro.message) ? erro.message : String(erro);
}

async function iniciar() {
    ['video', 'canvas', 'palcoAviso', 'btnCamera', 'btnVoz', 'status', 'palavra', 'confianca', 'listaSinais',
        'contadorSinais', 'top3', 'tecBackend', 'tecFps', 'tecMaos', 'tecVoz'].forEach(id => { el[id] = document.getElementById(id); });
    el.barra = document.getElementById('barraConfianca');
    el.palpite = document.getElementById('palpite');

    escolherVoz();
    if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = escolherVoz;

    el.rangeVel = document.getElementById('rangeVel');
    el.valorVel = document.getElementById('valorVel');
    el.rangeVel.value = CONFIG.DURACAO_SEQUENCIA_S;
    el.valorVel.textContent = Number(CONFIG.DURACAO_SEQUENCIA_S).toFixed(1) + ' s';
    el.rangeVel.addEventListener('input', () => {
        CONFIG.DURACAO_SEQUENCIA_S = parseFloat(el.rangeVel.value);
        el.valorVel.textContent = CONFIG.DURACAO_SEQUENCIA_S.toFixed(1) + ' s';
        estado.recentes = [];
        if (estado.cameraAtiva) reiniciarAmostragem();
    });
    document.getElementById('btnBaixar').addEventListener('click', baixarSequencia);

    el.btnVoz.addEventListener('click', () => {
        estado.vozAtiva = !estado.vozAtiva;
        el.btnVoz.setAttribute('aria-pressed', String(estado.vozAtiva));
        el.btnVoz.textContent = estado.vozAtiva ? 'Voz ligada' : 'Voz desligada';
        if (!estado.vozAtiva && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    });

    el.btnCamera.addEventListener('click', async () => {
        try {
            if (estado.cameraAtiva) desligarCamera(); else await ligarCamera();
        } catch (erro) {
            console.error(erro);
            desligarCamera();
            el.btnCamera.textContent = 'Tentar de novo';
            mostrarStatus(textoDoErro(erro), 'erro');
        }
    });

    if (typeof tf === 'undefined' || typeof Holistic === 'undefined') {
        el.btnCamera.textContent = 'Indisponível';
        mostrarStatus('Não consegui carregar as bibliotecas (TensorFlow.js / MediaPipe). Verifique a internet e recarregue a página.', 'erro');
        return;
    }

    try {
        await carregarModelo();
        preencherListaDeSinais();
        el.btnCamera.textContent = 'Ligar câmera';
        el.btnCamera.disabled = false;
        mostrarStatus('Modelo carregado (' + estado.sinais.length + ' sinais). Clique em "Ligar câmera".');
    } catch (erro) {
        console.error(erro);
        el.btnCamera.textContent = 'Indisponível';
        mostrarStatus('Erro ao carregar o modelo: ' + textoDoErro(erro), 'erro');
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { extrairKeypoints, nomeParaExibir, achatar, CONFIG };   // usado só nos testes
} else {
    document.addEventListener('DOMContentLoaded', iniciar);
}