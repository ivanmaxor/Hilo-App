import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { APP_NAME, APP_USER_MODEL_ID, IS_PRUEBA } from '../../src/shared/variant';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const leer = (f: string): string => readFileSync(join(ROOT, f), 'utf8');

describe('compilación de prueba', () => {
  it('sin compilar de prueba, la app es la estable', () => {
    expect(IS_PRUEBA).toBe(false);
    expect(APP_NAME).toBe('Hilo');
    expect(APP_USER_MODEL_ID).toBe('com.hilo.app');
  });

  it('no comparte con la estable el appId, el nombre ni el instalador, y no publica', () => {
    const estable = leer('electron-builder.yml');
    const prueba = leer('electron-builder.prueba.yml');
    expect(prueba).toContain('extends: ./electron-builder.yml');
    const appId = (t: string) => /^appId: (.+)$/m.exec(t)![1];
    expect(appId(prueba)).not.toBe(appId(estable));
    expect(prueba).toMatch(/^productName: Hilo Prueba$/m);
    expect(prueba).toMatch(/artifactName: Hilo-Prueba-Setup-/);
    expect(prueba).toMatch(/^publish: null$/m);
    expect(prueba).toMatch(/output: release-prueba/);
  });

  it('el AppUserModelId de la prueba es el appId de su instalador', () => {
    const src = leer('src/shared/variant.ts');
    const appId = /^appId: (.+)$/m.exec(leer('electron-builder.prueba.yml'))![1];
    expect(src).toContain(`'${appId}'`);
  });

  it('solo scripts/dist-prueba.mjs activa la variante, y el instalador no usa nombres fijos', () => {
    expect(leer('scripts/build.mjs')).toContain("process.env.HILO_VARIANT === 'prueba'");
    expect(leer('scripts/dist-prueba.mjs')).toContain("HILO_VARIANT: 'prueba'");
    const nsh = leer('assets/installer.nsh');
    expect(nsh).not.toContain('Hilo.exe');
    expect(nsh).toContain('${APP_EXECUTABLE_FILENAME}');
  });
});
