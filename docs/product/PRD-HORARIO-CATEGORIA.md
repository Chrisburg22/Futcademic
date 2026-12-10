# PRD: Horario de entrenamiento por categoría

Estado: propuesta · 2026-12-04 · Alcance: `backend/` + `web/` + `migrations/`

---

## 1. Problema

Hoy el entrenamiento semanal y el partido de copa son el mismo objeto (`events`)
y se ven en la misma pantalla. `/admin/events` se llena de repetición
predecible —"Sub-10, lunes 17:00, siempre"— y lo que de verdad hay que mirar
(un partido el domingo, una copa, una cancelación) queda enterrado. El admin no
consulta la Agenda para enterarse de nada: ya sabe que el lunes se entrena.

Y cambiar el horario de una categoría obliga a salir de su ficha e ir a editar
un evento recurrente en otra pantalla.

## 2. Lo que ya existe

| Hecho | Dónde |
| --- | --- |
| `POST /api/categories/full` ya acepta `days`, `start_time`, `venue_id`, `duration_minutes`, `recurrence_weeks` y crea el evento recurrente | `category.controller.ts` |
| El asistente de alta (3 pasos) ya captura ese horario | `web/src/screens/admin/components/CategoryWizard.tsx` |
| `categories` **no** guarda horario: solo `name`, `birth_year`, `monthly_fee`, `color` | [[Tablas#categories]] |
| El pase de lista y el histórico cuelgan de `trainings` vía `attendances.training_id` | `schema.sql` |

La capacidad existe. Lo que falta es que el horario **viva en la categoría**,
sea editable después del alta, y que la Agenda deje de mostrar la rutina.

## 3. Decisiones tomadas

1. **El horario gobierna los eventos; no los reemplaza.** `trainings` y
   `attendances` no cambian de forma: cero regresión en asistencias y cero
   migración destructiva.
2. **Ventana rodante indefinida.** No hay temporada con fecha de corte: el
   horario materializa 8 semanas hacia adelante y se repone.

## 4. Criterios de éxito

1. Cambiar el horario de una categoría se hace **sin salir de su ficha**, y
   queda aplicado a las sesiones futuras en el mismo guardado.
2. `/admin/events` deja de listar las ocurrencias de entrenamiento rutinario.
   Solo quedan partidos, copas, eventos puntuales y sesiones canceladas.
3. El pase de lista sigue encontrando la sesión del día para toda categoría con
   horario configurado: **cero regresión en asistencias**.
4. En "Mi equipo" y "Mis hijos" el horario sale del horario de la categoría. El
   contrato de `GET /api/students/:id/team` (`{ name, time, venue }`) no cambia:
   cambia la fuente.

## 5. Modelo de datos

- **`category_schedules`** es la única fuente de verdad del entrenamiento
  rutinario: `(school_id, category_id, day_of_week, start_time,
  duration_minutes, venue_id)`. Varias filas por categoría, así que lun/mié
  17:00 Cancha A + sáb 09:00 Cancha B es expresable.
- Cada bloque **es dueño de un `events`** de tipo `entrenamiento`: se añade
  `events.schedule_id` (nullable). Ese evento es derivado, no editable a mano.
- `schedule_id IS NULL` = evento puntual (partido, copa, amistoso). Es también
  el filtro de la Agenda.
- `trainings` y `attendances` quedan intactos.

## 6. Reconciliación (el corazón de la feature)

Al guardar el horario de una categoría, por cada bloque:

1. Upsert de su `events` (sede, hora, duración, regla de recurrencia).
2. De sus `trainings` **futuros**, se borran los que no tengan `attendances` y
   se regeneran con los valores nuevos, hasta el límite de la ventana rodante.
3. Un `trainings` futuro **con** asistencias ya registradas no se toca: se
   avisa al admin y queda como estaba.
4. Las sesiones pasadas no se tocan nunca. El histórico es inmutable.
5. Quitar un bloque = misma regla, sin regenerar; su `events` queda archivado,
   no borrado (las sesiones pasadas lo referencian).

**Ventana rodante:** 8 semanas hacia adelante. Se repone al guardar el horario y
en el arranque de la generación de sesiones, de modo que ninguna categoría se
quede sin sesión futura por el paso del tiempo. La reposición es idempotente: no
duplica una sesión que ya existe para ese bloque y esa fecha.

## 7. Agenda

`/admin/events` oculta la ocurrencia cuyo evento tiene `schedule_id` y cuya
sesión está en estado normal. Muestra:

- todo lo de `schedule_id IS NULL` (partidos, copas, puntuales), y
- las sesiones gobernadas **canceladas**: la excepción sí es noticia.

## 8. La regla que evita la deriva

`/admin/events` **deja de poder crear o editar entrenamiento recurrente**. Ese
camino pasa a ser exclusivamente la ficha de la categoría. Con las dos puertas
abiertas, el horario y su evento se desincronizan y la fuente de verdad se
vuelve una mentira — el patrón que ya documenta [[Deriva conocida]].

## 9. Historias

- Como **admin**, quiero fijar días, hora, duración y sede de entrenamiento en
  la ficha de la categoría, para no administrar eventos recurrentes a mano.
- Como **admin**, quiero que cambiar el horario a mitad de temporada afecte a
  las sesiones futuras y no toque el histórico.
- Como **admin**, quiero abrir la Agenda y ver solo lo que no es rutina, para
  decidir qué comunicar a los padres.
- Como **profesor**, quiero que el pase de lista me ofrezca la sesión de hoy
  derivada del horario de mi categoría, sin que nadie haya creado el evento.
- Como **padre**, quiero ver cuándo y dónde entrena mi hijo, con el dato que la
  academia mantiene en un solo lugar.

## 10. En alcance

1. `category_schedules` + `events.schedule_id` y su migración.
2. Edición del horario desde `CategoryDetailPage` / `CategoryFormFields`; el
   asistente de alta sigue capturándolo en su paso.
3. Reconciliación y reposición de la ventana rodante.
4. Filtro de la Agenda y cierre de la edición de recurrentes en `/admin/events`.
5. Backfill de los entrenamientos recurrentes existentes.

## 11. Fuera de alcance

- Convocatorias, rivales o resultados del partido.
- **Mover una sesión una vez** (lunes → martes esa semana). Hoy solo existe
  "cancelar"; mover es un hueco real y es el siguiente incremento natural.
- Asistencia del cuerpo técnico.
- Festivos y vacaciones de la academia (`event_exceptions` existe y nada lo usa).
- Cobros atados al horario.

## 12. Criterios de aceptación

- Una categoría nueva con dos bloques (lun 17:00 y sáb 09:00) genera sesiones en
  ambos días y el pase de lista las encuentra.
- Mover el bloque del lunes de 17:00 a 18:00 cambia las sesiones futuras y deja
  intactas las pasadas y sus `attendances`.
- Quitar un bloque elimina solo sesiones futuras sin asistencias; si alguna
  futura ya tiene asistencias, se avisa y no se borra.
- `/admin/events` no muestra ninguna ocurrencia rutinaria de esos
  entrenamientos; sí muestra la del lunes que se canceló.
- Una categoría sin horario no rompe nada: Agenda, pase de lista y "Mi equipo"
  siguen funcionando.
- Pasada la ventana, la reposición crea las sesiones nuevas sin duplicar las
  existentes.
- Tras el backfill, ninguna categoría con entrenamiento recurrente queda sin
  horario, y el total de `trainings` futuros no baja.

## 13. Backfill

Por cada `events` recurrente de tipo `entrenamiento`, se derivan sus bloques
desde `recurrence_rule` / `recurring_weeks` y se le escribe el `schedule_id`
resultante. Las sesiones existentes quedan intactas. Un evento cuya regla no se
pueda interpretar se deja **sin** `schedule_id`: seguirá apareciendo en la
Agenda, visible, en vez de desaparecer en silencio.

## 14. Dependencias

- Migración en `migrations/`.
- `category.controller.ts` y el generador de recurrencia de
  `event.controller.ts` (ambos en el repo del backend).
- `CategoriesPage` / `CategoryDetailPage` / `CategoryFormFields` /
  `CategoryWizard` y `EventsPage` en `web/`.
- E2E: `web/e2e/categorias.spec.ts` y las fixtures de `web/e2e/helpers.ts`.

## 15. Preguntas abiertas

- ¿La ventana de 8 semanas se repone con un job o al vuelo en la primera
  consulta del día? Decisión de implementación, no de producto.
- ¿El profesor con `can_manage_categories` puede editar el horario de sus
  categorías, o eso queda solo para admin?
