import Sidebar from '@/components/layout/Sidebar/Sidebar';
import Header from '@/components/layout/Header/Header';
import { STUDENT_NAV_ITEMS } from '@/lib/constants';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen bg-surface overflow-hidden">
      <Sidebar navItems={STUDENT_NAV_ITEMS} role="student" userName="Estudiante" />
      <div className="flex flex-col flex-1 ml-[260px] overflow-hidden">
        <Header title="Portal Estudiantil" subtitle="I.E. Teniente Miguel Cortés del Castillo" />
        <main className="flex-1 overflow-y-auto p-6 bg-surface">
          {children}
        </main>
      </div>
    </div>
  );
}
