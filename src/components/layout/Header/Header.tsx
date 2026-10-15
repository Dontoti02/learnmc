'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useInstitutionConfig } from '@/lib/useInstitution';

interface HeaderProps {
  title: string;
  subtitle?: string;
}

interface Notice {
  id: string;
  titulo: string;
  contenido: string;
  categoria: string;
  destinatarios: string;
  prioridad: string;
  fecha: string;
  vistas: number;
  creado_en?: string;
}

export default function Header({ title, subtitle }: HeaderProps) {
  const router = useRouter();
  const { config: institution } = useInstitutionConfig();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [selectedNotif, setSelectedNotif] = useState<Notice | null>(null);
  const [hasUnread, setHasUnread] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async (currentUser: any) => {
    if (!currentUser) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('comunicados')
        .select('*')
        .order('fecha', { ascending: false })
        .limit(10);

      if (error) throw error;
      if (data) {
        // Filter based on user role
        const filtered = data.filter(notice => {
          const role = currentUser.role;
          if (role === 'admin') return true;

          const dest = notice.destinatarios ? notice.destinatarios.toLowerCase() : 'todos';
          if (dest.includes('todos')) return true;

          if (role === 'teacher' && dest.includes('docentes')) return true;
          if (role === 'student' && (dest.includes('estudiantes') || dest.includes('alumnos'))) return true;

          return false;
        });

        setNotifications(filtered);

        // Check if there are new/unread notifications
        const lastRead = localStorage.getItem(`last_read_notif_${currentUser.id || 'guest'}`);
        if (!lastRead) {
          setHasUnread(filtered.length > 0);
        } else {
          const lastReadTime = new Date(lastRead).getTime();
          const hasNew = filtered.some(n => {
            const notifTime = new Date(n.creado_en || n.fecha + 'T00:00:00').getTime();
            return notifTime > lastReadTime;
          });
          setHasUnread(hasNew);
        }
      }
    } catch (err) {
      console.error('Error loading notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  // Load session from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('session_user');
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          setUser(parsed);
          loadNotifications(parsed);
        } catch (e) {
          console.error('Error parsing session user:', e);
        }
      }
    }
  }, []);

  // Close dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const getProfileHref = useCallback((role: string) => {
    if (role === 'admin') return '/admin/profile';
    if (role === 'teacher') return '/teacher/profile';
    if (role === 'student') return '/student/profile';
    return '/login';
  }, []);

  const getRoleLabel = (role: string) => {
    if (role === 'admin') return 'Administrador';
    if (role === 'teacher') return 'Docente';
    if (role === 'student') return 'Estudiante';
    return role;
  };

  const getUserInitials = (nombre: string) => {
    if (!nombre) return 'U';
    const parts = nombre.split(' ').filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0]?.[0]?.toUpperCase() || 'U';
  };

  const handleLogout = () => {
    localStorage.removeItem('session_user');
    router.push('/login');
  };

  const handleToggleNotif = () => {
    const nextState = !notifOpen;
    setNotifOpen(nextState);
    
    // Refresh notifications when opening
    if (nextState && user) {
      loadNotifications(user);
      // Mark as read
      localStorage.setItem(`last_read_notif_${user.id || 'guest'}`, new Date().toISOString());
      setHasUnread(false);
    }
  };

  const handleViewDetails = async (notice: Notice) => {
    setSelectedNotif(notice);
    setNotifOpen(false);

    try {
      // Increment views count in database
      const newVistas = (notice.vistas || 0) + 1;
      await supabase
        .from('comunicados')
        .update({ vistas: newVistas })
        .eq('id', notice.id);
    } catch (err) {
      console.error('Error updating views count:', err);
    }
  };

  const priorityBadgeStyle: Record<string, string> = {
    'Alta': 'bg-error-container text-on-error-container border border-error/15',
    'Media': 'bg-tertiary-fixed text-on-tertiary-fixed-variant border border-tertiary/15',
    'Baja': 'bg-surface-container text-on-surface-variant border border-surface-container-high',
  };

  const categoryIcon: Record<string, string> = {
    'Académico': 'school',
    'Administrativo': 'corporate_fare',
    'Evento': 'event',
  };

  const categoryColor: Record<string, string> = {
    'Académico': 'text-primary bg-primary/10',
    'Administrativo': 'text-tertiary bg-tertiary/10',
    'Evento': 'text-secondary bg-secondary/10',
  };

  const displaySubtitle = !subtitle || subtitle === 'I.E. Teniente Miguel Cortés del Castillo'
    ? (institution.nombre || 'I.E. Teniente Miguel Cortés del Castillo')
    : subtitle;

  return (
    <header className="h-16 bg-surface-container-lowest border-b border-surface-container-highest flex items-center justify-between px-6 flex-shrink-0 sticky top-0 z-30">
      <div>
        <h1 className="text-headline-md font-headline-md text-on-surface leading-tight">{title}</h1>
        {displaySubtitle && (
          <p className="text-label-sm font-label-sm text-on-surface-variant">{displaySubtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* Search */}
        <button
          className="w-9 h-9 rounded-xl flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-all"
          aria-label="Buscar"
        >
          <span className="material-symbols-outlined text-xl">search</span>
        </button>

        {/* Notifications */}
        <div className="relative" ref={dropdownRef}>
          <button
            className="w-9 h-9 rounded-xl flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-all relative"
            aria-label="Notificaciones"
            onClick={handleToggleNotif}
          >
            <span className="material-symbols-outlined text-xl">notifications</span>
            {hasUnread && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-error rounded-full border border-surface-container-lowest" />
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-[380px] bg-surface-container-lowest border border-surface-container-highest rounded-2xl shadow-2xl z-50 p-4 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="flex justify-between items-center pb-2 border-b border-surface-container-high mb-2">
                <h3 className="text-body-md font-bold text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px]">campaign</span>
                  <span>Comunicados</span>
                </h3>
                <span className="text-[11px] font-semibold text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">
                  {notifications.length} recs.
                </span>
              </div>

              <div className="max-h-[320px] overflow-y-auto flex flex-col gap-2 py-1">
                {loading && notifications.length === 0 ? (
                  <div className="flex items-center justify-center py-8 gap-2 text-body-sm text-on-surface-variant">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-primary"></div>
                    <span>Cargando comunicados...</span>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center text-on-surface-variant">
                    <span className="material-symbols-outlined text-surface-dim text-4xl mb-1">campaign</span>
                    <p className="text-body-sm font-semibold">Sin nuevos comunicados</p>
                    <p className="text-[11px] mt-0.5">Te avisaremos cuando haya novedades.</p>
                  </div>
                ) : (
                  notifications.map((n) => {
                    const [year, month, day] = n.fecha.split('-').map(Number);
                    const dateFormatted = new Date(year, month - 1, day).toLocaleDateString('es-PE', {
                      day: 'numeric', month: 'short'
                    });

                    return (
                      <div
                        key={n.id}
                        onClick={() => handleViewDetails(n)}
                        className="flex gap-3 p-2.5 rounded-xl hover:bg-surface-container cursor-pointer transition-colors border border-transparent hover:border-surface-container-highest"
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${categoryColor[n.categoria] || 'bg-surface-container text-on-surface'}`}>
                          <span className="material-symbols-outlined text-[18px]">
                            {categoryIcon[n.categoria] || 'campaign'}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start mb-0.5 gap-2">
                            <h4 className="text-body-sm font-bold text-on-surface truncate leading-snug">{n.titulo}</h4>
                            <span className="text-[10px] text-on-surface-variant shrink-0 font-medium">{dateFormatted}</span>
                          </div>
                          <p className="text-[11px] text-on-surface-variant line-clamp-2 leading-relaxed mb-1">{n.contenido}</p>
                          <div className="flex gap-1.5 items-center">
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${priorityBadgeStyle[n.prioridad] || 'bg-surface-container'}`}>
                              {n.prioridad}
                            </span>
                            <span className="text-[9px] font-medium text-on-surface-variant">
                              Para: {n.destinatarios}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Help */}
        <button
          className="w-9 h-9 rounded-xl flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-all"
          aria-label="Ayuda"
        >
          <span className="material-symbols-outlined text-xl">help_outline</span>
        </button>

        {/* Profile Avatar Button */}
        {user && (
          <div className="relative" ref={profileDropdownRef}>
            <button
              id="header-profile-btn"
              onClick={() => setProfileOpen(prev => !prev)}
              className="w-9 h-9 rounded-xl flex items-center justify-center bg-primary text-on-primary hover:bg-primary/80 transition-all font-bold text-sm shadow-sm"
              aria-label="Mi Perfil"
            >
              {getUserInitials(user.nombre || '')}
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-surface-container-lowest border border-surface-container-highest rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                {/* User Info Header */}
                <div className="px-4 py-3 bg-surface-container border-b border-surface-container-highest flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-on-primary font-bold text-sm flex-shrink-0">
                    {getUserInitials(user.nombre || '')}
                  </div>
                  <div className="min-w-0">
                    <p className="text-body-sm font-bold text-on-surface truncate">{user.nombre || 'Usuario'}</p>
                    <p className="text-[11px] text-on-surface-variant truncate">{user.email || ''}</p>
                    <span className="inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary">{getRoleLabel(user.role)}</span>
                  </div>
                </div>

                {/* Menu Items */}
                <div className="p-1.5">
                  <Link
                    href={getProfileHref(user.role)}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-surface-container transition-colors text-body-sm text-on-surface group"
                  >
                    <span className="material-symbols-outlined text-[20px] text-primary group-hover:scale-110 transition-transform">manage_accounts</span>
                    <span className="font-medium">Mi Perfil</span>
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-error-container/40 transition-colors text-body-sm text-error group"
                  >
                    <span className="material-symbols-outlined text-[20px] group-hover:scale-110 transition-transform">logout</span>
                    <span className="font-medium">Cerrar Sesión</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Notice Detail Modal popup */}
      {selectedNotif && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 text-on-surface text-left">
            <div className="p-5 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-body-md font-bold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary">campaign</span>
                <span>Detalle de Comunicado</span>
              </h3>
              <button
                onClick={() => setSelectedNotif(null)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            
            <div className="p-6 flex flex-col gap-4">
              <div className="flex flex-wrap gap-1.5">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${priorityBadgeStyle[selectedNotif.prioridad]}`}>
                  {selectedNotif.prioridad}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${categoryColor[selectedNotif.categoria]}`}>
                  {selectedNotif.categoria}
                </span>
              </div>
              
              <h4 className="text-headline-sm font-extrabold text-on-surface leading-tight">{selectedNotif.titulo}</h4>
              
              <div className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high max-h-[200px] overflow-y-auto">
                <p className="text-body-sm leading-relaxed whitespace-pre-line text-on-surface-variant">{selectedNotif.contenido}</p>
              </div>

              <div className="border-t border-surface-container-highest pt-3 space-y-2 text-body-sm text-on-surface-variant">
                <div className="flex justify-between py-1 border-b border-surface-container-high text-[12px]">
                  <span className="font-semibold">Destinatarios</span>
                  <span className="text-on-surface font-medium">{selectedNotif.destinatarios}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-container-high text-[12px]">
                  <span className="font-semibold">Fecha de Publicación</span>
                  <span className="text-on-surface font-medium">
                    {(() => {
                      const [year, month, day] = selectedNotif.fecha.split('-').map(Number);
                      return new Date(year, month - 1, day).toLocaleDateString('es-PE', {
                        day: 'numeric', month: 'long', year: 'numeric'
                      });
                    })()}
                  </span>
                </div>
              </div>

              <div className="flex justify-end mt-2">
                <button
                  onClick={() => setSelectedNotif(null)}
                  className="px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-all text-label-md font-semibold shadow-md cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
