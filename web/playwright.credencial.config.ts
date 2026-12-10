import { defineConfig, devices } from '@playwright/test';

/**
 * Arnés de la demo de la credencial.
 *
 * Corre contra `next dev`, como el resto del arnés. Probé un build de
 * producción para evitar las compilaciones al vuelo y no sirve: en producción
 * el service worker se registra y secuestra las peticiones, y `page.route` no
 * lo alcanza, así que la app cae en su página de «sin conexión». Bloquearlo
 * tampoco bastó. La compilación al vuelo se resuelve calentando las rutas en
 * la primera sección de la demo.
 *
 * El backend está simulado con `page.route` (ver e2e/helpers.ts): la demo no
 * toca Supabase ni el Express real, así que se puede grabar en cualquier parte
 * y siempre cuenta la misma historia.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'credencial.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: true,
    video: 'on',
    viewport: { width: 1280, height: 800 },
    // La cámara de la puerta es la del dispositivo de quien escanea. Aquí se
    // sustituye por un dispositivo falso para que «Activar cámara» muestre
    // visor en lugar de esperar a que una persona conceda el permiso.
    permissions: ['camera'],
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- -H 127.0.0.1',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 300_000,
    env: {
      NEXT_PUBLIC_API_URL: 'http://localhost:3000/api',
      NEXT_PUBLIC_SUPABASE_URL: 'https://stub.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
    },
  },
});
