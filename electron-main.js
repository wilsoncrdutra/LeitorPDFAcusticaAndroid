const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

function criarJanela() {
    const win = new BrowserWindow({
        width: 1100,
        height: 760,
        title: "Acustica Pro",
        icon: path.join(__dirname, "res", "icon.png"),
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, "electron-preload.js"),
            contextIsolation: false,
            nodeIntegration: false
        }
    });
    win.loadFile(path.join(__dirname, "www", "index.html"));
}

ipcMain.on("win-paths", (e) => {
    e.returnValue = {
        docs: app.getPath("documents"),
        downloads: app.getPath("downloads"),
        home: app.getPath("home")
    };
});

ipcMain.on("fs-mkdir", (e, dirPath) => {
    try { fs.mkdirSync(dirPath, { recursive: true }); e.returnValue = { ok: true }; }
    catch (err) { e.returnValue = { ok: false, err: err.message }; }
});

ipcMain.on("fs-readdir", (e, dirPath) => {
    try {
        const itens = fs.readdirSync(dirPath, { withFileTypes: true }).map((d) => ({
            name: d.name,
            isDirectory: d.isDirectory(),
            isFile: d.isFile(),
            fullPath: path.join(dirPath, d.name)
        }));
        e.returnValue = { ok: true, itens };
    } catch (err) { e.returnValue = { ok: false, err: err.message }; }
});

ipcMain.on("fs-readfile", (e, filePath) => {
    try {
        const buf = fs.readFileSync(filePath);
        e.returnValue = { ok: true, base64: buf.toString("base64") };
    } catch (err) { e.returnValue = { ok: false, err: err.message }; }
});

ipcMain.on("fs-writefile", (e, { filePath, base64 }) => {
    try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, Buffer.from(base64, "base64"));
        e.returnValue = { ok: true };
    } catch (err) { e.returnValue = { ok: false, err: err.message }; }
});

ipcMain.on("fs-rename", (e, { oldPath, newPath }) => {
    try { fs.renameSync(oldPath, newPath); e.returnValue = { ok: true }; }
    catch (err) { e.returnValue = { ok: false, err: err.message }; }
});

ipcMain.on("fs-unlink", (e, filePath) => {
    try { fs.unlinkSync(filePath); e.returnValue = { ok: true }; }
    catch (err) { e.returnValue = { ok: false, err: err.message }; }
});

ipcMain.on("win-escolher-pasta", (e) => {
    const res = dialog.showOpenDialogSync({ properties: ["openDirectory", "createDirectory"] });
    e.returnValue = (res && res.length > 0) ? res[0] : null;
});


app.whenReady().then(criarJanela);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
