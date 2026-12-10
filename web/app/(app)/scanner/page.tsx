'use client';

import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { ScannerPage } from '@/screens/ScannerPage';

export default function Page() {
  return (
    <ProtectedRoute roles={['super_admin', 'admin', 'profesor']}>
      <ScannerPage />
    </ProtectedRoute>
  );
}
