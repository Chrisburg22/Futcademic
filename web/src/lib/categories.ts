import type { Category, CategoryStatus } from '../types';

/** Colores sugeridos para la categoría: la paleta del tema más contrastes. */
export const COLORES_CATEGORIA = [
  '#198d4b',
  '#42a067',
  '#0b7285',
  '#1971c2',
  '#5f3dc4',
  '#9c36b5',
  '#c2255c',
  '#e03131',
  '#e8590c',
  '#f08c00',
  '#5c940d',
  '#495057',
];

export const ESTADOS_CATEGORIA: Record<
  CategoryStatus,
  { label: string; color: string; ayuda: string }
> = {
  activa: {
    label: 'Activa',
    color: 'green',
    ayuda: 'Aparece en los selectores de alumnos, agenda y asistencias.',
  },
  inactiva: {
    label: 'Inactiva',
    color: 'gray',
    ayuda: 'Pausada: se conserva todo, pero deja de ofrecerse como opción nueva.',
  },
  archivada: {
    label: 'Archivada',
    color: 'orange',
    ayuda: 'Fuera del listado. El historial de asistencias y pagos se mantiene.',
  },
};

/** Años que se ofrecen como sugerencia; el campo acepta cualquier texto. */
export const ANIOS_SUGERIDOS = Array.from({ length: 25 }, (_, i) =>
  String(new Date().getFullYear() - i),
);

/**
 * La generación tal como la escribió la academia: un año ("2015"), un rango
 * ("2014-2015") o un grupo sin año ("Porteros").
 */
export const formatearGeneracion = (categoria?: Pick<Category, 'birth_year'> | null) =>
  categoria?.birth_year?.trim() || '—';

export const formatearMensualidad = (monto?: number | null) =>
  monto == null ? '—' : `$${Number(monto).toLocaleString('es-MX')}`;

/** "12" o "12/20" cuando la categoría tiene aforo. */
export const formatearOcupacion = (
  categoria: Pick<Category, 'students_count' | 'max_students'>,
) => {
  const alumnos = categoria.students_count ?? 0;
  return categoria.max_students ? `${alumnos}/${categoria.max_students}` : String(alumnos);
};

export const estaLlena = (categoria: Pick<Category, 'students_count' | 'max_students'>) =>
  !!categoria.max_students && (categoria.students_count ?? 0) >= categoria.max_students;

/** Mensaje de error de la API, o uno genérico. */
export const mensajeDeError = (error: any, porDefecto: string) =>
  error?.response?.data?.error || porDefecto;

// --- Horario de entrenamiento ----------------------------------------------
//
// Los bloques viven en `category_schedules` y gobiernan los eventos de
// entrenamiento. La Agenda ya no muestra esta rutina: solo partidos, copas y
// cancelaciones. Ver docs/product/PRD-HORARIO-CATEGORIA.md

/** Índice = `day_of_week` (0 = domingo), como en el backend. */
export const DIAS_SEMANA = [
  { valor: 0, corto: 'Dom', largo: 'Domingo' },
  { valor: 1, corto: 'Lun', largo: 'Lunes' },
  { valor: 2, corto: 'Mar', largo: 'Martes' },
  { valor: 3, corto: 'Mié', largo: 'Miércoles' },
  { valor: 4, corto: 'Jue', largo: 'Jueves' },
  { valor: 5, corto: 'Vie', largo: 'Viernes' },
  { valor: 6, corto: 'Sáb', largo: 'Sábado' },
];

export const DURACION_DEFECTO_MIN = 90;

/**
 * Semanas que el backend mantiene materializadas por delante. Ventana rodante:
 * no hay temporada ni fecha de corte. Debe coincidir con `VENTANA_SEMANAS` de
 * `backend/api/services/schedule.ts`.
 */
export const VENTANA_SEMANAS = 8;

export const etiquetaDia = (dia: number, largo = false) => {
  const encontrado = DIAS_SEMANA[dia];
  if (!encontrado) return '—';
  return largo ? encontrado.largo : encontrado.corto;
};

/** `17:00` de un `time` de Postgres, que puede llegar como `17:00:00`. */
export const horaCorta = (valor?: string | null) =>
  valor ? String(valor).slice(0, 5) : '';

/** "1 h 30 min", "45 min", "2 h". */
export const formatearDuracion = (minutos?: number | null) => {
  const total = Number(minutos ?? 0);
  if (!total) return '—';
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  if (horas && resto) return `${horas} h ${resto} min`;
  if (horas) return `${horas} h`;
  return `${resto} min`;
};

/** La hora de fin, para que el admin vea el bloque completo. */
export const horaFin = (inicio: string, minutos: number) => {
  const [hh, mm] = horaCorta(inicio).split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return '';
  const fin = new Date(2000, 0, 1, hh, mm + Number(minutos || 0));
  return `${String(fin.getHours()).padStart(2, '0')}:${String(fin.getMinutes()).padStart(2, '0')}`;
};

/** "Lun 17:00 – 18:30". */
export const formatearBloque = (bloque: {
  day_of_week: number;
  start_time: string;
  duration_minutes: number;
}) => {
  const inicio = horaCorta(bloque.start_time);
  const fin = horaFin(bloque.start_time, bloque.duration_minutes);
  return `${etiquetaDia(bloque.day_of_week)} ${inicio}${fin ? ` – ${fin}` : ''}`;
};
