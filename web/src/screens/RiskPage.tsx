'use client';

import { useState } from 'react';
import { Badge, Button, Card, Group, SimpleGrid, Table, Text } from '@mantine/core';
import { IconAlertTriangle, IconCheck, IconPhone } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useMiningRisk, type RiskRow } from '../hooks/useMining';
import { PageHeader } from '../components/common/PageHeader';
import { LoadingState } from '../components/common/LoadingState';
import { EmptyState } from '../components/common/EmptyState';
import { CategoryFilter } from '../components/mining/CategoryFilter';

const COLOR: Record<RiskRow['nivel'], string> = { alto: 'red', medio: 'yellow', bajo: 'green' };

function motivo(r: RiskRow) {
  if (r.racha >= 3) return `${r.racha} faltas seguidas · baja probable`;
  if (r.racha === 2) return '2 faltas seguidas';
  if (r.racha === 1) return 'Faltó la última sesión';
  return `Vino ${r.ultimas3} de las últimas ${Math.min(3, r.sesiones)}`;
}

function leerLlamados(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem('riesgo-llamados') || '{}');
  } catch {
    return {};
  }
}

/** Lista de riesgo de falta para la próxima sesión (KDD paso 7), por academia. */
export function RiskPage() {
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const { data: filas = [], isLoading } = useMiningRisk(categoryId);
  const [llamados, setLlamados] = useState<Record<string, string>>(leerLlamados);

  const marcar = (id: string) => {
    const next = { ...llamados, [id]: dayjs().format('YYYY-MM-DD') };
    setLlamados(next);
    try {
      localStorage.setItem('riesgo-llamados', JSON.stringify(next));
    } catch {
      /* sin almacenamiento: queda solo en memoria */
    }
  };

  const altos = filas.filter((f) => f.nivel === 'alto').length;
  const medios = filas.filter((f) => f.nivel === 'medio').length;
  const pendientes = filas.filter((f) => f.accion === 'llamar' && !llamados[f.student_id]).length;
  const marcado = filas.length ? Math.round(((altos + medios) / filas.length) * 100) : 0;

  return (
    <>
      <PageHeader
        title="Riesgo de falta"
        description="Quién podría faltar a la próxima sesión, según su racha de faltas"
        actions={<CategoryFilter value={categoryId} onChange={setCategoryId} />}
      />
      <SimpleGrid cols={{ base: 2, sm: 4 }} mb="md">
        <Card withBorder radius="md"><Text size="sm" c="dimmed">Riesgo alto</Text><Text fz={26} fw={600} c="red">{altos}</Text></Card>
        <Card withBorder radius="md"><Text size="sm" c="dimmed">Riesgo medio</Text><Text fz={26} fw={600} c="yellow.7">{medios}</Text></Card>
        <Card withBorder radius="md"><Text size="sm" c="dimmed">Llamadas pendientes</Text><Text fz={26} fw={600}>{pendientes}</Text></Card>
        <Card withBorder radius="md"><Text size="sm" c="dimmed">Plantilla marcada</Text><Text fz={26} fw={600}>{marcado} %</Text></Card>
      </SimpleGrid>

      {isLoading ? (
        <LoadingState />
      ) : filas.length === 0 ? (
        <EmptyState description="Aún no hay asistencias para calcular el riesgo." />
      ) : (
        <Card withBorder radius="md" p={0}>
          <Table verticalSpacing="sm" horizontalSpacing="md" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Riesgo</Table.Th>
                <Table.Th>Alumno</Table.Th>
                <Table.Th>Racha</Table.Th>
                <Table.Th>Motivo</Table.Th>
                <Table.Th>Acción</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {filas.map((f) => (
                <Table.Tr key={f.student_id}>
                  <Table.Td><Badge color={COLOR[f.nivel]} variant="light" tt="capitalize">{f.nivel}</Badge></Table.Td>
                  <Table.Td>
                    <Text size="sm" fw={500}>{f.full_name || 'Alumno'}</Text>
                    {f.edad != null && <Text size="xs" c="dimmed">{f.edad} años</Text>}
                  </Table.Td>
                  <Table.Td><Text fw={600}>{f.racha}</Text></Table.Td>
                  <Table.Td><Text size="sm" c="dimmed">{motivo(f)}</Text></Table.Td>
                  <Table.Td>
                    {f.accion === 'administracion' ? (
                      <Badge color="red" variant="outline" leftSection={<IconAlertTriangle size={12} />}>Administración</Badge>
                    ) : f.accion === 'llamar' ? (
                      llamados[f.student_id] ? (
                        <Group gap={4}><IconCheck size={14} color="green" /><Text size="xs" c="green">Llamado</Text></Group>
                      ) : (
                        <Button size="xs" variant="light" leftSection={<IconPhone size={14} />} onClick={() => marcar(f.student_id)}>
                          Marcar llamado
                        </Button>
                      )
                    ) : (
                      <Text size="xs" c="dimmed">Sin acción</Text>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      )}
      <Text size="xs" c="dimmed" mt="sm">
        Regla del análisis de asistencias de tu academia: racha ≥ 1 → llamar a los padres · racha ≥ 3 → lo atiende la administración.
      </Text>
    </>
  );
}
