"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface DbGrade {
  promedio: number;
  estudiantes: {
    grado: string;
  } | null;
}

interface GradePerformance {
  grade: string;
  avg: number;
  pct: number;
  color: string;
}

export default function ReportsPage() {
  const [performances, setPerformances] = useState<GradePerformance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadReportsData() {
      try {
        setLoading(true);
        // Load qualifications joined with students to get their grades
        const { data, error } = await supabase
          .from('calificaciones')
          .select(`
            promedio,
            estudiantes (
              grado
            )
          `);

        if (error) throw error;

        // Group & calculate averages
        const grades = ['1°', '2°', '3°', '4°', '5°'];
        const list = data as unknown as DbGrade[];
        
        const perfList = grades.map((g) => {
          const matchingGrades = list?.filter(item => item.estudiantes?.grado === g) || [];
          const total = matchingGrades.reduce((sum, item) => sum + (item.promedio || 0), 0);
          const count = matchingGrades.length;
          const rawAvg = count > 0 ? total / count : 0;
          const avg = Math.round(rawAvg * 10) / 10;
          const pct = Math.round((avg / 20) * 100);
          
          let color = 'bg-surface-container-high text-on-surface-variant';
          if (count > 0) {
            if (pct >= 85) color = 'bg-secondary';
            else if (pct < 70) color = 'bg-tertiary-container';
            else color = 'bg-tertiary';
          }

          return {
            grade: `${g} Grado`,
            avg,
            pct,
            color
          };
        });

        setPerformances(perfList);
      } catch (err) {
        console.error('Error cargando reportes:', err);
      } finally {
        setLoading(false);
      }
    }

    loadReportsData();
  }, []);

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Reportes Académicos</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Análisis y exportación de datos académicos institucionales.</p>
        </div>
        <button className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors shadow-sm">
          <span className="material-symbols-outlined text-[18px]">download</span>Exportar Reporte
        </button>
      </div>

      {/* Report Types */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        {[
          { title: 'Reporte de Calificaciones', desc: 'Notas por bimestre, grado y sección', icon: 'bar_chart', color: 'text-tertiary', bg: 'bg-tertiary-fixed' },
          { title: 'Reporte de Asistencia', desc: 'Faltas, tardanzas y tendencias', icon: 'event_available', color: 'text-secondary', bg: 'bg-secondary-fixed' },
          { title: 'Reporte de Rendimiento', desc: 'Comparativo por grado y docente', icon: 'assessment', color: 'text-primary', bg: 'bg-primary-fixed' },
        ].map(r => (
          <button key={r.title} className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 text-left hover:shadow-md transition-all hover:border-primary/30 elevation-1 group">
            <div className={`w-12 h-12 ${r.bg} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
              <span className={`material-symbols-outlined text-2xl ${r.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{r.icon}</span>
            </div>
            <h3 className="text-headline-md font-headline-md text-on-surface mb-1">{r.title}</h3>
            <p className="text-body-sm font-body-sm text-on-surface-variant">{r.desc}</p>
            <div className={`flex items-center gap-1 mt-4 ${r.color} text-label-md font-label-md`}>
              <span>Generar</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </div>
          </button>
        ))}
      </div>

      {/* Academic Performance Chart */}
      <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-headline-md font-headline-md text-on-surface">Rendimiento por Grado — {new Date().getFullYear()}</h3>
          <div className="relative">
            <select className="appearance-none pl-3 pr-8 py-1.5 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary bg-surface-container-lowest text-on-surface cursor-pointer">
              <option>Todos los Bimestres</option>
              <option>1er Bimestre</option>
              <option>2do Bimestre</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : (
            performances.map(g => (
              <div key={g.grade} className="flex items-center gap-4">
                <span className="text-body-sm font-body-sm text-on-surface w-20">{g.grade}</span>
                <div className="flex-1 h-3 bg-surface-container-highest rounded-full overflow-hidden">
                  <div className={`h-full ${g.color} rounded-full transition-all`} style={{ width: `${g.pct}%` }} />
                </div>
                <span className="text-body-sm font-semibold text-on-surface w-8">{g.avg}</span>
                <span className="text-label-sm text-on-surface-variant w-8">{g.pct}%</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Recent Reports */}
      <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest overflow-hidden elevation-1">
        <div className="px-6 py-4 border-b border-surface-container-highest">
          <h3 className="text-headline-md font-headline-md text-on-surface">Reportes Generados Recientemente</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low">
              <tr>{['Reporte','Fecha','Generado por','Acciones'].map(h => <th key={h} className="py-3 px-6 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest">
              {[
                { name: 'Calificaciones 1er Bimestre — 5° Grado', date: '15 de Mayo', by: 'Admin. Principal', icon: 'picture_as_pdf', iconColor: 'text-error' },
                { name: 'Asistencia — Mayo', date: '10 de Mayo', by: 'Admin. Principal', icon: 'table_chart', iconColor: 'text-secondary' },
                { name: 'Rendimiento Comparativo', date: '01 de Mayo', by: 'Dirección', icon: 'picture_as_pdf', iconColor: 'text-error' },
              ].map((r, i) => (
                <tr key={i} className="hover:bg-surface-container-low transition-colors group">
                  <td className="py-3 px-6">
                    <div className="flex items-center gap-3">
                      <span className={`material-symbols-outlined text-[20px] ${r.iconColor}`} style={{ fontVariationSettings: "'FILL' 1" }}>{r.icon}</span>
                      <span className="text-body-sm text-on-surface">{r.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-6 text-body-sm text-on-surface-variant">{r.date}</td>
                  <td className="py-3 px-6 text-body-sm text-on-surface-variant">{r.by}</td>
                  <td className="py-3 px-6">
                    <button className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-label-sm font-label-sm text-primary hover:underline">
                      <span className="material-symbols-outlined text-[16px]">download</span>Descargar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
