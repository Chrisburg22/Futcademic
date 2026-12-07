import type { Page, Route } from '@playwright/test';

/**
 * Mocked auth + API harness.
 *
 * The web app authenticates through supabase-js (session persisted in
 * localStorage under `sb-<ref>-auth-token`) and talks to the Express backend via
 * axios. For E2E we:
 *   1. Seed a fake supabase session into localStorage so `getSession()` resolves
 *      offline (NEXT_PUBLIC_SUPABASE_URL=https://stub.supabase.co → ref "stub").
 *   2. Intercept `**\/rest/v1/**` (the AuthContext profile query) and `**\/auth/v1/**`.
 *   3. Intercept `**\/api/**` (the backend) with per-resource fixtures.
 */

export type Role = 'super_admin' | 'admin' | 'profesor' | 'padre' | 'alumno';

export interface ProfileFixture {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  school_id: string;
  avatar_url?: string | null;
  must_change_password?: boolean;
  school?: { name: string; logo_url: string | null } | null;
  [k: string]: unknown;
}

export interface ApiFixtures {
  notifications?: any[];
  students?: any[];
  categories?: any[];
  /** Respuesta de `GET /categories/:id`; si falta se arma desde `categories`. */
  categoryDetail?: any;
  /** Bloques de `GET /categories/:id/schedule`. El PUT los sustituye en memoria. */
  categorySchedule?: any[];
  teachers?: any[];
  users?: any[];
  payments?: any[];
  /** `GET /payments/summary`; si falta se arma un año en ceros. */
  paymentsSummary?: any;
  /** `GET /payments/account-statement/:id` (vista del padre). */
  accountStatement?: any;
  pendingPayments?: any[];
  venues?: any[];
  events?: any[];
  trainings?: any[];
  /** Marcas de asistencia; se reparten por categoría y por alumno. */
  attendances?: any[];
  achievements?: any;
  permissions?: any;
  dashboards?: Record<string, any>;
  /** pathname after `/api` (e.g. "/students/123/stats") -> body */
  extra?: Record<string, any>;
}

function base64url(input: string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function makeJwt(payload: Record<string, unknown>): string {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64url(JSON.stringify(payload));
  return `${header}.${body}.stub-signature`;
}

function buildSession(profile: ProfileFixture) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 60 * 60 * 24 * 365 * 10; // +10 years, never refreshes mid-test
  const access_token = makeJwt({
    sub: profile.id,
    email: profile.email,
    role: 'authenticated',
    aud: 'authenticated',
    exp,
  });
  return {
    access_token,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    refresh_token: 'stub-refresh-token',
    user: {
      id: profile.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: profile.email,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      identities: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  };
}

export async function mockSupabase(page: Page, profile: ProfileFixture) {
  // AuthContext profile query: GET /rest/v1/users?select=...&id=eq.<uid> (.single())
  await page.route('**/rest/v1/**', async (route: Route) => {
    const url = route.request().url();
    if (url.includes('/users')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(profile),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  // GoTrue: token (sign-in/refresh) returns a session; logout/user benign.
  await page.route('**/auth/v1/**', async (route: Route) => {
    const url = route.request().url();
    const session = buildSession(profile);
    if (url.includes('/logout')) {
      return route.fulfill({ status: 204, body: '' });
    }
    if (url.includes('/user')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(session.user),
      });
    }
    // /token?grant_type=password and refresh -> full session
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(session),
    });
  });
}

