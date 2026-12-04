var aviso = document.getElementById("aviso"), exp = document.getElementById("explorador");
var caixa = document.getElementById("caixaCanvas"), areaTxt = document.getElementById("areaTxt");
var leitorTxt = document.getElementById("leitorTxt"), editorTxt = document.getElementById("editorTxt");
var bPdf = document.getElementById("barraPdf"), bTxt = document.getElementById("barraTxt"), bRol = document.getElementById("barraRolar");
var canvas = document.getElementById("folha"), ctx = canvas.getContext("2d"), seletor = document.getElementById("seletor");
var pdfDoc = null, pag = 1, escala = 1.5, angulo = 0, nomeArq = "", modo = "", txtBruto = "", tamTxt = 16, deslocTom = 0;
var timerRolar = null, trocando = false, acum = 0, hist = [];

function ajustarAlt() {
  var h = window.innerHeight || document.documentElement.clientHeight || 600;
  if (document.body.classList.contains("tela-cheia")) { caixa.style.height = h + "px"; areaTxt.style.height = h + "px"; }
  else {
    var o = document.getElementById("topoApp").offsetHeight + bPdf.offsetHeight + bTxt.offsetHeight + bRol.offsetHeight + 16;
    var l = Math.max(200, h - o) + "px"; caixa.style.height = l; areaTxt.style.height = l;
  }
}
window.onresize = ajustarAlt;

