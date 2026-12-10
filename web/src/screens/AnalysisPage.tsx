'use client';

import { useState } from 'react';
import { Button, Card, Group, Progress, SimpleGrid, Table, Text, Title } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { useAuth } from '../contexts/AuthContext';
import { descargarVistaMinable, useMiningSummary } from '../hooks/useMining';
import { PageHeader } from '../components/common/PageHeader';
import { LoadingState } from '../components/common/LoadingState';
import { EmptyState } from '../components/common/EmptyState';
import { CategoryFilter } from '../components/mining/CategoryFilter';

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Análisis y minería de asistencias de la academia (KDD pasos 2–7 aplicados a sus propios datos). */
export function AnalysisPage() {
  const { profile } = useAuth();
  const esAdmin = profile?.role === 'admin' || profile?.role === 'super_admin';
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const { data, isLoading } = useMiningSummary(categoryId);
  const [bajando, setBajando] = useState(false);

  const bajar = async () => {
    setBajando(true);
    try {
      await descargarVistaMinable(categoryId);
    } catch {
      notifications.show({ color: 'red', message: 'No se pudo descargar la vista minable. Inténtalo de nuevo.' });
    } finally {
      setBajando(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Análisis de datos"
        description="Qué dicen las asistencias de tu academia sobre quién va a faltar"
        actions={
          <Group>
            <CategoryFilter value={categoryId} onChange={setCategoryId} />
            {esAdmin && (
              <Button variant="light" leftSection={<IconDownload size={16} />} loading={bajando} onClick={bajar}>
                Vista minable (CSV)
              </Button>
            )}
          </Group>
        }
      />
      {isLoading ? (
        <LoadingState />
      ) : !data || data.filas === 0 ? (
        <EmptyState description="Hacen falta al menos dos pases de lista por alumno para empezar el análisis." />
      ) : (
        <>
          <SimpleGrid cols={{ base: 2, sm: 4 }} mb="md">
            <Card withBorder radius="md"><Text size="sm" c="dimmed">Filas analizadas</Text><Text fz={26} fw={600}>{data.filas}</Text><Text size="xs" c="dimmed">una por alumno y sesión</Text></Card>
            <Card withBorder radius="md"><Text size="sm" c="dimmed">Alumnos</Text><Text fz={26} fw={600}>{data.alumnos}</Text></Card>
            <Card withBorder radius="md"><Text size="sm" c="dimmed">Fechas de sesión</Text><Text fz={26} fw={600}>{data.sesiones}</Text></Card>
            <Card withBorder radius="md"><Text size="sm" c="dimmed">Sesiones con falta</Text><Text fz={26} fw={600} c="orange.7">{pct(data.tasa_falta)}</Text><Text size="xs" c="dimmed">{data.faltas} faltas</Text></Card>
          </SimpleGrid>

          <SimpleGrid cols={{ base: 1, md: 2 }}>
            <Card withBorder radius="md">
              <Title order={4} mb={4}>Una falta anuncia la siguiente</Title>
              <Text size="sm" c="dimmed" mb="md">Probabilidad de faltar según las faltas seguidas que trae el alumno.</Text>
              <Table verticalSpacing="xs">
                <Table.Thead>
                  <Table.Tr><Table.Th>Racha</Table.Th><Table.Th>Casos</Table.Th><Table.Th w="50%">Faltó</Table.Th></Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.p_falta_por_racha.map((r) => (
                    <Table.Tr key={r.racha}>
                      <Table.Td fw={600}>{r.mas ? '3 o más' : r.racha}</Table.Td>
                      <Table.Td>{r.filas}</Table.Td>
                      <Table.Td>
                        <Group gap="xs" wrap="nowrap">
                          <Progress value={r.p_falta * 100} color={r.p_falta >= 0.5 ? 'red' : r.p_falta >= 0.25 ? 'yellow' : 'green'} w="70%" />
                          <Text size="sm">{pct(r.p_falta)}</Text>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Card>

            <Card withBorder radius="md">
              <Title order={4} mb={4}>Regla «racha ≥ 1 → llamar»</Title>
              <Text size="sm" c="dimmed" mb="md">Cómo habría funcionado en tu academia llamar a quien faltó la sesión anterior.</Text>
              <SimpleGrid cols={2}>
                <div><Text size="sm" c="dimmed">Llamadas</Text><Text fz={22} fw={600}>{data.regla_racha.llamadas}</Text></div>
                <div><Text size="sm" c="dimmed">Faltas atrapadas</Text><Text fz={22} fw={600}>{data.regla_racha.faltas_atrapadas} de {data.faltas}</Text></div>
                <div><Text size="sm" c="dimmed">Llamadas útiles</Text><Text fz={22} fw={600}>{pct(data.regla_racha.precision)}</Text></div>
                <div><Text size="sm" c="dimmed">Faltas detectadas</Text><Text fz={22} fw={600}>{pct(data.regla_racha.recall)}</Text></div>
              </SimpleGrid>
              <Text size="xs" c="dimmed" mt="md">
                La primera falta de un alumno regular no se ve venir solo con asistencias.
              </Text>
            </Card>
          </SimpleGrid>
          <Text size="xs" c="dimmed" mt="sm">
            Calculado solo con las asistencias de tu academia. Cada fila usa únicamente las sesiones anteriores, sin mirar el futuro.
          </Text>
        </>
      )}
    </>
  );
}
