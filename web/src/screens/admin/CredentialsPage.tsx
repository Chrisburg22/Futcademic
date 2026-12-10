'use client';

import { useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  List,
  Select,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCheck,
  IconIdBadge2,
  IconInfoCircle,
} from '@tabler/icons-react';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { useGetCategories } from '../../hooks/useCategories';
import {
  useGenerarCredenciales,
  useVistaPreviaGeneracion,
  type ResumenGeneracion,
} from '../../hooks/useCredentials';

/**
 * Generar credenciales.
 *
 * La corrida es idempotente, así que el botón se puede apretar dos veces sin
 * duplicar nada. Pero sobre 284 alumnos eso no basta: antes de apretarlo hay
 * que ver cuántos van a recibir número y cuántos ya lo tenían, porque el admin
 * no puede deshacer una emisión de 284 credenciales leyendo una lista.
 */

function Cifra({
  valor,
  etiqueta,
  tono,
}: {
  valor: number | string;
  etiqueta: string;
  tono?: string;
}) {
  return (
    <Card withBorder padding="md" radius="md">
      <Text fz={28} fw={700} c={tono} lh={1.1}>
        {valor}
      </Text>
      <Text size="sm" c="dimmed" mt={4}>
        {etiqueta}
      </Text>
    </Card>
  );
}

function ResumenCifras({ resumen }: { resumen: ResumenGeneracion }) {
  return (
    <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
      <Cifra valor={resumen.considerados} etiqueta="Alumnos considerados" />
      <Cifra valor={resumen.ya_tenian} etiqueta="Ya tenían credencial" tono="dimmed" />
      <Cifra valor={resumen.emitidos} etiqueta="Reciben número" tono="green.7" />
      <Cifra
        valor={resumen.desde && resumen.hasta ? `${resumen.desde}–${resumen.hasta}` : '—'}
        etiqueta="Rango de números"
      />
    </SimpleGrid>
  );
}

export function CredentialsPage() {
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [hecho, setHecho] = useState<ResumenGeneracion | null>(null);

  const { data: categorias, isLoading: cargandoCategorias } = useGetCategories();
  const { data: previa, isLoading: cargandoPrevia } = useVistaPreviaGeneracion(categoryId);
  const generar = useGenerarCredenciales();

  const opcionesCategoria = useMemo(
    () => [
      { value: '', label: 'Toda la academia' },
      ...((categorias || []) as Array<{ id: string; name: string }>).map((c) => ({
        value: c.id,
        label: c.name,
      })),
    ],
    [categorias],
  );

  const nombreCategoria =
    opcionesCategoria.find((o) => o.value === (categoryId ?? ''))?.label ??
    'Toda la academia';

  const confirmarYGenerar = () => {
    if (!previa || previa.emitidos === 0) return;

    modals.openConfirmModal({
      title: 'Generar credenciales',
      children: (
        <Stack gap="xs">
          <Text size="sm">
            Se van a emitir <strong>{previa.emitidos}</strong> credenciales en{' '}
            <strong>{nombreCategoria}</strong>, con los números{' '}
            <strong>
              {previa.desde}–{previa.hasta}
            </strong>
            .
          </Text>
          {/* Sin esta guarda la confirmación decía "Los 0 alumnos que ya
              tienen credencial no se tocan", que es ruido en la primera
              corrida, justo cuando la frase importa menos. */}
          {previa.ya_tenian > 0 && (
            <Text size="sm" c="dimmed">
              Los {previa.ya_tenian} alumnos que ya tienen credencial no se tocan:
              su número y su código siguen siendo los mismos.
            </Text>
          )}
        </Stack>
      ),
      labels: { confirm: `Emitir ${previa.emitidos}`, cancel: 'Cancelar' },
      onConfirm: async () => {
        try {
          const resultado = await generar.mutateAsync({ category_id: categoryId || null });
          setHecho(resultado);
          notifications.show({
            color: 'green',
            title: 'Credenciales generadas',
            message: `${resultado.emitidos} alumnos recibieron número.`,
          });
        } catch {
          notifications.show({
            color: 'red',
            title: 'No se generaron las credenciales',
            message: 'Vuelve a intentarlo. Nadie recibió número a medias.',
          });
        }
      },
    });
  };

  if (cargandoCategorias) return <LoadingState />;

  return (
    <Stack gap="lg">
      <PageHeader
        title="Credenciales"
        description="Cada alumno recibe un número y un código QR. Con eso entra a entrenamientos y partidos, y el escaneo deja su asistencia registrada."
      />

      <Card withBorder padding="lg" radius="md">
        <Stack gap="md">
          <Select
            label="Para quién"
            description="Puedes emitir por categoría si quieres entregar en varias tandas."
            data={opcionesCategoria}
            value={categoryId ?? ''}
            onChange={(v) => {
              setCategoryId(v || null);
              setHecho(null);
            }}
            allowDeselect={false}
            maw={360}
          />

          {cargandoPrevia || !previa ? (
            <LoadingState />
          ) : (
            <>
              <ResumenCifras resumen={hecho ?? previa} />

              {hecho ? (
                <Alert
                  color="green"
                  icon={<IconCheck size={18} />}
                  title="Credenciales generadas"
                >
                  <Text size="sm">
                    Se emitieron {hecho.emitidos} credenciales
                    {hecho.desde && hecho.hasta
                      ? `, con los números ${hecho.desde} al ${hecho.hasta}`
                      : ''}
                    . Los {hecho.ya_tenian} que ya tenían no cambiaron.
                  </Text>
                </Alert>
              ) : previa.emitidos === 0 ? (
                <Alert color="gray" icon={<IconInfoCircle size={18} />}>
                  <Text size="sm">
                    Los {previa.considerados} alumnos de {nombreCategoria} ya tienen
                    credencial. No hay nada que emitir.
                  </Text>
                </Alert>
              ) : (
                <Alert color="blue" icon={<IconInfoCircle size={18} />}>
                  <Text size="sm">
                    Correr esto dos veces no duplica nada: solo reciben número los
                    alumnos que todavía no lo tienen.
                  </Text>
                </Alert>
              )}

              <Group>
                <Button
                  leftSection={<IconIdBadge2 size={18} />}
                  onClick={confirmarYGenerar}
                  loading={generar.isPending}
                  disabled={previa.emitidos === 0}
                >
                  {previa.emitidos === 0
                    ? 'Nada que emitir'
                    : `Generar ${previa.emitidos} credenciales`}
                </Button>
              </Group>
            </>
          )}
        </Stack>
      </Card>

      {/* Lo que la pantalla NO puede hacer, dicho antes de que alguien lo busque. */}
      <Card withBorder padding="lg" radius="md">
        <Group gap="sm" mb="sm" align="flex-start">
          <ThemeIcon variant="light" color="orange" size="md" radius="sm">
            <IconAlertTriangle size={16} />
          </ThemeIcon>
          <Text fw={600}>El envío por WhatsApp no es un botón de aquí</Text>
        </Group>
        <List size="sm" spacing="xs" c="dimmed">
          <List.Item>
            No hay un teléfono capturado para los alumnos de esta academia, así que
            no existe a dónde enviar un envío masivo.
          </List.Item>
          <List.Item>
            La credencial se comparte <strong>de una en una</strong> desde la ficha
            del alumno, con el menú de compartir del teléfono: ahí sí aparece
            WhatsApp.
          </List.Item>
          <List.Item>
            El alumno que tiene usuario puede ver su propia credencial al iniciar
            sesión, sin que nadie se la mande.
          </List.Item>
        </List>
      </Card>
    </Stack>
  );
}
