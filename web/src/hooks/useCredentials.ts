import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/axios';

/**
 * Credencial del alumno.
 *
 * La generación es una corrida idempotente: `previa` dice qué pasaría y
 * `generar` lo hace. Son dos llamadas al mismo cálculo a propósito, para que
 * el admin vea el número antes de apretar el botón sobre 284 alumnos.
 */

export interface ResumenGeneracion {
  /** Alumnos de la academia (o categoría) que no están inactivos. */
  considerados: number;
  /** Ya tenían número antes. No se tocan. */
  ya_tenian: number;
  /** Números que se emitirían, o que se emitieron. */
  emitidos: number;
  desde: string | null;
  hasta: string | null;
}

export interface Credencial {
  student_id: string;
  full_name: string;
  student_number: string | null;
  credential_token: string | null;
  /** El usuario con el que el alumno entra a la aplicación. Puede no existir. */
  username: string | null;
  category_name: string | null;
  avatar_url: string | null;
  issued_at: string | null;
  revoked_at: string | null;
}

export const useVistaPreviaGeneracion = (categoryId?: string | null, enabled = true) =>
  useQuery({
    queryKey: ['credenciales', 'previa', categoryId ?? 'todas'],
    queryFn: async () => {
      const qs = categoryId ? `?category_id=${categoryId}` : '';
      return (await api.get(`/credentials/preview${qs}`)).data as ResumenGeneracion;
    },
    enabled,
  });

export const useGenerarCredenciales = () => {
  const queryClient = useQueryClient();
  return useMutation<ResumenGeneracion, Error, { category_id?: string | null }>({
    mutationFn: async (payload) =>
      (await api.post('/credentials/generate', payload)).data as ResumenGeneracion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credenciales'] });
      // El número aparece en la ficha del alumno, así que el padrón también
      // queda viejo después de una corrida.
      queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
};

export const useCredencialDeAlumno = (studentId?: string) =>
  useQuery({
    queryKey: ['credenciales', 'alumno', studentId],
    queryFn: async () =>
      (await api.get(`/credentials/student/${studentId}`)).data as Credencial,
    enabled: !!studentId,
  });

/** La credencial del alumno que tiene la sesión abierta. */
export const useMiCredencial = (enabled = true) =>
  useQuery({
    queryKey: ['credenciales', 'mia'],
    queryFn: async () => (await api.get('/credentials/me')).data as Credencial,
    enabled,
  });

/** Las credenciales de los hijos del tutor que tiene la sesión abierta. */
export const useCredencialesDeMisHijos = (enabled = true) =>
  useQuery({
    queryKey: ['credenciales', 'mis-hijos'],
    queryFn: async () =>
      (await api.get('/credentials/my-children')).data as Credencial[],
    enabled,
  });

export const useReemitirCredencial = () => {
  const queryClient = useQueryClient();
  return useMutation<{ student_number: string | null }, Error, string>({
    mutationFn: async (studentId) =>
      (await api.post(`/credentials/student/${studentId}/reissue`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['credenciales'] }),
  });
};

// --- Puerta -----------------------------------------------------------------

export type Veredicto = 'admitido' | 'rechazado';

export interface ResultadoEscaneo {
  verdict: Veredicto;
  /** Por qué se rechazó. Vacío cuando se admite. */
  reason: string | null;
  student: {
    id: string;
    full_name: string;
    student_number: string | null;
    category_name: string | null;
    avatar_url: string | null;
  } | null;
  /** Si el escaneo dejó registrada la asistencia del alumno. */
  attendance_marked: boolean;
  /** La sesión a la que se le puso la asistencia, cuando hubo una. */
  session?: { id: string; date: string; start_time: string | null } | null;
}

export interface EscaneoPayload {
  /** Lo que leyó la cámara. */
  token?: string;
  /** Lo que alguien tecleó cuando la cámara falló. */
  student_number?: string;
  event_kind: 'entrenamiento' | 'evento';
  /** Sin sesión, el backend usa el horario de la categoría del alumno. */
  event_id?: string;
  venue_id?: string | null;
}

/**
 * Resuelve una credencial en la puerta y registra el acceso.
 *
 * No es idempotente a propósito: cada lectura queda registrada, incluidos los
 * rechazos y los intentos repetidos. Esa bitácora es la que responde "¿a qué
 * hora llegó?" cuando alguien reclama.
 */
export const useEscanearCredencial = () => {
  const queryClient = useQueryClient();
  return useMutation<ResultadoEscaneo, Error, EscaneoPayload>({
    mutationFn: async (payload) =>
      (await api.post('/credentials/scan', payload)).data as ResultadoEscaneo,
    onSuccess: (resultado) => {
      // El pase de lista de ese día cambió si el escaneo marcó asistencia.
      if (resultado.attendance_marked) {
        queryClient.invalidateQueries({ queryKey: ['attendances'] });
      }
    },
  });
};
