'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  CopyButton,
  Group,
  List,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconBrandWhatsapp,
  IconCheck,
  IconCopy,
  IconInfoCircle,
  IconMail,
  IconUserPlus,
} from '@tabler/icons-react';
import { BottomSheet } from '../../../components/common/BottomSheet';
import {
  useLinkStudentsParent,
  type LinkParentConflict,
  type LinkParentPayload,
  type LinkParentResult,
} from '../../../hooks/useStudents';
import { mensajeDeError } from '../../../lib/categories';
import { nombreTutor } from '../../../lib/students';
import type { Student } from '../../../types';
import { RELATIONSHIP_OPTIONS } from '../../enrollment/labels';

type Props = {
  opened: boolean;
  onClose: () => void;
  /** Uno o varios alumnos (hermanos) que comparten tutor. */
  students: Student[];
  /** Usuarios con rol `padre` de la academia. */
  parents: any[];
  /** Ids que no se pudieron vincular, para que el llamador rehaga la selección. */
  onDone?: (resultado: LinkParentResult) => void;
};

type Modo = 'existente' | 'nuevo';

/**
 * Conecta a un tutor con alumnos que ya existen: lo invita si es nuevo, o
 * reutiliza su cuenta si ya es tutor en la academia (el caso de los hermanos).
 *
 * La decisión de reutilizar o invitar la toma el backend, no esta pantalla:
 * `GET /users` no devuelve el correo, así que el panel no puede saber si una
 * dirección ya tiene cuenta. Lo que llega de vuelta en `reused` es lo que manda.
 */
