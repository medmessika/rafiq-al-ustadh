const { app, BrowserWindow, Menu, shell } = require('electron');

const APP_URL = process.env.RAFIQ_APP_URL || 'https://teacherapp-mjf7mr8t.manus.space';

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 960,
    minHeight: 700,
    backgroundColor: '#f7f4ec',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.loadURL(APP_URL);

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'رفيق الأستاذ',
      submenu: [
        { label: 'إعادة تحميل', role: 'reload' },
        { type: 'separator' },
        { label: 'خروج', role: 'quit' },
      ],
    },
    {
      label: 'مساعدة',
      submenu: [
        { label: 'فتح النسخة الويب', click: () => shell.openExternal(APP_URL) },
        { label: 'أدوات المطور', role: 'toggleDevTools' },
      ],
    },
  ]));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
