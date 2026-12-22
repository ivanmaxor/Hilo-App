// Instalador de prueba: node scripts/dist-prueba.mjs
// Sale en release-prueba/Hilo-Prueba-Setup-x.y.z.exe. Convive con el Hilo estable (otro appId y otra carpeta de datos)
// y no se actualiza solo. No publica nada.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env, HILO_VARIANT: 'prueba' };

function run(args) {
  const r = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

run([join(root, 'scripts', 'build.mjs'), '--prod']);
run([join(root, 'node_modules', 'electron-builder', 'cli.js'), '--win', '--x64', '--publish', 'never', '--config', 'electron-builder.prueba.yml']);
