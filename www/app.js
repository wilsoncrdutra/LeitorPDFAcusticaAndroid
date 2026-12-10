window.onerror = function (msg, url, linha) {
  alert("Erro linha " + linha + ": " + msg);
};

var aviso = document.getElementById("aviso"), exp = document.getElementById("explorador");
var painelSet = document.getElementById("painelSetlist"), conteudoSet = document.getElementById("conteudoSetlist");
var barraSetAtivo = document.getElementById("barraSetlistAtivo");
var painelBkp = document.getElementById("painelBkp"), seletorBkp = document.getElementById("seletorBkp");
var caixa = document.getElementById("caixaCanvas"), areaTxt = document.getElementById("areaTxt");
var leitorTxt = document.getElementById("leitorTxt"), editorTxt = document.getElementById("editorTxt");
var bPdf = document.getElementById("barraPdf"), bTxt = document.getElementById("barraTxt"), bRol = document.getElementById("barraRolar");
var canvas = document.getElementById("folha"), ctx = canvas.getContext("2d"), seletor = document.getElementById("seletor");
var pdfDoc = null, pag = 1, escala = 1.5, angulo = 0, nomeArq = "", urlArqAtual = "", modo = "", txtBruto = "", tamTxt = 16, deslocTom = 0;
var timerRolar = null, trocando = false, acum = 0, hist = [];
var setlistAtiva = null, idxSetlist = 0, timerBpm = null, setlistsAbertos = {};
var painelConfig = document.getElementById("painelConfig");

var painelConfig = document.getElementById("painelConfig");
function getPastaCifras() { try { return (localStorage.getItem("cfg_pasta_cifras") || "CifrasAcustica").trim() || "CifrasAcustica"; } catch (e) { return "CifrasAcustica"; } }
function getPastaBackup() { try { return (localStorage.getItem("cfg_pasta_backup") || "Download").trim() || "Download"; } catch (e) { return "Download"; } }

// Abre ou cria qualquer pasta configurada (seja caminho completo no Windows/Android ou subpasta da raiz)
function resolverPastaConfigurada(caminhoOuNome, cbOk, cbErro) {
  if (!window.resolveLocalFileSystemURL || !window.cordova || !cordova.file) {
    if (cbErro) cbErro(); return;
  }
  var val = (caminhoOuNome || "").trim();
  // Caminho completo do Windows (ex: C:\AcusticaPro\Backup) ou URL (winfs:// ou file:///)
  if (/^[a-zA-Z]:[\\/]/.test(val)) {
    var urlWin = "winfs://" + encodeURIComponent(val.replace(/[\\/]+$/, "") + "\\");
    window.resolveLocalFileSystemURL(urlWin, cbOk, function () {
      // Se a pasta ainda não existir no Windows, cria a partir do pai
      var limpo = val.replace(/[\\/]+$/, "");
      var idxBarra = Math.max(limpo.lastIndexOf("\\"), limpo.lastIndexOf("/"));
      if (idxBarra > 2) {
        var pai = limpo.slice(0, idxBarra) + "\\";
        var sub = limpo.slice(idxBarra + 1);
        window.resolveLocalFileSystemURL("winfs://" + encodeURIComponent(pai), function (dirPai) {
          dirPai.getDirectory(sub, { create: true }, cbOk, cbErro || function () { });
        }, cbErro || function () { });
      } else if (cbErro) cbErro();
    });
    return;
  }
  if (val.startsWith("winfs://") || val.startsWith("file:///")) {
    window.resolveLocalFileSystemURL(val, cbOk, cbErro || function () { });
    return;
  }
  // Nome de pasta dentro da raiz padrão (Documentos no PC ou Memória Interna no Android)
  window.resolveLocalFileSystemURL(cordova.file.externalRootDirectory, function (root) {
    root.getDirectory(val.replace(/^[/\\]+|[/\\]+$/g, ""), { create: true }, cbOk, cbErro || function () { });
  }, cbErro || function () { });
}


// Item 3: Modal elegante "Atenção, feito!" em vez do alert padrão do navegador
function mostrarAvisoFeito(mensagem, tituloCustom) {
  var ant = document.getElementById("modalFeito");
  if (ant && ant.parentNode) ant.parentNode.removeChild(ant);

  var fundo = document.createElement("div");
  fundo.id = "modalFeito";
  fundo.style.position = "fixed"; fundo.style.top = "0"; fundo.style.left = "0";
  fundo.style.width = "100%"; fundo.style.height = "100%";
  fundo.style.background = "rgba(0,0,0,0.6)"; fundo.style.zIndex = "99999";
  fundo.style.display = "flex"; fundo.style.alignItems = "center"; fundo.style.justifyContent = "center"; fundo.style.padding = "16px";

  var box = document.createElement("div");
  box.style.background = document.body.classList.contains("noite") ? "#1f1916" : "#fdfbf7";
  box.style.color = document.body.classList.contains("noite") ? "#f3e9dc" : "#2c1e16";
  box.style.border = "2px solid #ffb300"; box.style.borderRadius = "10px";
  box.style.padding = "16px"; box.style.width = "100%"; box.style.maxWidth = "320px";
  box.style.textAlign = "center"; box.style.boxShadow = "0 4px 12px rgba(0,0,0,0.4)";

  var tit = document.createElement("div");
  tit.style.fontWeight = "bold"; tit.style.fontSize = "16px"; tit.style.color = "#d87d2a";
  tit.style.marginBottom = "8px"; tit.textContent = tituloCustom || "Atenção, feito!";

  var msg = document.createElement("div");
  msg.style.fontSize = "13px"; msg.style.marginBottom = "14px"; msg.style.whiteSpace = "pre-line";
  msg.textContent = mensagem;

  var btnOk = document.createElement("button");
  btnOk.type = "button"; btnOk.className = "verde"; btnOk.style.width = "100px";
  btnOk.textContent = "OK";
  btnOk.onclick = function () { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); };

  box.appendChild(tit); box.appendChild(msg); box.appendChild(btnOk);
  fundo.appendChild(box); document.body.appendChild(fundo);
}

// Janela de Confirmação padrão Madeira & Âmbar
function confirmarAcao(tituloTexto, mensagem, onConfirmar) {
  var ant = document.getElementById("modalPadrao");
  if (ant && ant.parentNode) ant.parentNode.removeChild(ant);

  var fundo = document.createElement("div");
  fundo.id = "modalPadrao";
  fundo.style.position = "fixed"; fundo.style.top = "0"; fundo.style.left = "0";
  fundo.style.width = "100%"; fundo.style.height = "100%";
  fundo.style.background = "rgba(0,0,0,0.65)"; fundo.style.zIndex = "99999";
  fundo.style.display = "flex"; fundo.style.alignItems = "center"; fundo.style.justifyContent = "center"; fundo.style.padding = "16px";

  var box = document.createElement("div");
  box.style.background = document.body.classList.contains("noite") ? "#1f1916" : "#fdfbf7";
  box.style.color = document.body.classList.contains("noite") ? "#f3e9dc" : "#2c1e16";
  box.style.border = "2px solid #ffb300"; box.style.borderRadius = "10px";
  box.style.padding = "16px"; box.style.width = "100%"; box.style.maxWidth = "330px";
  box.style.textAlign = "center"; box.style.boxShadow = "0 4px 14px rgba(0,0,0,0.45)";

  var tit = document.createElement("div");
  tit.style.fontWeight = "bold"; tit.style.fontSize = "16px"; tit.style.color = "#d87d2a";
  tit.style.marginBottom = "8px"; tit.textContent = tituloTexto;

  var msg = document.createElement("div");
  msg.style.fontSize = "13px"; msg.style.marginBottom = "14px"; msg.style.whiteSpace = "pre-line";
  msg.textContent = mensagem;

  var linha = document.createElement("div");
  linha.style.display = "flex"; linha.style.justifyContent = "center"; linha.style.gap = "10px";

  var btnSim = document.createElement("button");
  btnSim.type = "button"; btnSim.className = "vermelho"; btnSim.style.flex = "1"; btnSim.textContent = "Sim, confirmar";
  btnSim.onclick = function () {
    if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
    if (onConfirmar) onConfirmar();
  };

  var btnNao = document.createElement("button");
  btnNao.type = "button"; btnNao.className = "azul"; btnNao.style.flex = "1"; btnNao.textContent = "Cancelar";
  btnNao.onclick = function () { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); };

  linha.appendChild(btnSim); linha.appendChild(btnNao);
  box.appendChild(tit); box.appendChild(msg); box.appendChild(linha);
  fundo.appendChild(box); document.body.appendChild(fundo);
}

// Janela de Edição / Renomear padrão Madeira & Âmbar
function pedirTexto(tituloTexto, valorInicial, onSalvar) {
  var ant = document.getElementById("modalPadrao");
  if (ant && ant.parentNode) ant.parentNode.removeChild(ant);

  var fundo = document.createElement("div");
  fundo.id = "modalPadrao";
  fundo.style.position = "fixed"; fundo.style.top = "0"; fundo.style.left = "0";
  fundo.style.width = "100%"; fundo.style.height = "100%";
  fundo.style.background = "rgba(0,0,0,0.65)"; fundo.style.zIndex = "99999";
  fundo.style.display = "flex"; fundo.style.alignItems = "center"; fundo.style.justifyContent = "center"; fundo.style.padding = "16px";

  var box = document.createElement("div");
  box.style.background = document.body.classList.contains("noite") ? "#1f1916" : "#fdfbf7";
  box.style.color = document.body.classList.contains("noite") ? "#f3e9dc" : "#2c1e16";
  box.style.border = "2px solid #ffb300"; box.style.borderRadius = "10px";
  box.style.padding = "16px"; box.style.width = "100%"; box.style.maxWidth = "340px";
  box.style.textAlign = "left"; box.style.boxShadow = "0 4px 14px rgba(0,0,0,0.45)";

  var tit = document.createElement("div");
  tit.style.fontWeight = "bold"; tit.style.fontSize = "15px"; tit.style.color = "#d87d2a";
  tit.style.marginBottom = "10px"; tit.textContent = tituloTexto;

  var inp = document.createElement("input");
  inp.type = "text"; inp.value = valorInicial || "";
  inp.style.width = "100%"; inp.style.marginBottom = "12px"; inp.style.padding = "9px";

  var linha = document.createElement("div");
  linha.style.display = "flex"; linha.style.justifyContent = "space-between"; linha.style.gap = "8px";

  var btnOk = document.createElement("button");
  btnOk.type = "button"; btnOk.className = "verde"; btnOk.style.flex = "1"; btnOk.textContent = "Salvar";
  btnOk.onclick = function () {
    var v = inp.value.trim();
    if (!v) return;
    if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
    if (onSalvar) onSalvar(v);
  };

  var btnCanc = document.createElement("button");
  btnCanc.type = "button"; btnCanc.className = "azul"; btnCanc.textContent = "Cancelar";
  btnCanc.onclick = function () { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); };

  linha.appendChild(btnOk); linha.appendChild(btnCanc);
  box.appendChild(tit); box.appendChild(inp); box.appendChild(linha);
  fundo.appendChild(box); document.body.appendChild(fundo);
  inp.focus();
}

