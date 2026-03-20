import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeEmotion } from './emotionService';
import { listDiaryEntries, saveDiaryEntry } from './storage';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
function createWindow() {
    const preloadPath = path.join(__dirname, 'preload.js');
    const win = new BrowserWindow({
        width: 1150,
        height: 800,
        webPreferences: {
            preload: preloadPath,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    });
    const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173';
    const urlToLoad = process.env.NODE_ENV === 'development' ? `${devUrl}/index.html` : `${devUrl}/index.html`;
    if (process.env.NODE_ENV === 'development') {
        win.loadURL(urlToLoad).catch((err) => {
            console.error('Failed to load dev URL:', err);
        });
    }
    else {
        // Still load dev URL by default (simplifies local dev). You can switch to dist load later.
        win.loadURL(urlToLoad).catch((err) => {
            console.error('Failed to load fallback URL:', err);
        });
    }
    return win;
}
async function registerIpc() {
    ipcMain.handle('emotion:analyze', async (_event, text) => {
        if (typeof text !== 'string')
            throw new Error('Text must be a string.');
        if (text.trim().length < 2)
            throw new Error('Write at least a couple of characters.');
        const analysis = await analyzeEmotion(text);
        return analysis;
    });
    ipcMain.handle('diary:listEntries', async () => {
        return await listDiaryEntries();
    });
    ipcMain.handle('diary:saveEntry', async (_event, payload) => {
        if (!payload || typeof payload.text !== 'string')
            throw new Error('Invalid payload.');
        if (!payload.emotion || !payload.emotion.dominantEmotion)
            throw new Error('Emotion missing.');
        if (typeof payload.artPngDataUrl !== 'string')
            throw new Error('Art image missing.');
        const summary = await saveDiaryEntry({
            text: payload.text,
            dominantEmotion: payload.emotion.dominantEmotion,
            emotionScores: payload.emotion.scores,
            artPngDataUrl: payload.artPngDataUrl,
        });
        return summary;
    });
}
app.whenReady().then(async () => {
    try {
        await registerIpc();
    }
    catch (err) {
        console.error(err);
        dialog.showErrorBox('IPC error', err?.message ?? String(err));
    }
    createWindow();
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin')
        app.quit();
});
//# sourceMappingURL=main.js.map