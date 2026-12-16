// npm run build → después de compilar la plantilla, el ETL de Python le mete los datos de data/salida (sin consultar Oracle)
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const py = ['.venv/Scripts/python.exe', '.venv/bin/python'].map((p) => raiz + p).find(existsSync) || 'python';
const r = spawnSync(py, ['-c', 'from etl.construir import embeber_react; embeber_react()'], {cwd: raiz, stdio: 'inherit'});
process.exit(r.status == null ? 1 : r.status);