// Item 2: Limpa toda a tela ao navegar (preservando ultima_pasta_pdf e setlists salvos)
function limparTelaGeral(manterSetlistAtiva) {
  pararRolar();
  if (timerBpm) {
    clearInterval(timerBpm); timerBpm = null;
    var bBpm = document.getElementById("btnBpm"); if (bBpm) bBpm.textContent = "Play";
    var lBpm = document.getElementById("ledBpm"); if (lBpm) lBpm.classList.remove("batida");
  }
  if (!manterSetlistAtiva) {
    setlistAtiva = null;
    if (barraSetAtivo) barraSetAtivo.style.display = "none";
  }
  if (exp) exp.style.display = "none";
  if (painelSet) painelSet.style.display = "none";
  if (painelBkp) painelBkp.style.display = "none";
  if (caixa) caixa.style.display = "none";
  if (areaTxt) areaTxt.style.display = "none";
  if (bPdf) bPdf.style.display = "none";
  if (bTxt) bTxt.style.display = "none";
  if (bRol) bRol.style.display = "none";
  if (aviso) aviso.style.display = "none";
  if (painelConfig) painelConfig.style.display = "none";
  modo = ""; pdfDoc = null; nomeArq = ""; urlArqAtual = "";
  document.getElementById("titulo").textContent = "Acústica";
}

function ajustarAlt() {
  var h = window.innerHeight || document.documentElement.clientHeight || 600;
  if (document.body.classList.contains("tela-cheia")) {
    caixa.style.height = h + "px"; areaTxt.style.height = h + "px";
  } else {
    var o = document.getElementById("topoApp").offsetHeight + barraSetAtivo.offsetHeight + bPdf.offsetHeight + bTxt.offsetHeight + bRol.offsetHeight + 16;
    var l = Math.max(220, h - o);
    caixa.style.height = l + "px"; areaTxt.style.height = l + "px";
    if (editorTxt) editorTxt.style.height = Math.max(200, l - 16) + "px";
  }
}
window.onresize = ajustarAlt;

if (typeof pdfjsLib !== "undefined") { pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.js"; pdfjsLib.disableWorker = true; }
aviso.textContent = "Toque em 'Pastas', 'Setlist' ou '➕ Cifra' para comecar.";

document.getElementById("btnNoite").onclick = function () {
  document.body.classList.toggle("noite");
  if (modo === "pdf" && pdfDoc) desenhar(pag);
  if (modo === "txt") pintarAcordes();
};

document.getElementById("btnAbrir").onclick = function () {
  limparTelaGeral(false);
  seletor.click();
};

document.getElementById("btnHome").onclick = function () {
  limparTelaGeral(false);
  aviso.style.display = "block";
  aviso.textContent = "Toque em 'Pastas', 'Setlist' ou '➕ Cifra' para comecar.";
};

var audioCtxBpm = null;
function tocarClickBpm() {
  try {
    if (!audioCtxBpm) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtxBpm = new AC();
    }
    if (audioCtxBpm) {
      var osc = audioCtxBpm.createOscillator(), gain = audioCtxBpm.createGain();
      osc.type = "triangle"; osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.4, audioCtxBpm.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtxBpm.currentTime + 0.06);
      osc.connect(gain); gain.connect(audioCtxBpm.destination);
      osc.start(audioCtxBpm.currentTime); osc.stop(audioCtxBpm.currentTime + 0.06);
    }
  } catch (e) { }
}

document.getElementById("btnBpm").onclick = function () {
  var led = document.getElementById("ledBpm");
  if (timerBpm) {
    clearInterval(timerBpm); timerBpm = null; led.classList.remove("batida");
    this.textContent = "Play"; return;
  }
  var bpm = parseInt(document.getElementById("inputBpm").value, 10) || 90;
  if (bpm < 40) bpm = 40; if (bpm > 240) bpm = 240;
  this.textContent = "Stop";
  var ms = Math.round(60000 / bpm);
  tocarClickBpm(); led.classList.add("batida"); setTimeout(function () { led.classList.remove("batida"); }, 100);
  timerBpm = setInterval(function () {
    tocarClickBpm(); led.classList.add("batida"); setTimeout(function () { led.classList.remove("batida"); }, 100);
  }, ms);
};

var NOTAS_S = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
var MAPA_N = { "C": 0, "B#": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "Fb": 4, "F": 5, "E#": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11, "Cb": 11 };

function moverNota(nota, semi) {
  var idx = MAPA_N[nota]; if (idx === undefined) return nota;
  var novo = (idx + semi) % 12; if (novo < 0) novo += 12;
  return NOTAS_S[novo];
}

