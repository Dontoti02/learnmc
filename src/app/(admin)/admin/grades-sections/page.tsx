"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function GradesSectionsPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/courses?tab=grades-sections');
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
      <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
      <p className="text-body-md text-on-surface-variant font-medium">
        Redirigiendo a Gestión de Cursos (Grados y Secciones)...
      </p>
    </div>
  );
}
