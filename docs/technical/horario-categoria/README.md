# Horario por categoría · parte del backend (APLICADA)

PRD: [`docs/product/PRD-HORARIO-CATEGORIA.md`](../../product/PRD-HORARIO-CATEGORIA.md) ·
Migración: `migrations/20261207_category_schedules.sql`

> [!done] Aplicado el 2026-12-07
> Está en el repo del backend
> (`/Users/christianalejandroramosperez/Documents/Personal/Futcademic/backend`),
> rama `feat/conectar-padre`, sin commit: `api/services/schedule.ts`,
> `api/__tests__/schedule.test.ts` y los parches de los controladores y rutas
> que describe este documento. 597 pruebas y `npm run build` en verde.
>
> La copia de `schedule.ts` que vivía aquí se borró a propósito: dos copias del
> mismo servicio se desincronizan. Este documento se queda como el por qué de
> cada parche.

## Por qué estaba aquí y no en su sitio

`backend/` es un **repo git aparte** que solo existe en el checkout base
(`/Users/.../Futcademic/backend`, rama `feat/conectar-padre`) y está en el
`.gitignore` del repo principal. Esta sesión corre en el worktree
`great-liskov-ffb5fc`, así que no puede escribir allí: un archivo creado en
`<worktree>/backend/` no llegaría nunca al repo del backend.

Lo que está hecho y vive en su sitio (esta rama):

| Pieza | Archivo |
| --- | --- |
| Migración | `migrations/20261207_category_schedules.sql` |
| Esquema de referencia | `schema.sql` |
| Web | `web/src/…` (ver bitácora) |

Lo que falta es solo el backend, y es este documento.

## 1. Servicio nuevo

`schedule.ts` de esta carpeta → **`backend/api/services/schedule.ts`**, tal cual
(quitando la cabecera de cuatro líneas que explica el desvío).

Expone: `VENTANA_SEMANAS`, `normalizarBloques`, `leerHorario`,
`fechasDeBloque`, `reconciliarHorario`, `reponerVentana`, `aHoraCorta`.

## 2. `category.controller.ts`

### 2.1 Importar

```ts
import {
  normalizarBloques,
  leerHorario,
  reconciliarHorario,
} from '../services/schedule';
```

### 2.2 `getCategoryById`: el horario sale de `category_schedules`

Hoy la cuarta promesa del `Promise.all` lee `events` recurrentes y arma
`schedule`. Sustituir esa consulta por `leerHorario(school_id, id)` y mapear:

```ts
schedule: horario.map((b) => ({
  id: b.id,
  day_of_week: b.day_of_week,
  start_time: b.start_time,
  duration_minutes: b.duration_minutes,
  venue_id: b.venue_id,
  venue: nombreDeSede(b.venue_id),   // ← el nombre, no solo el id
})),
```

El **nombre** de la sede viaja en `venue` porque el resumen de la ficha lo
muestra y no queremos que la web pida `/venues` solo para eso (el editor del
horario sí usa `venue_id`). Basta con un `select` de `venues` por los ids del
horario, o un embed `venue:venues(name)` en la consulta de bloques.

**Ojo con el contrato de las familias:** `GET /students/:id/team` devuelve el
horario como `{ name, time, venue }` y la web lo lee con esos nombres exactos
(ver [[Modulo Categorias]], sección "Vista de las familias"). Ese endpoint debe
seguir devolviendo `name`/`time`/`venue`, ahora derivados de los bloques:
`name` = etiqueta del día, `time` = `start_time`, `venue` = nombre de la sede.
Si se le pasan `day_of_week`/`start_time` en crudo, "Mi equipo" se queda vacía.

### 2.3 Endpoints nuevos

```ts
export const getCategorySchedule = async (req, res) => {
  const { school_id } = req.tenant!;
  const { category, denied } = await findCategoryForTenant(req.tenant!, req.params.id, 'id, name');
  if (denied) return res.status(denied.status).json({ error: denied.error });
  res.status(200).json(await leerHorario(school_id, category.id));
};

export const putCategorySchedule = async (req, res) => {
  const { school_id } = req.tenant!;
  const { category, denied } = await findCategoryForTenant(req.tenant!, req.params.id, 'id, name');
  if (denied) return res.status(denied.status).json({ error: denied.error });

  const { bloques, error } = normalizarBloques(req.body?.schedule ?? req.body);
  if (error) return res.status(400).json({ error });

  const r = await reconciliarHorario({
    school_id,
    category_id: category.id,
    nombreCategoria: category.name,
    bloques: bloques!,
  });

  res.status(200).json({
    schedule: r.bloques,
    created_sessions: r.creadas,
    deleted_sessions: r.borradas,
    kept_sessions: r.conservadas,
    ...(r.warnings.length > 0 && { warnings: r.warnings }),
  });
};
```

### 2.4 `createFullCategory`: usar el servicio

