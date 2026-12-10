const { ipcRenderer } = require("electron");

const paths = ipcRenderer.sendSync("win-paths");
const sep = paths.docs.indexOf("\\") !== -1 ? "\\" : "/";

function joinPath(base, name) {
    if (!base.endsWith(sep) && !base.endsWith("/")) base += sep;
    return base + name;
}

function toFsPath(u) {
    if (!u) return paths.docs;
    if (u.startsWith("winfs://")) return decodeURIComponent(u.slice(8));
    return u;
}

function toWinUrl(p) {
    return "winfs://" + encodeURIComponent(p);
}

// Simula a API cordova.file para o app.js funcionar nativamente no Windows
window.cordova = {
    file: {
        externalRootDirectory: toWinUrl(paths.docs + sep),
        downloadsDirectory: toWinUrl(paths.downloads + sep)
    }
};

function makeFileEntry(fullPath) {
    const parts = fullPath.split(/[/\\]/);
    const name = parts[parts.length - 1];
    return {
        name: name,
        isFile: true,
        isDirectory: false,
        nativeURL: toWinUrl(fullPath),
        file: function (cb, errCb) {
            const res = ipcRenderer.sendSync("fs-readfile", fullPath);
            if (!res.ok) { if (errCb) errCb(res.err); return; }
            const bin = atob(res.base64);
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            cb(new File([arr], name));
        },
        createWriter: function (cb) {
            cb({
                onwriteend: null,
                write: function (blob) {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const b64 = reader.result.split(",")[1] || "";
                        ipcRenderer.sendSync("fs-writefile", { filePath: fullPath, base64: b64 });
                        if (this.onwriteend) this.onwriteend();
                    };
                    reader.readAsDataURL(blob);
                }
            });
        },
        moveTo: function (dirEntry, newName, cb, errCb) {
            const novoCaminho = joinPath(toFsPath(dirEntry.nativeURL), newName);
            const res = ipcRenderer.sendSync("fs-rename", { oldPath: fullPath, newPath: novoCaminho });
            if (res.ok) cb(makeFileEntry(novoCaminho));
            else if (errCb) errCb(res.err);
        },
        remove: function (cb, errCb) {
            const res = ipcRenderer.sendSync("fs-unlink", fullPath);
            if (res.ok) cb();
            else if (errCb) errCb(res.err);
        }
    };
}

function makeDirEntry(fullPath) {
    const clean = fullPath.replace(/[/\\]+$/, "");
    const parts = clean.split(/[/\\]/);
    const name = parts[parts.length - 1] || clean;
    return {
        name: name,
        isFile: false,
        isDirectory: true,
        nativeURL: toWinUrl(clean + sep),
        createReader: function () {
            return {
                readEntries: function (cb, errCb) {
                    const res = ipcRenderer.sendSync("fs-readdir", clean);
                    if (!res.ok) { if (errCb) errCb(res.err); return; }
                    const entries = res.itens.map((it) => it.isDirectory ? makeDirEntry(it.fullPath) : makeFileEntry(it.fullPath));
                    cb(entries);
                }
            };
        },
        getDirectory: function (subName, opts, cb, errCb) {
            const target = (subName === "Download") ? paths.downloads : joinPath(clean, subName);
            if (opts && opts.create) ipcRenderer.sendSync("fs-mkdir", target);
            cb(makeDirEntry(target));
        },
        getFile: function (fileName, opts, cb) {
            const target = joinPath(clean, fileName);
            cb(makeFileEntry(target));
        }
    };
}

window.resolveLocalFileSystemURL = function (url, cb, errCb) {
    if (url.startsWith("file:///")) { if (errCb) errCb(); return; }
    const fsPath = toFsPath(url);
    if (fsPath.endsWith("CifrasAcustica" + sep) || fsPath.endsWith("CifrasAcustica")) {
        ipcRenderer.sendSync("fs-mkdir", fsPath);
    }
    const check = ipcRenderer.sendSync("fs-readdir", fsPath.replace(/[/\\]+$/, ""));
    if (check.ok) { cb(makeDirEntry(fsPath)); return; }
    const fileCheck = ipcRenderer.sendSync("fs-readfile", fsPath);
    if (fileCheck.ok) { cb(makeFileEntry(fsPath)); return; }
    if (errCb) errCb();
};

window.escolherPastaWindows = function () {
    return ipcRenderer.sendSync("win-escolher-pasta");
};
window.isDesktopWindows = true;
