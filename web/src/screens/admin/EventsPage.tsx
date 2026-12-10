import { useState } from 'react';
import {
  Alert,
  Card,
  Group,
  Button,
  Modal,
  Stack,
  Select,
  TextInput,
  SegmentedControl,
  Text,
  Badge,
  ActionIcon,
  Tabs,
} from '@mantine/core';
import { DateInput, TimeInput } from '@mantine/dates';
import { useDisclosure } from '@mantine/hooks';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { modals } from '@mantine/modals';
import { IconPlus, IconTrash, IconBan, IconInfoCircle } from '@tabler/icons-react';
import dayjs from 'dayjs';
import {
  useGetEvents,
  useGetTrainings,
  useGetCancelledSessions,
  useCreateEvent,
  useDeleteEvent,
  useCancelInstance,
} from '../../hooks/useEvents';
import { useGetCategories } from '../../hooks/useCategories';
import { useGetVenues } from '../../hooks/useVenues';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { EmptyState } from '../../components/common/EmptyState';

export function EventsPage() {
  const { data: categories = [] } = useGetCategories();
  const { data: venues = [] } = useGetVenues();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [date, setDate] = useState<Date | null>(new Date());
  const [createOpen, { open, close }] = useDisclosure(false);
  const [tab, setTab] = useState<string | null>('day');

  const dateStr = date ? dayjs(date).format('YYYY-MM-DD') : undefined;
  const { data: trainings = [], isLoading: loadingTrainings } = useGetTrainings({
    category_id: categoryId || undefined,
    date: dateStr,
  });
  const { data: events = [], isLoading: loadingEvents } = useGetEvents({
    category_id: categoryId || undefined,
  });
  const { data: canceladas = [], isLoading: loadingCanceladas } = useGetCancelledSessions();
  const canceladasVisibles = categoryId
    ? canceladas.filter((c: any) => c.category_id === categoryId)
    : canceladas;
  const create = useCreateEvent();
  const del = useDeleteEvent();
  const cancel = useCancelInstance();

  const form = useForm({
    initialValues: {
      name: '',
      category_id: '',
      date: new Date(),
      start_time: '',
      type: 'entrenamiento' as 'entrenamiento' | 'partido',
      description: '',
      venue_id: '',
    },
    validate: {
      name: (v) => (v.trim() ? null : 'Requerido'),
      category_id: (v) => (v ? null : 'Requerido'),
    },
  });

  const onCreate = async (v: typeof form.values) => {
    await create.mutateAsync({
      name: v.name.trim(),
      category_id: v.category_id,
      date: dayjs(v.date).format('YYYY-MM-DD'),
      start_time: v.start_time || undefined,
      type: v.type,
      description: v.description || undefined,
      venue_id: v.venue_id || undefined,
    });
    notifications.show({ color: 'green', message: 'Evento creado' });
    form.reset();
    close();
  };

  const confirmDelete = (id: string) =>
    modals.openConfirmModal({
      title: 'Eliminar evento',
      children: <Text size="sm">¿Eliminar este evento y todas sus instancias?</Text>,
      labels: { confirm: 'Eliminar', cancel: 'Cancelar' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        await del.mutateAsync(id);
        notifications.show({ color: 'green', message: 'Evento eliminado' });
      },
    });

  const confirmCancel = (training: any) =>
    modals.openConfirmModal({
      title: 'Cancelar sesión',
      children: <Text size="sm">¿Cancelar esta sesión?</Text>,
      labels: { confirm: 'Cancelar sesión', cancel: 'Cerrar' },
      confirmProps: { color: 'orange' },
      onConfirm: async () => {
        await cancel.mutateAsync({
          training_id: training.id,
          event_id: training.event_id,
          date: training.date,
        });
        notifications.show({ color: 'green', message: 'Sesión cancelada' });
      },
    });

  return (
    <>
      <PageHeader
        title="Agenda"
        description="Partidos, copas y cancelaciones"
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={open}>
            Nuevo evento
          </Button>
        }
      />
      <Alert icon={<IconInfoCircle size={16} />} variant="light" mb="md">
        El entrenamiento de cada semana se configura en la pestaña <strong>Horario</strong> de cada
        categoría y no aparece aquí. La Agenda es para partidos, copas y lo que se sale de la
        rutina.
      </Alert>

      <Card withBorder padding="md" radius="md" mb="md">
        <Group grow>
          <Select
            label="Categoría"
            placeholder="Todas"
            clearable
            data={categories.map((c: any) => ({ value: c.id, label: c.name }))}
            value={categoryId}
            onChange={setCategoryId}
          />
          <DateInput label="Fecha" value={date} onChange={setDate} />
        </Group>
      </Card>

      <Tabs value={tab} onChange={setTab}>
        <Tabs.List>
          <Tabs.Tab value="day">Día seleccionado</Tabs.Tab>
          <Tabs.Tab value="recurring">Partidos y eventos</Tabs.Tab>
          <Tabs.Tab value="cancelled">
            Cancelaciones
            {canceladasVisibles.length > 0 && (
              <Badge ml="xs" size="sm" color="red" variant="light">
                {canceladasVisibles.length}
              </Badge>
            )}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="day" pt="md">
          {loadingTrainings ? (
            <LoadingState />
          ) : trainings.length === 0 ? (
            <EmptyState description="Sin sesiones para este día." />
          ) : (
            <Stack>
              {trainings.map((t: any) => (
                <Card key={t.id} withBorder padding="md" radius="md">
                  <Group justify="space-between">
                    <div>
                      <Group gap="xs">
                        <Text fw={500}>{t.category?.name || 'Sesión'}</Text>
                        <Badge variant="light" tt="capitalize">
                          {t.type}
                        </Badge>
                        {t.is_cancelled && <Badge color="red">Cancelada</Badge>}
                      </Group>
                      <Text size="xs" c="dimmed">
                        {t.start_time || '—'}
                      </Text>
                    </div>
                    {!t.is_cancelled && (
                      <ActionIcon
                        variant="subtle"
                        color="orange"
                        aria-label="Cancelar"
                        onClick={() => confirmCancel(t)}
                      >
                        <IconBan size={16} />
                      </ActionIcon>
                    )}
                  </Group>
                </Card>
              ))}
            </Stack>
          )}
        </Tabs.Panel>

        <Tabs.Panel value="recurring" pt="md">
          {loadingEvents ? (
            <LoadingState />
          ) : events.length === 0 ? (
            <EmptyState description="Sin partidos ni eventos puntuales. El entrenamiento de cada semana vive en el horario de su categoría." />
          ) : (
            <Stack>
              {events.map((e: any) => (
                <Card key={e.id} withBorder padding="md" radius="md">
                  <Group justify="space-between">
                    <div>
                      <Group gap="xs">
                        <Text fw={500}>{e.category?.name || '—'}</Text>
                        <Badge tt="capitalize" variant="light">
                          {e.type}
                        </Badge>
                      </Group>
                      <Text size="xs" c="dimmed">
                        Inicio: {dayjs(e.date).format('DD MMM YYYY')} {e.start_time || ''}
                      </Text>
                    </div>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label="Eliminar"
                      onClick={() => confirmDelete(e.id)}
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                </Card>
              ))}
            </Stack>
          )}
        </Tabs.Panel>
        <Tabs.Panel value="cancelled" pt="md">
          {loadingCanceladas ? (
            <LoadingState />
          ) : canceladasVisibles.length === 0 ? (
            <EmptyState description="Nada cancelado por delante." />
          ) : (
            <Stack>
              {canceladasVisibles.map((c: any) => (
                <Card key={c.id} withBorder padding="md" radius="md">
                  <Group justify="space-between">
                    <div>
                      <Group gap="xs">
                        <Text fw={500}>{c.category?.name || 'Sesión'}</Text>
                        <Badge color="red" variant="light">
                          Cancelada
                        </Badge>
                      </Group>
                      <Text size="xs" c="dimmed">
                        {dayjs(c.date).format('ddd DD MMM YYYY')}
                        {c.start_time ? ` · ${String(c.start_time).slice(0, 5)}` : ''}
                        {c.venue?.name ? ` · ${c.venue.name}` : ''}
                      </Text>
                    </div>
                  </Group>
                </Card>
              ))}
            </Stack>
          )}
        </Tabs.Panel>

      </Tabs>

      <Modal opened={createOpen} onClose={close} title="Nuevo evento" centered>
        <form onSubmit={form.onSubmit(onCreate)}>
          <Stack>
            <TextInput
              label="Nombre del evento"
              required
              {...form.getInputProps('name')}
            />
            <Select
              label="Categoría"
              required
              data={categories.map((c: any) => ({ value: c.id, label: c.name }))}
              {...form.getInputProps('category_id')}
            />
            <DateInput label="Fecha" required {...form.getInputProps('date')} />
            <TimeInput label="Hora de inicio" {...form.getInputProps('start_time')} />
            <SegmentedControl
              data={[
                { value: 'entrenamiento', label: 'Entrenamiento' },
                { value: 'partido', label: 'Partido' },
              ]}
              {...form.getInputProps('type')}
            />
            <TextInput label="Descripción" {...form.getInputProps('description')} />
            <Select
              label="Cancha (opcional)"
              clearable
              data={venues.map((v: any) => ({ value: v.id, label: v.name }))}
              {...form.getInputProps('venue_id')}
            />
            <Alert icon={<IconInfoCircle size={16} />} variant="light">
              Para el entrenamiento de cada semana no uses esto: se configura en la pestaña
              Horario de la categoría, y así no llena la Agenda.
            </Alert>
            <Button type="submit" loading={create.isPending}>
              Crear
            </Button>
          </Stack>
        </form>
      </Modal>
    </>
  );
}
