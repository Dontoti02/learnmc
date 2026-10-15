import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { DEFAULT_INSTITUTION_CONFIG, InstitutionConfig } from '@/lib/institution';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('configuracion_institucion')
      .select('*')
      .eq('id', 'institucion-config')
      .maybeSingle();

    if (!error && data) {
      return NextResponse.json({
        success: true,
        config: {
          nombre: data.nombre,
          nombre_corto: data.nombre_corto,
          siglas: data.siglas,
          logo_url: data.logo_url,
          favicon_url: data.favicon_url,
          banner_login_url: data.banner_login_url,
          banner_login_posicion: data.banner_login_posicion,
          lema: data.lema,
        }
      });
    }

    return NextResponse.json({ success: true, config: DEFAULT_INSTITUTION_CONFIG });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: Partial<InstitutionConfig> = await request.json();

    const { error } = await supabase
      .from('configuracion_institucion')
      .upsert({
        id: 'institucion-config',
        nombre: body.nombre || DEFAULT_INSTITUTION_CONFIG.nombre,
        nombre_corto: body.nombre_corto || DEFAULT_INSTITUTION_CONFIG.nombre_corto,
        siglas: body.siglas || DEFAULT_INSTITUTION_CONFIG.siglas,
        logo_url: body.logo_url || DEFAULT_INSTITUTION_CONFIG.logo_url,
        favicon_url: body.favicon_url || DEFAULT_INSTITUTION_CONFIG.favicon_url,
        banner_login_url: body.banner_login_url || DEFAULT_INSTITUTION_CONFIG.banner_login_url,
        banner_login_posicion: body.banner_login_posicion || DEFAULT_INSTITUTION_CONFIG.banner_login_posicion,
        lema: body.lema || DEFAULT_INSTITUTION_CONFIG.lema,
        actualizado_en: new Date().toISOString(),
      }, { onConflict: 'id' });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Configuración institucional guardada exitosamente.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