if (typeof pdfjsLib !== "undefined") { pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.js"; pdfjsLib.disableWorker = true; }
aviso.textContent = "Toque em 'Pastas' para abrir PDF/TXT ou '➕ Cifra' para criar.";

document.getElementById("btnNoite").onclick = function() {
  document.body.classList.toggle("noite");
  if (modo === "pdf" && pdfDoc) desenhar(pag);
  if (modo === "txt") pintarAcordes();
};
document.getElementById("btnAbrir").onclick = function() { pararRolar(); seletor.click(); };

// Motor de Transposição de Tom (meio em meio tom preservando espaços)
var NOTAS_S = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
var MAPA_N = { "C":0,"B#":0,"C#":1,"Db":1,"D":2,"D#":3,"Eb":3,"E":4,"Fb":4,"F":5,"E#":5,"F#":6,"Gb":6,"G":7,"G#":8,"Ab":8,"A":9,"A#":10,"Bb":10,"B":11,"Cb":11 };

function moverNota(nota, semi) {
  var idx = MAPA_N[nota];
  if (idx === undefined) return nota;
  var novo = (idx + semi) % 12;
  if (novo < 0) novo += 12;
  return NOTAS_S[novo];
}

function transporAcorde(ac, semi) {
  var partes = ac.split("/");
  var res = [];
  for (var i = 0; i < partes.length; i++) {
    var p = partes[i];
    if (!p) continue;
    var nota = p.charAt(0);
    var resto = p.slice(1);
    if (resto.charAt(0) === "#" || resto.charAt(0) === "b") {
      nota += resto.charAt(0);
      resto = resto.slice(1);
    }
    res.push(moverNota(nota, semi) + resto);
  }
  return res.join("/");
}

function transporTexto(semi) {
  deslocTom += semi;
  document.getElementById("infoTom").textContent = (deslocTom > 0 ? "+" + deslocTom : deslocTom);
  var rxToken = /^([A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?[0-9]*(?:\([#b0-9,+]+\))?(?:\/[A-G][#b]?)?)$/;

  txtBruto = txtBruto.split("\n").map(function(linha) {
    if (/^\s*tom\s*:/i.test(linha)) {
      return linha.replace(/([A-G][#b]?m?)/, function(m) { return transporAcorde(m, semi); });
    }
    var tk = linha.trim().split(/\s+/), ac = 0;
    tk.forEach(function(t) { if (rxToken.test(t)) ac++; });
    if (tk.length === 0 || ac < Math.ceil(tk.length * 0.5)) return linha;

    return linha.replace(/(\S+)(\s*)/g, function(_, token, espacos) {
      if (!rxToken.test(token)) return token + espacos;
      var novoAc = transporAcorde(token, semi);
      var diff = novoAc.length - token.length;
      if (diff > 0 && espacos.length > 1) {
        espacos = espacos.slice(0, Math.max(1, espacos.length - diff));
      } else if (diff < 0 && espacos.length > 0) {
        espacos += Array(Math.abs(diff) + 1).join(" ");
      }
      return novoAc + espacos;
    });
  }).join("\n");

  pintarAcordes();
}

document.getElementById("tomMais").onclick = function() { if (modo === "txt") transporTexto(1); };
document.getElementById("tomMenos").onclick = function() { if (modo === "txt") transporTexto(-1); };

function pintarAcordes() {
  var cor = document.getElementById("corAcorde").value;
  var rx = /\b([A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?[0-9]*(?:\([#b0-9,+]+\))?(?:\/[A-G][#b]?)?)\b/g;
  leitorTxt.innerHTML = txtBruto.split("\n").map(function(l) {
    var esc = l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    var tk = l.trim().split(/\s+/), ac = 0;
    tk.forEach(function(t) { if (/^[A-G][#b]?(m|maj|min|dim|aug|sus|add)?[0-9]*(\([#b0-9,+]+\))?(\/[A-G][#b]?)?$/.test(t)) ac++; });
    return (tk.length > 0 && ac >= Math.ceil(tk.length * 0.5)) ? esc.replace(rx, "<b style='color:" + cor + ";'>$1</b>") : esc;
  }).join("\n");
}
document.getElementById("corAcorde").onchange = function() { try { localStorage.setItem("cor_c", this.value); } catch (e) {} pintarAcordes(); };
try { if (localStorage.getItem("cor_c")) document.getElementById("corAcorde").value = localStorage.getItem("cor_c"); } catch (e) {}

document.getElementById("btnNovoTxt").onclick = function() {
  pararRolar(); modo = "txt"; deslocTom = 0; document.getElementById("infoTom").textContent = "0";
  exp.style.display = "none"; aviso.style.display = "none";
  caixa.style.display = "none"; bPdf.style.display = "none"; bRol.style.display = "none";
  bTxt.style.display = "block"; areaTxt.style.display = "block";
  document.getElementById("nomeTxt").value = ""; document.getElementById("titulo").textContent = "Nova Cifra";
  editorTxt.value = "Tom: G\n\nG                D\nDigite sua letra aqui\nEm               C\nAlinhando os acordes com espacos";
  leitorTxt.style.display = "none"; editorTxt.style.display = "block";
  document.getElementById("btnEditarTxt").style.display = "none"; document.getElementById("btnSalvarTxt").style.display = "inline-block";
  ajustarAlt();
};

document.getElementById("btnEditarTxt").onclick = function() {
  pararRolar(); editorTxt.value = txtBruto; leitorTxt.style.display = "none"; editorTxt.style.display = "block"; bRol.style.display = "none";
  document.getElementById("btnEditarTxt").style.display = "none"; document.getElementById("btnSalvarTxt").style.display = "inline-block"; ajustarAlt();
};

document.getElementById("btnSalvarTxt").onclick = function() {
  var nome = document.getElementById("nomeTxt").value.trim();
  if (!nome) { alert("Digite o nome da musica."); return; }
  if (!nome.toLowerCase().endsWith(".txt")) nome += ".txt";
  document.getElementById("nomeTxt").value = nome; document.getElementById("titulo").textContent = nome;
  txtBruto = editorTxt.value; pintarAcordes();
  editorTxt.style.display = "none"; leitorTxt.style.display = "block"; bRol.style.display = "block";
  document.getElementById("btnEditarTxt").style.display = "inline-block"; document.getElementById("btnSalvarTxt").style.display = "none"; ajustarAlt();

  if (window.resolveLocalFileSystemURL && window.cordova && cordova.file) {
    window.resolveLocalFileSystemURL(cordova.file.externalRootDirectory, function(root) {
      root.getDirectory("CifrasAcustica", { create: true }, function(dir) {
        dir.getFile(nome, { create: true }, function(fe) {
          fe.createWriter(function(w) {
            w.onwriteend = function() { alert("Salvo em CifrasAcustica/" + nome); };
            w.write(new Blob([txtBruto], { type: "text/plain;charset=utf-8" }));
          });
        });
      });
    });
  }
};

document.getElementById("txtMaior").onclick = function() { if (tamTxt < 30) { tamTxt += 2; leitorTxt.style.fontSize = tamTxt + "px"; editorTxt.style.fontSize = tamTxt + "px"; document.getElementById("infoFonte").textContent = tamTxt + "px"; } };
document.getElementById("txtMenor").onclick = function() { if (tamTxt > 10) { tamTxt -= 2; leitorTxt.style.fontSize = tamTxt + "px"; editorTxt.style.fontSize = tamTxt + "px"; document.getElementById("infoFonte").textContent = tamTxt + "px"; } };

document.getElementById("btnLocais").onclick = function() {
  pararRolar();
  if (!window.resolveLocalFileSystemURL) { aviso.style.display = "block"; aviso.textContent = "Apenas no app Android."; return; }
  var u = null; try { u = localStorage.getItem("ultima_pasta_pdf"); } catch (e) {}
  if (u) { hist = []; navPasta(u); } else { verUnidades(); }
};

function verUnidades() {
  hist = []; exp.style.display = "block";
  exp.innerHTML = "<div class='cab-exp'><strong>Unidades:</strong><button type='button' class='azul' id='bFecU'>X</button></div><div id='lUnid'></div>";
  document.getElementById("bFecU").onclick = function() { exp.style.display = "none"; };
  addUnid("🎸 Minhas Cifras (CifrasAcustica)", cordova.file.externalRootDirectory + "CifrasAcustica/");
  addUnid("📱 Memoria Interna", cordova.file.externalRootDirectory);
  ["file:///storage/extSdCard/", "file:///storage/sdcard1/", "file:///mnt/extSdCard/"].forEach(function(u) { addUnid("💾 Cartao SD", u); });
  ["file:///storage/", "file:///mnt/"].forEach(function(r) {
    window.resolveLocalFileSystemURL(r, function(d) {
      d.createReader().readEntries(function(es) {
        es.forEach(function(e) { if (e.isDirectory && ["emulated","self","asec","obb","secure"].indexOf(e.name.toLowerCase()) === -1) addUnid("💾 SD (" + e.name + ")", e.nativeURL); });
      });
    }, function() {});
  });
}

function addUnid(rot, url) {
  window.resolveLocalFileSystemURL(url, function(dir) {
    dir.createReader().readEntries(function(es) {
      var l = document.getElementById("lUnid"); if (!l || l.innerHTML.indexOf(dir.nativeURL) !== -1) return;
      var d = document.createElement("div"); d.className = "item pasta";
      d.innerHTML = rot + " (" + es.length + ")<span class='url-txt'>" + decodeURIComponent(dir.nativeURL.replace("file://", "")) + "</span>";
      d.onclick = function() { hist = []; navPasta(dir.nativeURL); }; l.appendChild(d);
    }, function() {});
  }, function() {});
}

function navPasta(url) {
  exp.style.display = "block"; exp.innerHTML = "<p>Abrindo...</p>";
  window.resolveLocalFileSystemURL(url, function(dir) {
dir.createReader().readEntries(function(es) {
try { localStorage.setItem("ultima_pasta_pdf", url); } catch (e) {}
var ps = [], fs = [];
es.forEach(function(e) {
if (e.name.charAt(0) === ".") return;
var low = e.name.toLowerCase();
if (e.isDirectory) ps.push(e);
else if (e.isFile && (low.endsWith(".pdf") || low.endsWith(".txt"))) fs.push(e);
});
ps.sort(function(a, b) { return a.name.localeCompare(b.name); });
fs.sort(function(a, b) { return a.name.localeCompare(b.name); });
exp.innerHTML = "";
var cab = document.createElement("div"); cab.className = "cab-exp";
var b1 = document.createElement("button"); b1.type = "button"; b1.className = "azul"; b1.textContent = "🏠 Unidades"; b1.onclick = verUnidades;
var b2 = document.createElement("button"); b2.type = "button"; b2.className = "azul"; b2.textContent = "⬅ Voltar";
b2.onclick = function() { if (hist.length > 0) navPasta(hist.pop()); else verUnidades(); };
var b3 = document.createElement("button"); b3.type = "button"; b3.className = "azul"; b3.textContent = "X"; b3.onclick = function() { exp.style.display = "none"; };
var inf = document.createElement("div"); inf.className = "url-txt"; inf.textContent = decodeURIComponent(url.replace("file://", ""));
cab.appendChild(b1); cab.appendChild(b2); cab.appendChild(b3); cab.appendChild(inf); exp.appendChild(cab);
if (ps.length === 0 && fs.length === 0) { var v = document.createElement("p"); v.textContent = "Pasta vazia."; exp.appendChild(v); return; }
ps.forEach(function(s) { var d = document.createElement("div"); d.className = "item pasta"; d.textContent = "📁 " + s.name; d.onclick = function() { hist.push(url); navPasta(s.nativeURL); }; exp.appendChild(d); });
fs.forEach(function(f) { var d = document.createElement("div"); d.className = "item"; d.textContent = (f.name.toLowerCase().endsWith(".txt") ? "📝 " : "📄 ") + f.name; d.onclick = function() { exp.style.display = "none"; abrirFE(f); }; exp.appendChild(d); });
}, verUnidades);
}, verUnidades);
}
function abrirFE(fe) {
aviso.style.display = "block"; aviso.textContent = "Abrindo " + fe.name + "...";
nomeArq = fe.name; document.getElementById("titulo").textContent = nomeArq;
fe.file(function(file) {
var r = new FileReader();
if (nomeArq.toLowerCase().endsWith(".txt")) { r.onload = function(e) { abrirTxt(nomeArq, e.target.result); }; r.readAsText(file, "UTF-8"); }
else { r.onload = function(e) { abrirPdf(new Uint8Array(e.target.result)); }; r.readAsArrayBuffer(file); }
});
}
seletor.onchange = function() {
var arq = seletor.files.item(0); if (!arq) return;
exp.style.display = "none"; aviso.style.display = "block"; nomeArq = arq.name; document.getElementById("titulo").textContent = nomeArq;
var r = new FileReader();
if (nomeArq.toLowerCase().endsWith(".txt")) { r.onload = function(e) { abrirTxt(nomeArq, e.target.result); }; r.readAsText(arq, "UTF-8"); }
else { r.onload = function(e) { abrirPdf(new Uint8Array(e.target.result)); }; r.readAsArrayBuffer(arq); }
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
pdfjsLib.getDocument(dados).promise.then(function(pdf) {
modo = "pdf"; pdfDoc = pdf; angulo = 0;
var s = localStorage.getItem("p_" + nomeArq); pag = (s && parseInt(s, 10) <= pdf.numPages) ? parseInt(s, 10) : 1;
aviso.style.display = "none"; areaTxt.style.display = "none"; bTxt.style.display = "none";
bPdf.style.display = "block"; bRol.style.display = "block"; caixa.style.display = "block"; ajustarAlt();
pdfDoc.getPage(pag).then(function(p) {
var w = (window.innerWidth || document.documentElement.clientWidth || 600) - 16;
escala = Math.max(1.4, w / p.getViewport({ scale: 1.0, rotation: angulo }).width); desenhar(pag);
});
}).catch(function(err) { aviso.textContent = "Erro PDF: " + err.message; });
}
function desenhar(n, cb) {
if (!pdfDoc) return;
pdfDoc.getPage(n).then(function(p) {
var vp = p.getViewport({ scale: escala, rotation: angulo }); canvas.height = vp.height; canvas.width = vp.width;
ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
p.render({ canvasContext: ctx, viewport: vp }).promise.then(function() {
if (document.body.classList.contains("noite")) {
try { var im = ctx.getImageData(0, 0, canvas.width, canvas.height), d = im.data; for (var i = 0; i < d.length; i += 4) { d[i] = 240 - d[i]; d[i+1] = 240 - d[i+1]; d[i+2] = 240 - d[i+2]; } ctx.putImageData(im, 0, 0); } catch (e) {}
}
document.getElementById("pagInfo").textContent = n + " / " + pdfDoc.numPages;
document.getElementById("zInfo").textContent = Math.round(escala * 100) + "%";
try { localStorage.setItem("p_" + nomeArq, n); } catch (e) {}
ajustarAlt(); if (cb) cb();
});
});
}
document.getElementById("btnRolar").onclick = function() {
if (!modo) return;
var vel = parseInt(document.getElementById("velRolar").value, 10) || 2;
if (vel < 1) vel = 1; if (vel > 10) vel = 10;
if (modo === "pdf" && pdfDoc && escala < 1.5) { escala = 1.5; desenhar(pag); }
document.body.classList.add("tela-cheia"); ajustarAlt(); acum = 0;
if (timerRolar) clearInterval(timerRolar);
var passo = vel * 0.4;
timerRolar = setInterval(function() {
if (trocando) return;
var alvo = (modo === "txt") ? areaTxt : caixa;
var max = alvo.scrollHeight - alvo.clientHeight;
if (max > 2 && alvo.scrollTop < max - 1) {
acum += passo;
if (acum >= 1) { var px = Math.floor(acum); alvo.scrollTop += px; acum -= px; }
} else if (modo === "pdf" && max > 2 && alvo.scrollTop >= max - 1 && pag < pdfDoc.numPages) {
trocando = true; pag++; desenhar(pag, function() { caixa.scrollTop = 0; acum = 0; trocando = false; });
}
}, 50);
};
function pararRolar() { if (timerRolar) { clearInterval(timerRolar); timerRolar = null; } document.body.classList.remove("tela-cheia"); ajustarAlt(); }
var ultT = 0;
function chkDbl() { var a = new Date().getTime(); if (a - ultT < 350 && document.body.classList.contains("tela-cheia")) pararRolar(); ultT = a; }
caixa.ondblclick = function() { if (document.body.classList.contains("tela-cheia")) pararRolar(); };
areaTxt.ondblclick = function() { if (document.body.classList.contains("tela-cheia")) pararRolar(); };
caixa.addEventListener("touchend", chkDbl, false);
areaTxt.addEventListener("touchend", chkDbl, false);
document.getElementById("ajustar").onclick = function() { if (pdfDoc) pdfDoc.getPage(pag).then(function(p) { escala = (caixa.clientWidth - 12) / p.getViewport({ scale: 1.0, rotation: angulo }).width; desenhar(pag); }); };
document.getElementById("girar").onclick = function() { if (pdfDoc) { angulo = (angulo + 90) % 360; desenhar(pag); } };
document.getElementById("ant").onclick = function() { if (pdfDoc && pag > 1) { pag--; desenhar(pag); caixa.scrollTop = 0; } };
document.getElementById("prox").onclick = function() { if (pdfDoc && pag < pdfDoc.numPages) { pag++; desenhar(pag); caixa.scrollTop = 0; } };
document.getElementById("ir").onclick = function() { var v = parseInt(document.getElementById("numPag").value, 10); if (pdfDoc && v >= 1 && v <= pdfDoc.numPages) { pag = v; desenhar(pag); caixa.scrollTop = 0; } };
document.getElementById("zMais").onclick = function() { if (pdfDoc && escala < 3.5) { escala += 0.25; desenhar(pag); } };
document.getElementById("zMenos").onclick = function() { if (pdfDoc && escala > 0.4) { escala -= 0.25; desenhar(pag); } };

// Backup & Restauração (.json)
var painelBkp = document.getElementById("painelBkp");
var seletorBkp = document.getElementById("seletorBkp");

document.getElementById("btnBkpMenu").onclick = function() {
  pararRolar();
  exp.style.display = "none";
  painelBkp.style.display = (painelBkp.style.display === "block") ? "none" : "block";
  ajustarAlt();
};
document.getElementById("btnFecharBkp").onclick = function() {
  painelBkp.style.display = "none";
  ajustarAlt();
};

document.getElementById("btnExportarBkp").onclick = function() {
  if (!window.resolveLocalFileSystemURL || !window.cordova || !cordova.file) {
    alert("Disponivel apenas no app Android.");
    return;
  }
  var pacote = { data: new Date().toISOString(), config: {}, cifras: {} };
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      pacote.config[k] = localStorage.getItem(k);
    }
  } catch (e) {}

  window.resolveLocalFileSystemURL(cordova.file.externalRootDirectory, function(root) {
    root.getDirectory("CifrasAcustica", { create: true }, function(dirCifras) {
      dirCifras.createReader().readEntries(function(entries) {
        var txts = entries.filter(function(e) { return e.isFile && e.name.toLowerCase().endsWith(".txt"); });
        var pendentes = txts.length;

        function gravarArquivoBackup() {
          root.getDirectory("Download", { create: true }, function(dirDown) {
            dirDown.getFile("Backup_AcusticaPro.json", { create: true }, function(fe) {
              fe.createWriter(function(w) {
                w.onwriteend = function() {
                  alert("Backup salvo com sucesso!\nPasta: Download / Backup_AcusticaPro.json\nTotal de cifras: " + Object.keys(pacote.cifras).length);
                };
                w.write(new Blob([JSON.stringify(pacote, null, 2)], { type: "application/json;charset=utf-8" }));
              });
            });
          });
        }

        if (pendentes === 0) { gravarArquivoBackup(); return; }

        txts.forEach(function(fe) {
          fe.file(function(file) {
            var r = new FileReader();
            r.onload = function(ev) {
              pacote.cifras[fe.name] = ev.target.result;
              pendentes--;
              if (pendentes === 0) gravarArquivoBackup();
            };
            r.readAsText(file, "UTF-8");
          });
        });
      });
    });
  });
};

document.getElementById("btnImportarBkp").onclick = function() { seletorBkp.click(); };

seletorBkp.onchange = function() {
  var arq = seletorBkp.files.item(0);
  if (!arq) return;
  var r = new FileReader();
  r.onload = function(e) { restaurarDeJson(e.target.result); };
  r.readAsText(arq, "UTF-8");
};

function restaurarDeJson(conteudoJson) {
  try {
    var pacote = JSON.parse(conteudoJson);
    if (!pacote || !pacote.cifras) { alert("Arquivo de backup invalido."); return; }

    if (pacote.config) {
      Object.keys(pacote.config).forEach(function(k) {
        try { localStorage.setItem(k, pacote.config[k]); } catch (e) {}
      });
    }

    var nomes = Object.keys(pacote.cifras);
    if (!window.resolveLocalFileSystemURL || !window.cordova || !cordova.file || nomes.length === 0) {
      alert("Configuracoes restauradas! (" + nomes.length + " cifras no backup)");
      return;
    }

    window.resolveLocalFileSystemURL(cordova.file.externalRootDirectory, function(root) {
      root.getDirectory("CifrasAcustica", { create: true }, function(dirCifras) {
        var pendentes = nomes.length;
        nomes.forEach(function(nome) {
          dirCifras.getFile(nome, { create: true }, function(fe) {
            fe.createWriter(function(w) {
              w.onwriteend = function() {
                pendentes--;
                if (pendentes === 0) {
                  painelBkp.style.display = "none";
                  alert("Restauracao concluida! " + nomes.length + " cifras salvas em CifrasAcustica.");
                }
              };
              w.write(new Blob([pacote.cifras[nome]], { type: "text/plain;charset=utf-8" }));
            });
          });
        });
      });
    });
  } catch (err) {
    alert("Erro ao ler arquivo de backup: " + err.message);
  }
}

document.addEventListener("deviceready", function() { if (window.plugins && window.plugins.insomnia) window.plugins.insomnia.keepAwake(); }, false);
