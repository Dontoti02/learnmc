"use client";

import { useEffect, useState } from 'react';
import { SmartAlert, getSmartAlerts, saveResolvedAlertId, createSmartAlert } from '@/lib/smartAlerts';

interface SmartAlertsWidgetProps {
  teacherId?: string;
  onRefreshStats?: () => void;
}

export default function SmartAlertsWidget({ teacherId, onRefreshStats }: SmartAlertsWidgetProps) {
  const [alerts, setAlerts] = useState<SmartAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('');
  const [selectedLevelFilter, setSelectedLevelFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAlertForDetail, setSelectedAlertForDetail] = useState<SmartAlert | null>(null);

  // Modal para crear nueva alerta manual
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newAlertForm, setNewAlertForm] = useState({
    estudiante_nombre: '',
    tipo_alerta: 'Bajo rendimiento' as SmartAlert['tipo_alerta'],
    detalle: '',
    nivel: 'Alto' as SmartAlert['nivel'],
    curso: 'Matemáticas',
    grado: '4°',
    seccion: 'B'
  });

  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailNotice, setEmailNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSendEmailNotification = async (alertItem: SmartAlert) => {
    try {
      setSendingEmail(true);
      setEmailNotice(null);

      let docName = '';
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('session_user');
        if (raw) {
          try {
            docName = JSON.parse(raw).nombre || '';
          } catch {}
        }
      }

      const res = await fetch('/api/alerts/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: alertItem.estudiante_id,
          studentName: alertItem.estudiante_nombre,
          tipo_alerta: alertItem.tipo_alerta,
          detalle: alertItem.detalle,
          nivel: alertItem.nivel,
          curso: alertItem.curso,
          grado: alertItem.grado,
          seccion: alertItem.seccion,
          docenteNombre: docName,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setEmailNotice({ type: 'success', message: data.message });
      } else {
        setEmailNotice({ type: 'error', message: data.error || 'No se pudo enviar el correo de alerta.' });
      }
    } catch (err: any) {
      setEmailNotice({ type: 'error', message: err.message || 'Error al conectar con el servidor.' });
    } finally {
      setSendingEmail(false);
    }
  };

  const loadAlerts = async () => {
    try {
      setLoading(true);
      const data = await getSmartAlerts(teacherId);
      setAlerts(data);
    } catch (err) {
      console.error('Error cargando alertas inteligentes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [teacherId]);

  const handleResolveAlert = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    saveResolvedAlertId(id);
    setAlerts(prev => prev.filter(a => a.id !== id));
    if (selectedAlertForDetail?.id === id) {
      setSelectedAlertForDetail(null);
    }
    if (onRefreshStats) onRefreshStats();
  };

  const handleCreateAlertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlertForm.estudiante_nombre.trim() || !newAlertForm.detalle.trim()) return;

    const created = await createSmartAlert({
      estudiante_id: `manual-${Date.now()}`,
      estudiante_nombre: newAlertForm.estudiante_nombre.trim(),
      tipo_alerta: newAlertForm.tipo_alerta,
      detalle: newAlertForm.detalle.trim(),
      nivel: newAlertForm.nivel,
      curso: newAlertForm.curso,
      grado: newAlertForm.grado,
      seccion: newAlertForm.seccion,
      estado: 'Activa'
    });

    setAlerts(prev => [created, ...prev]);
    setIsCreateOpen(false);
    setNewAlertForm({
      estudiante_nombre: '',
      tipo_alerta: 'Bajo rendimiento',
      detalle: '',
      nivel: 'Alto',
      curso: 'Matemáticas',
      grado: '4°',
      seccion: 'B'
    });
  };

  const filteredModalAlerts = alerts.filter(a => {
    const matchSearch = a.estudiante_nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        a.detalle.toLowerCase().includes(searchQuery.toLowerCase());
    const matchType = !selectedTypeFilter || a.tipo_alerta === selectedTypeFilter;
    const matchLevel = !selectedLevelFilter || a.nivel === selectedLevelFilter;
    return matchSearch && matchType && matchLevel;
  });

  // Display top 5 on dashboard widget (just like the screenshot)
  const widgetDisplayAlerts = alerts.slice(0, 5);

  const getLevelBadge = (nivel: string) => {
    if (nivel === 'Alto') {
      return (
        <span className="inline-block min-w-[70px] text-center px-4 py-1 rounded-full text-[13px] font-semibold bg-[#fee2e2] text-[#ef4444] transition-all">
          Alto
        </span>
      );
    }
    if (nivel === 'Medio') {
      return (
        <span className="inline-block min-w-[70px] text-center px-4 py-1 rounded-full text-[13px] font-semibold bg-[#fef3c7] text-[#d97706] transition-all">
          Medio
        </span>
      );
    }
    return (
      <span className="inline-block min-w-[70px] text-center px-4 py-1 rounded-full text-[13px] font-semibold bg-[#e0f2fe] text-[#0284c7] transition-all">
        Bajo
      </span>
    );
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-highest shadow-sm overflow-hidden flex flex-col">
      {/* Header matching user image */}
      <div className="px-6 py-4 flex items-center justify-between border-b border-surface-container-highest/60 bg-surface-container-lowest">
        <div className="flex items-center gap-3">
          {/* Brain / AI Icon matching the picture */}
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6366f1] bg-[#e0e7ff]/60">
            <svg
              className="w-6 h-6 fill-current"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M12 2a4 4 0 0 0-4 4c0 .3.03.6.09.89A5 5 0 0 0 4 11.5a5.002 5.002 0 0 0 2.21 4.16A4.5 4.5 0 0 0 10.5 20c.49 0 .97-.08 1.42-.22.45.14.93.22 1.42.22a4.5 4.5 0 0 0 4.29-4.34A5.002 5.002 0 0 0 20 11.5a5 5 0 0 0-4.09-4.61c.06-.29.09-.59.09-.89a4 4 0 0 0-4-4zm0 2c1.1 0 2 .9 2 2 0 .28-.06.55-.17.8A4.98 4.98 0 0 0 12 7c-.64 0-1.25.12-1.83.33A2.008 2.008 0 0 1 10 6c0-1.1.9-2 2-2zm-5 7.5c0-.6.13-1.16.36-1.68.21.32.48.61.8.84.45.33.99.55 1.57.65-.24.5-.37 1.05-.37 1.63 0 .42.07.82.2 1.19A3.003 3.003 0 0 1 7 11.5zm6.5 6.5c-1.38 0-2.5-1.12-2.5-2.5 0-.44.11-.85.32-1.22.4.3.89.5 1.43.56.24.52.49.99.75 1.42v1.74zm3.5-3.5c0-.58-.13-1.13-.37-1.63.58-.1 1.12-.32 1.57-.65.32-.23.59-.52.8-.84.23.52.36 1.08.36 1.68a3.003 3.003 0 0 1-2.36 2.63v-1.19z" />
            </svg>
          </div>
          <h3 className="text-[19px] font-bold text-[#1e293b] dark:text-on-surface tracking-tight">
            Alertas inteligentes
          </h3>
          <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
            {alerts.length} {alerts.length === 1 ? 'activa' : 'activas'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-1.5 rounded-lg border border-[#bfdbfe] text-[#2563eb] text-[14px] font-semibold hover:bg-[#eff6ff] transition-colors"
          >
            Ver todas
          </button>
        </div>
      </div>

      {/* Table Section */}
      <div className="overflow-x-auto w-full">
        {loading ? (
          <div className="flex items-center justify-center p-8 gap-3">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent" />
            <span className="text-body-sm text-on-surface-variant">Analizando datos académicos y asistencias...</span>
          </div>
        ) : widgetDisplayAlerts.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center">
            <span className="material-symbols-outlined text-emerald-500 text-4xl mb-2">check_circle</span>
            <p className="text-body-md font-medium text-on-surface">No hay alertas críticas en este momento</p>
            <p className="text-body-sm text-on-surface-variant mt-1">Todos tus estudiantes se encuentran al día y con buen rendimiento.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f0f4fd] dark:bg-surface-container-high/60 text-[#1e293b] dark:text-on-surface text-[14px] font-bold border-b border-surface-container-highest">
                <th className="py-3 px-6">Estudiante</th>
                <th className="py-3 px-6">Tipo de alerta</th>
                <th className="py-3 px-6">Detalle</th>
                <th className="py-3 px-6 text-center">Nivel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest/60 text-[14px]">
              {widgetDisplayAlerts.map((alt) => (
                <tr
                  key={alt.id}
                  onClick={() => setSelectedAlertForDetail(alt)}
                  className="hover:bg-[#f8fafc] dark:hover:bg-surface-container transition-colors cursor-pointer group"
                >
                  <td className="py-4 px-6 font-semibold text-[#1e293b] dark:text-on-surface whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span>{alt.estudiante_nombre}</span>
                      {alt.grado && alt.seccion && (
                        <span className="text-[11px] font-normal text-on-surface-variant bg-surface-container px-1.5 py-0.5 rounded">
                          {alt.grado} {alt.seccion}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-4 px-6 text-[#1e293b] dark:text-on-surface-variant whitespace-nowrap">
                    {alt.tipo_alerta}
                  </td>
                  <td className="py-4 px-6 text-[#1e293b] dark:text-on-surface-variant">
                    {alt.detalle}
                  </td>
                  <td className="py-4 px-6 text-center whitespace-nowrap">
                    {getLevelBadge(alt.nivel)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Info */}
      <div className="px-6 py-2.5 bg-surface-bright border-t border-surface-container-highest flex items-center justify-between text-[12px] text-on-surface-variant">
        <span>Mostrando {widgetDisplayAlerts.length} de {alerts.length} alertas detectadas</span>
        <button
          onClick={() => { setFormToOpen(); setIsCreateOpen(true); }}
          className="text-primary hover:underline font-medium flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
          Crear alerta manual
        </button>
      </div>

      {/* MODAL "VER TODAS LAS ALERTAS" */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-surface-container-highest flex items-center justify-between bg-surface-bright">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6366f1] bg-[#e0e7ff]/70">
                  <span className="material-symbols-outlined text-[22px]">psychology</span>
                </div>
                <div>
                  <h3 className="text-headline-md font-bold text-on-surface">Centro de Alertas Inteligentes</h3>
                  <p className="text-body-sm text-on-surface-variant">Monitoreo continuo de riesgo académico y asistencias</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[24px]">close</span>
              </button>
            </div>

            {/* Filters */}
            <div className="p-4 border-b border-surface-container-highest bg-surface-container-low/40 flex flex-wrap gap-3 items-center justify-between">
              <div className="relative flex-1 min-w-[200px] border border-surface-container-highest rounded-lg bg-surface-container-lowest flex items-center px-3 py-1.5">
                <span className="material-symbols-outlined text-on-surface-variant mr-2 text-[18px]">search</span>
                <input
                  type="text"
                  placeholder="Buscar estudiante o detalle..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent border-none p-0 text-body-sm text-on-surface focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <select
                  value={selectedTypeFilter}
                  onChange={(e) => setSelectedTypeFilter(e.target.value)}
                  className="px-3 py-1.5 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-container-lowest focus:outline-none"
                >
                  <option value="">Todos los tipos</option>
                  <option value="Bajo rendimiento">Bajo rendimiento</option>
                  <option value="Inasistencias">Inasistencias</option>
                  <option value="Tareas pendientes">Tareas pendientes</option>
                </select>

                <select
                  value={selectedLevelFilter}
                  onChange={(e) => setSelectedLevelFilter(e.target.value)}
                  className="px-3 py-1.5 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-container-lowest focus:outline-none"
                >
                  <option value="">Todos los niveles</option>
                  <option value="Alto">Nivel Alto</option>
                  <option value="Medio">Nivel Medio</option>
                  <option value="Bajo">Nivel Bajo</option>
                </select>

                <button
                  onClick={() => setIsCreateOpen(true)}
                  className="px-3 py-1.5 bg-primary text-on-primary rounded-lg text-body-sm font-medium hover:bg-surface-tint flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[16px]">add</span>
                  Nueva Alerta
                </button>
              </div>
            </div>

            {/* Full List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {filteredModalAlerts.length === 0 ? (
                <div className="p-8 text-center text-on-surface-variant">
                  No se encontraron alertas con los filtros seleccionados.
                </div>
              ) : (
                filteredModalAlerts.map(alt => (
                  <div
                    key={alt.id}
                    className="p-4 rounded-xl border border-surface-container-highest bg-surface-container-lowest flex items-center justify-between gap-4 hover:shadow-sm transition-all"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1">
                        <span className="font-bold text-[#1e293b] dark:text-on-surface text-[15px]">{alt.estudiante_nombre}</span>
                        {getLevelBadge(alt.nivel)}
                        <span className="text-[12px] font-medium px-2 py-0.5 rounded bg-surface-container text-on-surface-variant">
                          {alt.tipo_alerta}
                        </span>
                      </div>
                      <p className="text-body-sm text-on-surface-variant">{alt.detalle}</p>
                      {alt.curso && (
                        <p className="text-[12px] text-primary mt-1">Curso: {alt.curso} {alt.grado ? `· ${alt.grado} ${alt.seccion || ''}` : ''}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => handleResolveAlert(alt.id, e)}
                        className="px-3 py-1.5 rounded-lg border border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-[13px] font-medium flex items-center gap-1 transition-colors"
                        title="Marcar como atendida"
                      >
                        <span className="material-symbols-outlined text-[16px]">check</span>
                        Atendida
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-surface-container-highest bg-surface-bright flex justify-between items-center text-label-sm text-on-surface-variant">
              <span>{filteredModalAlerts.length} alertas disponibles</span>
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 bg-surface-container text-on-surface rounded-lg hover:bg-surface-container-high transition-colors font-medium"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLE DE ALERTA RÁPIDO */}
      {selectedAlertForDetail && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md p-6 shadow-xl animate-in fade-in">
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[24px]">info</span>
                <h4 className="text-headline-sm font-bold text-on-surface">Detalle de Alerta</h4>
              </div>
              <button onClick={() => setSelectedAlertForDetail(null)} className="text-on-surface-variant hover:text-on-surface">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="space-y-3 mb-6 bg-surface-container-low p-4 rounded-xl">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-on-surface-variant font-bold">Estudiante</label>
                <p className="text-body-md font-semibold text-on-surface">{selectedAlertForDetail.estudiante_nombre}</p>
              </div>
              <div className="flex justify-between">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-on-surface-variant font-bold">Tipo</label>
                  <p className="text-body-sm text-on-surface">{selectedAlertForDetail.tipo_alerta}</p>
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-on-surface-variant font-bold">Nivel</label>
                  <div className="mt-0.5">{getLevelBadge(selectedAlertForDetail.nivel)}</div>
                </div>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-on-surface-variant font-bold">Diagnóstico</label>
                <p className="text-body-sm text-on-surface">{selectedAlertForDetail.detalle}</p>
              </div>

              {/* Email Notification Status */}
              {emailNotice && (
                <div className={`p-3 rounded-lg text-[13px] flex items-start gap-2 border ${
                  emailNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                }`}>
                  <span className="material-symbols-outlined text-[18px] flex-shrink-0">
                    {emailNotice.type === 'success' ? 'check_circle' : 'error'}
                  </span>
                  <span>{emailNotice.message}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-container-highest">
              <button
                type="button"
                onClick={() => handleSendEmailNotification(selectedAlertForDetail)}
                disabled={sendingEmail}
                className="px-3.5 py-2 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg text-body-sm font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                title="Enviar notificación por correo institucional al estudiante"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {sendingEmail ? 'hourglass_top' : 'outgoing_mail'}
                </span>
                <span>{sendingEmail ? 'Enviando correo...' : 'Notificar por Correo'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setSelectedAlertForDetail(null); setEmailNotice(null); }}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-body-sm text-on-surface hover:bg-surface-container-low cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  onClick={() => handleResolveAlert(selectedAlertForDetail.id)}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-body-sm font-medium hover:bg-emerald-700 flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">done_all</span>
                  Marcar como Atendida
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CREAR ALERTA MANUAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-headline-sm font-bold text-on-surface">Registrar Alerta Manual</h4>
              <button onClick={() => setIsCreateOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateAlertSubmit} className="space-y-4">
              <div>
                <label className="text-label-sm font-semibold text-on-surface-variant">Nombre del Estudiante *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Pérez Gómez, Juan"
                  value={newAlertForm.estudiante_nombre}
                  onChange={e => setNewAlertForm(p => ({ ...p, estudiante_nombre: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-label-sm font-semibold text-on-surface-variant">Tipo de Alerta</label>
                  <select
                    value={newAlertForm.tipo_alerta}
                    onChange={e => setNewAlertForm(p => ({ ...p, tipo_alerta: e.target.value as any }))}
                    className="w-full mt-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none cursor-pointer"
                  >
                    <option value="Bajo rendimiento">Bajo rendimiento</option>
                    <option value="Inasistencias">Inasistencias</option>
                    <option value="Tareas pendientes">Tareas pendientes</option>
                    <option value="Riesgo académico">Riesgo académico</option>
                  </select>
                </div>

                <div>
                  <label className="text-label-sm font-semibold text-on-surface-variant">Nivel de Riesgo</label>
                  <select
                    value={newAlertForm.nivel}
                    onChange={e => setNewAlertForm(p => ({ ...p, nivel: e.target.value as any }))}
                    className="w-full mt-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none cursor-pointer"
                  >
                    <option value="Alto">Alto</option>
                    <option value="Medio">Medio</option>
                    <option value="Bajo">Bajo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-label-sm font-semibold text-on-surface-variant">Detalle o Motivo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: 4 inasistencias en el último mes"
                  value={newAlertForm.detalle}
                  onChange={e => setNewAlertForm(p => ({ ...p, detalle: e.target.value }))}
                  className="w-full mt-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-label-sm font-semibold text-on-surface-variant">Grado</label>
                  <select
                    value={newAlertForm.grado}
                    onChange={e => setNewAlertForm(p => ({ ...p, grado: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none"
                  >
                    {['1°', '2°', '3°', '4°', '5°'].map(g => (
                      <option key={g} value={g}>{g} Grado</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-label-sm font-semibold text-on-surface-variant">Sección</label>
                  <select
                    value={newAlertForm.seccion}
                    onChange={e => setNewAlertForm(p => ({ ...p, seccion: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none"
                  >
                    {['A', 'B', 'C', 'D'].map(s => (
                      <option key={s} value={s}>Sección {s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-body-sm text-on-surface hover:bg-surface-container-low"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg text-body-sm font-medium hover:bg-surface-tint"
                >
                  Guardar Alerta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  function setFormToOpen() {
    // helper placeholder
  }
}
