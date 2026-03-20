import { contextBridge, ipcRenderer } from 'electron';
const api = {
    analyzeEmotion: async (text) => {
        return await ipcRenderer.invoke('emotion:analyze', text);
    },
    listEntries: async () => {
        return await ipcRenderer.invoke('diary:listEntries');
    },
    saveEntry: async (payload) => {
        return await ipcRenderer.invoke('diary:saveEntry', payload);
    },
};
contextBridge.exposeInMainWorld('electronAPI', api);
//# sourceMappingURL=preload.js.map