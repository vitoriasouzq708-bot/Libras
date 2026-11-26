/*
 * JS_coletar.js
 * Grava sequências de sinais PELO NAVEGADOR, com o mesmo MediaPipe, a mesma câmera, o mesmo
 * enquadramento e a mesma velocidade do reconhecimento. Assim treino e uso ficam idênticos.
 * Cada sinal vira um arquivo NN_nome.bin (números float32, 30 x 1662 por gravação).
 */
'use strict';

const CONFIG = {
    CAMINHO_SINAIS: 'MODELO_TFJS/sinais.txt',
    QUADROS: 30,
    KEYPOINTS: 1662,
    DURACAO_SEQUENCIA_S: 2.5,   // IGUAL ao do JS_reconhecimento.js (CONFIG.DURACAO_SEQUENCIA_S)
    MIN_FRACAO_COM_MAO: 0.4,    // gravação com menos mãos que isso é descartada e refeita
    CONTAGEM_S: 3,
    LARGURA: 640,
    ALTURA: 480,
    MP_VERSAO: '0.5.1675471629'
};

const LIGACOES_MAO = [
    [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11],
    [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]
];

const MODO_TESTE = new URLSearchParams(location.search).has('teste');   // só para testes automáticos

const estado = {
    sinais: [], holistic: null, stream: null, cameraAtiva: false, processando: false,
    ultimo: null, gravando: false, cancelar: false, fps: { n: 0, t: 0 }
};
const el = {};

/* ---------- mesma função do reconhecimento (ordem idêntica ao Python) ---------- */
function achatar(lista, quantidade, comVisibilidade) {
    const porPonto = comVisibilidade ? 4 : 3;
    const saida = new Float32Array(quantidade * porPonto);
    if (!lista) return saida;
    const n = Math.min(lista.length, quantidade);
    let i = 0;
    for (let k = 0; k < n; k++) {
        const p = lista[k];
        saida[i++] = p.x; saida[i++] = p.y; saida[i++] = p.z;
        if (comVisibilidade) saida[i++] = (p.visibility === undefined || p.visibility === null) ? 0 : p.visibility;
    }
    return saida;
}

function extrairKeypoints(r) {
    const v = new Float32Array(CONFIG.KEYPOINTS);
    v.set(achatar(r.poseLandmarks, 33, true), 0);
    v.set(achatar(r.faceLandmarks, 468, false), 132);
    v.set(achatar(r.leftHandLandmarks, 21, false), 1536);
    v.set(achatar(r.rightHandLandmarks, 21, false), 1599);
    return v;
}

/* ---------- interface ---------- */
function mostrarStatus(t, tipo) { el.status.textContent = t; el.status.className = 'status' + (tipo ? ' ' + tipo : ''); }
function esperar(ms) { return new Promise(r => setTimeout(r, ms)); }
function aviso(texto) { el.avisoGrande.hidden = !texto; el.avisoGrande.textContent = texto || ''; }
function nomeArquivo(i) { return String(i).padStart(2, '0') + '_' + estado.sinais[i].normalize('NFD').replace(/[^\w-]/g, '') + '.bin'; }

function desenhar(r) {
    const ctx = el.canvas.getContext('2d');
    const L = el.canvas.width, A = el.canvas.height;
    ctx.clearRect(0, 0, L, A);
    const mao = (lista, cor) => {
        if (!lista) return;
        ctx.strokeStyle = cor; ctx.lineWidth = 3; ctx.fillStyle = cor;
        for (const [a, b] of LIGACOES_MAO) { ctx.beginPath(); ctx.moveTo(lista[a].x * L, lista[a].y * A); ctx.lineTo(lista[b].x * L, lista[b].y * A); ctx.stroke(); }
        for (const p of lista) { ctx.beginPath(); ctx.arc(p.x * L, p.y * A, 4, 0, 2 * Math.PI); ctx.fill(); }
    };
    if (r.poseLandmarks) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (const p of r.poseLandmarks) { ctx.beginPath(); ctx.arc(p.x * L, p.y * A, 3, 0, 2 * Math.PI); ctx.fill(); } }
    mao(r.leftHandLandmarks, '#7df9c1');
    mao(r.rightHandLandmarks, '#ffb86b');
}

