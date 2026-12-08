-- MIGRACIÓN: horario de entrenamiento por categoría
-- Fecha: 2026-12-07
-- PRD: docs/product/PRD-HORARIO-CATEGORIA.md
--
-- El entrenamiento rutinario deja de configurarse como un evento recurrente
-- suelto y pasa a ser un atributo de la categoría. `category_schedules` es la
-- fuente de verdad; cada bloque GOBIERNA un `events` de tipo `entrenamiento`
-- (events.schedule_id), que sigue generando filas en `trainings`.
--
-- `trainings` y `attendances` NO cambian de forma: el pase de lista cuelga de
-- `attendances.training_id`, así que reemplazar el modelo rompería el
-- histórico. Esta migración solo añade.
--
-- Sin borrado duro, igual que en categorías: quitar un bloque es
-- `category_schedules.active = false` + `events.is_archived = true`. Así el FK
-- de las sesiones pasadas nunca se rompe y el histórico queda intacto.
--
-- APLICAR ANTES de desplegar el backend que lee `schedule_id` e `is_archived`.
-- El backfill de los entrenamientos recurrentes que ya existen va al final y
-- es idempotente: se puede volver a correr.

-- 1. Los bloques del horario -------------------------------------------------

CREATE TABLE IF NOT EXISTS public.category_schedules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  category_id uuid NOT NULL,
  -- 0 = domingo, igual que Date#getDay() en el backend
  day_of_week smallint NOT NULL,
  start_time time without time zone NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 90,
  venue_id uuid,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT category_schedules_pkey PRIMARY KEY (id),
  CONSTRAINT category_schedules_school_id_fkey FOREIGN KEY (school_id)
    REFERENCES public.schools(id),
  CONSTRAINT category_schedules_category_id_fkey FOREIGN KEY (category_id)
    REFERENCES public.categories(id),
  CONSTRAINT category_schedules_venue_id_fkey FOREIGN KEY (venue_id)
    REFERENCES public.venues(id),
  CONSTRAINT category_schedules_day_of_week_check
    CHECK (day_of_week >= 0 AND day_of_week <= 6),
  CONSTRAINT category_schedules_duration_check
    CHECK (duration_minutes >= 15 AND duration_minutes <= 480)
);

-- Puerta directa cerrada, como las tablas del 26-oct: RLS sin políticas. El
-- backend entra con la service key; el navegador no entra.
ALTER TABLE public.category_schedules ENABLE ROW LEVEL SECURITY;

-- Un solo bloque por (categoría, día, hora). Parcial sobre `active` para que
-- reactivar un bloque quitado no choque con uno nuevo igual.
CREATE UNIQUE INDEX IF NOT EXISTS category_schedules_bloque_uniq
  ON public.category_schedules (category_id, day_of_week, start_time)
  WHERE active;

CREATE INDEX IF NOT EXISTS category_schedules_school_category_idx
  ON public.category_schedules (school_id, category_id);

-- 2. El evento gobernado -----------------------------------------------------

-- `schedule_id IS NULL` = evento puntual (partido, copa, amistoso). Es también
-- el filtro de la Agenda.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS schedule_id uuid;

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'events_schedule_id_fkey'
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_schedule_id_fkey FOREIGN KEY (schedule_id)
      REFERENCES public.category_schedules(id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS events_schedule_id_idx
  ON public.events (schedule_id);

-- La Agenda pregunta siempre por lo no rutinario de una escuela.
CREATE INDEX IF NOT EXISTS events_school_puntuales_idx
  ON public.events (school_id, date)
  WHERE schedule_id IS NULL AND NOT is_archived;

-- 3. Backfill ----------------------------------------------------------------
--
-- Por cada `events` recurrente de tipo `entrenamiento` se crea un bloque por
-- cada día de la semana en que ya tiene sesiones, con la hora y sede del
-- propio evento, y se le escribe el `schedule_id` resultante.
--
-- Un evento del que no se pueda derivar ningún día se queda SIN `schedule_id`:
-- seguirá apareciendo en la Agenda, visible, en vez de desaparecer en
-- silencio. Es deliberado (ver §13 del PRD).
--
-- OJO con el evento de varios días (lun + mié en una sola serie): produce
-- varios bloques y el evento solo puede apuntar a uno. Se le asigna el de
-- menor (día, hora) para que el resultado sea determinista; los demás bloques
-- nacen sin evento propio y el backend les crea el suyo en la primera
-- reconciliación. Las sesiones futuras que ya existan NO se duplican: la
-- reconciliación las adopta por (category_id, date, start_time) y les
-- reescribe `event_id`. Ver `adoptarSesionesHuerfanas` en
-- `backend/api/services/schedule.ts`.

WITH dias AS (
  SELECT DISTINCT
    e.id   AS event_id,
    e.school_id,
    e.category_id,
    COALESCE(t.start_time, e.start_time) AS start_time,
    COALESCE(t.venue_id, e.venue_id)     AS venue_id,
    EXTRACT(DOW FROM t.date)::smallint   AS day_of_week
  FROM public.events e
  JOIN public.trainings t ON t.event_id = e.id
  WHERE e.type = 'entrenamiento'
    AND e.is_recurring
    AND e.schedule_id IS NULL
    AND COALESCE(t.start_time, e.start_time) IS NOT NULL
),
insertados AS (
  INSERT INTO public.category_schedules
    (school_id, category_id, day_of_week, start_time, venue_id)
  SELECT school_id, category_id, day_of_week, start_time, venue_id
  FROM dias
  ON CONFLICT DO NOTHING
  RETURNING id, category_id, day_of_week, start_time
),
-- El bloque de menor (día, hora) de cada evento: determinista.
elegido AS (
  SELECT DISTINCT ON (d.event_id) d.event_id, i.id AS schedule_id
  FROM dias d
  JOIN insertados i
    ON i.category_id = d.category_id
   AND i.day_of_week = d.day_of_week
   AND i.start_time  = d.start_time
  ORDER BY d.event_id, d.day_of_week, d.start_time
)
UPDATE public.events e
SET schedule_id = el.schedule_id
FROM elegido el
WHERE el.event_id = e.id
  AND e.schedule_id IS NULL;

-- Comprobación: cuántos entrenamientos recurrentes quedaron sin gobernar.
-- Si el número no es 0, esos eventos siguen en la Agenda a propósito.
--   SELECT count(*) FROM public.events
--   WHERE type = 'entrenamiento' AND is_recurring AND schedule_id IS NULL;
