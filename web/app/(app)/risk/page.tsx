'use client';

import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { RiskPage } from '@/screens/RiskPage';

export default function Page() {
  return (
    <ProtectedRoute roles={['super_admin', 'admin', 'profesor']}>
      <RiskPage />
    </ProtectedRoute>
  );
}
