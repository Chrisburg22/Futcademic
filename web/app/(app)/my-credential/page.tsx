'use client';

import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { MyCredentialPage } from '@/screens/MyCredentialPage';

export default function Page() {
  return (
    <ProtectedRoute roles={['alumno']}>
      <MyCredentialPage />
    </ProtectedRoute>
  );
}
