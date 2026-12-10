'use client';

import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { CredentialsPage } from '@/screens/admin/CredentialsPage';

export default function Page() {
  return (
    <ProtectedRoute roles={['super_admin', 'admin']}>
      <CredentialsPage />
    </ProtectedRoute>
  );
}