function aoReceber(r) {
    estado.ultimo = r;
    desenhar(r);
    estado.fps.n++;
    const agora = performance.now();
    if (!estado.fps.t) estado.fps.t = agora;
    if (agora - estado.fps.t >= 1000) {
        el.tecFps.textContent = 'Quadros por segundo: ' + (estado.fps.n * 1000 / (agora - estado.fps.t)).toFixed(1);
        estado.fps.n = 0; estado.fps.t = agora;
    }
}

async function ciclo() {
    if (!estado.cameraAtiva) return;
    if (el.video.readyState >= 2 && !estado.processando) {
        estado.processando = true;
        try { await estado.holistic.send({ image: el.video }); } catch (e) { console.error(e); }
        estado.processando = false;
    }
    requestAnimationFrame(ciclo);
}

async function ligarCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Abra a página pelo localhost ou https.');
    el.btnCamera.disabled = true;
    mostrarStatus('Pedindo acesso à câmera…');
    estado.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: CONFIG.LARGURA }, height: { ideal: CONFIG.ALTURA }, facingMode: 'user' }, audio: false
    });
    el.video.srcObject = estado.stream;
    await el.video.play();
    el.canvas.width = el.video.videoWidth; el.canvas.height = el.video.videoHeight;
    el.palcoAviso.hidden = true;
    mostrarStatus('Carregando o MediaPipe (demora um pouco na primeira vez)…');
    if (!estado.holistic) {
        estado.holistic = new Holistic({ locateFile: a => 'https://cdn.jsdelivr.net/npm/@mediapipe/holistic@' + CONFIG.MP_VERSAO + '/' + a });
        estado.holistic.setOptions({ modelComplexity: 1, smoothLandmarks: true, enableSegmentation: false, smoothSegmentation: false,
            refineFaceLandmarks: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5, selfieMode: false });
        estado.holistic.onResults(aoReceber);
        await estado.holistic.initialize();
    }
    estado.cameraAtiva = true;
    requestAnimationFrame(ciclo);
    el.btnCamera.textContent = 'Desligar câmera';
    el.btnCamera.disabled = false;
    el.btnGravar.disabled = false;
    mostrarStatus('Câmera pronta (' + el.video.videoWidth + 'x' + el.video.videoHeight + '). Escolha o sinal e comece.');
}

function desligarCamera() {
    estado.cancelar = true;
    estado.cameraAtiva = false;
    if (estado.stream) estado.stream.getTracks().forEach(t => t.stop());
    estado.stream = null; el.video.srcObject = null;
    el.canvas.getContext('2d').clearRect(0, 0, el.canvas.width, el.canvas.height);
    el.palcoAviso.hidden = false;
    el.btnCamera.textContent = 'Ligar câmera';
    el.btnGravar.disabled = true;
    mostrarStatus('Câmera desligada.');
}

/* ---------- gravação ---------- */
async function gravarUma() {
    const quadros = []; let comMao = 0;
    const passo = (CONFIG.DURACAO_SEQUENCIA_S * 1000) / CONFIG.QUADROS;
    for (let i = 0; i < CONFIG.QUADROS; i++) {
        if (estado.cancelar) return null;
        const t0 = performance.now();
        const r = estado.ultimo;
        quadros.push(r ? extrairKeypoints(r) : new Float32Array(CONFIG.KEYPOINTS));
        if (r && (r.leftHandLandmarks || r.rightHandLandmarks)) comMao++;
        el.barraGravando.style.width = Math.round(100 * (i + 1) / CONFIG.QUADROS) + '%';
        await esperar(Math.max(0, passo - (performance.now() - t0)));
    }
    return { quadros, fracaoMao: comMao / CONFIG.QUADROS };
}

function baixar(idx, lista) {
    const dados = new Float32Array(lista.length * CONFIG.QUADROS * CONFIG.KEYPOINTS);
    lista.forEach((seq, s) => seq.forEach((v, q) => dados.set(v, (s * CONFIG.QUADROS + q) * CONFIG.KEYPOINTS)));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([dados.buffer], { type: 'application/octet-stream' }));
    a.download = nomeArquivo(idx);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return dados.byteLength;
}

