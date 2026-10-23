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

/** Bucket público de Supabase Storage para logo, favicon y banner. */
export const INSTITUTION_BUCKET = 'institucion';

export type InstitutionImageField = 'logo_url' | 'favicon_url' | 'banner_login_url';

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/**
 * Sube una imagen institucional al bucket de Supabase Storage.
 * Devuelve la URL pública que se guarda en configuracion_institucion.
 */
export async function uploadInstitutionImage(
  file: File,
  field: InstitutionImageField
): Promise<{ url?: string; error?: string }> {
  if (!file.type.startsWith('image/')) {
    return { error: 'El archivo seleccionado no es una imagen válida.' };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return { error: 'La imagen supera el límite de 4 MB. Optimízala e inténtalo de nuevo.' };
  }

  const extension =
    (file.name.split('.').pop() || 'png')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '') || 'png';
  const folder = field.replace('_url', '');
  const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;

  try {
    const { error } = await supabase.storage
      .from(INSTITUTION_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      });

    if (error) {
      const message = error.message || 'Error desconocido al subir la imagen.';
      if (message.toLowerCase().includes('bucket not found')) {
        return {
          error: 'El bucket "institucion" no existe. Ejecuta el script SQL de configuración en Supabase.',
        };
      }
      return { error: `No se pudo subir la imagen: ${message}` };
    }

    const { data } = supabase.storage.from(INSTITUTION_BUCKET).getPublicUrl(filePath);
    return { url: data.publicUrl };
  } catch (err: any) {
    return { error: err?.message || 'No se pudo conectar con Supabase Storage.' };
  }
}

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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (err) {
      // localStorage puede llenarse o estar bloqueado; Supabase sigue siendo la fuente principal.
      console.warn('No se pudo guardar la configuración institucional en localStorage:', err);
    }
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
      const message =
        error.code === 'PGRST205' || error.message.includes('Could not find the table')
          ? 'Falta la tabla public.configuracion_institucion. Ejecuta el script SQL de configuración en Supabase.'
          : error.message;
      return { success: false, error: message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Error de conexión' };
  }
}
