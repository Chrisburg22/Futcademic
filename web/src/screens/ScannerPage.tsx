'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleX,
  IconDoorEnter,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import { PageHeader } from '../components/common/PageHeader';
import { LoadingState } from '../components/common/LoadingState';
import { CameraScanner } from '../components/credentials/CameraScanner';
import { useGetTrainings } from '../hooks/useEvents';
import { useGetVenues } from '../hooks/useVenues';
import {
  useEscanearCredencial,
  type ResultadoEscaneo,
} from '../hooks/useCredentials';
import type { Training, Venue } from '../types';

/**
 * Escanear en la puerta.
 *
 * El orden de la pantalla es el orden de la fila: primero se elige la sesión
 * —porque un escaneo sin sesión no es asistencia de nada—, después se enciende
 * la cámara, y solo entonces se lee. El veredicto ocupa la pantalla completa un
 * instante: quien está en la puerta lo ve de reojo, sin leer.
 */

type Entrada = ResultadoEscaneo & { cuando: string; origen: 'qr' | 'manual' };

function TarjetaVeredicto({
  resultado,
  onSiguiente,
}: {
  resultado: Entrada;
  onSiguiente: () => void;
}) {
  const admitido = resultado.verdict === 'admitido';
  return (
    <Card
      withBorder
      padding="xl"
      radius="md"
      data-testid={admitido ? 'veredicto-admitido' : 'veredicto-rechazado'}
      style={{
        borderColor: admitido ? 'var(--mantine-color-green-6)' : 'var(--mantine-color-red-6)',
        borderWidth: 2,
        background: admitido
          ? 'var(--mantine-color-green-0)'
          : 'var(--mantine-color-red-0)',
      }}
    >
      <Stack align="center" gap="sm">
        {admitido ? (
          <IconCircleCheck size={64} color="var(--mantine-color-green-7)" />
        ) : (
          <IconCircleX size={64} color="var(--mantine-color-red-7)" />
        )}
        <Title order={2} c={admitido ? 'green.8' : 'red.8'}>
          {admitido ? 'Pasa' : 'No pasa'}
        </Title>

        {resultado.student ? (
          <Group gap="sm">
            <Avatar src={resultado.student.avatar_url} radius="xl" size="md">
              {resultado.student.full_name.slice(0, 1)}
            </Avatar>
            <div>
              <Text fw={600}>{resultado.student.full_name}</Text>
              <Group gap={6}>
                <Badge variant="light" size="sm">
                  {resultado.student.student_number ?? 'sin número'}
                </Badge>
                {resultado.student.category_name && (
                  <Text size="sm" c="dimmed">
                    {resultado.student.category_name}
                  </Text>
                )}
              </Group>
            </div>
          </Group>
        ) : (
          <Text c="dimmed">Credencial desconocida</Text>
        )}

        {resultado.reason && (
          <Text size="sm" c="red.8" ta="center">
            {resultado.reason}
          </Text>
        )}

        <Text size="xs" c="dimmed">
          {dayjs(resultado.cuando).format('HH:mm:ss')} ·{' '}
          {resultado.origen === 'manual' ? 'número tecleado' : 'código escaneado'}
          {resultado.attendance_marked
            ? ` · asistencia registrada${
                resultado.session?.start_time
                  ? ` al entrenamiento de las ${resultado.session.start_time}`
                  : ''
              }`
            : ''}
        </Text>

        <Button mt="xs" onClick={onSiguiente} data-testid="siguiente-alumno">
          Siguiente
        </Button>
      </Stack>
    </Card>
  );
}

/** Sin sesión elegida: el backend la deduce del horario de la categoría. */
const AUTOMATICA = 'automatica';

