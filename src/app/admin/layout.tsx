import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser, hasAnyRole, hasPermission } from '@/lib/rbacService';
import AdminLayoutClient from '@/components/layout/AdminLayoutClient';

export const metadata = {
  title: 'Yuvakshar Admin',
  description: 'Administration Panel',
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  
  if (!user) {
    redirect('/admin/login');
  }

  const isAuthorized = await hasAnyRole(['founder', 'admin', 'editor']);
  
  if (!isAuthorized) {
    redirect('/unauthorized');
  }

  const canManageMagazine = await hasPermission('manage_system');

  return (
    <AdminLayoutClient canManageMagazine={canManageMagazine}>
      {children}
    </AdminLayoutClient>
  );
}

export const dynamic = 'force-dynamic';
