declare const __HILO_VARIANT__: string;

/**
 * La compilación «de prueba» convive con la estable en el mismo PC: otro nombre, otro appId, otra carpeta de datos y
 * sin actualizaciones. Lo fija `scripts/dist-prueba.mjs` al compilar; sin definirlo (pruebas, `npm start`) es la estable.
 */
export const IS_PRUEBA = typeof __HILO_VARIANT__ !== 'undefined' && __HILO_VARIANT__ === 'prueba';
export const APP_NAME = IS_PRUEBA ? 'Hilo Prueba' : 'Hilo';
export const APP_USER_MODEL_ID = IS_PRUEBA ? 'com.hilo.app.prueba' : 'com.hilo.app';
