import { test, expect } from '@playwright/test';
import { loginAs } from './helpers';

/**
 * Minería por academia: lista de riesgo de falta y análisis de asistencias.
 * Datos ficticios con seudónimos; nunca nombres reales de alumnos.
 */

const CATEGORIES = [
  { id: 'cat1', school_id: 'school-1', name: 'Sub-12', is_active: true },
  { id: 'cat2', school_id: 'school-1', name: 'Sub-15', is_active: true },
];

const fila = (id: string, nombre: string, racha: number, ultimas3: number, edad: number) => ({
  student_id: id,
  full_name: nombre,
  category_id: 'cat1',
  edad,
  racha,
  ultimas3,
  sesiones: 24,
  ultima_fecha: '2026-11-28',
  nivel: racha >= 2 ? 'alto' : racha === 1 ? 'medio' : 'bajo',
  accion: racha >= 3 ? 'administracion' : racha >= 1 ? 'llamar' : 'ninguna',
});

const RISK = [
  fila('s1', 'A112', 4, 0, 11),
  fila('s2', 'A047', 2, 1, 12),
  fila('s3', 'A083', 1, 2, 10),
  fila('s4', 'A019', 1, 2, 13),
  fila('s5', 'A056', 0, 3, 12),
  fila('s6', 'A031', 0, 2, 11),
];

const SUMMARY = {
  filas: 1180,
  alumnos: 62,
  sesiones: 48,
  faltas: 271,
  tasa_falta: 0.23,
  p_falta_por_racha: [
    { racha: 0, filas: 842, faltas: 109, p_falta: 0.13 },
    { racha: 1, filas: 196, faltas: 78, p_falta: 0.4 },
    { racha: 2, filas: 81, faltas: 44, p_falta: 0.54 },
    { racha: 3, filas: 61, faltas: 40, p_falta: 0.66, mas: true },
  ],
  regla_racha: { llamadas: 338, faltas_atrapadas: 162, precision: 0.48, recall: 0.6 },
};

const API = {
  categories: CATEGORIES,
  extra: { '/mining/risk': RISK, '/mining/summary': SUMMARY },
};

const CAPTURAS = '../entrega-mineria/06-app';

test('riesgo de falta: lista con niveles y acciones', async ({ page }) => {
  await loginAs(page, { api: API, goto: '/risk' });
  await expect(page.getByRole('heading', { name: 'Riesgo de falta' })).toBeVisible();
  await expect(page.getByRole('row', { name: /A112/ }).getByText('Administración')).toBeVisible();
  await page.getByRole('row', { name: /A047/ }).getByRole('button', { name: 'Marcar llamado' }).click();
  await expect(page.getByRole('row', { name: /A047/ }).getByText('Llamado')).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/Riesgo de falta (app).png`, fullPage: true });
});

test('análisis de datos: probabilidad por racha y regla', async ({ page }) => {
  await loginAs(page, { api: API, goto: '/analysis' });
  await expect(page.getByRole('heading', { name: 'Análisis de datos' })).toBeVisible();
  await expect(page.getByText('3 o más')).toBeVisible();
  await expect(page.getByText('162 de 271')).toBeVisible();
  await expect(page.getByRole('button', { name: /Vista minable/ })).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/Analisis de datos (app).png`, fullPage: true });
});
