import { test, expect, type Page } from '@playwright/test';
import { loginAs } from './helpers';

/**
 * DEMO — Credencial del alumno con QR.
 *
 * Cada test es una sección del recorrido y Playwright graba video de cada uno;
 * `e2e/make-video.sh credencial` los concatena en un solo MP4.
 *
 * Las cifras no son inventadas: son las de la academia Gallos San Rafael
 * Serratos tal como está hoy en producción — 284 alumnos activos y ninguno con
 * número todavía, porque la migración es aditiva y deja el número en NULL.
 *
 * Secciones:
 *   1. Admin — Credenciales: la previa antes de emitir
 *   2. Admin — La corrida, y por qué se puede repetir
 *   3. Puerta — Sesión, cámara, y los dos veredictos
 *   4. Alumno — Su credencial al iniciar sesión
 */

// Serial porque la sección 2 depende de que la 1 ya haya dejado el estado de
// la generación sin emitir. El tiempo es generoso a propósito: `next dev`
// compila cada ruta la primera vez que alguien la pide, y la demo visita tres
// rutas nuevas.
test.describe.configure({ mode: 'serial', timeout: 90_000 });

/** Pausa para que el video se pueda ver sin pausarlo. */
const respira = (page: Page, ms = 1200) => page.waitForTimeout(ms);

const CATEGORIAS = [
  { id: 'cat-1', name: 'Sub-10', year: 2016 },
  { id: 'cat-2', name: 'Sub-13', year: 2013 },
];

const VENUES = [{ id: 'venue-1', name: 'Cancha Serratos' }];

const TRAININGS = [
  {
    id: 'tr-1',
    event_id: 'ev-1',
    category_id: 'cat-1',
    date: new Date().toISOString().slice(0, 10),
    start_time: '17:00:00',
    type: 'entrenamiento',
    completed: false,
    category: CATEGORIAS[0],
  },
];

/**
 * Estado de la generación, servido por nuestra propia ruta: la previa cambia
 * después de emitir, y eso es justo lo que la demo tiene que mostrar.
 */
function mockCredenciales(page: Page) {
  const estado = { emitidas: false };

  return page.route('http://localhost:3000/api/credentials/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (path === '/credentials/preview') {
      return json(
        estado.emitidas
          ? { considerados: 284, ya_tenian: 284, emitidos: 0, desde: null, hasta: null }
          : { considerados: 284, ya_tenian: 0, emitidos: 284, desde: '0001', hasta: '0284' },
      );
    }

    if (path === '/credentials/generate' && req.method() === 'POST') {
      estado.emitidas = true;
      return json({ considerados: 284, ya_tenian: 0, emitidos: 284, desde: '0001', hasta: '0284' });
    }

    if (path === '/credentials/scan' && req.method() === 'POST') {
      const cuerpo = req.postDataJSON() as { student_number?: string; token?: string };
      // 0042 es de la categoría que entrena; 0199 es de otra.
      if (cuerpo.student_number === '0199') {
        return json({
          verdict: 'rechazado',
          reason: 'Renata Vega es de Sub-13 y este entrenamiento es de Sub-10.',
          student: {
            id: 'al-2',
            full_name: 'Renata Vega',
            student_number: '0199',
            category_name: 'Sub-13',
            avatar_url: null,
          },
          attendance_marked: false,
        });
      }
      return json({
        verdict: 'admitido',
        reason: null,
        student: {
          id: 'al-1',
          full_name: 'Mateo Serrato',
          student_number: '0042',
          category_name: 'Sub-10',
          avatar_url: null,
        },
        attendance_marked: true,
      });
    }

    if (path === '/credentials/me') {
      return json({
        student_id: 'al-1',
        full_name: 'Mateo Serrato',
        student_number: '0042',
        credential_token: 'QhT3nZr8Kp2LxVbNm4Ws9A',
        username: 'mateo.serrato042',
        category_name: 'Sub-10',
        avatar_url: null,
        issued_at: new Date().toISOString(),
        revoked_at: null,
      });
    }

    return json({});
  });
}

/**
 * `next dev` compila cada ruta la primera vez que alguien la pide, y esa espera
 * se cuela en el video como una pantalla en blanco de varios segundos —y antes
 * hacía caer el login por tiempo de espera. Pedirlas una vez aquí las deja
 * compiladas para las secciones que sí se graban. Sin sesión, cada una redirige
 * al login, pero Next ya las compiló.
 */
test('0. calentar las rutas (no es parte de la demo)', async ({ page }) => {
  for (const ruta of ['/login', '/admin/credentials', '/scanner', '/my-credential']) {
    await page.goto(ruta, { waitUntil: 'domcontentloaded' });
  }
});

