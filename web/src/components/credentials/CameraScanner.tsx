'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Group, Stack, Text } from '@mantine/core';
import { IconCamera, IconCameraOff, IconKeyboard } from '@tabler/icons-react';

/**
 * La cámara del dispositivo de quien está en la puerta.
 *
 * No hay un lector fijo ni una estación dedicada: escanea el admin o el
 * profesor con el teléfono que trae en la mano. De ahí salen dos requisitos que
 * no son opcionales:
 *
 * 1. `getUserMedia` no existe en un origen inseguro. Una sede servida por HTTP
 *    no puede escanear, y la pantalla tiene que decirlo en lugar de quedarse
 *    en blanco.
 * 2. Si la cámara falla —permiso negado, lente roto, navegador sin
 *    `BarcodeDetector`— la fila no se detiene: se teclea el número. Por eso el
 *    número se diseñó corto y dictable.
 */

type Estado = 'inicial' | 'pidiendo' | 'activa' | 'negada' | 'sin-soporte' | 'origen-inseguro';

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opciones: { formats: string[] }) => BarcodeDetectorLike;
  }
}

export function CameraScanner({
  onLectura,
  onPedirManual,
  pausado,
}: {
  onLectura: (token: string) => void;
  onPedirManual: () => void;
  /** Mientras se muestra un veredicto no se sigue leyendo. */
  pausado?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const bucleRef = useRef<number | null>(null);
  const [estado, setEstado] = useState<Estado>('inicial');
  const [detalle, setDetalle] = useState<string | null>(null);

  const detener = useCallback(() => {
    if (bucleRef.current !== null) {
      window.clearTimeout(bucleRef.current);
      bucleRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => detener, [detener]);

  const activar = async () => {
    // `window.isSecureContext` es exactamente la condición que decide si
    // `getUserMedia` existe. Comprobarlo antes evita un error ilegible.
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setEstado('origen-inseguro');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setEstado('sin-soporte');
      setDetalle('Este navegador no da acceso a la cámara.');
      return;
    }

    setEstado('pidiendo');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // La cámara de atrás es la que apunta a la credencial.
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setEstado('activa');
    } catch (err) {
      const nombre = (err as DOMException)?.name;
      setEstado('negada');
      setDetalle(
        nombre === 'NotFoundError'
          ? 'Este dispositivo no tiene cámara.'
          : 'El navegador negó el permiso de cámara.',
      );
    }
  };

  // Lectura del QR con el detector nativo. Si no existe, la cámara sigue
  // sirviendo de visor pero el número se teclea.
  useEffect(() => {
    if (estado !== 'activa' || pausado) return;
    const Detector = typeof window !== 'undefined' ? window.BarcodeDetector : undefined;
    if (!Detector) {
      setDetalle('Este navegador no decodifica QR: teclea el número.');
      return;
    }

    const detector = new Detector({ formats: ['qr_code'] });
    let vivo = true;

    const leer = async () => {
      if (!vivo || !videoRef.current || videoRef.current.readyState < 2) {
        bucleRef.current = window.setTimeout(leer, 300);
        return;
      }
      try {
        const codigos = await detector.detect(videoRef.current);
        const valor = codigos[0]?.rawValue?.trim();
        if (valor) {
          onLectura(valor);
          return; // El padre pausa mientras muestra el veredicto.
        }
      } catch {
        // Un cuadro ilegible no es un error: se intenta con el siguiente.
      }
      bucleRef.current = window.setTimeout(leer, 300);
    };

    leer();
    return () => {
      vivo = false;
      if (bucleRef.current !== null) window.clearTimeout(bucleRef.current);
    };
  }, [estado, pausado, onLectura]);

  if (estado === 'activa') {
    return (
      <Stack gap="xs">
        <Card withBorder padding={0} radius="md" style={{ overflow: 'hidden' }}>
          <video
            ref={videoRef}
            data-testid="visor-camara"
            playsInline
            muted
            style={{ width: '100%', maxHeight: 320, objectFit: 'cover', display: 'block' }}
          />
        </Card>
        {detalle && (
          <Text size="xs" c="dimmed">
            {detalle}
          </Text>
        )}
        <Group gap="xs">
          <Button
            variant="light"
            size="xs"
            leftSection={<IconKeyboard size={14} />}
            onClick={onPedirManual}
          >
            Teclear el número
          </Button>
          <Button variant="subtle" size="xs" color="gray" onClick={() => {
            detener();
            setEstado('inicial');
          }}>
            Apagar cámara
          </Button>
        </Group>
      </Stack>
    );
  }

  return (
    <Stack gap="sm">
      {estado === 'origen-inseguro' && (
        <Alert color="red" icon={<IconCameraOff size={18} />} title="Aquí no se puede escanear">
          <Text size="sm">
            El navegador solo da acceso a la cámara en una conexión segura. Esta
            sede está servida por HTTP, así que hay que entrar por HTTPS o
            registrar la asistencia tecleando el número.
          </Text>
        </Alert>
      )}

      {(estado === 'negada' || estado === 'sin-soporte') && (
        <Alert color="orange" icon={<IconCameraOff size={18} />} title="Sin cámara">
          <Text size="sm">{detalle} La fila no se detiene: teclea el número.</Text>
        </Alert>
      )}

      <Group gap="sm">
        {estado !== 'origen-inseguro' && (
          <Button
            leftSection={<IconCamera size={18} />}
            onClick={activar}
            loading={estado === 'pidiendo'}
            data-testid="activar-camara"
          >
            Activar cámara
          </Button>
        )}
        <Button
          variant="light"
          leftSection={<IconKeyboard size={18} />}
          onClick={onPedirManual}
          data-testid="teclear-numero"
        >
          Teclear el número
        </Button>
      </Group>

      {estado === 'inicial' && (
        <Text size="xs" c="dimmed">
          El navegador pide permiso una sola vez por dispositivo. Escanea quien
          está en la puerta, con su propio teléfono.
        </Text>
      )}
    </Stack>
  );
}
