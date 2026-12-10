import { useQuery } from '@tanstack/react-query';
import { api } from '../api/axios';

/** Minería de asistencias de la academia del usuario (el backend filtra por school_id). */
export type MiningSummary = {
  filas: number;
  alumnos: number;
  sesiones: number;
  faltas: number;
  tasa_falta: number;
  p_falta_por_racha: { racha: number; mas: boolean; filas: number; p_falta: number }[];
  regla_racha: { llamadas: number; faltas_atrapadas: number; precision: number; recall: number };
};

export type RiskRow = {
  student_id: string;
  full_name: string | null;
  category_id: string | null;
  edad: number | null;
  racha: number;
  ultimas3: number;
  sesiones: number;
  ultima_fecha: string;
  nivel: 'alto' | 'medio' | 'bajo';
  accion: 'administracion' | 'llamar' | 'ninguna';
};

const params = (categoryId?: string | null) => (categoryId ? { category_id: categoryId } : undefined);

export const useMiningSummary = (categoryId?: string | null) =>
  useQuery<MiningSummary>({
    queryKey: ['mining', 'summary', categoryId ?? 'todas'],
    queryFn: async () => (await api.get('/mining/summary', { params: params(categoryId) })).data,
  });

export const useMiningRisk = (categoryId?: string | null) =>
  useQuery<RiskRow[]>({
    queryKey: ['mining', 'risk', categoryId ?? 'todas'],
    queryFn: async () => (await api.get('/mining/risk', { params: params(categoryId) })).data,
  });

/** Descarga la vista minable anónima de la academia (para abrirla en Orange). */
export async function descargarVistaMinable(categoryId?: string | null) {
  const res = await api.get('/mining/vista.csv', { params: params(categoryId), responseType: 'blob' });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'vista_minable.csv';
  a.click();
  URL.revokeObjectURL(url);
}
