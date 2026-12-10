/* Grimoire de Vitrail — enveloppe de bureau pour Steam (audit 10.2).
 * SQUELETTE NON TESTÉ : à essayer sur une machine avec Steam ouvert et un numéro d'application.
 * - Le jeu est la copie préparée dans app/ par « npm run game » (ou « npm run game:demo »).
 * - Steam (steamworks.js) : succès, nuage Steam, surcouche. Sans Steam, le jeu tourne quand même.
 * - Le numéro d'application vient de steam_appid.txt (développement) ou de STEAM_APP_ID. */
'use strict';
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');

// dossier fixe, quel que soit le nom du paquet : c'est lui que le nuage automatique de Steam surveille
// (Windows : %APPDATA%/Grimoire de Vitrail ; macOS : ~/Library/Application Support/Grimoire de Vitrail ;
// Linux : ~/.config/Grimoire de Vitrail)
app.setPath('userData', path.join(app.getPath('appData'), 'Grimoire de Vitrail'));

let steam = null;
function initSteam() {
  try {
    const appIdFile = path.join(__dirname, 'steam_appid.txt');
    const appId = Number(process.env.STEAM_APP_ID || (fs.existsSync(appIdFile) ? fs.readFileSync(appIdFile, 'utf8').trim() : 0));
    if (!appId) return null;
    const steamworks = require('steamworks.js');
    const client = steamworks.init(appId);
    steamworks.electronEnableSteamOverlay();
    return client;
  } catch (e) {
    console.warn('Steam indisponible :', e.message);
    return null;
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0b0710',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  // les liens externes s'ouvrent dans le navigateur (ou la surcouche Steam pour steam://)
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https|steam):/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ---- pont avec le jeu (preload.js expose window.GrimoireNative)
// succès : le même identifiant que dans le jeu (js/meta.js), à déclarer tel quel dans Steamworks
ipcMain.on('achievement', (e, id) => {
  if (steam && /^[\w-]{1,64}$/.test(String(id))) {
    try {
      steam.achievement.activate(String(id));
    } catch (err) {
      console.warn('Succès refusé :', id, err.message);
    }
  }
});
ipcMain.on('open-url', (e, url) => {
  if (/^(https|steam):/.test(String(url))) shell.openExternal(String(url));
});
// sauvegardes : un fichier par clé dans le dossier de l'utilisateur (à synchroniser par le nuage
// automatique de Steam, réglé dans Steamworks sur ce dossier), noms limités pour la sécurité
const saveDir = () => path.join(app.getPath('userData'), 'saves');
const safeName = (name) => (/^[\w.-]{1,80}$/.test(String(name)) ? String(name) : null);
ipcMain.handle('save-file', (e, name, text) => {
  const n = safeName(name);
  if (!n || typeof text !== 'string' || text.length > 5e6) return false;
  fs.mkdirSync(saveDir(), { recursive: true });
  // écriture en deux temps : un fichier coupé net par une fermeture brutale ne remplace jamais le bon
  const f = path.join(saveDir(), n + '.json');
  fs.writeFileSync(f + '.tmp', text);
  fs.renameSync(f + '.tmp', f);
  return true;
});
ipcMain.handle('load-file', (e, name) => {
  const n = safeName(name);
  const f = n && path.join(saveDir(), n + '.json');
  return f && fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
});

app.whenReady().then(() => {
  steam = initSteam();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