export function LinkParentModal({ opened, onClose, students, parents, onDone }: Props) {
  const vincular = useLinkStudentsParent();
  const [modo, setModo] = useState<Modo>('nuevo');
  const [resultado, setResultado] = useState<LinkParentResult | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);

  const form = useForm({
    initialValues: {
      parent_id: '',
      email: '',
      full_name: '',
      phone: '',
      relationship: '',
    },
    validate: {
      parent_id: (v) => (modo === 'existente' && !v ? 'Elige un tutor' : null),
      email: (v) =>
        modo === 'nuevo' && !/^\S+@\S+\.\S+$/.test(v.trim()) ? 'Correo inválido' : null,
      full_name: (v) => (modo === 'nuevo' && !v.trim() ? 'Requerido' : null),
    },
  });

  useEffect(() => {
    if (!opened) return;
    setModo(parents.length ? 'existente' : 'nuevo');
    setResultado(null);
    setErrorGeneral(null);
    form.reset();
    // Reiniciar al abrir: el modal se reutiliza para distintos alumnos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const opcionesTutor = useMemo(
    () =>
      parents.map((p: any) => ({
        value: p.id,
        label: p.full_name || [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Sin nombre',
      })),
    [parents],
  );

  const conTutor = students.filter((a) => a.parent_id);
  const varios = students.length > 1;

  const enviar = async (valores: typeof form.values, replace_existing = false) => {
    setErrorGeneral(null);

    const payload: LinkParentPayload = {
      student_ids: students.map((a) => a.id),
      relationship: valores.relationship || null,
      replace_existing,
      ...(modo === 'existente'
        ? { parent_id: valores.parent_id }
        : {
            email: valores.email.trim(),
            full_name: valores.full_name.trim(),
            phone: valores.phone.trim() || undefined,
          }),
    };

    try {
      const res = await vincular.mutateAsync(payload);
      cerrarConExito(res);
    } catch (error: any) {
      const datos = error?.response?.data;

      if (datos?.code === 'student_has_other_parent') {
        confirmarReemplazo(datos.conflicts || [], valores);
        return;
      }

      setErrorGeneral(mensajeDeError(error, 'No se pudo conectar al tutor.'));
    }
  };

  /**
   * El reemplazo se confirma con lo que dice el servidor, no con la caché: el
   * 409 trae quién es el tutor actual de cada alumno en este momento.
   */
  const confirmarReemplazo = (conflicts: LinkParentConflict[], valores: typeof form.values) =>
    modals.openConfirmModal({
      title: conflicts.length > 1 ? 'Reemplazar los tutores actuales' : 'Reemplazar al tutor actual',
      children: (
        <Stack gap="xs">
          <List size="sm" spacing={4}>
            {conflicts.map((c) => (
              <List.Item key={c.student_id}>
                <Text size="sm">
                  <strong>{c.full_name}</strong> ya tiene a{' '}
                  <strong>{c.current_parent.full_name}</strong> como tutor.
                </Text>
              </List.Item>
            ))}
          </List>
          <Text size="sm" c="dimmed">
            {conflicts.length > 1 ? 'Esos tutores dejarán' : 'Ese tutor dejará'} de ver la
            información de {conflicts.length > 1 ? 'esos alumnos' : 'ese alumno'}. Su cuenta no se
            borra.
          </Text>
        </Stack>
      ),
      labels: { confirm: 'Reemplazar tutor', cancel: 'Cancelar' },
      confirmProps: { color: 'red' },
      onConfirm: () => enviar(valores, true),
    });

  const cerrarConExito = (res: LinkParentResult) => {
    onDone?.(res);

    // Solo queda algo que enseñar si hay un enlace que compartir o algo falló.
    const hayQueMostrar = (res.created && !res.emailSent) || res.failed.length > 0 || !res.emailSent;

    if (hayQueMostrar) {
      setResultado(res);
      return;
    }

    notifications.show({
      color: 'green',
      message: res.reused
        ? `${res.parent.full_name} ya tenía cuenta: se le avisó por correo.`
        : `Invitación enviada a ${res.parent.email}.`,
    });
    onClose();
  };

  const tituloResultado = resultado?.created
    ? 'Cuenta creada'
    : resultado?.reused
      ? 'Tutor vinculado'
      : 'Listo';

  return (
    <BottomSheet
      opened={opened}
      onClose={onClose}
      size="auto"
      title={resultado ? tituloResultado : varios ? 'Conectar un padre con varios alumnos' : 'Conectar padre'}
      description={
        resultado
          ? undefined
          : varios
            ? `Se vinculará el mismo tutor con ${students.length} alumnos.`
            : students[0]?.full_name
      }
      primaryAction={
        resultado
          ? { label: 'Entendido', onClick: onClose }
          : {
              label: 'Conectar',
              loading: vincular.isPending,
              leftIcon: <IconUserPlus size={18} />,
              onClick: () => {
                if (!form.validate().hasErrors) enviar(form.values);
              },
            }
      }
      secondaryAction={resultado ? undefined : { label: 'Cancelar', onClick: onClose }}
    >
      {resultado ? (
        <Resultado resultado={resultado} students={students} />
      ) : (
        <Stack gap="md">
          {varios && (
            <Group gap={6}>
              {students.map((a) => (
                <Badge key={a.id} variant="light" color="gray">
                  {a.full_name}
                </Badge>
              ))}
            </Group>
          )}

          {conTutor.length > 0 && (
            <Alert color="orange" variant="light" icon={<IconAlertTriangle size={16} />}>
              {conTutor.length === 1 ? (
                <>
                  <strong>{conTutor[0].full_name}</strong> ya tiene a{' '}
                  <strong>{nombreTutor(conTutor[0])}</strong> como tutor. Se te pedirá confirmar
                  antes de reemplazarlo.
                </>
              ) : (
                <>
                  {conTutor.length} de los alumnos ya tienen tutor. Se te pedirá confirmar antes de
                  reemplazarlos.
                </>
              )}
            </Alert>
          )}

          {parents.length > 0 && (
            <SegmentedControl
              fullWidth
              value={modo}
              onChange={(v) => {
                setModo(v as Modo);
                setErrorGeneral(null);
              }}
              data={[
                { value: 'existente', label: 'Tutor registrado' },
                { value: 'nuevo', label: 'Invitar nuevo' },
              ]}
            />
          )}

          {modo === 'existente' ? (
            <Select
              label="Tutor"
              placeholder="Busca por nombre"
              searchable
              data={opcionesTutor}
              {...form.getInputProps('parent_id')}
            />
          ) : (
            <>
              <TextInput
                label="Correo del tutor"
                placeholder="correo@ejemplo.com"
                type="email"
                description="Si ya es tutor en la academia, solo se le añade este alumno."
                {...form.getInputProps('email')}
              />
              <TextInput
                label="Nombre completo"
                placeholder="Ana Pérez López"
                {...form.getInputProps('full_name')}
              />
              <TextInput
                label="Celular"
                placeholder="10 dígitos"
                {...form.getInputProps('phone')}
              />
            </>
          )}

          <Select
            label="Parentesco"
            placeholder="Opcional"
            clearable
            data={RELATIONSHIP_OPTIONS}
            {...form.getInputProps('relationship')}
          />

          {errorGeneral && (
            <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
              {errorGeneral}
            </Alert>
          )}
        </Stack>
      )}
    </BottomSheet>
  );
}

/**
 * Pantalla de cierre. Solo aparece cuando hay algo que hacer: un enlace que
 * compartir a mano porque el correo no salió, o alumnos que fallaron.
 */
function Resultado({ resultado, students }: { resultado: LinkParentResult; students: Student[] }) {
  const nombres = new Map(students.map((a) => [a.id, a.full_name]));
  const vinculados = resultado.linked.length;
  const whatsapp = resultado.activationLink
    ? `https://wa.me/?text=${encodeURIComponent(
        `Hola, activa tu cuenta para seguir a tu hijo en la academia: ${resultado.activationLink}`,
      )}`
    : null;

  return (
    <Stack gap="md">
      <Group gap="xs">
        <ThemeIcon color="green" variant="light" radius="xl">
          <IconCheck size={16} />
        </ThemeIcon>
        <Text size="sm">
          {vinculados === 1
            ? `Se vinculó a ${resultado.parent.full_name} con 1 alumno.`
            : `Se vinculó a ${resultado.parent.full_name} con ${vinculados} alumnos.`}
        </Text>
      </Group>

      {resultado.created && !resultado.emailSent && resultado.activationLink && (
        <Alert color="yellow" variant="light" icon={<IconMail size={16} />}>
          <Stack gap="xs">
            <Text size="sm">
              La cuenta se creó, pero el correo no salió. Comparte este enlace de activación.
            </Text>
            <Text size="xs" style={{ wordBreak: 'break-all' }} c="dimmed">
              {resultado.activationLink}
            </Text>
            <Group gap="xs">
              <CopyButton value={resultado.activationLink}>
                {({ copied, copy }) => (
                  <Button
                    size="xs"
                    variant="light"
                    color={copied ? 'green' : 'blue'}
                    leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                    onClick={copy}
                  >
                    {copied ? 'Copiado' : 'Copiar enlace'}
                  </Button>
                )}
              </CopyButton>
              {whatsapp && (
                <Button
                  size="xs"
                  variant="light"
                  color="teal"
                  component="a"
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  leftSection={<IconBrandWhatsapp size={14} />}
                >
                  WhatsApp
                </Button>
              )}
            </Group>
          </Stack>
        </Alert>
      )}

      {!resultado.created && !resultado.emailSent && (
        <Alert color="blue" variant="light" icon={<IconInfoCircle size={16} />}>
          El vínculo quedó hecho, pero no se pudo avisar por correo. El tutor verá al alumno la
          próxima vez que entre con su cuenta.
        </Alert>
      )}

      {resultado.failed.length > 0 && (
        <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
          <Text size="sm" mb={4}>
            No se pudo vincular:
          </Text>
          <List size="sm" spacing={2}>
            {resultado.failed.map((f) => (
              <List.Item key={f.student_id}>
                {nombres.get(f.student_id) || f.student_id} — {f.message}
              </List.Item>
            ))}
          </List>
        </Alert>
      )}
    </Stack>
  );
}
