import { NextResponse } from 'next/server';
import { getServerSmtpConfig } from '@/lib/emailService';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET() {
  try {
    const config = await getServerSmtpConfig();
    return NextResponse.json({ success: true, config });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { activo, servidor, seguridad, puerto, usuario, contrasena, correo_remitente, nombre_remitente } = body;

    const { error } = await supabase
      .from('configuracion_smtp')
      .upsert({
        id: 'smtp-config',
        activo: Boolean(activo),
        servidor: servidor || 'smtp.gmail.com',
        seguridad: seguridad || 'TLS',
        puerto: Number(puerto) || 587,
        usuario: usuario || '',
        contrasena: contrasena || '',
        correo_remitente: correo_remitente || '',
        nombre_remitente: nombre_remitente || '',
        actualizado_en: new Date().toISOString(),
      }, { onConflict: 'id' });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Configuración guardada exitosamente.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
