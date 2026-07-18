// Copia el bundle compilado (dist/main.js) a la carpeta que sincroniza el
// cliente de Screeps con el servidor oficial. Se ejecuta tras "rollup -c"
// mediante el script npm "deploy".

const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, 'dist', 'main.js');
const dest = 'C:/Users/adrii/AppData/Local/Screeps/scripts/screeps.com/default/main.js';

if (!fs.existsSync(src)) {
    console.error('ERROR: no existe ' + src + ' — compila primero (rollup -c).');
    process.exit(1);
}

fs.copyFileSync(src, dest);
const kb = (fs.statSync(dest).size / 1024).toFixed(0);
console.log('Desplegado: dist/main.js -> ' + dest + ' (' + kb + ' KB)');
