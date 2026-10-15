import { supabase } from './supabase';

export interface InstitutionConfig {
  nombre: string;
  nombre_corto: string;
  siglas: string;
  logo_url: string;
  favicon_url: string;
  banner_login_url: string;
  banner_login_posicion: 'split' | 'overlay';
  lema: string;
}

export const DEFAULT_INSTITUTION_CONFIG: InstitutionConfig = {
  nombre: 'I.E. Teniente Miguel Cortés del Castillo',
  nombre_corto: 'Miguel Cortés',
  siglas: 'IEMC',
  logo_url: '/img/cortes6.png',
  favicon_url: '/img/cortes6.png',
  banner_login_url: '/img/cortes1.png',
  banner_login_posicion: 'split',
  lema: 'Portal de Gestión Académica',
};

export const STORAGE_KEY = 'learnmc_institution_config';
export const INSTITUTION_CONFIG_UPDATED_EVENT = 'institution_config_updated';

/**
 * Obtiene la configuración institucional desde Supabase o localStorage
 */
export async function getInstitutionConfig(): Promise<{ config: InstitutionConfig; isFromSupabase: boolean }> {
  try {
    const { data, error } = await supabase
      .from('configuracion_institucion')
      .select('*')
      .eq('id', 'institucion-config')
      .maybeSingle();

    if (!error && data) {
      const config: InstitutionConfig = {
        nombre: data.nombre || DEFAULT_INSTITUTION_CONFIG.nombre,
        nombre_corto: data.nombre_corto || DEFAULT_INSTITUTION_CONFIG.nombre_corto,
        siglas: data.siglas || DEFAULT_INSTITUTION_CONFIG.siglas,
        logo_url: data.logo_url || DEFAULT_INSTITUTION_CONFIG.logo_url,
        favicon_url: data.favicon_url || DEFAULT_INSTITUTION_CONFIG.favicon_url,
        banner_login_url: data.banner_login_url || DEFAULT_INSTITUTION_CONFIG.banner_login_url,
        banner_login_posicion: (data.banner_login_posicion as any) || DEFAULT_INSTITUTION_CONFIG.banner_login_posicion,
        lema: data.lema || DEFAULT_INSTITUTION_CONFIG.lema,
      };

      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      }
      return { config, isFromSupabase: true };
    }
  } catch (err) {
    console.warn('Error conectando a configuracion_institucion en Supabase:', err);
  }

  // Fallback a localStorage
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        return { config: { ...DEFAULT_INSTITUTION_CONFIG, ...JSON.parse(cached) }, isFromSupabase: false };
      }
    } catch {}
  }

  return { config: DEFAULT_INSTITUTION_CONFIG, isFromSupabase: false };
}

/**
 * Guarda la configuración institucional en Supabase y localmente
 */
export async function saveInstitutionConfig(config: InstitutionConfig): Promise<{ success: boolean; error?: string }> {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new Event(INSTITUTION_CONFIG_UPDATED_EVENT));
  }

  try {
    const { error } = await supabase
      .from('configuracion_institucion')
      .upsert({
        id: 'institucion-config',
        nombre: config.nombre,
        nombre_corto: config.nombre_corto,
        siglas: config.siglas,
        logo_url: config.logo_url,
        favicon_url: config.favicon_url,
        banner_login_url: config.banner_login_url,
        banner_login_posicion: config.banner_login_posicion,
        lema: config.lema,
        actualizado_en: new Date().toISOString(),
      }, { onConflict: 'id' });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Error de conexión' };
  }
}
