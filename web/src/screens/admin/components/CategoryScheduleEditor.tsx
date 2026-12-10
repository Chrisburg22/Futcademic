import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { notifications } from '@mantine/notifications';
import { IconClock, IconInfoCircle, IconPlus, IconTrash } from '@tabler/icons-react';
import {
  useGetCategorySchedule,
  useUpdateCategorySchedule,
} from '../../../hooks/useCategories';
import { useGetVenues } from '../../../hooks/useVenues';
import { LoadingState } from '../../../components/common/LoadingState';
import {
  DIAS_SEMANA,
  DURACION_DEFECTO_MIN,
  formatearDuracion,
  horaCorta,
  horaFin,
  mensajeDeError,
} from '../../../lib/categories';
import type { CategorySchedulePayloadSlot } from '../../../types';

/**
 * Horario de entrenamiento de la categoría.
 *
 * Es la fuente de verdad de la rutina: estos bloques gobiernan los eventos de
 * entrenamiento y generan las sesiones del pase de lista. Por eso la Agenda ya
 * no deja crear entrenamiento recurrente — se configura aquí y en un solo
 * sitio. Ver docs/product/PRD-HORARIO-CATEGORIA.md
 */

/** Fila en edición: `id` vacío = bloque nuevo que aún no existe en la base. */
interface Fila extends CategorySchedulePayloadSlot {
  /** Clave estable para React mientras la fila no tiene `id`. */
  clave: string;
}

const nuevaClave = () => `nuevo-${Math.random().toString(36).slice(2, 9)}`;

const aFilas = (
  bloques: Array<{
    id: string;
    day_of_week: number;
    start_time: string;
    duration_minutes: number;
    venue_id?: string | null;
  }>,
): Fila[] =>
  bloques.map((b) => ({
    clave: b.id,
    id: b.id,
    day_of_week: b.day_of_week,
    start_time: horaCorta(b.start_time),
    duration_minutes: b.duration_minutes,
    venue_id: b.venue_id ?? null,
  }));

const ordenar = (filas: Fila[]) =>
  [...filas].sort(
    (a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time),
  );