async function gravarSinal() {
    const idx = parseInt(el.selSinal.value, 10);
    const total = Math.max(1, parseInt(el.numSeq.value, 10) || 20);
    const guardadas = [];
    estado.gravando = true; estado.cancelar = false;
    el.btnGravar.disabled = true; el.btnParar.disabled = false; el.selSinal.disabled = true; el.numSeq.disabled = true;

    while (guardadas.length < total && !estado.cancelar) {
        mostrarStatus('Prepare-se para o sinal "' + estado.sinais[idx] + '" (' + (guardadas.length + 1) + ' de ' + total + ')');
        el.barraGravando.style.width = '0%';
        for (let c = CONFIG.CONTAGEM_S; c >= 1 && !estado.cancelar; c--) { aviso(String(c)); await esperar(1000); }
        if (estado.cancelar) break;
        aviso('JÁ!');
        mostrarStatus('GRAVANDO — faça o sinal "' + estado.sinais[idx] + '" agora.');
        const r = await gravarUma();
        aviso('');
        if (!r) break;
        if (!MODO_TESTE && r.fracaoMao < CONFIG.MIN_FRACAO_COM_MAO) {
            mostrarStatus('Quase não apareceram mãos nessa gravação. Ela foi descartada; vamos repetir.', 'erro');
            await esperar(1500);
            continue;
        }
        guardadas.push(r.quadros);
        el.contagem.textContent = 'Gravações deste sinal: ' + guardadas.length + ' de ' + total;
        await esperar(700);
    }

    aviso('');
    if (guardadas.length > 0) {
        const bytes = baixar(idx, guardadas);
        mostrarStatus('Pronto! Baixei ' + nomeArquivo(idx) + ' com ' + guardadas.length + ' gravações (' + (bytes / 1048576).toFixed(1) + ' MB). Guarde esse arquivo.');
        window.__ultimoBin = { nome: nomeArquivo(idx), bytes, gravacoes: guardadas.length };
    } else {
        mostrarStatus('Nada gravado.');
    }
    estado.gravando = false;
    el.btnGravar.disabled = !estado.cameraAtiva; el.btnParar.disabled = true; el.selSinal.disabled = false; el.numSeq.disabled = false;
    if (estado.cameraAtiva && el.selSinal.selectedIndex < el.selSinal.options.length - 1 && guardadas.length === total) el.selSinal.selectedIndex++;
}

async function iniciar() {
    ['video', 'canvas', 'palcoAviso', 'avisoGrande', 'barraGravando', 'selSinal', 'numSeq', 'btnCamera', 'btnGravar', 'btnParar', 'status', 'contagem', 'tecFps']
        .forEach(id => { el[id] = document.getElementById(id); });
    if (typeof Holistic === 'undefined') { mostrarStatus('Não consegui carregar o MediaPipe. Verifique a internet e recarregue.', 'erro'); return; }
    try {
        const resp = await fetch(CONFIG.CAMINHO_SINAIS, { cache: 'no-cache' });
        if (!resp.ok) throw new Error('Não achei MODELO_TFJS/sinais.txt');
        estado.sinais = (await resp.text()).replace(/^﻿/, '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    } catch (e) { mostrarStatus(e.message, 'erro'); return; }

    estado.sinais.forEach((s, i) => { const o = document.createElement('option'); o.value = i; o.textContent = String(i + 1).padStart(2, '0') + ' — ' + s; el.selSinal.appendChild(o); });
    el.selSinal.disabled = false;
    el.btnCamera.textContent = 'Ligar câmera'; el.btnCamera.disabled = false;
    mostrarStatus(estado.sinais.length + ' sinais. Clique em "Ligar câmera".');

    el.btnCamera.addEventListener('click', async () => {
        try { if (estado.cameraAtiva) desligarCamera(); else await ligarCamera(); }
        catch (e) { console.error(e); desligarCamera(); mostrarStatus(e.message || String(e), 'erro'); el.btnCamera.disabled = false; }
    });
    el.btnGravar.addEventListener('click', gravarSinal);
    el.btnParar.addEventListener('click', () => { estado.cancelar = true; });
}

document.addEventListener('DOMContentLoaded', iniciar);