window.onerror = function (msg, url, linha) {
  alert("Erro na linha " + linha + ": " + msg);
};
function ligarClique(id, fn) {
  var el = document.getElementById(id);
  if (el) el.onclick = fn;
}


var aviso = document.getElementById("aviso"), exp = document.getElementById("explorador");
var painelSet = document.getElementById("painelSetlist"), conteudoSet = document.getElementById("conteudoSetlist");
var barraSetAtivo = document.getElementById("barraSetlistAtivo");
var caixa = document.getElementById("caixaCanvas"), areaTxt = document.getElementById("areaTxt");
var leitorTxt = document.getElementById("leitorTxt"), editorTxt = document.getElementById("editorTxt");
var bPdf = document.getElementById("barraPdf"), bTxt = document.getElementById("barraTxt"), bRol = document.getElementById("barraRolar");
var canvas = document.getElementById("folha"), ctx = canvas.getContext("2d"), seletor = document.getElementById("seletor");
var pdfDoc = null, pag = 1, escala = 1.5, angulo = 0, nomeArq = "", urlArqAtual = "", modo = "", txtBruto = "", tamTxt = 16, deslocTom = 0;
var timerRolar = null, trocando = false, acum = 0, hist = [];
var setlistAtiva = null, idxSetlist = 0, timerBpm = null;
var painelBkp = document.getElementById("painelBkp"), seletorBkp = document.getElementById("seletorBkp");

function ajustarAlt() {
  var h = window.innerHeight || document.documentElement.clientHeight || 600;
  if (document.body.classList.contains("tela-cheia")) { caixa.style.height = h + "px"; areaTxt.style.height = h + "px"; }
  else {
    var o = document.getElementById("topoApp").offsetHeight + barraSetAtivo.offsetHeight + bPdf.offsetHeight + bTxt.offsetHeight + bRol.offsetHeight + 16;
    var l = Math.max(200, h - o) + "px"; caixa.style.height = l; areaTxt.style.height = l;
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

document.getElementById("btnHome").onclick = function () {
  pararRolar();
  if (timerBpm) { clearInterval(timerBpm); timerBpm = null; document.getElementById("btnBpm").textContent = "Play"; document.getElementById("ledBpm").classList.remove("batida"); }
  setlistAtiva = null; barraSetAtivo.style.display = "none";
  exp.style.display = "none"; painelSet.style.display = "none";
  var pb = document.getElementById("painelBkp"); if (pb) pb.style.display = "none";
  caixa.style.display = "none"; areaTxt.style.display = "none";
  bPdf.style.display = "none"; bTxt.style.display = "none"; bRol.style.display = "none";
  modo = ""; pdfDoc = null; nomeArq = "";
  document.getElementById("titulo").textContent = "Acustica";
  aviso.style.display = "block";
  aviso.textContent = "Toque em 'Pastas', 'Setlist' ou '➕ Cifra' para comecar.";
};


document.getElementById("btnAbrir").onclick = function () { pararRolar(); seletor.click(); };

// Metrônomo Visual + Pulso Suave
var audioCtxBpm = null;
function tocarClickBpm() {
  try {
    if (!audioCtxBpm) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtxBpm = new AC();
    }
    if (audioCtxBpm) {
      var osc = audioCtxBpm.createOscillator();
      var gain = audioCtxBpm.createGain();
      osc.type = "triangle";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.4, audioCtxBpm.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtxBpm.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(audioCtxBpm.destination);
      osc.start(audioCtxBpm.currentTime);
      osc.stop(audioCtxBpm.currentTime + 0.06);
    }
  } catch (e) { }
}

var audioCtxBpm = null;
function tocarClickBpm() {
  try {
    if (!audioCtxBpm) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtxBpm = new AC();
    }
    if (audioCtxBpm) {
      var osc = audioCtxBpm.createOscillator();
      var gain = audioCtxBpm.createGain();
      osc.type = "triangle";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.4, audioCtxBpm.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtxBpm.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(audioCtxBpm.destination);
      osc.start(audioCtxBpm.currentTime);
      osc.stop(audioCtxBpm.currentTime + 0.06);
    }
  } catch (e) { }
}

