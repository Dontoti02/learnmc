'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useInstitutionConfig } from '@/lib/useInstitution';
import type { NavItem } from '@/types';

interface SidebarProps {
  navItems: NavItem[];
  role: string;
  userName?: string;
}

const roleLabel: Record<string, string> = {
  admin: 'Administrador',
  teacher: 'Docente',
  student: 'Estudiante',
};

const roleIcon: Record<string, string> = {
  admin: 'admin_panel_settings',
  teacher: 'school',
  student: 'person',
};

const navIcons: Record<string, string> = {
  grid: 'grid_view',
  users: 'group',
  'user-tie': 'badge',
  'layer-group': 'layers',
  'calendar-check': 'event_available',
  'chart-bar': 'bar_chart',
  tasks: 'assignment',
  bullhorn: 'campaign',
  'file-chart-line': 'assessment',
  'book-open': 'menu_book',
  'user-cog': 'manage_accounts',
  settings: 'settings',
};

export default function Sidebar({ navItems, role, userName = 'Usuario' }: SidebarProps) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<{
    nombre: string;
    iniciales: string;
    color: string;
  } | null>(null);

  const isActive = (href: string) => {
    if (href === `/${role}`) return pathname === href;
    return pathname.startsWith(href);
  };

  useEffect(() => {
    const loadProfile = async () => {
      if (role === 'admin') {
        // 1. Try to load from Supabase
        try {
          const { data, error } = await supabase
            .from('administradores')
            .select('nombre, iniciales, color')
            .eq('id', 'admin-1')
            .single();
          
          if (data && !error) {
            setProfile({
              nombre: data.nombre,
              iniciales: data.iniciales || 'AD',
              color: data.color || 'bg-primary-fixed text-primary',
            });
            // Cache locally
            localStorage.setItem('admin_profile_cache', JSON.stringify(data));
            return;
          }
        } catch (e) {
          // Ignored, fallback to localStorage
        }

        // 2. Try to load from localStorage fallback
        const cached = localStorage.getItem('admin_profile');
        const cachedBackup = localStorage.getItem('admin_profile_cache');
        const activeData = cached || cachedBackup;
        if (activeData) {
          try {
            const parsed = JSON.parse(activeData);
            setProfile({
              nombre: parsed.nombre,
              iniciales: parsed.iniciales || 'AD',
              color: parsed.color || 'bg-primary-fixed text-primary',
            });
          } catch (e) {}
        }
      } else {
        // Load student/teacher details from session
        const cachedSession = localStorage.getItem('session_user');
        if (cachedSession) {
          try {
            const parsed = JSON.parse(cachedSession);
            setProfile({
              nombre: parsed.nombre,
              iniciales: parsed.iniciales || parsed.nombre.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase(),
              color: parsed.color || 'bg-primary-container text-on-primary',
            });
          } catch (e) {}
        }
      }
    };

    loadProfile();

    // Listen for storage changes or custom event
    const handleProfileUpdate = () => {
      loadProfile();
    };
    window.addEventListener('admin_profile_updated', handleProfileUpdate);
    window.addEventListener('session_updated', handleProfileUpdate);
    window.addEventListener('storage', handleProfileUpdate);

    return () => {
      window.removeEventListener('admin_profile_updated', handleProfileUpdate);
      window.removeEventListener('session_updated', handleProfileUpdate);
      window.removeEventListener('storage', handleProfileUpdate);
    };
  }, [role]);

  const displayUserName = profile?.nombre || userName;
  const displayInitials = profile?.iniciales || (displayUserName ? displayUserName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() : 'AD');
  const displayColor = profile?.color || 'bg-primary-container text-on-primary';

  const { config: institution } = useInstitutionConfig();

  return (
    <aside
      className="fixed left-0 top-0 h-screen w-[260px] bg-surface-container-lowest border-r border-surface-container-highest flex flex-col z-40 elevation-1"
      style={{ borderRight: '1px solid #e1e3e4' }}
    >
      {/* Top accent line */}
      <div className="h-1 w-full bg-primary flex-shrink-0" />

      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-surface-container-highest flex-shrink-0">
        <div className="w-10 h-10 bg-primary/10 border border-primary/20 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden p-1 shadow-sm">
          {institution.logo_url ? (
            <img
              src={institution.logo_url}
              alt={institution.nombre_corto}
              className="w-full h-full object-contain filter drop-shadow-sm"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-full h-full bg-primary rounded-lg flex items-center justify-center">
              <span
                className="material-symbols-outlined text-on-primary text-xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                school
              </span>
            </div>
          )}
        </div>
        <div className="overflow-hidden">
          <p className="text-label-md font-label-md text-on-surface leading-tight truncate" title={institution.nombre}>
            {institution.nombre_corto || 'Miguel Cortés'}
          </p>
          <p className="text-label-sm font-label-sm text-on-surface-variant truncate">
            {institution.siglas ? `${institution.siglas} • Portal` : 'Portal Académico'}
          </p>
        </div>
      </div>

      {/* User Info Link */}
      <Link
        href={role === 'admin' ? '/admin/profile' : `/${role}`}
        className="flex items-center gap-3 px-5 py-4 mx-3 mt-3 rounded-xl bg-surface-container hover:bg-surface-container-high transition-all flex-shrink-0 border border-transparent hover:border-surface-container-highest group/user cursor-pointer"
      >
        <div className={`w-9 h-9 ${role === 'admin' ? displayColor : 'bg-primary-container text-on-primary'} rounded-full flex items-center justify-center flex-shrink-0 font-bold text-label-md transition-all group-hover/user:scale-105`}>
          {role === 'admin' ? (
            <span>{displayInitials}</span>
          ) : (
            <span
              className="material-symbols-outlined text-lg"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              {roleIcon[role] || 'person'}
            </span>
          )}
        </div>
        <div className="overflow-hidden flex-1 select-none">
          <p className="text-body-sm font-label-md text-on-surface truncate group-hover/user:text-primary transition-colors">{displayUserName}</p>
          <p className="text-label-sm font-label-sm text-on-surface-variant">
            {roleLabel[role] || role}
          </p>
        </div>
        <span className="material-symbols-outlined text-on-surface-variant text-[18px] opacity-0 group-hover/user:opacity-100 transition-all transform translate-x-1 group-hover/user:translate-x-0">
          chevron_right
        </span>
      </Link>

      {/* Nav Items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {navItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-body-sm font-body-sm transition-all relative group ${
                active
                  ? 'bg-primary/10 text-primary font-label-md'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              {/* Active indicator bar */}
              {active && (
                <div className="absolute left-0 top-2 bottom-2 w-[3px] bg-primary rounded-r-full" />
              )}
              <span
                className={`material-symbols-outlined text-xl transition-all ${
                  active ? 'text-primary' : 'text-on-surface-variant group-hover:text-on-surface'
                }`}
                style={{
                  fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0",
                }}
              >
                {navIcons[item.icon] || 'circle'}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 pb-5 flex-shrink-0 border-t border-surface-container-highest pt-3">
        <Link
          href="/login"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-body-sm text-on-surface-variant hover:bg-error/10 hover:text-error transition-all group w-full"
        >
          <span className="material-symbols-outlined text-xl">logout</span>
          <span>Cerrar sesión</span>
        </Link>
      </div>
    </aside>
  );
}
