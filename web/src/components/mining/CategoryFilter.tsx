'use client';

import { Select } from '@mantine/core';
import { useAuth } from '../../contexts/AuthContext';
import { useGetCategories, useGetMyCategories } from '../../hooks/useCategories';

/** Selector de categoría: el profesor solo ve las suyas; vacío = toda la academia. */
export function CategoryFilter({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const { profile } = useAuth();
  const isTeacher = profile?.role === 'profesor';
  const { data: mine = [] } = useGetMyCategories(isTeacher);
  const { data: all = [] } = useGetCategories(!isTeacher);
  const categories = isTeacher ? mine : all;
  return (
    <Select
      aria-label="Categoría"
      placeholder={isTeacher ? 'Mis categorías' : 'Toda la academia'}
      data={categories.map((c) => ({ value: c.id, label: c.name }))}
      value={value}
      onChange={onChange}
      clearable
      w={220}
    />
  );
}
