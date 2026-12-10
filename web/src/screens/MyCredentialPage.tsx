'use client';

import { Alert, Badge, Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconIdBadge2, IconShare2 } from '@tabler/icons-react';
import { PageHeader } from '../components/common/PageHeader';
import { LoadingState } from '../components/common/LoadingState';
import { CredentialQr } from '../components/credentials/CredentialQr';
import { useMiCredencial } from '../hooks/useCredentials';

/**
 * Mi credencial, en la sesión del alumno.
 *
 * Es de solo lectura: el alumno la ve y la muestra, no la edita ni la reemite.
 * Si la pierde, administración la reemite, porque un alumno que puede
 * invalidar su propio código puede invalidarlo a la mitad de la fila.
 *
 * Lleva impreso el usuario con el que entra a la aplicación, pero NO la
 * contraseña: una credencial se fotografía, se presta y se pierde, y con la
 * contraseña encima dejaría la cuenta abierta a quien la recoja.
 */
export function MyCredentialPage() {
  const { data: credencial, isLoading, isError } = useMiCredencial();

  if (isLoading) return <LoadingState />;

  if (isError || !credencial) {
    return (
      <Stack gap="lg">
        <PageHeader title="Mi credencial" />
        <Alert color="orange" icon={<IconAlertTriangle size={18} />} title="Todavía no hay credencial">
          <Text size="sm">
            Administración aún no ha generado tu credencial. En cuanto lo haga,
            aparecerá aquí sin que tengas que hacer nada.
          </Text>
        </Alert>
      </Stack>
    );
  }

  const revocada = !!credencial.revoked_at;

  return (
    <Stack gap="lg">
      <PageHeader
        title="Mi credencial"
        description="Muéstrala en la puerta de los entrenamientos y los partidos."
      />

      {revocada && (
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title="Credencial revocada">
          <Text size="sm">
            Este código ya no abre la puerta. Pide a administración que te reemita
            la credencial; tu número sigue siendo el mismo.
          </Text>
        </Alert>
      )}

      <Card withBorder padding="xl" radius="md" maw={420} data-testid="credencial-alumno">
        <Stack gap="md" align="center">
          <Group gap="xs">
            <IconIdBadge2 size={20} />
            <Text fw={700} tt="uppercase" fz="sm" lts="0.08em">
              Futcademic
            </Text>
          </Group>

          <Stack gap={2} align="center">
            <Title order={3} ta="center">
              {credencial.full_name}
            </Title>
            {credencial.category_name && (
              <Text size="sm" c="dimmed">
                {credencial.category_name}
              </Text>
            )}
          </Stack>

          <Badge size="xl" variant="light" data-testid="numero-alumno">
            {credencial.student_number ?? 'sin número'}
          </Badge>

          {credencial.credential_token && !revocada && (
            <Card withBorder padding="xs" radius="sm">
              <CredentialQr token={credencial.credential_token} />
            </Card>
          )}

          {credencial.username && (
            <Stack gap={0} align="center">
              <Text size="xs" c="dimmed" tt="uppercase" lts="0.06em">
                Tu usuario
              </Text>
              <Text fw={600} data-testid="usuario-alumno">
                {credencial.username}
              </Text>
            </Stack>
          )}
        </Stack>
      </Card>

      {typeof navigator !== 'undefined' && 'share' in navigator && (
        <Group>
          <Button
            variant="light"
            leftSection={<IconShare2 size={18} />}
            onClick={() =>
              navigator
                .share({
                  title: `Credencial de ${credencial.full_name}`,
                  text: `Número de alumno ${credencial.student_number}`,
                })
                .catch(() => undefined)
            }
          >
            Compartir
          </Button>
        </Group>
      )}

      <Text size="xs" c="dimmed" maw={520}>
        Tu número no cambia. Si pierdes la credencial, administración te reemite el
        código y el número sigue siendo el mismo, porque ya está dicho en voz alta
        en la puerta y anotado en las listas.
      </Text>
    </Stack>
  );
}