export function ScannerPage() {
  const hoy = dayjs().format('YYYY-MM-DD');
  const { data: entrenamientos, isLoading: cargandoSesiones } = useGetTrainings({ date: hoy });
  const { data: sedes } = useGetVenues();

  // AUTOMATICA: el backend deduce la sesión del horario de la categoría de
  // cada alumno. Es el modo normal, porque en la puerta llegan alumnos de
  // varias categorías y nadie va a cambiar el selector con cada uno.
  const [sesionId, setSesionId] = useState<string>(AUTOMATICA);
  const [sedeId, setSedeId] = useState<string | null>(null);
  const [veredicto, setVeredicto] = useState<Entrada | null>(null);
  const [bitacora, setBitacora] = useState<Entrada[]>([]);
  const [manualAbierto, setManualAbierto] = useState(false);
  const [numeroTecleado, setNumeroTecleado] = useState('');

  const escanear = useEscanearCredencial();

  const sesionesDeHoy = useMemo(
    () =>
      ((entrenamientos || []) as Training[])
        .filter((t) => !t.cancelled)
        .map((t) => ({
          value: t.id,
          label: `${t.category?.name ?? 'Sin categoría'} · ${
            t.start_time ? t.start_time.slice(0, 5) : 'sin hora'
          }`,
        })),
    [entrenamientos],
  );

  const opcionesSesion = useMemo(
    () => [
      { value: AUTOMATICA, label: 'Automática, según el horario de cada alumno' },
      ...sesionesDeHoy,
    ],
    [sesionesDeHoy],
  );

  const opcionesSede = useMemo(
    () => [
      // Un evento puede no tener sede asignada, y el profesor tiene que poder
      // escanear igual: `venue_id` es nullable en la base.
      { value: '', label: 'Sin sede asignada' },
      ...((sedes || []) as Venue[]).map((v) => ({ value: v.id, label: v.name })),
    ],
    [sedes],
  );

  const registrar = useCallback(
    async (payload: { token?: string; student_number?: string }, origen: 'qr' | 'manual') => {
      try {
        const resultado = await escanear.mutateAsync({
          ...payload,
          event_kind: 'entrenamiento',
          ...(sesionId === AUTOMATICA ? {} : { event_id: sesionId }),
          venue_id: sedeId || null,
        });
        const entrada: Entrada = { ...resultado, cuando: new Date().toISOString(), origen };
        setVeredicto(entrada);
        setBitacora((previa) => [entrada, ...previa].slice(0, 20));
      } catch (err: any) {
        // Un 403 o un 404 traen su motivo ("Solo puedes escanear a los alumnos
        // de tus categorías."); esconderlo deja a la puerta sin explicación.
        const motivo: string | undefined = err?.response?.data?.error;
        const entrada: Entrada = {
          verdict: 'rechazado',
          reason: motivo || 'No se pudo consultar la credencial. Vuelve a intentarlo.',
          student: null,
          attendance_marked: false,
          cuando: new Date().toISOString(),
          origen,
        };
        setVeredicto(entrada);
      }
    },
    [escanear, sedeId, sesionId],
  );

  const onLectura = useCallback((token: string) => registrar({ token }, 'qr'), [registrar]);

  if (cargandoSesiones) return <LoadingState />;

  return (
    <Stack gap="lg">
      <PageHeader
        title="Escanear en la puerta"
        description="Enciende tu cámara y lee la credencial: la asistencia va al entrenamiento que le toca hoy a la categoría del alumno. Cada lectura queda registrada, incluidas las que no pasan."
      />

      <Card withBorder padding="lg" radius="md">
        <Stack gap="md">
          <Group grow align="flex-start">
            <Select
              label="Sesión de hoy"
              data={opcionesSesion}
              value={sesionId}
              onChange={(v) => setSesionId(v || AUTOMATICA)}
              allowDeselect={false}
              data-testid="select-sesion"
            />
            <Select
              label="Sede"
              data={opcionesSede}
              value={sedeId ?? ''}
              onChange={(v) => setSedeId(v || null)}
              allowDeselect={false}
            />
          </Group>

          {sesionId === AUTOMATICA && sesionesDeHoy.length === 0 && (
            <Alert color="gray" icon={<IconAlertTriangle size={18} />}>
              <Text size="sm">
                Ninguna categoría tiene entrenamiento hoy según su horario. Puedes escanear
                igual: la puerta dirá qué día entrena cada alumno, y la lectura queda
                registrada sin poner asistencia.
              </Text>
            </Alert>
          )}

          {veredicto ? (
            <TarjetaVeredicto resultado={veredicto} onSiguiente={() => setVeredicto(null)} />
          ) : (
            <CameraScanner
              onLectura={onLectura}
              onPedirManual={() => setManualAbierto(true)}
              pausado={!!veredicto}
            />
          )}
        </Stack>
      </Card>

      {bitacora.length > 0 && (
        <Card withBorder padding="lg" radius="md">
          <Text fw={600} mb="sm">
            En esta sesión
          </Text>
          <Stack gap="xs">
            {bitacora.map((e, i) => (
              <Group key={`${e.cuando}-${i}`} justify="space-between" wrap="nowrap">
                <Group gap="sm" wrap="nowrap">
                  {e.verdict === 'admitido' ? (
                    <IconCircleCheck size={18} color="var(--mantine-color-green-7)" />
                  ) : (
                    <IconCircleX size={18} color="var(--mantine-color-red-7)" />
                  )}
                  <Text size="sm">
                    {e.student?.full_name ?? 'Credencial desconocida'}
                  </Text>
                  {e.origen === 'manual' && (
                    <Badge size="xs" variant="light" color="gray">
                      tecleado
                    </Badge>
                  )}
                </Group>
                <Text size="xs" c="dimmed">
                  {dayjs(e.cuando).format('HH:mm:ss')}
                </Text>
              </Group>
            ))}
          </Stack>
        </Card>
      )}

      <Modal
        opened={manualAbierto}
        onClose={() => setManualAbierto(false)}
        title="Teclear el número de alumno"
        centered
      >
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            Para cuando la cámara falla o la credencial se quedó en casa. Queda
            registrado como número tecleado, no como escaneo.
          </Text>
          <TextInput
            label="Número"
            placeholder="0042"
            value={numeroTecleado}
            onChange={(e) => setNumeroTecleado(e.currentTarget.value)}
            data-testid="input-numero"
            autoFocus
          />
          <Group justify="flex-end">
            <Button variant="subtle" onClick={() => setManualAbierto(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!numeroTecleado.trim()}
              loading={escanear.isPending}
              data-testid="confirmar-numero"
              onClick={async () => {
                const numero = numeroTecleado.trim();
                setManualAbierto(false);
                setNumeroTecleado('');
                await registrar({ student_number: numero }, 'manual');
              }}
            >
              <Group gap={6}>
                <IconDoorEnter size={16} />
                Registrar
              </Group>
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
