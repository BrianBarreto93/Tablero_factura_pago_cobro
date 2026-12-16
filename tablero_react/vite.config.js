// Compila a UN solo HTML (JS, CSS, fuente y banner adentro) en compilado/. Es la plantilla: etl/construir.py (embeber_react)
// le mete datos.js, comentarios.js y base.js y escribe ../tablero/tablero_Factura.html. compilado/ va a git: el ETL no necesita Node.
import fs from 'node:fs';
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {viteSingleFile} from 'vite-plugin-singlefile';

const SALIDA = new URL('../data/salida/', import.meta.url);
// En desarrollo (npm run dev) sirve los datos reales que dejó el ETL
const servir = (s) => ['datos.js', 'comentarios.js', 'base.js'].forEach((f) => s.middlewares.use('/' + f, (_, res) => {
  res.setHeader('Content-Type', 'text/javascript');
  res.end(fs.readFileSync(new URL(f, SALIDA)));
}));

export default defineConfig({
  plugins: [react(), viteSingleFile(), {name: 'datos', configureServer: servir}],
  base: './',
  publicDir: false,
  server: {port: 8891, host: true},
  build: {
    outDir: 'compilado',
    target: 'es2017',            // Tableau incrusta un Chromium viejo: sin ?. ni ?? en la salida
    assetsInlineLimit: 100000000,
    modulePreload: {polyfill: false},   // un solo módulo: el polyfill (que usa fetch) sobra
    rollupOptions: {input: 'tablero.html'},
  },
});
