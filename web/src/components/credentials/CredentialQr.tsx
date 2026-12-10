'use client';

import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

/**
 * El QR se dibuja en el navegador a partir del token.
 *
 * La alternativa era pedirlo como imagen a una ruta del backend, pero un `<img>`
 * no manda cabecera de autorización: o la ruta queda abierta —y entonces
 * cualquiera que adivine un id se baja el código de un alumno— o la imagen
 * llega 401. Dibujarlo aquí evita las dos cosas: el token ya viajó dentro de la
 * respuesta autenticada de la credencial.
 */
export function CredentialQr({
  token,
  size = 180,
}: {
  token: string;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const lienzo = ref.current;
    if (!lienzo) return;
    QRCode.toCanvas(lienzo, token, {
      width: size,
      // Margen mínimo: la credencial impresa ya tiene su propio blanco
      // alrededor, y un margen doble reduce el área útil del código.
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#121614ff', light: '#ffffffff' },
    }).catch(() => undefined);
  }, [token, size]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      data-testid="qr-credencial"
      role="img"
      aria-label="Código QR de la credencial"
      style={{ display: 'block' }}
    />
  );
}
