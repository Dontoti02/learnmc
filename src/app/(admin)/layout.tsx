import Sidebar from '@/components/layout/Sidebar/Sidebar';
import Header from '@/components/layout/Header/Header';
import { ADMIN_NAV_ITEMS } from '@/lib/constants';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen bg-surface overflow-hidden">
      <Sidebar navItems={ADMIN_NAV_ITEMS} role="admin" userName="Dr. Administrador" />
      <div className="flex flex-col flex-1 ml-[260px] overflow-hidden">
        <Header title="Panel Administrativo" subtitle="I.E. Teniente Miguel Cortés del Castillo" />
        <main className="flex-1 overflow-y-auto p-6 bg-surface">
          {children}
        </main>
      </div>
    </div>
  );
}