El bloque `if (dias.length > 0) { … }` (inserción ad-hoc del evento y el bucle
de `trainingInserts`) se reemplaza por una llamada al servicio, conservando la
política de `warnings` que ya tiene:

```ts
if (dias.length > 0) {
  const r = await reconciliarHorario({
    school_id,
    category_id: category.id,
    nombreCategoria: values!.name,
    bloques: dias.map((d) => ({
      day_of_week: d,
      start_time: String(start_time).slice(0, 5),
      duration_minutes: 90,
      venue_id: venue_id || null,
    })),
  });
  warnings.push(...r.warnings);
}
```

`recurrence_weeks` del body queda **ignorado** y conviene decirlo en la
respuesta: ya no hay semanas, hay ventana rodante. Mantener el parámetro
aceptado (no romper al chat IA ni al asistente) pero sin efecto.

## 3. `event.controller.ts`

### 3.1 `getEvents`: la Agenda deja de mostrar rutina

```ts
let query = supabaseAdmin
  .from('events')
  .select('*, category:categories(name), venue:venues(name, address)')
  .eq('school_id', school_id)
  .eq('is_archived', false)
  .is('schedule_id', null)      // ← solo lo no rutinario
  .order('date', { ascending: true });
```

Las sesiones **canceladas** de un bloque sí son noticia y deben seguir
apareciendo en la Agenda. Hoy `/admin/events` arma el calendario con `events` +
`GET /events/:id/trainings`; con el filtro de arriba las canceladas
desaparecerían también. Hace falta una consulta extra que las recupere:

```ts
export const getCancelledSessions = async (req, res) => {
  const { school_id } = req.tenant!;
  const { data } = await supabaseAdmin
    .from('trainings')
    .select('*, category:categories(name), venue:venues(name, address)')
    .eq('school_id', school_id)
    .eq('is_cancelled', true)
    .gte('date', new Date().toISOString().split('T')[0])
    .order('date', { ascending: true });
  res.status(200).json(data ?? []);
};
```

→ `GET /api/events/cancelled`, y la Agenda la fusiona con los puntuales.

### 3.2 `createEvent` / `updateEvent`: cerrar la puerta de los recurrentes

Es **la regla que evita la deriva** (§8 del PRD). Sin esto el horario y su
evento se desincronizan.

```ts
// createEvent, antes de insertar:
if (type === 'entrenamiento' && (recurringWeeks > 1 || recurrenceRule)) {
  return res.status(400).json({
    error: 'El entrenamiento recurrente se configura en el horario de la categoría.',
  });
}

// updateEvent, antes de actualizar:
const { data: previo } = await supabaseAdmin
  .from('events').select('schedule_id').eq('id', id).eq('school_id', school_id).maybeSingle();
if (previo?.schedule_id) {
  return res.status(400).json({
    error: 'Este entrenamiento lo gobierna el horario de su categoría. Edítalo ahí.',
  });
}
```

`deleteEvent` igual: un evento con `schedule_id` no se borra desde aquí.

### 3.3 `getTrainingsForDay`: reponer la ventana

Primera línea del `try`, antes de consultar:

```ts
await reponerVentana(school_id, category_id as string | undefined);
```

Es idempotente y es lo que mantiene viva la ventana rodante sin job. Decisión
tomada: **al vuelo, no cron** (§15 del PRD).

## 4. Rutas

```ts
// category.routes.ts
router.get('/:id/schedule', getCategorySchedule);           // los cinco roles, recorte por dato
router.put('/:id/schedule', ...puedeGestionar, putCategorySchedule);

// event.routes.ts
router.get('/cancelled', getCancelledSessions);             // antes de '/:id'
```

`/:id/schedule` sin `requireRole` sigue el patrón de `GET /categories/:id`: el
recorte lo hace `findCategoryForTenant`. Hay que declararlo en el
`SIN_ROLES_JUSTIFICADO` de `rbac.test.ts` o el test de contrato falla.

**Pregunta de producto todavía abierta:** `puedeGestionar` incluye al profesor
con `can_manage_categories`. Si el horario debe ser solo de admin, cambiar a
`requireRole('super_admin', 'admin')`.

## 5. Tests

`backend/api/__tests__/category.test.ts` y `contract.test.ts`:

- horario de dos bloques → sesiones en ambos días dentro de la ventana;
- mover un bloque de 17:00 a 18:00 → futuras cambian, pasadas intactas;
- quitar un bloque cuya sesión futura ya tiene asistencias → no se borra y
  vuelve un `warning`;
- `reponerVentana` dos veces seguidas → la segunda crea 0;
- `POST /events` con `type: 'entrenamiento'` y `recurringWeeks: 12` → 400;
- `GET /events` no devuelve ningún evento con `schedule_id`.

## 6. Orden de despliegue

1. Migración en el SQL Editor de Supabase (incluye el backfill, idempotente).
2. Backend.
3. Web.

La migración es compatible hacia atrás: solo añade. El backend viejo sigue
funcionando con ella aplicada.
