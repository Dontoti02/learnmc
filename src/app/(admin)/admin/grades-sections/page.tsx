"use client";

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

interface DbSection {
  id: string;
  grado: string;
  seccion: string;
  alumnos_count: number;
  turno: string;
  docente_id: string | null;
  docentes: { nombre: string } | null;
}

interface SectionInfo {
  id: string;
  name: string;
  teacher: string;
  docenteId: string | null;
  students: number;
  morning: boolean;
}

interface GradeGroup {
  grade: string;
  sections: SectionInfo[];
}

interface Teacher { id: string; nombre: string; }

const EDIT_DEFAULTS = { turno: 'Mañana', docente_id: '' };

export default function GradesSectionsPage() {
  const [sections, setSections] = useState<DbSection[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  // Edit Modal
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState<DbSection | null>(null);
  const [editForm, setEditForm] = useState(EDIT_DEFAULTS);
  const [editError, setEditError] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Student list modal
  const [isListOpen, setIsListOpen] = useState(false);
  const [listStudents, setListStudents] = useState<{ id: string; nombre: string }[]>([]);
  const [listTitle, setListTitle] = useState('');
  const [listLoading, setListLoading] = useState(false);

  // ──────────────────────────────────────────────
  // Load DB data
  // ──────────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion, alumnos_count, turno, docente_id, docentes(nombre)')
        .order('grado', { ascending: true })
        .order('seccion', { ascending: true });
      if (error) throw error;
      if (data) setSections(data as unknown as DbSection[]);

      const { data: teachersData } = await supabase
        .from('docentes')
        .select('id, nombre')
        .order('nombre');
      if (teachersData) setTeachers(teachersData);
    } catch (err) {
      console.error('Error cargando grados y secciones:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // ──────────────────────────────────────────────
  // Auto-sync from students table
  // ──────────────────────────────────────────────
  const handleSync = async () => {
    setSyncing(true);
    setSyncMsg('');
    try {
      // 1. Fetch all unique grado+seccion pairs from estudiantes
      const { data: studentsData, error: studErr } = await supabase
        .from('estudiantes')
        .select('grado, seccion');
      if (studErr) throw studErr;

      if (!studentsData || studentsData.length === 0) {
        setSyncMsg('No hay estudiantes registrados aún.');
        return;
      }

      // 2. Build unique pairs
      const pairs = new Map<string, { grado: string; seccion: string }>();
      studentsData.forEach(s => {
        const key = `${s.grado}|${s.seccion}`;
        if (!pairs.has(key)) pairs.set(key, { grado: s.grado, seccion: s.seccion });
      });

      // 3. Upsert each pair (insert if not exists, ignore otherwise)
      for (const pair of pairs.values()) {
        await supabase
          .from('grados_secciones')
          .upsert(
            { grado: pair.grado, seccion: pair.seccion, turno: 'Mañana' },
            { onConflict: 'grado,seccion', ignoreDuplicates: true }
          );
      }

      // 4. Update alumnos_count for every section based on real student count
      const { data: allSections } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion');

      if (allSections) {
        for (const sec of allSections) {
          const count = studentsData.filter(
            s => s.grado === sec.grado && s.seccion === sec.seccion
          ).length;
          await supabase
            .from('grados_secciones')
            .update({ alumnos_count: count })
            .eq('id', sec.id);
        }
      }

      await loadData();
      setSyncMsg(`✓ Sincronizado correctamente. ${pairs.size} secciones detectadas.`);
    } catch (err: any) {
      console.error('Error sincronizando:', err);
      setSyncMsg(`Error: ${err.message || 'No se pudo sincronizar.'}`);
    } finally {
      setSyncing(false);
    }
  };

  // ──────────────────────────────────────────────
  // KPIs
  // ──────────────────────────────────────────────
  const totalGrades = Array.from(new Set(sections.map(s => s.grado))).length;
  const totalSections = sections.length;
  const totalStudents = sections.reduce((sum, s) => sum + (s.alumnos_count || 0), 0);
  const assignedTeachers = Array.from(new Set(sections.map(s => s.docentes?.nombre).filter(Boolean))).length;

  // ──────────────────────────────────────────────
  // Group by grade
  // ──────────────────────────────────────────────
  const groupedGrades: GradeGroup[] = [];
  sections.forEach((s) => {
    let group = groupedGrades.find(g => g.grade === s.grado);
    if (!group) { group = { grade: s.grado, sections: [] }; groupedGrades.push(group); }
    group.sections.push({
      id: s.id, name: s.seccion,
      teacher: s.docentes ? s.docentes.nombre : 'Sin docente asignado',
      docenteId: s.docente_id,
      students: s.alumnos_count,
      morning: s.turno === 'Mañana'
    });
  });

  // ──────────────────────────────────────────────
  // Open edit modal
  // ──────────────────────────────────────────────
  const openEdit = (sec: DbSection) => {
    setSelectedSection(sec);
    setEditForm({ turno: sec.turno || 'Mañana', docente_id: sec.docente_id || '' });
    setEditError('');
    setIsEditOpen(true);
  };

  // ──────────────────────────────────────────────
  // Edit submit (only turno + docente)
  // ──────────────────────────────────────────────
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSection) return;
    setEditSubmitting(true);
    setEditError('');
    try {
      const { error } = await supabase
        .from('grados_secciones')
        .update({
          turno: editForm.turno,
          docente_id: editForm.docente_id || null
        })
        .eq('id', selectedSection.id);
      if (error) throw error;
      await loadData();
      setIsEditOpen(false);
    } catch (err: any) {
      setEditError(err.message || 'Error al actualizar la sección.');
    } finally {
      setEditSubmitting(false);
    }
  };

  // ──────────────────────────────────────────────
  // View student list
  // ──────────────────────────────────────────────
  const handleViewList = async (grade: string, sec: string) => {
    setListTitle(`Alumnos de ${grade} Grado – Sección ${sec}`);
    setListStudents([]);
    setIsListOpen(true);
    setListLoading(true);
    const { data } = await supabase
      .from('estudiantes')
      .select('id, nombre')
      .eq('grado', grade)
      .eq('seccion', sec)
      .order('nombre');
    if (data) setListStudents(data);
    setListLoading(false);
  };

  // ──────────────────────────────────────────────
  // Render edit form (function, NOT nested component)
  // ──────────────────────────────────────────────
  const renderEditForm = () => (
    <form onSubmit={handleEditSubmit} className="p-6 flex flex-col gap-4">
      {editError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{editError}</span>
        </div>
      )}

      {/* Read-only info */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Grado</label>
          <div className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface-variant bg-surface-container cursor-not-allowed">
            {selectedSection?.grado} Grado
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Sección</label>
          <div className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface-variant bg-surface-container cursor-not-allowed">
            Sección {selectedSection?.seccion}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Nº Estudiantes (automático)</label>
          <div className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface-variant bg-surface-container cursor-not-allowed font-semibold">
            {selectedSection?.alumnos_count ?? 0}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Turno</label>
          <div className="relative">
            <select
              className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={editForm.turno}
              onChange={e => setEditForm(p => ({ ...p, turno: e.target.value }))}
            >
              <option value="Mañana">Mañana</option>
              <option value="Tarde">Tarde</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
      </div>

      {/* Docente selector */}
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Docente Responsable</label>
        <div className="relative">
          <select
            className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
            value={editForm.docente_id}
            onChange={e => setEditForm(p => ({ ...p, docente_id: e.target.value }))}
          >
            <option value="">Sin docente asignado</option>
            {teachers.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
          <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-2">
        <button type="button" onClick={() => setIsEditOpen(false)}
          className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors">
          Cancelar
        </button>
        <button type="submit" disabled={editSubmitting}
          className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5">
          {editSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary" />}
          {editSubmitting ? 'Guardando...' : 'Guardar Cambios'}
        </button>
      </div>
    </form>
  );

  // ──────────────────────────────────────────────
  // JSX
  // ──────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Grados y Secciones</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Las secciones se generan automáticamente al registrar estudiantes. Solo asigna el docente.
          </p>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors shadow-sm disabled:opacity-60"
        >
          <span className={`material-symbols-outlined text-[18px] ${syncing ? 'animate-spin' : ''}`}>sync</span>
          {syncing ? 'Sincronizando...' : 'Sincronizar desde Estudiantes'}
        </button>
      </div>

      {/* Sync message */}
      {syncMsg && (
        <div className={`px-4 py-3 rounded-lg text-body-sm flex items-center gap-2 ${syncMsg.startsWith('Error') ? 'bg-error-container text-on-error-container' : 'bg-secondary-container/30 text-on-secondary-container'}`}>
          <span className="material-symbols-outlined text-[18px]">{syncMsg.startsWith('Error') ? 'error' : 'check_circle'}</span>
          {syncMsg}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Total Grados', value: loading ? '...' : totalGrades.toString(), icon: 'layers', color: 'text-tertiary' },
          { label: 'Total Secciones', value: loading ? '...' : totalSections.toString(), icon: 'table_chart', color: 'text-primary' },
          { label: 'Total Estudiantes', value: loading ? '...' : totalStudents.toString(), icon: 'group', color: 'text-secondary' },
          { label: 'Docentes Asignados', value: loading ? '...' : assignedTeachers.toString(), icon: 'school', color: 'text-tertiary' },
        ].map(kpi => (
          <div key={kpi.label} className="bg-surface-container-lowest rounded-lg p-4 border border-surface-container-highest elevation-1">
            <div className="flex justify-between items-start mb-2">
              <span className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">{kpi.label}</span>
              <span className={`material-symbols-outlined ${kpi.color}`}>{kpi.icon}</span>
            </div>
            <span className="text-headline-xl font-headline-xl text-on-surface">{kpi.value}</span>
          </div>
        ))}
      </div>

      {/* Grades grid */}
      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
          <span className="ml-3 text-body-md text-on-surface-variant">Cargando grados y secciones...</span>
        </div>
      ) : groupedGrades.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container-lowest border border-surface-container-highest rounded-lg">
          <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">layers_clear</span>
          <h3 className="text-headline-md font-headline-md text-on-surface">Aún no hay secciones</h3>
          <p className="text-body-md text-on-surface-variant mt-1 max-w-sm">
            Registra estudiantes y luego pulsa <strong>Sincronizar desde Estudiantes</strong> para generar los grados y secciones automáticamente.
          </p>
          <button
            onClick={handleSync}
            disabled={syncing}
            className="mt-5 flex items-center gap-2 bg-primary text-on-primary px-5 py-2.5 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors shadow-sm disabled:opacity-60"
          >
            <span className={`material-symbols-outlined text-[18px] ${syncing ? 'animate-spin' : ''}`}>sync</span>
            {syncing ? 'Sincronizando...' : 'Sincronizar ahora'}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter">
          {groupedGrades.map(({ grade, sections: grpSections }) => (
            <div key={grade} className="bg-surface-container-lowest rounded-lg border border-surface-container-highest overflow-hidden elevation-1">
              <div className="flex items-center justify-between px-6 py-3 bg-surface-container border-b border-surface-container-highest">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-on-primary text-label-md font-label-md">{grade}</div>
                  <span className="text-headline-md font-headline-md text-on-surface">{grade} Grado</span>
                </div>
                <span className="text-label-sm font-label-sm text-on-surface-variant">
                  {grpSections.length} sección{grpSections.length !== 1 ? 'es' : ''} · {grpSections.reduce((a, s) => a + s.students, 0)} estudiantes
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-surface-container-highest">
                {grpSections.map(sec => (
                  <div key={sec.id} className="p-5 hover:bg-surface-container-low transition-colors group">
                    <div className="flex justify-between items-start mb-3">
                      <span className="text-headline-md font-headline-md text-on-surface">Sección {sec.name}</span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${sec.morning ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' : 'bg-secondary-fixed text-on-secondary-fixed-variant'}`}>
                        {sec.morning ? 'Mañana' : 'Tarde'}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-body-sm font-body-sm text-on-surface-variant">
                        <span className="material-symbols-outlined text-[16px]">school</span>
                        {sec.teacher}
                      </div>
                      <div className="flex items-center gap-2 text-body-sm font-body-sm text-on-surface-variant">
                        <span className="material-symbols-outlined text-[16px]">group</span>
                        {sec.students} estudiantes
                      </div>
                    </div>
                    <div className="flex gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleViewList(grade, sec.name)}
                        className="flex-1 py-1.5 text-label-sm font-label-sm text-tertiary hover:bg-tertiary-fixed rounded transition-colors border border-tertiary-fixed"
                      >
                        Ver Lista
                      </button>
                      <button
                        onClick={() => {
                          const original = sections.find(s => s.id === sec.id);
                          if (original) openEdit(original);
                        }}
                        className="flex-1 py-1.5 text-label-sm font-label-sm text-primary hover:bg-primary-fixed rounded transition-colors border border-primary-fixed"
                      >
                        Asignar Docente
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {isEditOpen && selectedSection && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md shadow-2xl">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <div>
                <h3 className="text-headline-md font-headline-md text-on-surface">
                  {selectedSection.grado} Grado – Sección {selectedSection.seccion}
                </h3>
                <p className="text-body-sm text-on-surface-variant mt-0.5">Asignar docente y configurar turno</p>
              </div>
              <button onClick={() => setIsEditOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderEditForm()}
          </div>
        </div>
      )}

      {/* Student List Modal */}
      {isListOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-sm shadow-2xl max-h-[80vh] flex flex-col">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">{listTitle}</h3>
              <button onClick={() => setIsListOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="overflow-y-auto p-4 flex-1">
              {listLoading ? (
                <div className="flex items-center justify-center py-6">
                  <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary" />
                  <span className="ml-2 text-body-sm text-on-surface-variant">Cargando...</span>
                </div>
              ) : listStudents.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant text-center py-6">No hay alumnos registrados en esta sección.</p>
              ) : (
                <ul className="space-y-2">
                  {listStudents.map((s, i) => (
                    <li key={s.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-surface-container transition-colors">
                      <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-label-sm font-semibold flex-shrink-0">{i + 1}</span>
                      <div>
                        <p className="text-body-sm text-on-surface font-medium">{s.nombre}</p>
                        <p className="text-label-sm text-on-surface-variant font-mono text-[11px]">ID: {s.id}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="p-4 border-t border-surface-container-highest flex items-center justify-between">
              <span className="text-label-sm text-on-surface-variant">{listStudents.length} alumno{listStudents.length !== 1 ? 's' : ''}</span>
              <button onClick={() => setIsListOpen(false)}
                className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