export function CategoryScheduleEditor({
  categoryId,
  puedeGestionar,
}: {
  categoryId: string;
  puedeGestionar: boolean;
}) {
  const { data: bloques, isLoading, isError } = useGetCategorySchedule(categoryId);
  const { data: venues = [] } = useGetVenues();
  const guardar = useUpdateCategorySchedule();

  const [filas, setFilas] = useState<Fila[]>([]);
  const [tocado, setTocado] = useState(false);

  // Mientras el admin no haya tocado nada, la pantalla sigue al servidor.
  useEffect(() => {
    if (bloques && !tocado) setFilas(aFilas(bloques));
  }, [bloques, tocado]);

  const opcionesVenue = useMemo(
    () => venues.map((v: any) => ({ value: v.id, label: v.name })),
    [venues],
  );

  const nombreVenue = (id?: string | null) =>
    opcionesVenue.find((v) => v.value === id)?.label ?? null;

  const duplicado = useMemo(() => {
    const vistos = new Set<string>();
    for (const f of filas) {
      const clave = `${f.day_of_week}#${f.start_time}`;
      if (vistos.has(clave)) return clave;
      vistos.add(clave);
    }
    return null;
  }, [filas]);

  const incompleto = filas.some((f) => !/^\d{2}:\d{2}$/.test(f.start_time));

  const actualizar = (clave: string, cambios: Partial<Fila>) => {
    setTocado(true);
    setFilas((previas) =>
      previas.map((f) => (f.clave === clave ? { ...f, ...cambios } : f)),
    );
  };

  const quitar = (clave: string) => {
    setTocado(true);
    setFilas((previas) => previas.filter((f) => f.clave !== clave));
  };

  const anadir = () => {
    setTocado(true);
    setFilas((previas) => [
      ...previas,
      {
        clave: nuevaClave(),
        id: null,
        day_of_week: 1,
        start_time: '17:00',
        duration_minutes: DURACION_DEFECTO_MIN,
        venue_id: null,
      },
    ]);
  };

  const descartar = () => {
    setTocado(false);
    setFilas(aFilas(bloques ?? []));
  };

  const enviar = async () => {
    try {
      const resultado = await guardar.mutateAsync({
        id: categoryId,
        schedule: ordenar(filas).map(({ clave, ...bloque }) => bloque),
      });

      setTocado(false);

      const partes = [
        resultado.created_sessions > 0 && `${resultado.created_sessions} sesiones nuevas`,
        resultado.deleted_sessions > 0 && `${resultado.deleted_sessions} quitadas`,
      ].filter(Boolean);

      notifications.show({
        color: 'green',
        title: 'Horario guardado',
        message: partes.length > 0 ? partes.join(' · ') : 'Sin cambios en las sesiones',
      });

      // Lo que el backend decidió no tocar se dice aparte: es lo que el admin
      // tiene que saber (una sesión futura con lista ya pasada no se borra).
      for (const aviso of resultado.warnings ?? []) {
        notifications.show({ color: 'yellow', title: 'Atención', message: aviso });
      }
    } catch (error) {
      notifications.show({
        color: 'red',
        message: mensajeDeError(error, 'No se pudo guardar el horario.'),
      });
    }
  };

  if (isLoading) return <LoadingState />;
  if (isError) {
    return (
      <Alert color="red" variant="light">
        No se pudo cargar el horario de la categoría.
      </Alert>
    );
  }

  if (!puedeGestionar) {
    return (
      <Card withBorder radius="md" padding="md">
        <Text fw={600} mb="xs">
          Horario de entrenamiento
        </Text>
        {filas.length === 0 ? (
          <Text size="sm" c="dimmed">
            Esta categoría no tiene entrenamiento configurado.
          </Text>
        ) : (
          <Stack gap="xs">
            {ordenar(filas).map((f) => (
              <Group key={f.clave} gap="xs" wrap="wrap">
                <Badge variant="light" leftSection={<IconClock size={14} />}>
                  {DIAS_SEMANA[f.day_of_week]?.largo} · {f.start_time} –{' '}
                  {horaFin(f.start_time, f.duration_minutes)}
                </Badge>
                {nombreVenue(f.venue_id) && (
                  <Badge variant="light" color="gray">
                    {nombreVenue(f.venue_id)}
                  </Badge>
                )}
              </Group>
            ))}
          </Stack>
        )}
      </Card>
    );
  }

  return (
    <Stack>
      <Alert icon={<IconInfoCircle size={16} />} variant="light">
        Los días y horas que pongas aquí son el entrenamiento de la categoría: de aquí salen las
        sesiones del pase de lista. La <strong>Agenda</strong> queda para partidos, copas y
        cancelaciones. Se mantienen siempre las próximas 8 semanas.
      </Alert>

      {filas.length === 0 ? (
        <Card withBorder radius="md" padding="lg">
          <Stack align="center" gap="xs">
            <Text fw={600}>Sin entrenamiento configurado</Text>
            <Text size="sm" c="dimmed" ta="center">
              Añade un bloque por cada día que entrene la categoría. Puede entrenar a horas o en
              canchas distintas según el día.
            </Text>
            <Button leftSection={<IconPlus size={16} />} onClick={anadir} mt="xs">
              Añadir día de entrenamiento
            </Button>
          </Stack>
        </Card>
      ) : (
        <Stack gap="sm">
          {filas.map((fila) => (
            <Card key={fila.clave} withBorder radius="md" padding="md">
              <Group align="flex-end" wrap="wrap" gap="sm">
                <Select
                  label="Día"
                  w={140}
                  data={DIAS_SEMANA.map((d) => ({ value: String(d.valor), label: d.largo }))}
                  value={String(fila.day_of_week)}
                  onChange={(valor) =>
                    actualizar(fila.clave, { day_of_week: Number(valor ?? 1) })
                  }
                  allowDeselect={false}
                />
                <TimeInput
                  label="Hora de inicio"
                  w={140}
                  value={fila.start_time}
                  onChange={(evento) =>
                    actualizar(fila.clave, { start_time: evento.currentTarget.value })
                  }
                />
                <NumberInput
                  label="Duración (min)"
                  w={140}
                  min={15}
                  max={480}
                  step={15}
                  value={fila.duration_minutes}
                  onChange={(valor) =>
                    actualizar(fila.clave, {
                      duration_minutes: Number(valor) || DURACION_DEFECTO_MIN,
                    })
                  }
                />
                <Select
                  label="Cancha"
                  w={200}
                  placeholder="Sin cancha"
                  data={opcionesVenue}
                  value={fila.venue_id ?? null}
                  onChange={(valor) => actualizar(fila.clave, { venue_id: valor })}
                  searchable
                  clearable
                />
                <Group gap="xs" ml="auto" align="center">
                  {/^\d{2}:\d{2}$/.test(fila.start_time) && (
                    <Text size="sm" c="dimmed">
                      termina {horaFin(fila.start_time, fila.duration_minutes)} ·{' '}
                      {formatearDuracion(fila.duration_minutes)}
                    </Text>
                  )}
                  <Tooltip label="Quitar este día">
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label="Quitar día de entrenamiento"
                      onClick={() => quitar(fila.clave)}
                    >
                      <IconTrash size={18} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              </Group>
            </Card>
          ))}

          <Group>
            <Button
              variant="default"
              leftSection={<IconPlus size={16} />}
              onClick={anadir}
            >
              Añadir otro día
            </Button>
          </Group>
        </Stack>
      )}

      {duplicado && (
        <Alert color="orange" variant="light">
          Hay dos bloques el mismo día a la misma hora. Deja uno solo.
        </Alert>
      )}

      {tocado && filas.length === 0 && (bloques?.length ?? 0) > 0 && (
        <Alert color="orange" variant="light">
          Vas a quitar todo el horario. Se borrarán las sesiones futuras que no tengan asistencias
          registradas; las que ya tengan lista pasada se conservan.
        </Alert>
      )}

      <Group justify="flex-end">
        {tocado && (
          <Button variant="subtle" onClick={descartar} disabled={guardar.isPending}>
            Descartar cambios
          </Button>
        )}
        <Button
          onClick={enviar}
          loading={guardar.isPending}
          disabled={!tocado || !!duplicado || incompleto}
        >
          Guardar horario
        </Button>
      </Group>
    </Stack>
  );
}
