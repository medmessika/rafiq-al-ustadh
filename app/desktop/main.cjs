const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
function createWindow(){
 const w=new BrowserWindow({width:1440,height:960,minWidth:900,minHeight:650,backgroundColor:'#ffffff',webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
 w.loadFile(path.join(__dirname,'web','index.html'));
 w.webContents.setWindowOpenHandler(({url})=>{shell.openExternal(url);return{action:'deny'}});
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'رفيق الأستاذ',submenu:[{label:'إعادة تحميل',role:'reload'},{type:'separator'},{label:'خروج',role:'quit'}]}]));
}
app.whenReady().then(()=>{createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()})});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
