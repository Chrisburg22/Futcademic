'use client';

import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AnalysisPage } from '@/screens/AnalysisPage';

export default function Page() {
  return (
    <ProtectedRoute roles={['super_admin', 'admin', 'profesor']}>
      <AnalysisPage />
    </ProtectedRoute>
  );
}