function transporAcorde(ac, semi) {
  // Separa o baixo apenas se for uma nota musical (ex: D/F#, C/G), mantendo tensões como D7/9 ou D7/9- intactas
  var mBaixo = ac.match(/^(.*)\/([A-G][#b]?)$/);
  var corpo = mBaixo ? mBaixo[1] : ac;
  var baixo = mBaixo ? mBaixo[2] : null;

  var nota = corpo.charAt(0), resto = corpo.slice(1);
  if (resto.charAt(0) === "#" || resto.charAt(0) === "b") {
    nota += resto.charAt(0);
    resto = resto.slice(1);
  }
  var novoCorpo = moverNota(nota, semi) + resto;
  if (baixo) {
    return novoCorpo + "/" + moverNota(baixo, semi);
  }
  return novoCorpo;
}

var RX_ACORDE_STR = "([A-G][#b]?(?:m|maj|min|dim|aug|sus|add|M)?[0-9]*(?:\\/[0-9]+[+\\-]?)?[+°º\\-]?(?:\\([#b0-9,+\\-\\/]+\\))?(?:\\/[A-G][#b]?)?)";
var RX_TOKEN_EXATO = new RegExp("^" + RX_ACORDE_STR + "$");

function transporTexto(semi) {
  deslocTom += semi;
  document.getElementById("infoTom").textContent = (deslocTom > 0 ? "+" + deslocTom : deslocTom);
  txtBruto = txtBruto.split("\n").map(function (linha) {
    if (/^\s*tom\s*:/i.test(linha)) return linha.replace(/([A-G][#b]?m?)/, function (m) { return transporAcorde(m, semi); });
    var tk = linha.trim().split(/\s+/), ac = 0;
    tk.forEach(function (t) { if (RX_TOKEN_EXATO.test(t)) ac++; });
    if (tk.length === 0 || ac < Math.ceil(tk.length * 0.5)) return linha;
    return linha.replace(/(\S+)(\s*)/g, function (_, token, espacos) {
      if (!RX_TOKEN_EXATO.test(token)) return token + espacos;
      var novoAc = transporAcorde(token, semi), diff = novoAc.length - token.length;
      if (diff > 0 && espacos.length > 1) espacos = espacos.slice(0, Math.max(1, espacos.length - diff));
      else if (diff < 0 && espacos.length > 0) espacos += Array(Math.abs(diff) + 1).join(" ");
      return novoAc + espacos;
    });
  }).join("\n");
  pintarAcordes();
}
document.getElementById("tomMais").onclick = function () { if (modo === "txt") transporTexto(1); };
document.getElementById("tomMenos").onclick = function () { if (modo === "txt") transporTexto(-1); };

function pintarAcordes() {
  var cor = document.getElementById("corAcorde").value;
  leitorTxt.innerHTML = txtBruto.split("\n").map(function (l) {
    var esc = l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    var tk = l.trim().split(/\s+/), ac = 0;
    tk.forEach(function (t) { if (RX_TOKEN_EXATO.test(t)) ac++; });
    if (tk.length === 0 || ac < Math.ceil(tk.length * 0.5)) return esc;
    // Colore token por token preservando espaços exatos — nunca falha em acordes repetidos como D7+ ... D7+
    return esc.replace(/(\S+)/g, function (tok) {
      return RX_TOKEN_EXATO.test(tok) ? "<b style='color:" + cor + ";'>" + tok + "</b>" : tok;
    });
  }).join("\n");
}

// Dicionário base + transposição automática no braço do violão (6 cordas: E A D G B e)
var SHAPES_BASE = {
  "C": [[-1, 3, 2, 0, 1, 0], [-1, 3, 5, 5, 5, 3]],
  "Cm": [[-1, 3, 5, 5, 4, 3], [-1, 3, 1, 0, 1, 3]],
  "C7": [[-1, 3, 2, 3, 1, 0], [-1, 3, 5, 3, 5, 3]],
  "C7+": [[-1, 3, 2, 0, 0, 0], [-1, 3, 5, 4, 5, 3]],
  "Cm7": [[-1, 3, 5, 3, 4, 3], [-1, 3, 1, 3, 1, 3]],
  "D": [[-1, -1, 0, 2, 3, 2], [-1, 5, 7, 7, 7, 5]],
  "Dm": [[-1, -1, 0, 2, 3, 1], [-1, 5, 7, 7, 6, 5]],
  "D7": [[-1, -1, 0, 2, 1, 2], [-1, 5, 7, 5, 7, 5]],
  "D7+": [[-1, -1, 0, 2, 2, 2], [-1, 5, 7, 6, 7, 5]],
  "Dm7": [[-1, -1, 0, 2, 1, 1], [-1, 5, 7, 5, 6, 5]],
  "D7/9": [[-1, 5, 4, 5, 5, -1]],
  "E": [[0, 2, 2, 1, 0, 0], [0, 7, 9, 9, 9, 7]],
  "Em": [[0, 2, 2, 0, 0, 0], [0, 7, 9, 9, 8, 7]],
  "E7": [[0, 2, 0, 1, 0, 0], [0, 7, 9, 7, 9, 7]],
  "E7+": [[0, 2, 1, 1, 0, 0], [0, 7, 9, 8, 9, 7]],
  "Em7": [[0, 2, 0, 0, 0, 0], [0, 7, 9, 7, 8, 7]],
  "F": [[1, 3, 3, 2, 1, 1]],
  "Fm": [[1, 3, 3, 1, 1, 1]],
  "F7": [[1, 3, 1, 2, 1, 1]],
  "F7+": [[-1, -1, 3, 2, 1, 0], [1, 3, 2, 2, 1, 1]],
  "Fm7": [[1, 3, 1, 1, 1, 1]],
  "G": [[3, 2, 0, 0, 0, 3], [3, 5, 5, 4, 3, 3]],
  "Gm": [[3, 5, 5, 3, 3, 3]],
  "G7": [[3, 2, 0, 0, 0, 1], [3, 5, 3, 4, 3, 3]],
  "G7+": [[3, 2, 0, 0, 0, 2], [3, 5, 4, 4, 3, 3]],
  "Gm7": [[3, 5, 3, 3, 3, 3]],
  "A": [[-1, 0, 2, 2, 2, 0], [5, 7, 7, 6, 5, 5]],
  "Am": [[-1, 0, 2, 2, 1, 0], [5, 7, 7, 5, 5, 5]],
  "A7": [[-1, 0, 2, 0, 2, 0], [5, 7, 5, 6, 5, 5]],
  "A7+": [[-1, 0, 2, 1, 2, 0], [5, 7, 6, 6, 5, 5]],
  "Am7": [[-1, 0, 2, 0, 1, 0], [5, 7, 5, 5, 5, 5]],
  "B": [[-1, 2, 4, 4, 4, 2], [7, 9, 9, 8, 7, 7]],
  "Bm": [[-1, 2, 4, 4, 3, 2], [7, 9, 9, 7, 7, 7]],
  "B7": [[-1, 2, 1, 2, 0, 2], [7, 9, 7, 8, 7, 7]],
  "B7+": [[-1, 2, 4, 3, 4, 2]],
  "Bm7": [[-1, 2, 4, 2, 3, 2], [7, 9, 7, 7, 7, 7]]
};

function obterDiagramsAcorde(acordeTxt) {
  var base = acordeTxt.split("/")[0].replace(/[()]/g, "");
  var m = base.match(/^([A-G][#b]?)(.*)$/);
  if (!m) return null;
  var notaAlvo = m[1], suf = m[2];
  if (suf === "maj7" || suf === "7M") suf = "7+";
  if (suf === "min") suf = "m";
  if (suf === "min7") suf = "m7";
  var semiAlvo = MAPA_N[notaAlvo];
  if (semiAlvo === undefined) return null;

  // Tenta encontrar formato direto ou transpor a partir de C, D, E, F, G, A ou B
  var raizesRef = ["C", "D", "E", "F", "G", "A", "B"];
  var resultados = [];
  raizesRef.forEach(function (r) {
    var chave = r + suf;
    if (!SHAPES_BASE[chave]) return;
    var diff = (semiAlvo - MAPA_N[r] + 12) % 12;
    SHAPES_BASE[chave].forEach(function (frets) {
      if (diff === 0) {
        resultados.push(frets.slice());
      } else {
        // Sobe todas as cordas tocadas em 'diff' casas (pestana móvel)
        var movido = frets.map(function (f) { return f < 0 ? -1 : f + diff; });
        resultados.push(movido);
      }
    });
  });
  return resultados.length > 0 ? resultados : null;
}

function desenharSvgBraco(frets) {
  var validos = frets.filter(function (f) { return f > 0; });
  var minF = validos.length ? Math.min.apply(null, validos) : 1;
  var maxF = validos.length ? Math.max.apply(null, validos) : 4;
  var inicio = (maxF <= 4) ? 1 : minF;
  var numCasas = 5;

  var svg = '<svg width="190" height="210" viewBox="0 0 190 210" xmlns="http://w3.org">';
  svg += '<rect x="30" y="25" width="130" height="165" rx="4" fill="#3e2723" stroke="#ffb300" stroke-width="2"/>';
  if (inicio === 1) {
    svg += '<line x1="30" y1="27" x2="160" y2="27" stroke="#ffe082" stroke-width="6"/>';
  } else {
    svg += '<text x="14" y="48" fill="#d87d2a" font-size="13" font-weight="bold">' + inicio + 'ª</text>';
  }
  for (var c = 1; c <= numCasas; c++) {
    var y = 25 + c * 33;
    svg += '<line x1="30" y1="' + y + '" x2="160" y2="' + y + '" stroke="#bcaaa4" stroke-width="1.5"/>';
  }
  for (var s = 0; s < 6; s++) {
    var x = 35 + s * 24;
    svg += '<line x1="' + x + '" y1="25" x2="' + x + '" y2="190" stroke="#fff8e1" stroke-width="' + (2.2 - s * 0.2) + '"/>';
    var f = frets[s];
    if (f < 0) {
      svg += '<text x="' + (x - 4) + '" y="18" fill="#c62828" font-size="13" font-weight="bold">X</text>';
    } else if (f === 0) {
      svg += '<circle cx="' + x + '" cy="14" r="5" fill="none" stroke="#2e7d32" stroke-width="2"/>';
    } else {
      var rel = f - inicio;
      if (rel >= 0 && rel < numCasas) {
        var cy = 25 + rel * 33 + 16.5;
        svg += '<circle cx="' + x + '" cy="' + cy + '" r="9" fill="#ffb300" stroke="#26140e" stroke-width="1.5"/>';
        svg += '<text x="' + (x - 3.5) + '" y="' + (cy + 4) + '" fill="#26140e" font-size="11" font-weight="bold">' + f + '</text>';
      }
    }
  }
  svg += '</svg>';
  return svg;
}

function mostrarDiagramaAcorde(acordeTxt) {
  var ant = document.getElementById("modalAcorde");
  if (ant && ant.parentNode) ant.parentNode.removeChild(ant);

  var lista = obterDiagramsAcorde(acordeTxt);
  var idxPos = 0;

  var fundo = document.createElement("div");
  fundo.id = "modalAcorde";
  fundo.style.position = "fixed"; fundo.style.top = "0"; fundo.style.left = "0";
  fundo.style.width = "100%"; fundo.style.height = "100%";
  fundo.style.background = "rgba(0,0,0,0.65)"; fundo.style.zIndex = "99999";
  fundo.style.display = "flex"; fundo.style.alignItems = "center"; fundo.style.justifyContent = "center"; fundo.style.padding = "16px";
  fundo.onclick = function (ev) { if (ev.target === fundo && fundo.parentNode) fundo.parentNode.removeChild(fundo); };

  var box = document.createElement("div");
  box.style.background = document.body.classList.contains("noite") ? "#1f1916" : "#fdfbf7";
  box.style.color = document.body.classList.contains("noite") ? "#f3e9dc" : "#2c1e16";
  box.style.border = "2px solid #ffb300"; box.style.borderRadius = "10px";
  box.style.padding = "14px"; box.style.width = "100%"; box.style.maxWidth = "270px";
  box.style.textAlign = "center"; box.style.boxShadow = "0 4px 14px rgba(0,0,0,0.45)";

  var tit = document.createElement("div");
  tit.style.fontWeight = "bold"; tit.style.fontSize = "18px"; tit.style.color = "#d87d2a";
  tit.style.marginBottom = "6px"; tit.textContent = "🎸 Acorde: " + acordeTxt;
  box.appendChild(tit);

  var areaSvg = document.createElement("div");
  box.appendChild(areaSvg);

  var navPos = document.createElement("div");
  navPos.style.display = "flex"; navPos.style.justifyContent = "center"; navPos.style.alignItems = "center";
  navPos.style.gap = "8px"; navPos.style.marginTop = "6px";

  function atualizarDesenho() {
    if (!lista) {
      areaSvg.innerHTML = "<p style='font-size:13px; padding:16px 0;'>Diagrama não mapeado para este acorde composto.<br>Use a tônica <b>" + acordeTxt.charAt(0) + "</b> como referência.</p>";
      navPos.style.display = "none";
      return;
    }
    areaSvg.innerHTML = desenharSvgBraco(lista[idxPos]);
    if (lista.length > 1) {
      navPos.style.display = "flex";
      lblPos.textContent = "Posição " + (idxPos + 1) + "/" + lista.length;
    } else {
      navPos.style.display = "none";
    }
  }

  var bAntP = document.createElement("button"); bAntP.type = "button"; bAntP.className = "azul"; bAntP.textContent = "◀";
  bAntP.onclick = function () { if (lista) { idxPos = (idxPos - 1 + lista.length) % lista.length; atualizarDesenho(); } };
  var lblPos = document.createElement("span"); lblPos.style.fontSize = "12px"; lblPos.style.fontWeight = "bold";
  var bProxP = document.createElement("button"); bProxP.type = "button"; bProxP.className = "azul"; bProxP.textContent = "▶";
  bProxP.onclick = function () { if (lista) { idxPos = (idxPos + 1) % lista.length; atualizarDesenho(); } };
  navPos.appendChild(bAntP); navPos.appendChild(lblPos); navPos.appendChild(bProxP);
  box.appendChild(navPos);

  var bFecharAc = document.createElement("button");
  bFecharAc.type = "button"; bFecharAc.className = "verde"; bFecharAc.style.width = "100%"; bFecharAc.style.marginTop = "10px";
  bFecharAc.textContent = "Fechar";
  bFecharAc.onclick = function () { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); };
  box.appendChild(bFecharAc);

  fundo.appendChild(box);
  document.body.appendChild(fundo);
  atualizarDesenho();
}

// Abre o diagrama ao clicar/tocar em qualquer acorde colorido dentro do leitor de cifra
leitorTxt.addEventListener("click", function (ev) {
  if (ev.target && ev.target.tagName === "B") {
    mostrarDiagramaAcorde(ev.target.textContent.trim());
  }
}, false);


document.getElementById("corAcorde").onchange = function () { try { localStorage.setItem("cor_c", this.value); } catch (e) { } pintarAcordes(); };
try { if (localStorage.getItem("cor_c")) document.getElementById("corAcorde").value = localStorage.getItem("cor_c"); } catch (e) { }
document.getElementById("btnNovoTxt").onclick = function () {
  var inpArt = document.getElementById("artistaTxt"); if (inpArt) inpArt.value = "";
  limparTelaGeral(false);
  modo = "txt"; deslocTom = 0; document.getElementById("infoTom").textContent = "0";
  bTxt.style.display = "block"; areaTxt.style.display = "block";
  document.getElementById("nomeTxt").value = ""; document.getElementById("titulo").textContent = "Nova Cifra";
  editorTxt.value = "Tom: G\n\nG                D\nDigite sua letra aqui\nEm               C\nAlinhando os acordes com espacos";
  leitorTxt.style.display = "none"; editorTxt.style.display = "block";
  document.getElementById("btnEditarTxt").style.display = "none"; document.getElementById("btnSalvarTxt").style.display = "inline-block";
  ajustarAlt();
};

var btnNovaB = document.getElementById("btnNovaCifraBarra");
if (btnNovaB) btnNovaB.onclick = function () { document.getElementById("btnNovoTxt").onclick(); };

document.getElementById("btnEditarTxt").onclick = function () {
  pararRolar();
  editorTxt.value = txtBruto;
  leitorTxt.style.display = "none";
  editorTxt.style.display = "block";
  bRol.style.display = "none";
  var lLoc = document.getElementById("linhaLocSub");
  if (lLoc) lLoc.style.display = "flex";
  document.getElementById("btnEditarTxt").style.display = "none";
  document.getElementById("btnSalvarTxt").style.display = "inline-block";
  ajustarAlt();
};


var btnSubT = document.getElementById("btnSubTxt");
if (btnSubT) {
  btnSubT.onclick = function () {
    var loc = document.getElementById("inpLocTxt").value;
    var sub = document.getElementById("inpSubTxt").value;
    if (!loc) { mostrarAvisoFeito("Digite o texto ou acorde que deseja localizar.", "Atenção!"); return; }
    var partes = editorTxt.value.split(loc);
    var qtd = partes.length - 1;
    if (qtd === 0) { mostrarAvisoFeito("Nenhuma ocorrência de '" + loc + "' foi encontrada.", "Atenção!"); return; }
    editorTxt.value = partes.join(sub);
    mostrarAvisoFeito("Substituídas " + qtd + " ocorrência(s) de '" + loc + "' por '" + sub + "'.");
  };
}

function abrirVideoYoutube() {
  if (navigator.onLine === false) {
    mostrarAvisoFeito("Sem conexão com a internet no momento.\nConecte-se ao Wi-Fi para ver o vídeo.", "Offline");
    return;
  }
  var bruto = (document.getElementById("nomeTxt") && document.getElementById("nomeTxt").value.trim()) || nomeArq || "";
  var limpo = bruto.replace(/\.(txt|pdf)$/i, "").trim();
  if (!limpo) {
    mostrarAvisoFeito("Abra ou digite o nome de uma música primeiro.", "Atenção!");
    return;
  }
  var art = (document.getElementById("artistaTxt") ? document.getElementById("artistaTxt").value.trim() : "");
  var consulta = encodeURIComponent((art ? art + " " : "") + limpo + " violao cifra");
  window.open("https://youtube.com" + consulta, "_blank");
}

var bVidTxt = document.getElementById("btnVideoTxt");
if (bVidTxt) bVidTxt.onclick = abrirVideoYoutube;
var bVidPdf = document.getElementById("btnVideoPdf");
if (bVidPdf) bVidPdf.onclick = abrirVideoYoutube;

var bBuscaWeb = document.getElementById("btnBuscarCifraWeb");
if (bBuscaWeb) {
  bBuscaWeb.onclick = function () {
    if (navigator.onLine === false) {
      mostrarAvisoFeito("Sem conexão com a internet no momento.\nConecte-se ao Wi-Fi para buscar cifras.", "Offline");
      return;
    }
    var bruto = document.getElementById("nomeTxt").value.trim();
    var limpo = bruto.replace(/\.txt$/i, "").trim();
    if (!limpo) {
      mostrarAvisoFeito("Digite o nome da música na caixa acima antes de buscar.", "Atenção!");
      return;
    }
    var art = (document.getElementById("artistaTxt") ? document.getElementById("artistaTxt").value.trim() : "");
    var q = encodeURIComponent((art ? art + " " : "") + limpo + " cifra");
    window.open("https://cifraclub.com.br" + q, "_blank");
  };
}


document.getElementById("btnSalvarTxt").onclick = function () {
  var nome = document.getElementById("nomeTxt").value.trim();
  if (!nome) { mostrarAvisoFeito("Digite o nome da música antes de salvar.", "Atenção!"); return; }
  if (!nome.toLowerCase().endsWith(".txt")) nome += ".txt";
  var artista = (document.getElementById("artistaTxt") ? document.getElementById("artistaTxt").value.trim().replace(/[/\\:*?"<>|]/g, "") : "");
  document.getElementById("nomeTxt").value = nome; document.getElementById("titulo").textContent = nome; nomeArq = nome;
  txtBruto = editorTxt.value; pintarAcordes();
  editorTxt.style.display = "none"; leitorTxt.style.display = "block"; bRol.style.display = "block";
  var lLoc = document.getElementById("linhaLocSub"); if (lLoc) lLoc.style.display = "none";
  document.getElementById("btnEditarTxt").style.display = "inline-block"; document.getElementById("btnSalvarTxt").style.display = "none"; ajustarAlt();

  if (window.resolveLocalFileSystemURL && window.cordova && cordova.file) {
    var repoBase = getPastaCifras();
    resolverPastaConfigurada(getPastaCifras(), function (dirRepo) {
      root.getDirectory(repoBase, { create: true }, function (dirRepo) {
        function gravarNaPastaFinal(dirDestino, caminhoExibir) {
          dirDestino.getFile(nome, { create: true }, function (fe) {
            urlArqAtual = fe.nativeURL;
            fe.createWriter(function (w) {
              w.onwriteend = function () { mostrarAvisoFeito("Cifra salva com sucesso em:\n" + caminhoExibir + " / " + nome); };
              w.write(new Blob([txtBruto], { type: "text/plain;charset=utf-8" }));
            });
          });
        }
        if (artista) {
          dirRepo.getDirectory(artista, { create: true }, function (dirArtista) {
            gravarNaPastaFinal(dirArtista, repoBase + " / " + artista);
          });
        } else {
          gravarNaPastaFinal(dirRepo, repoBase);
        }
      });
    });
  }
};


document.getElementById("txtMaior").onclick = function () { if (tamTxt < 30) { tamTxt += 2; leitorTxt.style.fontSize = tamTxt + "px"; editorTxt.style.fontSize = tamTxt + "px"; document.getElementById("infoFonte").textContent = tamTxt + "px"; } };
document.getElementById("txtMenor").onclick = function () { if (tamTxt > 10) { tamTxt -= 2; leitorTxt.style.fontSize = tamTxt + "px"; editorTxt.style.fontSize = tamTxt + "px"; document.getElementById("infoFonte").textContent = tamTxt + "px"; } };

function lerSetlists() { try { return JSON.parse(localStorage.getItem("acustica_setlists") || "{}"); } catch (e) { return {}; } }
function gravarSetlists(obj) { try { localStorage.setItem("acustica_setlists", JSON.stringify(obj)); } catch (e) { } }

// Item 4: Sincroniza nome e caminho nos Setlists sempre que um arquivo é renomeado ou excluído
function sincronizarRenomeacaoNosSetlists(urlAntiga, novoNome, novaUrl) {
  var sets = lerSetlists(), mudou = false;
  Object.keys(sets).forEach(function (nSet) {
    sets[nSet].forEach(function (item) {
      if (item.url === urlAntiga) {
        item.nome = novoNome;
        item.url = novaUrl;
        mudou = true;
      }
    });
  });
  if (mudou) gravarSetlists(sets);
}

function sincronizarExclusaoNosSetlists(urlExcluida) {
  var sets = lerSetlists(), mudou = false;
  Object.keys(sets).forEach(function (nSet) {
    var filtrado = sets[nSet].filter(function (item) { return item.url !== urlExcluida; });
    if (filtrado.length !== sets[nSet].length) {
      sets[nSet] = filtrado;
      mudou = true;
    }
  });
  if (mudou) gravarSetlists(sets);
}

document.getElementById("btnSetlist").onclick = function () {
  var estavaAberto = (painelSet.style.display === "block");
  limparTelaGeral(false);
  if (!estavaAberto) {
    painelSet.style.display = "block";
    desenharListaSetlists();
  }
};
document.getElementById("btnFecharSet").onclick = function () { document.getElementById("btnHome").onclick(); };

document.getElementById("btnCriarSet").onclick = function () {
  var nome = document.getElementById("novoNomeSet").value.trim();
  if (!nome) return;
  var sets = lerSetlists();
  if (!sets[nome]) sets[nome] = [];
  setlistsAbertos[nome] = true;
  gravarSetlists(sets);
  document.getElementById("novoNomeSet").value = "";
  desenharListaSetlists();
};

function musicaExisteNoSetlist(listaSet, nomeMusica) {
  var alvo = (nomeMusica || "").toLowerCase().trim();
  for (var i = 0; i < listaSet.length; i++) {
    if ((listaSet[i].nome || "").toLowerCase().trim() === alvo) return true;
  }
  return false;
}

function adicionarAoSetlist(nomeArqAdd, urlAdd) {
  var antigo = document.getElementById("modalSetlist");
  if (antigo && antigo.parentNode) antigo.parentNode.removeChild(antigo);

  var sets = lerSetlists(), nomes = Object.keys(sets);
  var fundo = document.createElement("div");
  fundo.id = "modalSetlist";
  fundo.style.position = "fixed"; fundo.style.top = "0"; fundo.style.left = "0";
  fundo.style.width = "100%"; fundo.style.height = "100%";
  fundo.style.background = "rgba(0,0,0,0.65)"; fundo.style.zIndex = "9999";
  fundo.style.display = "flex"; fundo.style.alignItems = "center"; fundo.style.justifyContent = "center"; fundo.style.padding = "12px";

  var caixaModal = document.createElement("div");
  caixaModal.style.background = document.body.classList.contains("noite") ? "#1f1916" : "#fdfbf7";
  caixaModal.style.color = document.body.classList.contains("noite") ? "#f3e9dc" : "#2c1e16";
  caixaModal.style.border = "2px solid #ffb300"; caixaModal.style.borderRadius = "10px";
  caixaModal.style.padding = "14px"; caixaModal.style.width = "100%"; caixaModal.style.maxWidth = "360px";
  caixaModal.style.maxHeight = "80%"; caixaModal.style.overflowY = "auto"; caixaModal.style.textAlign = "left";

  var tituloM = document.createElement("div");
  tituloM.style.fontWeight = "bold"; tituloM.style.marginBottom = "10px";
  tituloM.style.borderBottom = "1px solid #d87d2a"; tituloM.style.paddingBottom = "6px";
  tituloM.textContent = "Adicionar '" + nomeArqAdd + "' em:";
  caixaModal.appendChild(tituloM);

  function salvarEFechar(nomeDestino) {
    if (!sets[nomeDestino]) sets[nomeDestino] = [];
    // Item 2: Bloqueia duplicidade pelo nome da música
    if (musicaExisteNoSetlist(sets[nomeDestino], nomeArqAdd)) {
      if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
      mostrarAvisoFeito("A música '" + nomeArqAdd + "' já existe cadastrada no setlist '" + nomeDestino + "'!", "Música Duplicada");
      return;
    }
    sets[nomeDestino].push({ nome: nomeArqAdd, url: urlAdd });
    gravarSetlists(sets);
    if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
    mostrarAvisoFeito("Adicionada ao setlist:\n'" + nomeDestino + "'");
  }

  if (nomes.length > 0) {
    nomes.forEach(function (nSet) {
      var btnOp = document.createElement("button");
      btnOp.type = "button"; btnOp.className = "azul";
      btnOp.style.display = "block"; btnOp.style.width = "100%"; btnOp.style.textAlign = "left";
      btnOp.style.marginBottom = "6px"; btnOp.style.padding = "10px";
      btnOp.textContent = "📋 " + nSet + " (" + sets[nSet].length + " musicas)";
      btnOp.onclick = function () { salvarEFechar(nSet); };
      caixaModal.appendChild(btnOp);
    });
  } else {
    var vazioM = document.createElement("div");
    vazioM.style.fontSize = "12px"; vazioM.style.marginBottom = "8px";
    vazioM.textContent = "Nenhum setlist criado ainda. Crie um abaixo:";
    caixaModal.appendChild(vazioM);
  }

  var divNovo = document.createElement("div");
  divNovo.style.marginTop = "10px"; divNovo.style.paddingTop = "8px"; divNovo.style.borderTop = "1px solid #bcaaa4";

  var inpNovo = document.createElement("input");
  inpNovo.type = "text"; inpNovo.placeholder = "Ou digite um novo setlist...";
  inpNovo.style.width = "100%"; inpNovo.style.marginBottom = "6px";

  var linhaBts = document.createElement("div");
  linhaBts.style.display = "flex"; linhaBts.style.justifyContent = "space-between"; linhaBts.style.gap = "6px";

  var btnCriarAdd = document.createElement("button");
  btnCriarAdd.type = "button"; btnCriarAdd.className = "verde"; btnCriarAdd.style.flex = "1";
  btnCriarAdd.textContent = "➕ Criar e Adicionar";
  btnCriarAdd.onclick = function () {
    var nomeNovo = inpNovo.value.trim();
    if (!nomeNovo) { mostrarAvisoFeito("Digite o nome do novo setlist.", "Atenção!"); return; }
    salvarEFechar(nomeNovo);
  };

  var btnCanc = document.createElement("button");
  btnCanc.type = "button"; btnCanc.className = "vermelho"; btnCanc.textContent = "Cancelar";
  btnCanc.onclick = function () { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); };

  linhaBts.appendChild(btnCriarAdd); linhaBts.appendChild(btnCanc);
  divNovo.appendChild(inpNovo); divNovo.appendChild(linhaBts);
  caixaModal.appendChild(divNovo);
  fundo.appendChild(caixaModal);
  document.body.appendChild(fundo);
}


document.getElementById("btnAddSetAtual").onclick = function () {
  if (!nomeArq || !urlArqAtual) {
    mostrarAvisoFeito("Salve a cifra primeiro antes de adicionar ao Setlist.", "Atenção!");
    return;
  }
  adicionarAoSetlist(nomeArq, urlArqAtual);
};

// Coleta arquivos .txt e .pdf da pasta principal e das subpastas de Artistas
function listarMusicasRepositorio(cb) {
  resolverPastaConfigurada(getPastaCifras(), function (dirRepo) {
    dirRepo.createReader().readEntries(function (entries) {
      var encontradas = [], subpastas = [];
      entries.forEach(function (e) {
        if (e.name.charAt(0) === ".") return;
        var low = e.name.toLowerCase();
        if (e.isFile && (low.endsWith(".txt") || low.endsWith(".pdf"))) {
          encontradas.push({ nome: e.name, rotulo: e.name, url: e.nativeURL });
        } else if (e.isDirectory) {
          subpastas.push(e);
        }
      });
      if (subpastas.length === 0) {
        encontradas.sort(function (a, b) { return a.rotulo.localeCompare(b.rotulo); });
        cb(encontradas);
        return;
      }
      var pendentes = subpastas.length;
      subpastas.forEach(function (sub) {
        sub.createReader().readEntries(function (subEntries) {
          subEntries.forEach(function (se) {
            var low = se.name.toLowerCase();
            if (se.isFile && (low.endsWith(".txt") || low.endsWith(".pdf"))) {
              encontradas.push({ nome: se.name, rotulo: sub.name + " / " + se.name, url: se.nativeURL });
            }
          });
          pendentes--;
          if (pendentes === 0) {
            encontradas.sort(function (a, b) { return a.rotulo.localeCompare(b.rotulo); });
            cb(encontradas);
          }
        }, function () {
          pendentes--;
          if (pendentes === 0) {
            encontradas.sort(function (a, b) { return a.rotulo.localeCompare(b.rotulo); });
            cb(encontradas);
          }
        });
      });
    }, function () { cb([]); });
  }, function () { cb([]); });
}

function desenharListaSetlists() {
  var sets = lerSetlists(), nomes = Object.keys(sets);
  conteudoSet.innerHTML = "";
  if (nomes.length === 0) { conteudoSet.innerHTML = "<p>Nenhum repertorio criado. Digite um nome acima e clique em Criar.</p>"; return; }

  nomes.forEach(function (nomeSet) {
    var lista = sets[nomeSet];
    var estaExpandido = !!setlistsAbertos[nomeSet];

    var bloco = document.createElement("div");
    bloco.style.border = "1px solid #d7ccc8"; bloco.style.borderRadius = "8px"; bloco.style.padding = "8px"; bloco.style.marginBottom = "8px";

    var topoS = document.createElement("div");
    topoS.style.display = "flex"; topoS.style.justifyContent = "space-between"; topoS.style.alignItems = "center"; topoS.style.gap = "6px";

    var titSet = document.createElement("div");
    titSet.style.fontWeight = "bold"; titSet.style.cursor = "pointer"; titSet.style.flex = "1"; titSet.style.padding = "4px 0";
    titSet.textContent = (estaExpandido ? "▼ " : "▶ ") + nomeSet + " (" + lista.length + ")";
    titSet.onclick = function () {
      setlistsAbertos[nomeSet] = !setlistsAbertos[nomeSet];
      desenharListaSetlists();
    };
    topoS.appendChild(titSet);

    var bAddM = document.createElement("button"); bAddM.type = "button"; bAddM.className = "laranja"; bAddM.textContent = "➕ Musicas";
    bAddM.onclick = function () {
      // Item 12: Bloqueia clique duplicado se a caixa de seleção já estiver aberta neste Setlist
      if (bloco.querySelector(".box-selecao-musicas")) {
        mostrarAvisoFeito("A lista para seleção de músicas deste setlist já está aberta!", "Atenção!");
        return;
      }
      setlistsAbertos[nomeSet] = true;

      listarMusicasRepositorio(function (arqs) {
        if (arqs.length === 0) {
          mostrarAvisoFeito("Nenhuma música encontrada no repositório '" + getPastaCifras() + "'.", "Atenção!");
          return;
        }
        var selecionadas = {};

        var boxSel = document.createElement("div");
        boxSel.className = "box-selecao-musicas";
        boxSel.style.background = "rgba(216,125,42,0.12)"; boxSel.style.padding = "8px"; boxSel.style.marginTop = "8px"; boxSel.style.borderRadius = "6px";
        boxSel.innerHTML = "<div style='font-weight:bold; font-size:12px; margin-bottom:6px;'>Marque as músicas e toque em Concluir para adicionar a '" + nomeSet + "':</div>";

        arqs.forEach(function (itemArq, idxA) {
          var opt = document.createElement("div");
          opt.className = "item"; opt.style.padding = "8px 4px"; opt.style.cursor = "pointer";
          var jaExiste = musicaExisteNoSetlist(sets[nomeSet], itemArq.nome);
          opt.textContent = jaExiste ? ("⚠️ " + itemArq.rotulo + " (Já no setlist)") : ("⬜ " + itemArq.rotulo);
          if (jaExiste) opt.style.opacity = "0.6";

          opt.onclick = function () {
            if (musicaExisteNoSetlist(sets[nomeSet], itemArq.nome)) {
              mostrarAvisoFeito("A música '" + itemArq.nome + "' já existe cadastrada neste setlist!", "Música Duplicada");
              return;
            }
            if (selecionadas[idxA]) {
              delete selecionadas[idxA];
              opt.textContent = "⬜ " + itemArq.rotulo;
            } else {
              selecionadas[idxA] = itemArq;
              opt.textContent = "✅ " + itemArq.rotulo;
            }
          };
          boxSel.appendChild(opt);
        });

        var linhaBtsSel = document.createElement("div");
        linhaBtsSel.style.display = "flex"; linhaBtsSel.style.gap = "8px"; linhaBtsSel.style.marginTop = "8px";

        // Item 9: Só grava após confirmação explícita em "Concluir"
        var bOk = document.createElement("button"); bOk.type = "button"; bOk.className = "verde"; bOk.textContent = "Concluir";
        bOk.onclick = function () {
          var chaves = Object.keys(selecionadas);
          if (chaves.length === 0) {
            if (boxSel.parentNode) boxSel.parentNode.removeChild(boxSel);
            return;
          }
          confirmarAcao("Confirmar Inclusão", "Deseja realmente incluir " + chaves.length + " música(s) selecionada(s) no setlist '" + nomeSet + "'?", function () {
            chaves.forEach(function (k) {
              var mSel = selecionadas[k];
              if (!musicaExisteNoSetlist(sets[nomeSet], mSel.nome)) {
                sets[nomeSet].push({ nome: mSel.nome, url: mSel.url });
              }
            });
            gravarSetlists(sets);
            desenharListaSetlists();
          });
        };

        var bCancSel = document.createElement("button"); bCancSel.type = "button"; bCancSel.className = "azul"; bCancSel.textContent = "Cancelar";
        bCancSel.onclick = function () {
          if (boxSel.parentNode) boxSel.parentNode.removeChild(boxSel);
        };

        linhaBtsSel.appendChild(bOk); linhaBtsSel.appendChild(bCancSel);
        boxSel.appendChild(linhaBtsSel);
        bloco.appendChild(boxSel);
      });
    };

    var bTocar = document.createElement("button"); bTocar.type = "button"; bTocar.className = "verde"; bTocar.textContent = "▶ Tocar";
    bTocar.onclick = function () {
      if (lista.length === 0) { mostrarAvisoFeito("Repertório vazio.", "Atenção!"); return; }
      setlistAtiva = { nome: nomeSet, itens: lista }; idxSetlist = 0;
      abrirItemSetlist(0);
    };

    var bApagarS = document.createElement("button"); bApagarS.type = "button"; bApagarS.className = "vermelho"; bApagarS.textContent = "Excluir";
    bApagarS.onclick = function () {
      confirmarAcao("Excluir Repertório", "Deseja realmente excluir o repertório '" + nomeSet + "'?", function () {
        delete sets[nomeSet]; delete setlistsAbertos[nomeSet];
        gravarSetlists(sets); desenharListaSetlists();
      });
    };

    var acS = document.createElement("div"); acS.style.display = "flex"; acS.style.gap = "4px";
    acS.appendChild(bAddM); acS.appendChild(bTocar); acS.appendChild(bApagarS); topoS.appendChild(acS); bloco.appendChild(topoS);

    if (estaExpandido) {
      if (lista.length === 0) {
        var vazioS = document.createElement("div");
        vazioS.style.fontSize = "12px"; vazioS.style.padding = "6px 0"; vazioS.style.opacity = "0.8";
        vazioS.textContent = "Nenhuma musica neste setlist. Toque em '+ Musicas'.";
        bloco.appendChild(vazioS);
      } else {
        // Item 8: Botão para excluir várias músicas marcadas em 1 clique
        var barraMulti = document.createElement("div");
        barraMulti.style.display = "none"; barraMulti.style.margin = "6px 0";
        var bExcluirMarcadas = document.createElement("button");
        bExcluirMarcadas.type = "button"; bExcluirMarcadas.className = "vermelho";
        bExcluirMarcadas.textContent = "🗑️ Excluir Selecionadas";
        barraMulti.appendChild(bExcluirMarcadas);
        bloco.appendChild(barraMulti);

        var checkboxes = [];
        function atualizarBotaoMulti() {
          var qtdM = checkboxes.filter(function (c) { return c.checked; }).length;
          barraMulti.style.display = qtdM > 0 ? "block" : "none";
          bExcluirMarcadas.textContent = "🗑️ Excluir Selecionadas (" + qtdM + ")";
        }

        bExcluirMarcadas.onclick = function () {
          var indices = [];
          checkboxes.forEach(function (c, idxC) { if (c.checked) indices.push(idxC); });
          if (indices.length === 0) return;
          confirmarAcao("Remover Selecionadas", "Deseja realmente remover " + indices.length + " música(s) selecionada(s) deste setlist?", function () {
            sets[nomeSet] = sets[nomeSet].filter(function (_, idxItem) { return indices.indexOf(idxItem) === -1; });
            gravarSetlists(sets);
            desenharListaSetlists();
          });
        };

        lista.forEach(function (item, i) {
          var row = document.createElement("div"); row.className = "item";

          var chk = document.createElement("input");
          chk.type = "checkbox";
          chk.style.marginRight = "8px"; chk.style.transform = "scale(1.2)";
          chk.onchange = atualizarBotaoMulti;
          checkboxes.push(chk);
          row.appendChild(chk);
          var spNome = document.createElement("span");
          spNome.className = "item-nome";
          spNome.textContent = (i + 1) + ". " + item.nome;
          spNome.onclick = function () {
            setlistAtiva = { nome: nomeSet, itens: lista }; idxSetlist = i;
            abrirItemSetlist(i);
          };
          row.appendChild(spNome);
          var bRem = document.createElement("button"); bRem.type = "button"; bRem.className = "vermelho"; bRem.textContent = "Remover";
          bRem.onclick = function () {
            confirmarAcao("Remover Música", "Deseja realmente remover '" + item.nome + "' deste setlist?", function () {
              sets[nomeSet].splice(i, 1);
              gravarSetlists(sets);
              desenharListaSetlists();
            });
          };
          row.appendChild(bRem); bloco.appendChild(row);
        });
      }
    }
    conteudoSet.appendChild(bloco);
  });
}

function abrirItemSetlist(idx) {
  if (!setlistAtiva || !setlistAtiva.itens[idx]) return;
  limparTelaGeral(true);
  idxSetlist = idx;
  var item = setlistAtiva.itens[idx];
  barraSetAtivo.style.display = "flex";
  document.getElementById("infoSetAtivo").textContent = setlistAtiva.nome + " (" + (idx + 1) + "/" + setlistAtiva.itens.length + ")";
  ajustarAlt();
  window.resolveLocalFileSystemURL(item.url, function (fe) { abrirFE(fe); }, function () {
    // Fallback automático: se a URL veio de outro aparelho, busca a música pelo nome no repositório local
    listarMusicasRepositorio(function (todas) {
      var achada = null;
      for (var i = 0; i < todas.length; i++) {
        if (todas[i].nome.toLowerCase() === item.nome.toLowerCase()) { achada = todas[i]; break; }
      }
      if (achada) {
        item.url = achada.url;
        var sets = lerSetlists();
        if (sets[setlistAtiva.nome] && sets[setlistAtiva.nome][idx]) {
          sets[setlistAtiva.nome][idx].url = achada.url;
          gravarSetlists(sets);
        }
        window.resolveLocalFileSystemURL(achada.url, function (fe2) { abrirFE(fe2); }, function () {
          mostrarAvisoFeito("Arquivo não encontrado: " + item.nome, "Atenção!");
        });
      } else {
        mostrarAvisoFeito("Arquivo não encontrado no repositório local:\n" + item.nome, "Atenção!");
      }
    });
  });
}

document.getElementById("btnSetAnt").onclick = function () { if (setlistAtiva && idxSetlist > 0) abrirItemSetlist(idxSetlist - 1); };
document.getElementById("btnSetProx").onclick = function () { if (setlistAtiva && idxSetlist < setlistAtiva.itens.length - 1) abrirItemSetlist(idxSetlist + 1); };
document.getElementById("btnSairSet").onclick = function () { document.getElementById("btnHome").onclick(); };
document.getElementById("btnLocais").onclick = function () {
  limparTelaGeral(false);
  if (!window.resolveLocalFileSystemURL) { aviso.style.display = "block"; aviso.textContent = "Apenas no app Android."; return; }
  var u = null; try { u = localStorage.getItem("ultima_pasta_pdf"); } catch (e) { }
  if (u) { hist = []; navPasta(u); } else { verUnidades(); }
};
function verUnidades() {
  hist = [];
  exp.style.display = "block";
  exp.innerHTML = "<div class='cab-exp'><strong>Escolha a unidade:</strong><button type='button' class='azul' id='bFecU'>X</button></div><div id='lUnid'></div>";
  var btnF = document.getElementById("bFecU");
  if (btnF) btnF.onclick = function () { document.getElementById("btnHome").onclick(); };

  var raizInterna = (window.cordova && cordova.file && cordova.file.externalRootDirectory) ? cordova.file.externalRootDirectory : "file:///storage/emulated/0/";
  adicionarBotaoUnidade("🎸 Minhas Cifras (CifrasAcústica)", raizInterna + "CifrasAcústica/");
  adicionarBotaoUnidade("📱 Memoria Interna", raizInterna);

  ["file:///storage/extSdCard/", "file:///storage/sdcard1/", "file:///mnt/extSdCard/", "file:///mnt/external_sd/"].forEach(function (u) { addUnid("💾 Cartao SD", u); });
  ["file:///storage/", "file:///mnt/"].forEach(function (r) {
    window.resolveLocalFileSystemURL(r, function (d) {
      d.createReader().readEntries(function (es) {
        es.forEach(function (e) {
          var n = e.name.toLowerCase();
          if (e.isDirectory && ["emulated", "self", "asec", "obb", "secure", "sdcard0"].indexOf(n) === -1) {
            addUnid("💾 Unidade (" + e.name + ")", e.nativeURL);
          }
        });
      });
    }, function () { });
  });
}

function adicionarBotaoUnidade(rot, url) {
  var l = document.getElementById("lUnid");
  if (!l || l.innerHTML.indexOf(url) !== -1) return;
  var d = document.createElement("div");
  d.className = "item pasta";
  d.innerHTML = "<div class='item-nome'>" + rot + "<span class='url-txt'>" + decodeURIComponent(url.replace("file://", "")) + "</span></div>";
  d.onclick = function () { hist = []; navPasta(url); };
  l.appendChild(d);
}

function addUnid(rot, url) {
  window.resolveLocalFileSystemURL(url, function (dir) {
    dir.createReader().readEntries(function (es) {
      adicionarBotaoUnidade(rot + " (" + es.length + ")", dir.nativeURL);
    }, function () { });
  }, function () { });
}

function navPasta(url) {
  exp.style.display = "block"; exp.innerHTML = "Abrindo...";
  window.resolveLocalFileSystemURL(url, function (dir) {
    dir.createReader().readEntries(function (es) {
      try { localStorage.setItem("ultima_pasta_pdf", url); } catch (e) { }
      var ps = [], fs = [];
      es.forEach(function (e) {
        if (e.name.charAt(0) === ".") return;
        var low = e.name.toLowerCase();
        if (e.isDirectory) ps.push(e);
        else if (e.isFile && (low.endsWith(".pdf") || low.endsWith(".txt"))) fs.push(e);
      });
      ps.sort(function (a, b) { return a.name.localeCompare(b.name); });
      fs.sort(function (a, b) { return a.name.localeCompare(b.name); });
      exp.innerHTML = "";
      var cab = document.createElement("div"); cab.className = "cab-exp";
      var b1 = document.createElement("button"); b1.type = "button"; b1.className = "azul"; b1.textContent = "🏠 Unidades"; b1.onclick = verUnidades;
      var b2 = document.createElement("button"); b2.type = "button"; b2.className = "azul"; b2.textContent = "⬅ Voltar";
      b2.onclick = function () { if (hist.length > 0) navPasta(hist.pop()); else verUnidades(); };
      var b3 = document.createElement("button"); b3.type = "button"; b3.className = "azul"; b3.textContent = "X";
      b3.onclick = function () { document.getElementById("btnHome").onclick(); };
      var inf = document.createElement("div"); inf.className = "url-txt"; inf.textContent = decodeURIComponent(url.replace("file://", ""));
      cab.appendChild(b1); cab.appendChild(b2); cab.appendChild(b3); cab.appendChild(inf);
      var bNovaP = document.createElement("button"); bNovaP.type = "button"; bNovaP.className = "verde"; bNovaP.textContent = "📁 Nova Pasta";
      bNovaP.onclick = function () {
        pedirTexto("Nome da Nova Pasta (Artista):", "", function (nomeNovaPasta) {
          var limpo = nomeNovaPasta.replace(/[/\\:*?"<>|]/g, "").trim();
          if (!limpo) return;
          dir.getDirectory(limpo, { create: true }, function () {
            navPasta(url);
          }, function () { mostrarAvisoFeito("Não foi possível criar a pasta.", "Atenção!"); });
        });
      };
      cab.appendChild(bNovaP);

      var inpBusca = document.createElement("input");
      inpBusca.type = "text"; inpBusca.placeholder = "🔍 Buscar musica nesta pasta...";
      inpBusca.style.width = "100%"; inpBusca.style.marginTop = "6px";
      cab.appendChild(inpBusca);
      exp.appendChild(cab);
      var listaArqs = document.createElement("div");
      exp.appendChild(listaArqs);
      function renderLista(filtro) {
        listaArqs.innerHTML = "";
        var fLow = (filtro || "").toLowerCase();
        var psF = ps.filter(function (s) { return s.name.toLowerCase().indexOf(fLow) !== -1; });
        var fsF = fs.filter(function (f) { return f.name.toLowerCase().indexOf(fLow) !== -1; });
        if (psF.length === 0 && fsF.length === 0) { listaArqs.innerHTML = "Nenhum item encontrado."; return; }
        psF.forEach(function (s) {
          var d = document.createElement("div"); d.className = "item pasta";
          d.innerHTML = "📁 " + s.name + "";
          d.onclick = function () { hist.push(url); navPasta(s.nativeURL); };
          listaArqs.appendChild(d);
        });
        fsF.forEach(function (f) {
          var d = document.createElement("div"); d.className = "item";
          var sp = document.createElement("span"); sp.className = "item-nome";
          sp.textContent = (f.name.toLowerCase().endsWith(".txt") ? "📝 " : "📄 ") + f.name;
          sp.onclick = function () { exp.style.display = "none"; abrirFE(f); };
          var acoes = document.createElement("div"); acoes.className = "acoes-item";
          var bSet = document.createElement("button"); bSet.type = "button"; bSet.className = "azul"; bSet.textContent = "📋";
          bSet.onclick = function (ev) { ev.stopPropagation(); adicionarAoSetlist(f.name, f.nativeURL); };
          var bRen = document.createElement("button"); bRen.type = "button"; bRen.className = "laranja"; bRen.textContent = "✏️";
          bRen.onclick = function (ev) {
            ev.stopPropagation();
            pedirTexto("Renomear Arquivo", f.name, function (novoNome) {
              if (novoNome === f.name) return;
              var urlAntiga = f.nativeURL;
              f.moveTo(dir, novoNome, function (novoEntry) {
                sincronizarRenomeacaoNosSetlists(urlAntiga, novoNome, novoEntry.nativeURL);
                navPasta(url);
              }, function () { mostrarAvisoFeito("Não foi possível renomear este arquivo."); });
            });
          };

          var bDel = document.createElement("button"); bDel.type = "button"; bDel.className = "vermelho"; bDel.textContent = "Excluir";
          bDel.onclick = function (ev) {
            ev.stopPropagation();
            confirmarAcao("Excluir Arquivo", "Deseja realmente excluir permanentemente o arquivo '" + f.name + "'?", function () {
              var urlExcluida = f.nativeURL;
              f.remove(function () {
                sincronizarExclusaoNosSetlists(urlExcluida);
                navPasta(url);
              }, function () { mostrarAvisoFeito("Não foi possível excluir este arquivo."); });
            });
          };

          acoes.appendChild(bSet); acoes.appendChild(bRen); acoes.appendChild(bDel);
          d.appendChild(sp); d.appendChild(acoes);
          listaArqs.appendChild(d);
        });
      }
      inpBusca.oninput = function () { renderLista(this.value); };
      renderLista("");
    }, verUnidades);
  }, verUnidades);
}
function abrirFE(fe) {
  aviso.style.display = "block"; aviso.textContent = "Abrindo " + fe.name + "...";
  nomeArq = fe.name; urlArqAtual = fe.nativeURL; document.getElementById("titulo").textContent = nomeArq;
  fe.file(function (file) {
    var r = new FileReader();
    if (nomeArq.toLowerCase().endsWith(".txt")) { r.onload = function (e) { abrirTxt(nomeArq, e.target.result); }; r.readAsText(file, "UTF-8"); }
    else { r.onload = function (e) { abrirPdf(new Uint8Array(e.target.result)); }; r.readAsArrayBuffer(file); }
  });
}
seletor.onchange = function () {
  var arq = seletor.files.item(0); if (!arq) return;
  exp.style.display = "none"; aviso.style.display = "block"; nomeArq = arq.name; urlArqAtual = ""; document.getElementById("titulo").textContent = nomeArq;
  var r = new FileReader();
  if (nomeArq.toLowerCase().endsWith(".txt")) { r.onload = function (e) { abrirTxt(nomeArq, e.target.result); }; r.readAsText(arq, "UTF-8"); }
  else { r.onload = function (e) { abrirPdf(new Uint8Array(e.target.result)); }; r.readAsArrayBuffer(arq); }
};

function abrirTxt(nome, txt) {
  modo = "txt"; txtBruto = txt; deslocTom = 0; document.getElementById("infoTom").textContent = "0";
  aviso.style.display = "none"; caixa.style.display = "none"; bPdf.style.display = "none";
  bTxt.style.display = "block"; bRol.style.display = "block"; areaTxt.style.display = "block";
  document.getElementById("nomeTxt").value = nome; pintarAcordes();
  editorTxt.style.display = "none"; leitorTxt.style.display = "block";
  document.getElementById("btnEditarTxt").style.display = "inline-block"; document.getElementById("btnSalvarTxt").style.display = "none";
  areaTxt.scrollTop = 0; ajustarAlt();
}

function abrirPdf(dados) {
  if (typeof pdfjsLib === "undefined") { aviso.textContent = "ERRO: pdf.js ausente."; return; }
  pdfjsLib.getDocument(dados).promise.then(function (pdf) {
    modo = "pdf"; pdfDoc = pdf; angulo = 0;
    var s = localStorage.getItem("p_" + nomeArq); pag = (s && parseInt(s, 10) <= pdf.numPages) ? parseInt(s, 10) : 1;
    aviso.style.display = "none"; areaTxt.style.display = "none"; bTxt.style.display = "none";
    bPdf.style.display = "block"; bRol.style.display = "block"; caixa.style.display = "block"; ajustarAlt();
    pdfDoc.getPage(pag).then(function (p) {
      var w = (window.innerWidth || document.documentElement.clientWidth || 600) - 16;
      escala = Math.max(1.4, w / p.getViewport({ scale: 1.0, rotation: angulo }).width); desenhar(pag);
    });
  }).catch(function (err) { aviso.textContent = "Erro PDF: " + err.message; });
}

function desenhar(n, cb) {
  if (!pdfDoc) return;
  pdfDoc.getPage(n).then(function (p) {
    var vp = p.getViewport({ scale: escala, rotation: angulo }); canvas.height = vp.height; canvas.width = vp.width;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    p.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
      if (document.body.classList.contains("noite")) {
        try { var im = ctx.getImageData(0, 0, canvas.width, canvas.height), d = im.data; for (var i = 0; i < d.length; i += 4) { d[i] = 240 - d[i]; d[i + 1] = 240 - d[i + 1]; d[i + 2] = 240 - d[i + 2]; } ctx.putImageData(im, 0, 0); } catch (e) { }
      }
      document.getElementById("pagInfo").textContent = n + " / " + pdfDoc.numPages;
      document.getElementById("zInfo").textContent = Math.round(escala * 100) + "%";
      try { localStorage.setItem("p_" + nomeArq, n); } catch (e) { }
      ajustarAlt(); if (cb) cb();
    });
  });
}
document.getElementById("btnRolar").onclick = function () {
  if (!modo) return;
  var vel = parseInt(document.getElementById("velRolar").value, 10) || 2;
  if (vel < 1) vel = 1; if (vel > 10) vel = 10;
  if (modo === "pdf" && pdfDoc && escala < 1.5) { escala = 1.5; desenhar(pag); }
  document.body.classList.add("tela-cheia"); ajustarAlt(); acum = 0;
  if (timerRolar) clearInterval(timerRolar);
  var passo = vel * 0.4;
  timerRolar = setInterval(function () {
    if (trocando) return;
    var alvo = (modo === "txt") ? areaTxt : caixa;
    var max = alvo.scrollHeight - alvo.clientHeight;
    if (max > 2 && alvo.scrollTop < max - 1) {
      acum += passo;
      if (acum >= 1) { var px = Math.floor(acum); alvo.scrollTop += px; acum -= px; }
    } else if (modo === "pdf" && max > 2 && alvo.scrollTop >= max - 1 && pag < pdfDoc.numPages) {
      trocando = true; pag++; desenhar(pag, function () { caixa.scrollTop = 0; acum = 0; trocando = false; });
    }
  }, 50);
};

function pararRolar() { if (timerRolar) { clearInterval(timerRolar); timerRolar = null; } document.body.classList.remove("tela-cheia"); ajustarAlt(); }
var ultT = 0;
function chkDbl() { var a = new Date().getTime(); if (a - ultT < 350 && document.body.classList.contains("tela-cheia")) pararRolar(); ultT = a; }
caixa.ondblclick = function () { if (document.body.classList.contains("tela-cheia")) pararRolar(); };
areaTxt.ondblclick = function () { if (document.body.classList.contains("tela-cheia")) pararRolar(); };
caixa.addEventListener("touchend", chkDbl, false);
areaTxt.addEventListener("touchend", chkDbl, false);
document.getElementById("ajustar").onclick = function () { if (pdfDoc) pdfDoc.getPage(pag).then(function (p) { escala = (caixa.clientWidth - 12) / p.getViewport({ scale: 1.0, rotation: angulo }).width; desenhar(pag); }); };
document.getElementById("girar").onclick = function () { if (pdfDoc) { angulo = (angulo + 90) % 360; desenhar(pag); } };
document.getElementById("ant").onclick = function () { if (pdfDoc && pag > 1) { pag--; desenhar(pag); caixa.scrollTop = 0; } };
document.getElementById("prox").onclick = function () { if (pdfDoc && pag < pdfDoc.numPages) { pag++; desenhar(pag); caixa.scrollTop = 0; } };
document.getElementById("ir").onclick = function () { var v = parseInt(document.getElementById("numPag").value, 10); if (pdfDoc && v >= 1 && v <= pdfDoc.numPages) { pag = v; desenhar(pag); caixa.scrollTop = 0; } };
document.getElementById("zMais").onclick = function () { if (pdfDoc && escala < 3.5) { escala += 0.25; desenhar(pag); } };
document.getElementById("zMenos").onclick = function () { if (pdfDoc && escala > 0.4) { escala -= 0.25; desenhar(pag); } };
document.getElementById("btnBkpMenu").onclick = function () {
  var estavaAberto = (painelBkp && painelBkp.style.display === "block");
  limparTelaGeral(false);
  if (!estavaAberto && painelBkp) {
    painelBkp.style.display = "block";
    ajustarAlt();
  }
};
document.getElementById("btnFecharBkp").onclick = function () { document.getElementById("btnHome").onclick(); };

var btnCfgM = document.getElementById("btnConfigMenu");
if (btnCfgM) {
  btnCfgM.onclick = function () {
    var estavaAberto = (painelConfig && painelConfig.style.display === "block");
    limparTelaGeral(false);
    if (!estavaAberto && painelConfig) {
      document.getElementById("cfgPastaCifras").value = getPastaCifras();
      document.getElementById("cfgPastaBackup").value = getPastaBackup();
      painelConfig.style.display = "block";
      ajustarAlt();
    }
  };
}
var btnFecCfg = document.getElementById("btnFecharConfig");
if (btnFecCfg) btnFecCfg.onclick = function () { document.getElementById("btnHome").onclick(); };

function abrirSeletorPastaConfig(idInputDestino) {
  // No Windows Desktop abre a janela nativa de seleção de pastas do Windows
  if (window.escolherPastaWindows) {
    var escolhida = window.escolherPastaWindows();
    if (escolhida) document.getElementById(idInputDestino).value = escolhida;
    return;
  }
  // No Android abre um modal listando as pastas da Memória Interna e Cartão SD
  if (!window.resolveLocalFileSystemURL || !window.cordova || !cordova.file) return;
  window.resolveLocalFileSystemURL(cordova.file.externalRootDirectory, function (root) {
    root.createReader().readEntries(function (entries) {
      var pastas = entries.filter(function (e) { return e.isDirectory && e.name.charAt(0) !== "."; });
      pastas.sort(function (a, b) { return a.name.localeCompare(b.name); });
      var fundo = document.createElement("div");
      fundo.style.position = "fixed"; fundo.style.top = "0"; fundo.style.left = "0";
      fundo.style.width = "100%"; fundo.style.height = "100%";
      fundo.style.background = "rgba(0,0,0,0.65)"; fundo.style.zIndex = "99999";
      fundo.style.display = "flex"; fundo.style.alignItems = "center"; fundo.style.justifyContent = "center"; fundo.style.padding = "16px";

      var box = document.createElement("div");
      box.style.background = document.body.classList.contains("noite") ? "#1f1916" : "#fdfbf7";
      box.style.color = document.body.classList.contains("noite") ? "#f3e9dc" : "#2c1e16";
      box.style.border = "2px solid #ffb300"; box.style.borderRadius = "10px";
      box.style.padding = "14px"; box.style.width = "100%"; box.style.maxWidth = "340px";
      box.style.maxHeight = "75%"; box.style.overflowY = "auto"; box.style.textAlign = "left";

      box.innerHTML = "<div style='font-weight:bold; color:#d87d2a; margin-bottom:8px;'>Selecione uma pasta:</div>";
      pastas.forEach(function (p) {
        var btnP = document.createElement("button");
        btnP.type = "button"; btnP.className = "azul";
        btnP.style.display = "block"; btnP.style.width = "100%"; btnP.style.textAlign = "left"; btnP.style.marginBottom = "6px";
        btnP.textContent = "📁 " + p.name;
        btnP.onclick = function () {
          document.getElementById(idInputDestino).value = p.name;
          if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
        };
        box.appendChild(btnP);
      });
      var btnC = document.createElement("button");
      btnC.type = "button"; btnC.className = "vermelho"; btnC.style.width = "100%"; btnC.textContent = "Cancelar";
      btnC.onclick = function () { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); };
      box.appendChild(btnC);
      fundo.appendChild(box); document.body.appendChild(fundo);
    });
  });
}

var btnEscCif = document.getElementById("btnEscPastaCifras");
if (btnEscCif) btnEscCif.onclick = function () { abrirSeletorPastaConfig("cfgPastaCifras"); };

var btnEscBkp = document.getElementById("btnEscPastaBackup");
if (btnEscBkp) btnEscBkp.onclick = function () { abrirSeletorPastaConfig("cfgPastaBackup"); };


var btnSalCfg = document.getElementById("btnSalvarConfig");
if (btnSalCfg) {
  btnSalCfg.onclick = function () {
    var pCif = document.getElementById("cfgPastaCifras").value.trim() || "CifrasAcustica";
    var pBkp = document.getElementById("cfgPastaBackup").value.trim() || "Download";
    try {
      localStorage.setItem("cfg_pasta_cifras", pCif);
      localStorage.setItem("cfg_pasta_backup", pBkp);
    } catch (e) { }
    if (painelConfig) painelConfig.style.display = "none";
    mostrarAvisoFeito("Configurações salvas!\nRepositório: " + pCif + "\nBackup: " + pBkp);
  };
}

document.getElementById("btnExportarBkp").onclick = function () {
  if (!window.resolveLocalFileSystemURL || !window.cordova || !cordova.file) { mostrarAvisoFeito("Disponível apenas no aplicativo.", "Atenção!"); return; }
  var pacote = { data: new Date().toISOString(), config: {}, cifras: {} };
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      // Não exporta caminhos específicos deste aparelho (Windows/Android)
      if (k === "ultima_pasta_pdf" || k === "cfg_pasta_cifras" || k === "cfg_pasta_backup") continue;
      pacote.config[k] = localStorage.getItem(k);
    }
  } catch (e) { }

  var hj = new Date();
  var strData = hj.getFullYear() + "-" + String(hj.getMonth() + 1).padStart(2, "0") + "-" + String(hj.getDate()).padStart(2, "0");
  var nomeArqBkp = "Backup_AcusticaPro_" + strData + ".json";
  var pastaDestinoBkp = getPastaBackup();

  listarMusicasRepositorio(function (musicas) {
    var txts = musicas.filter(function (m) { return m.nome.toLowerCase().endsWith(".txt"); });
    var pendentes = txts.length;

    function gravarBkp() {
      resolverPastaConfigurada(pastaDestinoBkp, function (dirBkp) {
        dirBkp.getFile(nomeArqBkp, { create: true }, function (fe) {
          fe.createWriter(function (w) {
            w.onwriteend = function () {
              mostrarAvisoFeito("Backup salvo com sucesso em:\n" + pastaDestinoBkp + " / " + nomeArqBkp + "\n(" + Object.keys(pacote.cifras).length + " cifras incluídas)");
            };
            w.write(new Blob([JSON.stringify(pacote, null, 2)], { type: "application/json;charset=utf-8" }));
          });
        });
      }, function () {
        mostrarAvisoFeito("Não foi possível acessar ou criar a pasta de backup:\n" + pastaDestinoBkp, "Erro no Backup");
      });
    }

    if (pendentes === 0) { gravarBkp(); return; }
    txts.forEach(function (m) {
      window.resolveLocalFileSystemURL(m.url, function (fe) {
        fe.file(function (file) {
          var r = new FileReader();
          r.onload = function (ev) {
            pacote.cifras[m.rotulo] = ev.target.result;
            pendentes--;
            if (pendentes === 0) gravarBkp();
          };
          r.readAsText(file, "UTF-8");
        });
      }, function () {
        pendentes--;
        if (pendentes === 0) gravarBkp();
      });
    });
  });
};

document.getElementById("btnImportarBkp").onclick = function () { seletorBkp.click(); };
seletorBkp.onchange = function () {
  var arq = seletorBkp.files.item(0); if (!arq) return;
  var r = new FileReader(); r.onload = function (e) { restaurarDeJson(e.target.result); }; r.readAsText(arq, "UTF-8");
};

function restaurarDeJson(conteudoJson) {
  try {
    var pacote = JSON.parse(conteudoJson);
    if (!pacote || !pacote.cifras) { mostrarAvisoFeito("Arquivo de backup inválido.", "Atenção!"); return; }
    if (pacote.config) {
      Object.keys(pacote.config).forEach(function (k) {
        if (k === "ultima_pasta_pdf" || k === "cfg_pasta_cifras" || k === "cfg_pasta_backup") return;
        try { localStorage.setItem(k, pacote.config[k]); } catch (e) { }
      });
    }
    var chavesCifras = Object.keys(pacote.cifras);
    resolverPastaConfigurada(getPastaCifras(), function (dirRepo) {
      try { localStorage.setItem("ultima_pasta_pdf", dirRepo.nativeURL); } catch (e) { }

      function atualizarSetlistsComRepositorioLocal() {
        listarMusicasRepositorio(function (musicasLocais) {
          var mapaPorNome = {};
          musicasLocais.forEach(function (ml) { mapaPorNome[ml.nome.toLowerCase()] = ml.url; });
          var sets = lerSetlists();
          Object.keys(sets).forEach(function (nSet) {
            sets[nSet].forEach(function (item) {
              var urlLocal = mapaPorNome[(item.nome || "").toLowerCase()];
              if (urlLocal) item.url = urlLocal;
            });
          });
          gravarSetlists(sets);
          if (painelBkp) painelBkp.style.display = "none";
          mostrarAvisoFeito("Restauração concluída!\n(" + chavesCifras.length + " cifras restauradas em " + getPastaCifras() + ")");
        });
      }

      if (chavesCifras.length === 0) {
        atualizarSetlistsComRepositorioLocal();
        return;
      }

      var pendentes = chavesCifras.length;
      chavesCifras.forEach(function (chave) {
        var partes = chave.split(" / ");
        var subPasta = partes.length > 1 ? partes[0] : "";
        var nomeArqCifra = partes.length > 1 ? partes[1] : partes[0];

        function gravarCifraRestaurada(dirAlvo) {
          dirAlvo.getFile(nomeArqCifra, { create: true }, function (fe) {
            fe.createWriter(function (w) {
              w.onwriteend = function () {
                pendentes--;
                if (pendentes === 0) atualizarSetlistsComRepositorioLocal();
              };
              w.write(new Blob([pacote.cifras[chave]], { type: "text/plain;charset=utf-8" }));
            });
          });
        }

        if (subPasta) {
          dirRepo.getDirectory(subPasta, { create: true }, function (dirSub) { gravarCifraRestaurada(dirSub); });
        } else {
          gravarCifraRestaurada(dirRepo);
        }
      });
    }, function () {
      mostrarAvisoFeito("Não foi possível acessar o repositório local.", "Erro na Restauração");
    });
  } catch (err) { mostrarAvisoFeito("Erro no backup: " + err.message, "Atenção!"); }
}

document.addEventListener("deviceready", function () { if (window.plugins && window.plugins.insomnia) window.plugins.insomnia.keepAwake(); }, false);