test('1. Admin — la previa antes de emitir 284 credenciales', async ({ page }) => {
  await loginAs(page, {
    profile: { role: 'admin', full_name: 'Administración' },
    api: { categories: CATEGORIAS },
  });
  await mockCredenciales(page);
  await page.goto('/admin/credentials');

  await expect(page.getByRole('heading', { name: 'Credenciales' })).toBeVisible();
  // Lo que el admin tiene que ver antes de apretar: cuántos reciben número.
  await expect(page.getByText('284', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('0001–0284')).toBeVisible();
  await expect(page.getByText('Correr esto dos veces no duplica nada:')).toBeVisible();
  await respira(page, 2000);
});

test('2. Admin — la corrida, y por qué se puede repetir', async ({ page }) => {
  await loginAs(page, {
    profile: { role: 'admin', full_name: 'Administración' },
    api: { categories: CATEGORIAS },
  });
  await mockCredenciales(page);
  await page.goto('/admin/credentials');

  await page.getByRole('button', { name: /Generar 284 credenciales/ }).click();
  // La confirmación dice el número y el rango: no es un "¿estás seguro?".
  await expect(page.getByText(/Se van a emitir/)).toBeVisible();
  await respira(page);
  await page.getByRole('button', { name: 'Emitir 284' }).click();

  await expect(page.getByText('Credenciales generadas').first()).toBeVisible();
  await respira(page);

  // Y al volver, la previa ya dice que no hay nada que emitir.
  await page.reload();
  await expect(page.getByText('ya tienen credencial', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nada que emitir' })).toBeDisabled();
  await respira(page, 2000);
});

test('3. Puerta — sesión, cámara y los dos veredictos', async ({ page }) => {
  await loginAs(page, {
    profile: { role: 'admin', full_name: 'Administración' },
    api: { categories: CATEGORIAS, trainings: TRAININGS, venues: VENUES },
  });
  await mockCredenciales(page);
  await page.goto('/scanner');

  await expect(page.getByRole('heading', { name: 'Escanear en la puerta' })).toBeVisible();

  // Sin sesión elegida la cámara no se enciende: un escaneo sin sesión no es
  // asistencia de nada.
  await expect(page.getByText('La cámara se enciende cuando ya hay una sesión elegida.')).toBeVisible();
  await respira(page);

  await page.getByTestId('select-sesion').click();
  await page.getByRole('option', { name: /Sub-10/ }).click();
  await respira(page);

  // La cámara es la de quien está en la puerta.
  await page.getByTestId('activar-camara').click();
  await expect(page.getByTestId('visor-camara')).toBeVisible();
  await respira(page, 1800);

  // La cámara del navegador de pruebas no lleva un QR delante, así que se usa
  // la vía que existe justamente para cuando la cámara no sirve.
  await page.getByRole('button', { name: 'Teclear el número' }).click();
  await page.getByTestId('input-numero').fill('0042');
  await page.getByTestId('confirmar-numero').click();

  const admitido = page.getByTestId('veredicto-admitido');
  await expect(admitido).toBeVisible();
  // Acotado a la tarjeta: el nombre vuelve a salir abajo, en la bitácora.
  await expect(admitido.getByText('Mateo Serrato')).toBeVisible();
  await expect(admitido.getByText(/asistencia registrada/)).toBeVisible();
  await respira(page, 2000);

  await page.getByTestId('siguiente-alumno').click();

  // Un alumno de otra categoría no pasa, y el motivo se dice con nombres.
  await page.getByTestId('teclear-numero').click();
  await page.getByTestId('input-numero').fill('0199');
  await page.getByTestId('confirmar-numero').click();

  const rechazado = page.getByTestId('veredicto-rechazado');
  await expect(rechazado).toBeVisible();
  await expect(
    rechazado.getByText(/es de Sub-13 y este entrenamiento es de Sub-10/),
  ).toBeVisible();
  await respira(page, 2200);

  await page.getByTestId('siguiente-alumno').click();
  // La bitácora de la sesión distingue lo tecleado de lo escaneado.
  await expect(page.getByText('En esta sesión')).toBeVisible();
  await expect(page.getByText('tecleado').first()).toBeVisible();
  await respira(page, 1800);
});

test('4. Alumno — su credencial al iniciar sesión', async ({ page }) => {
  await loginAs(page, {
    // `onboarded_at` o `AuthGate` lo manda a completar su perfil antes de
    // dejarlo ver cualquier pantalla.
    profile: {
      id: 'al-1',
      role: 'alumno',
      full_name: 'Mateo Serrato',
      onboarded_at: '2025-01-01',
    } as any,
    api: { categories: CATEGORIAS },
  });
  await mockCredenciales(page);
  await page.goto('/my-credential');

  await expect(page.getByTestId('credencial-alumno')).toBeVisible();
  await expect(page.getByTestId('numero-alumno')).toHaveText('0042');
  // El QR se dibuja en el navegador desde el token.
  await expect(page.getByTestId('qr-credencial')).toBeVisible();
  // Va el usuario con el que entra, no la contraseña.
  await expect(page.getByTestId('usuario-alumno')).toHaveText('mateo.serrato042');
  await respira(page, 2500);
});