document.getElementById("btnBpm").onclick = function () {
  var led = document.getElementById("ledBpm");
  if (timerBpm) {
    clearInterval(timerBpm); timerBpm = null; led.classList.remove("batida");
    this.textContent = "Play";
    return;
  }
  var bpm = parseInt(document.getElementById("inputBpm").value, 10) || 90;
  if (bpm < 40) bpm = 40; if (bpm > 240) bpm = 240;
  this.textContent = "Stop";
  var ms = Math.round(60000 / bpm);
  tocarClickBpm();
  led.classList.add("batida");
  setTimeout(function () { led.classList.remove("batida"); }, 100);
  timerBpm = setInterval(function () {
    tocarClickBpm();
    led.classList.add("batida");
    setTimeout(function () { led.classList.remove("batida"); }, 100);
  }, ms);
};



// Transposição de Tom
var NOTAS_S = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
var MAPA_N = { "C": 0, "B#": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "Fb": 4, "F": 5, "E#": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11, "Cb": 11 };

function moverNota(nota, semi) {
  var idx = MAPA_N[nota]; if (idx === undefined) return nota;
  var novo = (idx + semi) % 12; if (novo < 0) novo += 12;
  return NOTAS_S[novo];
}

function transporAcorde(ac, semi) {
  var partes = ac.split("/"), res = [];
  for (var i = 0; i < partes.length; i++) {
    var p = partes[i]; if (!p) continue;
    var nota = p.charAt(0), resto = p.slice(1);
    if (resto.charAt(0) === "#" || resto.charAt(0) === "b") { nota += resto.charAt(0); resto = resto.slice(1); }
    res.push(moverNota(nota, semi) + resto);
  }
  return res.join("/");
}