export async function mockApi(page: Page, fx: ApiFixtures) {
  const notifications: any[] = JSON.parse(JSON.stringify(fx.notifications ?? []));
  // El horario es stateful: el PUT lo sustituye y el refetch lo ve, que es lo
  // que prueba de verdad el editor de la ficha de la categoría.
  let horario: any[] = JSON.parse(JSON.stringify(fx.categorySchedule ?? []));

  // Scope to the backend origin only — a bare `**/api/**` would also swallow the
  // app's own requests and crash the page.
  await page.route('http://localhost:3000/api/**', async (route: Route) => {
    const req = route.request();
    const method = req.method();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, '');

    const json = (body: unknown, status = 200, headers?: Record<string, string>) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers,
        body: JSON.stringify(body),
      });

    // --- Notifications (stateful so mutations reflect on refetch) ---
    if (path === '/notifications' && method === 'GET') return json(notifications);
    if (path === '/notifications/read-all' && method === 'PATCH') {
      notifications.forEach((n) => (n.is_read = true));
      return json({ message: 'ok' });
    }
    const readMatch = path.match(/^\/notifications\/(.+)\/read$/);
    if (readMatch && method === 'PATCH') {
      const n = notifications.find((x) => x.id === readMatch[1]);
      if (n) n.is_read = true;
      return json({ message: 'ok' });
    }

    // --- Explicit per-pathname overrides ---
    if (fx.extra && path in fx.extra) return json(fx.extra[path]);

    // `PUT /categories/:id/schedule` manda el horario COMPLETO: lo que no
    // viene se quita. El mock responde como el backend, con el recuento de
    // sesiones tocadas.
    const guardarHorario = path.match(/^\/categories\/([^/]+)\/schedule$/);
    if (guardarHorario && method === 'PUT') {
      const enviado = (req.postDataJSON?.() ?? {}) as { schedule?: any[] };
      const bloques = enviado.schedule ?? [];
      horario = bloques.map((b: any, i: number) => ({
        id: b.id || `bloque-nuevo-${i}`,
        day_of_week: b.day_of_week,
        start_time: b.start_time,
        duration_minutes: b.duration_minutes,
        venue_id: b.venue_id ?? null,
        venue: (fx.venues ?? []).find((v: any) => v.id === b.venue_id)?.name ?? null,
      }));
      return json({
        schedule: horario,
        created_sessions: horario.length * 8,
        deleted_sessions: 0,
        kept_sessions: 0,
      });
    }

    // --- GET resource lists ---
    if (method === 'GET') {
      if (path.startsWith('/dashboard/')) {
        const role = path.split('/')[2];
        return json(fx.dashboards?.[role] ?? {});
      }
      if (path === '/students' || path.startsWith('/students?')) return json(fx.students ?? []);
      if (path === '/students/deleted') return json([]);
      // El expediente se consulta en el detalle del alumno. Sin fixture
      // explícita devolvemos un expediente vacío para que la sección pinte
      // "incompleto" en vez de reventar con un objeto sin forma.
      const expedienteMatch = path.match(/^\/students\/([^/]+)\/expediente$/);
      if (expedienteMatch) {
        return json({
          student_id: expedienteMatch[1],
          status: 'incompleto',
          has_consent: false,
          present_documents: 0,
          validated_documents: 0,
          missing_documents: 7,
          consent: null,
          documents: [],
          checklist: [],
          consent_template: null,
          can_download_package: false,
        });
      }
      if (path.startsWith('/students/')) return json(fx.extra?.[path] ?? {});
      if (path.startsWith('/users')) return json(fx.teachers ?? fx.users ?? []);
      if (path === '/categories/mine') return json(fx.categories ?? []);

      // El horario de la categoría. Va antes de `/categories/:id` porque esa
      // expresión no lleva barra final y no casaría, pero el orden deja claro
      // cuál es la rama específica.
      const horarioMatch = path.match(/^\/categories\/([^/]+)\/schedule$/);
      if (horarioMatch) return json(horario);

      // `GET /categories/:id` devuelve UNA categoría con métricas; sin esta rama
      // el detalle recibiría el array entero de la lista.
      const categoriaMatch = path.match(/^\/categories\/([^/]+)$/);
      if (categoriaMatch) {
        const encontrada =
          fx.categoryDetail ??
          (fx.categories ?? []).find((c: any) => c.id === categoriaMatch[1]);
        if (!encontrada) return json({ error: 'Categoría no encontrada.' }, 404);
        return json({
          students_count: 0,
          sessions_count: 0,
          upcoming_sessions_count: 0,
          schedule: [],
          ...encontrada,
        });
      }

      if (path.startsWith('/categories')) {
        const buscado = (url.searchParams.get('search') || '').toLowerCase();
        const estado = url.searchParams.get('status');
        let lista = fx.categories ?? [];
        if (buscado) {
          lista = lista.filter((c: any) => (c.name || '').toLowerCase().includes(buscado));
        }
        if (estado && estado !== 'all') {
          lista = lista.filter((c: any) => (c.status ?? 'activa') === estado);
        } else if (!estado) {
          lista = lista.filter((c: any) => (c.status ?? 'activa') !== 'archivada');
        }
        return json(lista, 200, { 'x-total-count': String(lista.length) });
      }
      if (path === '/payments/pending') {
        // El backend devuelve un SOBRE, no un array plano
        // (payment.controller.ts:115-121). La fixture sigue siendo el array,
        // que es lo cómodo de escribir en un test; el sobre se monta aquí.
        const pending = fx.pendingPayments ?? [];
        return json({
          month: Number(url.searchParams.get('month')) || new Date().getMonth() + 1,
          year: Number(url.searchParams.get('year')) || new Date().getFullYear(),
          pending,
          total_pending_amount: pending.reduce(
            (acc: number, p: any) => acc + Number(p.pending_amount ?? 0),
            0,
          ),
          total_students: fx.students?.length ?? pending.length,
        });
      }
      if (path === '/payments/summary') {
        const year = Number(url.searchParams.get('year')) || new Date().getFullYear();
        const vacio = {
          year,
          months: Array.from({ length: 12 }, (_, i) => ({
            month: i + 1,
            collected: 0,
            payroll: 0,
            margin: 0,
          })),
          totals: { collected: 0, payroll: 0, margin: 0 },
        };
        return json(fx.paymentsSummary ?? vacio);
      }
      const cuentaMatch = path.match(/^\/payments\/account-statement\/([^/]+)$/);
      if (cuentaMatch) {
        return json(
          fx.accountStatement ?? {
            studentName: 'Alumno',
            category: 'Sin categoría',
            monthlyFee: 0,
            pendingAmount: 0,
            hasPaidThisMonth: true,
            dueDate: null,
            totalPayments: 0,
            totalPaid: 0,
            movements: [],
          },
        );
      }
      // El filtro por tipo sí se aplica: la pestaña de nómina no debe mostrar
      // mensualidades (en la fixture el tipo puede venir como `type`).
      if (path === '/payments') {
        const tipo = url.searchParams.get('type');
        const pagos = fx.payments ?? [];
        return json(
          tipo ? pagos.filter((p: any) => (p.payment_type ?? p.type) === tipo) : pagos,
        );
      }
      if (path.startsWith('/payments')) return json(fx.payments ?? []);
      if (path.startsWith('/venues')) return json(fx.venues ?? []);
      const asistencias = fx.attendances ?? [];
      const porCategoria = path.match(/^\/attendances\/category\/([^/]+)$/);
      if (porCategoria) {
        const date = url.searchParams.get('date');
        return json(
          asistencias.filter(
            (a: any) =>
              a.category_id === porCategoria[1] && (!date || String(a.date).startsWith(date)),
          ),
        );
      }
      const porAlumno = path.match(/^\/attendances\/student\/([^/]+)$/);
      if (porAlumno) {
        return json(asistencias.filter((a: any) => a.student_id === porAlumno[1]));
      }
      if (path.startsWith('/attendances')) return json([]);
      if (path.startsWith('/events/trainings')) return json(fx.trainings ?? []);
      if (path.startsWith('/events')) return json(fx.events ?? []);
      if (path === '/achievements') return json(fx.achievements ?? { achievements: [], unlockedCount: 0, totalCount: 0 });
      if (path.startsWith('/permissions')) return json(fx.permissions ?? {});
      if (path.startsWith('/parents')) return json(fx.students ?? []);
      return json([]);
    }

    // --- Mutations: generic success ---
    return json({ message: 'ok', id: 'mock-id' });
  });
}

export interface LoginOptions {
  profile?: Partial<ProfileFixture>;
  api?: ApiFixtures;
  goto?: string;
}

const DEFAULT_PROFILE: ProfileFixture = {
  id: 'user-admin-1',
  email: 'admin@futcademic.test',
  full_name: 'Admin Demo',
  role: 'admin',
  school_id: 'school-1',
  avatar_url: null,
  school: { name: 'Academia Demo', logo_url: null },
};

/**
 * Drive the real login flow against the mocked GoTrue endpoint (auth-js persists
 * the session itself), then land authenticated. Optionally navigate to `goto`.
 */
export async function loginAs(page: Page, opts: LoginOptions = {}) {
  const profile: ProfileFixture = { ...DEFAULT_PROFILE, ...opts.profile };
  await mockSupabase(page, profile);
  await mockApi(page, opts.api ?? {});

  await page.goto('/login');
  await page.getByLabel('Correo').fill(profile.email);
  await page.getByLabel('Contraseña').fill('test-password-123');
  await page.getByRole('button', { name: 'Entrar' }).click();

  // AppShell header only renders once authenticated.
  await page.locator('header').waitFor({ state: 'visible' });

  if (opts.goto && opts.goto !== '/') {
    await page.goto(opts.goto);
  }
}