function transporTexto(semi) {
  deslocTom += semi;
  document.getElementById("infoTom").textContent = (deslocTom > 0 ? "+" + deslocTom : deslocTom);
  var rxToken = /^([A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?[0-9]*(?:\([#b0-9,+]+\))?(?:\/[A-G][#b]?)?)$/;

  txtBruto = txtBruto.split("\n").map(function (linha) {
    if (/^\s*tom\s*:/i.test(linha)) return linha.replace(/([A-G][#b]?m?)/, function (m) { return transporAcorde(m, semi); });
    var tk = linha.trim().split(/\s+/), ac = 0;
    tk.forEach(function (t) { if (rxToken.test(t)) ac++; });
    if (tk.length === 0 || ac < Math.ceil(tk.length * 0.5)) return linha;

    return linha.replace(/(\S+)(\s*)/g, function (_, token, espacos) {
      if (!rxToken.test(token)) return token + espacos;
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
  var rx = /\b([A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?[0-9]*(?:\([#b0-9,+]+\))?(?:\/[A-G][#b]?)?)\b/g;
  leitorTxt.innerHTML = txtBruto.split("\n").map(function (l) {
    var esc = l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    var tk = l.trim().split(/\s+/), ac = 0;
    tk.forEach(function (t) { if (/^[A-G][#b]?(m|maj|min|dim|aug|sus|add)?[0-9]*(\([#b0-9,+]+\))?(\/[A-G][#b]?)?$/.test(t)) ac++; });
    return (tk.length > 0 && ac >= Math.ceil(tk.length * 0.5)) ? esc.replace(rx, "<b style='color:" + cor + ";'>$1</b>") : esc;
  }).join("\n");
}
document.getElementById("corAcorde").onchange = function () { try { localStorage.setItem("cor_c", this.value); } catch (e) { } pintarAcordes(); };
try { if (localStorage.getItem("cor_c")) document.getElementById("corAcorde").value = localStorage.getItem("cor_c"); } catch (e) { }

// Criar / Editar / Salvar Cifra TXT
document.getElementById("btnNovoTxt").onclick = function () {
  pararRolar(); modo = "txt"; deslocTom = 0; urlArqAtual = ""; document.getElementById("infoTom").textContent = "0";
  exp.style.display = "none"; painelSet.style.display = "none"; aviso.style.display = "none";
  caixa.style.display = "none"; bPdf.style.display = "none"; bRol.style.display = "none";
  bTxt.style.display = "block"; areaTxt.style.display = "block";
  document.getElementById("nomeTxt").value = ""; document.getElementById("titulo").textContent = "Nova Cifra";
  editorTxt.value = "Tom: G\n\nG                D\nDigite sua letra aqui\nEm               C\nAlinhando os acordes com espacos";
  leitorTxt.style.display = "none"; editorTxt.style.display = "block";
  document.getElementById("btnEditarTxt").style.display = "none"; document.getElementById("btnSalvarTxt").style.display = "inline-block";
  ajustarAlt();
};

document.getElementById("btnEditarTxt").onclick = function () {
  pararRolar(); editorTxt.value = txtBruto; leitorTxt.style.display = "none"; editorTxt.style.display = "block"; bRol.style.display = "none";
  document.getElementById("btnEditarTxt").style.display = "none"; document.getElementById("btnSalvarTxt").style.display = "inline-block"; ajustarAlt();
};

document.getElementById("btnSalvarTxt").onclick = function () {
  var nome = document.getElementById("nomeTxt").value.trim();
  if (!nome) { alert("Digite o nome da musica."); return; }
  if (!nome.toLowerCase().endsWith(".txt")) nome += ".txt";
  document.getElementById("nomeTxt").value = nome; document.getElementById("titulo").textContent = nome; nomeArq = nome;
  txtBruto = editorTxt.value; pintarAcordes();
  editorTxt.style.display = "none"; leitorTxt.style.display = "block"; bRol.style.display = "block";
  document.getElementById("btnEditarTxt").style.display = "inline-block"; document.getElementById("btnSalvarTxt").style.display = "none"; ajustarAlt();

  if (window.resolveLocalFileSystemURL && window.cordova && cordova.file) {
    window.resolveLocalFileSystemURL(cordova.file.externalRootDirectory, function (root) {
      root.getDirectory("CifrasAcustica", { create: true }, function (dir) {
        dir.getFile(nome, { create: true }, function (fe) {
          urlArqAtual = fe.nativeURL;
          fe.createWriter(function (w) {
            w.onwriteend = function () { alert("Salvo em CifrasAcustica/" + nome); };
            w.write(new Blob([txtBruto], { type: "text/plain;charset=utf-8" }));
          });
        });
      });
    });
  }
};

document.getElementById("txtMaior").onclick = function () { if (tamTxt < 30) { tamTxt += 2; leitorTxt.style.fontSize = tamTxt + "px"; editorTxt.style.fontSize = tamTxt + "px"; document.getElementById("infoFonte").textContent = tamTxt + "px"; } };
document.getElementById("txtMenor").onclick = function () { if (tamTxt > 10) { tamTxt -= 2; leitorTxt.style.fontSize = tamTxt + "px"; editorTxt.style.fontSize = tamTxt + "px"; document.getElementById("infoFonte").textContent = tamTxt + "px"; } };

// Gerenciador de Setlists (Repertórios)
function lerSetlists() {
  try { return JSON.parse(localStorage.getItem("acustica_setlists") || "{}"); } catch (e) { return {}; }
}
function gravarSetlists(obj) {
  try { localStorage.setItem("acustica_setlists", JSON.stringify(obj)); } catch (e) { }
}

document.getElementById("btnSetlist").onclick = function () {
  pararRolar(); exp.style.display = "none"; painelBkp.style.display = "none";
  painelSet.style.display = (painelSet.style.display === "block") ? "none" : "block";
  desenharListaSetlists();
};
document.getElementById("btnFecharSet").onclick = function () { painelSet.style.display = "none"; };

document.getElementById("btnCriarSet").onclick = function () {
  var nome = document.getElementById("novoNomeSet").value.trim();
  if (!nome) return;
  var sets = lerSetlists();
  if (!sets[nome]) sets[nome] = [];
  gravarSetlists(sets);
  document.getElementById("novoNomeSet").value = "";
  desenharListaSetlists();
};
function adicionarAoSetlist(nomeArqAdd, urlAdd) {
  var antigo = document.getElementById("modalSetlist");
  if (antigo && antigo.parentNode) antigo.parentNode.removeChild(antigo);

  var sets = lerSetlists(), nomes = Object.keys(sets);

  var fundo = document.createElement("div");
  fundo.id = "modalSetlist";
  fundo.style.position = "fixed";
  fundo.style.top = "0"; fundo.style.left = "0"; fundo.style.width = "100%"; fundo.style.height = "100%";
  fundo.style.background = "rgba(0,0,0,0.65)";
  fundo.style.zIndex = "9999";
  fundo.style.display = "flex";
  fundo.style.alignItems = "center";
  fundo.style.justifyContent = "center";
  fundo.style.padding = "12px";

  var caixaModal = document.createElement("div");
  caixaModal.style.background = document.body.classList.contains("noite") ? "#1f1916" : "#fdfbf7";
  caixaModal.style.color = document.body.classList.contains("noite") ? "#f3e9dc" : "#2c1e16";
  caixaModal.style.border = "2px solid #ffb300";
  caixaModal.style.borderRadius = "10px";
  caixaModal.style.padding = "14px";
  caixaModal.style.width = "100%";
  caixaModal.style.maxWidth = "360px";
  caixaModal.style.maxHeight = "80%";
  caixaModal.style.overflowY = "auto";
  caixaModal.style.textAlign = "left";

  var tituloM = document.createElement("div");
  tituloM.style.fontWeight = "bold";
  tituloM.style.marginBottom = "10px";
  tituloM.style.borderBottom = "1px solid #d87d2a";
  tituloM.style.paddingBottom = "6px";
  tituloM.textContent = "Adicionar '" + nomeArqAdd + "' em:";
  caixaModal.appendChild(tituloM);

  function salvarEFechar(nomeDestino) {
    if (!sets[nomeDestino]) sets[nomeDestino] = [];
    sets[nomeDestino].push({ nome: nomeArqAdd, url: urlAdd });
    gravarSetlists(sets);
    if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
    alert("Adicionada ao setlist '" + nomeDestino + "'!");
  }

  if (nomes.length > 0) {
    nomes.forEach(function (nSet) {
      var btnOp = document.createElement("button");
      btnOp.type = "button";
      btnOp.className = "azul";
      btnOp.style.display = "block";
      btnOp.style.width = "100%";
      btnOp.style.textAlign = "left";
      btnOp.style.marginBottom = "6px";
      btnOp.style.padding = "10px";
      btnOp.textContent = "📋 " + nSet + " (" + sets[nSet].length + " musicas)";
      btnOp.onclick = function () { salvarEFechar(nSet); };
      caixaModal.appendChild(btnOp);
    });
  } else {
    var vazioM = document.createElement("div");
    vazioM.style.fontSize = "12px";
    vazioM.style.marginBottom = "8px";
    vazioM.textContent = "Nenhum setlist criado ainda. Crie um abaixo:";
    caixaModal.appendChild(vazioM);
  }

  var divNovo = document.createElement("div");
  divNovo.style.marginTop = "10px";
  divNovo.style.paddingTop = "8px";
  divNovo.style.borderTop = "1px solid #bcaaa4";

  var inpNovo = document.createElement("input");
  inpNovo.type = "text";
  inpNovo.placeholder = "Ou digite um novo setlist...";
  inpNovo.style.width = "100%";
  inpNovo.style.marginBottom = "6px";

  var linhaBts = document.createElement("div");
  linhaBts.style.display = "flex";
  linhaBts.style.justifyContent = "space-between";
  linhaBts.style.gap = "6px";

  var btnCriarAdd = document.createElement("button");
  btnCriarAdd.type = "button";
  btnCriarAdd.className = "verde";
  btnCriarAdd.style.flex = "1";
  btnCriarAdd.textContent = "➕ Criar e Adicionar";
  btnCriarAdd.onclick = function () {
    var nomeNovo = inpNovo.value.trim();
    if (!nomeNovo) { alert("Digite o nome do novo setlist."); return; }
    salvarEFechar(nomeNovo);
  };

  var btnCanc = document.createElement("button");
  btnCanc.type = "button";
  btnCanc.className = "vermelho";
  btnCanc.textContent = "Cancelar";
  btnCanc.onclick = function () {
    if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
  };

  linhaBts.appendChild(btnCriarAdd);
  linhaBts.appendChild(btnCanc);
  divNovo.appendChild(inpNovo);
  divNovo.appendChild(linhaBts);
  caixaModal.appendChild(divNovo);

  fundo.appendChild(caixaModal);
  document.body.appendChild(fundo);
}


var escolha = prompt("Digite o nome do repertorio para adicionar '" + nomeArqAdd + "':\nDisponiveis: " + nomes.join(", "), nomes[0]);
if (!escolha) return;
if (!sets[escolha]) sets[escolha] = [];
sets[escolha].push({ nome: nomeArqAdd, url: urlAdd });
gravarSetlists(sets);
alert("Adicionado a '" + escolha + "'!");

document.getElementById("btnAddSetAtual").onclick = function () {
  if (!nomeArq || !urlArqAtual) { alert("Salve a cifra primeiro antes de adicionar ao Setlist."); return; }
  adicionarAoSetlist(nomeArq, urlArqAtual);
};
function desenharListaSetlists() {
  var sets = lerSetlists(), nomes = Object.keys(sets);
  conteudoSet.innerHTML = "";
  if (nomes.length === 0) { conteudoSet.innerHTML = "Nenhum repertorio criado. Digite um nome acima e clique em Criar."; return; }
  nomes.forEach(function (nomeSet) {
    var lista = sets[nomeSet];
    var bloco = document.createElement("div");
    bloco.style.border = "1px solid #d7ccc8"; bloco.style.borderRadius = "8px"; bloco.style.padding = "8px"; bloco.style.marginBottom = "8px";
    var topoS = document.createElement("div");
    topoS.style.display = "flex"; topoS.style.justifyContent = "space-between"; topoS.style.alignItems = "center";
    topoS.innerHTML = "🎶 " + nomeSet + " (" + lista.length + ")";
    var bTocar = document.createElement("button"); bTocar.type = "button"; bTocar.className = "verde"; bTocar.textContent = "▶ Tocar";
    bTocar.onclick = function () {
      if (lista.length === 0) { alert("Repertorio vazio. Adicione musicas pelo botao 'Pastas' (icone 📋)."); return; }
      setlistAtiva = { nome: nomeSet, itens: lista }; idxSetlist = 0;
      painelSet.style.display = "none"; abrirItemSetlist(0);
    };
    var bApagarS = document.createElement("button"); bApagarS.type = "button"; bApagarS.className = "vermelho"; bApagarS.textContent = "Excluir";
    bApagarS.onclick = function () {
      if (confirm("Excluir repertorio '" + nomeSet + "'?")) { delete sets[nomeSet]; gravarSetlists(sets); desenharListaSetlists(); }
    };

    var bAddM = document.createElement("button"); bAddM.type = "button"; bAddM.className = "laranja"; bAddM.textContent = "➕ Musicas";
    bAddM.onclick = function () {
      if (!window.resolveLocalFileSystemURL || !window.cordova || !cordova.file) return;
      var pastaBusca = cordova.file.externalRootDirectory + "CifrasAcustica/";
      try { if (localStorage.getItem("ultima_pasta_pdf")) pastaBusca = localStorage.getItem("ultima_pasta_pdf"); } catch (e) { }

      window.resolveLocalFileSystemURL(pastaBusca, function (dir) {
        dir.createReader().readEntries(function (entries) {
          var arqs = entries.filter(function (e) {
            var low = e.name.toLowerCase();
            return e.isFile && (low.endsWith(".txt") || low.endsWith(".pdf"));
          });
          if (arqs.length === 0) { alert("Nenhuma musica encontrada na pasta atual. Abra a pasta desejada em 'Pastas' primeiro."); return; }
          arqs.sort(function (a, b) { return a.name.localeCompare(b.name); });

          var boxSel = document.createElement("div");
          boxSel.style.background = "rgba(216,125,42,0.12)"; boxSel.style.padding = "8px"; boxSel.style.marginTop = "8px"; boxSel.style.borderRadius = "6px";
          boxSel.innerHTML = "<div style='font-weight:bold; font-size:12px; margin-bottom:6px;'>Toque nas musicas para adicionar a '" + nomeSet + "':</div>";

          arqs.forEach(function (fe) {
            var opt = document.createElement("div");
            opt.className = "item"; opt.style.padding = "8px 4px";
            opt.textContent = "➕ " + fe.name;
            opt.onclick = function () {
              sets[nomeSet].push({ nome: fe.name, url: fe.nativeURL });
              gravarSetlists(sets);
              opt.textContent = "✅ " + fe.name + " (Adicionada)";
              opt.style.opacity = "0.7";
            };
            boxSel.appendChild(opt);
          });

          var bOk = document.createElement("button"); bOk.type = "button"; bOk.className = "verde"; bOk.textContent = "Concluir"; bOk.style.marginTop = "6px";
          bOk.onclick = function () { desenharListaSetlists(); };
          boxSel.appendChild(bOk);
          bloco.appendChild(boxSel);
        });
      });
    };

    var acS = document.createElement("div"); acS.style.display = "flex"; acS.style.gap = "4px";
    acS.appendChild(bAddM); acS.appendChild(bTocar); acS.appendChild(bApagarS); topoS.appendChild(acS); bloco.appendChild(topoS);


    lista.forEach(function (item, i) {
      var row = document.createElement("div"); row.className = "item";
      var spNome = document.createElement("span");
      spNome.className = "item-nome";
      spNome.textContent = (i + 1) + ". " + item.nome;
      spNome.onclick = function () {
        setlistAtiva = { nome: nomeSet, itens: lista }; idxSetlist = i;
        painelSet.style.display = "none"; abrirItemSetlist(i);
      };
      row.appendChild(spNome);

      var bRem = document.createElement("button"); bRem.type = "button"; bRem.className = "azul"; bRem.textContent = "Excluir";
      bRem.onclick = function () { sets[nomeSet].splice(i, 1); gravarSetlists(sets); desenharListaSetlists(); };
      row.appendChild(bRem); bloco.appendChild(row);

    });
    conteudoSet.appendChild(bloco);
  });
}
function abrirItemSetlist(idx) {
  if (!setlistAtiva || !setlistAtiva.itens[idx]) return;
  idxSetlist = idx;
  var item = setlistAtiva.itens[idx];
  barraSetAtivo.style.display = "flex";
  document.getElementById("infoSetAtivo").textContent = setlistAtiva.nome + " (" + (idx + 1) + "/" + setlistAtiva.itens.length + ")";
  ajustarAlt();
  window.resolveLocalFileSystemURL(item.url, function (fe) { abrirFE(fe); }, function () { alert("Arquivo nao encontrado: " + item.nome); });
}
document.getElementById("btnSetAnt").onclick = function () { if (setlistAtiva && idxSetlist > 0) abrirItemSetlist(idxSetlist - 1); };
document.getElementById("btnSetProx").onclick = function () { if (setlistAtiva && idxSetlist < setlistAtiva.itens.length - 1) abrirItemSetlist(idxSetlist + 1); };
document.getElementById("btnSairSet").onclick = function () { setlistAtiva = null; barraSetAtivo.style.display = "none"; ajustarAlt(); };

// Explorador de Pastas com Busca, Renomear e Excluir
document.getElementById("btnLocais").onclick = function () {
  pararRolar();
  if (painelSet) painelSet.style.display = "none";
  var pb = document.getElementById("painelBkp");
  if (pb) pb.style.display = "none";

  if (!window.resolveLocalFileSystemURL) {
    aviso.style.display = "block";
    aviso.textContent = "Apenas no app Android.";
    return;
  }
  var u = null;
  try { u = localStorage.getItem("ultima_pasta_pdf"); } catch (e) { }
  if (u) { hist = []; navPasta(u); } else { verUnidades(); }
};

function verUnidades() {
  hist = [];
  exp.style.display = "block";
  exp.innerHTML = "<div class='cab-exp'><strong>Unidades:</strong><button type='button' class='azul' id='bFecU'>X</button></div><div id='lUnid'></div>";
  var btnF = document.getElementById("bFecU");
  if (btnF) btnF.onclick = function () { exp.style.display = "none"; };

  if (window.cordova && cordova.file) {
    addUnid("🎸 Minhas Cifras (CifrasAcustica)", cordova.file.externalRootDirectory + "CifrasAcustica/");
    addUnid("📱 Memoria Interna", cordova.file.externalRootDirectory);
  }
  ["file:///storage/extSdCard/", "file:///storage/sdcard1/", "file:///mnt/extSdCard/"].forEach(function (u) { addUnid("💾 Cartao SD", u); });
  ["file:///storage/", "file:///mnt/"].forEach(function (r) {
    window.resolveLocalFileSystemURL(r, function (d) {
      d.createReader().readEntries(function (es) {
        es.forEach(function (e) {
          if (e.isDirectory && ["emulated", "self", "asec", "obb", "secure"].indexOf(e.name.toLowerCase()) === -1) {
            addUnid("💾 SD (" + e.name + ")", e.nativeURL);
          }
        });
      });
    }, function () { });
  });
}

function addUnid(rot, url) {
  window.resolveLocalFileSystemURL(url, function (dir) {
    dir.createReader().readEntries(function (es) {
      var l = document.getElementById("lUnid"); if (!l || l.innerHTML.indexOf(dir.nativeURL) !== -1) return;
      var d = document.createElement("div"); d.className = "item pasta";
      d.innerHTML = "" + rot + " (" + es.length + ")" + decodeURIComponent(dir.nativeURL.replace("file://", "")) + "";
      d.onclick = function () { hist = []; navPasta(dir.nativeURL); }; l.appendChild(d);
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
      var b3 = document.createElement("button"); b3.type = "button"; b3.className = "azul"; b3.textContent = "X"; b3.onclick = function () { exp.style.display = "none"; };
      var inf = document.createElement("div"); inf.className = "url-txt"; inf.textContent = decodeURIComponent(url.replace("file://", ""));
      cab.appendChild(b1); cab.appendChild(b2); cab.appendChild(b3); cab.appendChild(inf);
      // Campo de Busca Rápida na Pasta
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
          // Adicionar ao Setlist
          var bSet = document.createElement("button"); bSet.type = "button"; bSet.className = "azul"; bSet.textContent = "📋";
          bSet.onclick = function (ev) { ev.stopPropagation(); adicionarAoSetlist(f.name, f.nativeURL); };
          // Renomear Arquivo
          var bRen = document.createElement("button"); bRen.type = "button"; bRen.className = "laranja"; bRen.textContent = "✏️";
          bRen.onclick = function (ev) {
            ev.stopPropagation();
            var novoNome = prompt("Novo nome para o arquivo:", f.name);
            if (!novoNome || novoNome === f.name) return;
            f.moveTo(dir, novoNome, function () { navPasta(url); }, function () { alert("Nao foi possivel renomear (o Cartao SD bloqueia alteracoes)."); });
          };
          // Excluir Arquivo
          var bDel = document.createElement("button"); bDel.type = "button"; bDel.className = "vermelho"; bDel.textContent = "Excluir";
          bDel.onclick = function (ev) {
            ev.stopPropagation();
            if (!confirm("Tem certeza que deseja excluir '" + f.name + "'?")) return;
            f.remove(function () { navPasta(url); }, function () { alert("Nao foi possivel excluir (o Cartao SD bloqueia exclusoes)."); });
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

// Backup & Restauração (.json)
document.getElementById("btnBkpMenu").onclick = function () { pararRolar(); exp.style.display = "none"; painelSet.style.display = "none"; painelBkp.style.display = (painelBkp.style.display === "block") ? "none" : "block"; ajustarAlt(); };
document.getElementById("btnFecharBkp").onclick = function () { painelBkp.style.display = "none"; ajustarAlt(); };
document.getElementById("btnExportarBkp").onclick = function () {
  if (!window.resolveLocalFileSystemURL || !window.cordova || !cordova.file) { alert("Apenas no app Android."); return; }
  var pacote = { data: new Date().toISOString(), config: {}, cifras: {} };
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); pacote.config[k] = localStorage.getItem(k); } } catch (e) { }
  window.resolveLocalFileSystemURL(cordova.file.externalRootDirectory, function (root) {
    root.getDirectory("CifrasAcustica", { create: true }, function (dirCifras) {
      dirCifras.createReader().readEntries(function (entries) {
        var txts = entries.filter(function (e) { return e.isFile && e.name.toLowerCase().endsWith(".txt"); });
        var pendentes = txts.length;
        function gravarBkp() {
          root.getDirectory("Download", { create: true }, function (dirDown) {
            dirDown.getFile("Backup_AcusticaPro.json", { create: true }, function (fe) {
              fe.createWriter(function (w) {
                w.onwriteend = function () { alert("Backup salvo em Download / Backup_AcusticaPro.json (" + Object.keys(pacote.cifras).length + " cifras)"); };
                w.write(new Blob([JSON.stringify(pacote, null, 2)], { type: "application/json;charset=utf-8" }));
              });
            });
          });
        }
        if (pendentes === 0) { gravarBkp(); return; }
        txts.forEach(function (fe) {
          fe.file(function (file) {
            var r = new FileReader();
            r.onload = function (ev) { pacote.cifras[fe.name] = ev.target.result; pendentes--; if (pendentes === 0) gravarBkp(); };
            r.readAsText(file, "UTF-8");
          });
        });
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
    if (!pacote || !pacote.cifras) { alert("Backup invalido."); return; }
    if (pacote.config) Object.keys(pacote.config).forEach(function (k) { try { localStorage.setItem(k, pacote.config[k]); } catch (e) { } });
    var nomes = Object.keys(pacote.cifras);
    if (!window.resolveLocalFileSystemURL || !window.cordova || !cordova.file || nomes.length === 0) { alert("Restaurado!"); return; }
    window.resolveLocalFileSystemURL(cordova.file.externalRootDirectory, function (root) {
      root.getDirectory("CifrasAcustica", { create: true }, function (dirCifras) {
        var pendentes = nomes.length;
        nomes.forEach(function (nome) {
          dirCifras.getFile(nome, { create: true }, function (fe) {
            fe.createWriter(function (w) {
              w.onwriteend = function () { pendentes--; if (pendentes === 0) { painelBkp.style.display = "none"; alert("Restauracao concluida! (" + nomes.length + " cifras)"); } };
              w.write(new Blob([pacote.cifras[nome]], { type: "text/plain;charset=utf-8" }));
            });
          });
        });
      });
    });
  } catch (err) { alert("Erro no backup: " + err.message); }
}
document.addEventListener("deviceready", function () { if (window.plugins && window.plugins.insomnia) window.plugins.insomnia.keepAwake(); }, false);

document.getElementById("btnHome").onclick = function () {
  pararRolar();
  if (timerBpm) { clearInterval(timerBpm); timerBpm = null; document.getElementById("btnBpm").textContent = "Play"; document.getElementById("ledBpm").classList.remove("batida"); }
  setlistAtiva = null; barraSetAtivo.style.display = "none";
  exp.style.display = "none"; painelSet.style.display = "none";
  var pb = document.getElementById("painelBkp"); if (pb) pb.style.display = "none";
  caixa.style.display = "none"; areaTxt.style.display = "none";
  bPdf.style.display = "none"; bTxt.style.display = "none"; bRol.style.display = "none";
  modo = ""; pdfDoc = null; nomeArq = "";
  document.getElementById("titulo").textContent = "Acustica";
  aviso.style.display = "block";
  aviso.textContent = "Toque em 'Pastas', 'Setlist' ou '➕ Cifra' para comecar.";
};

