import { NextResponse } from 'next/server';
import { sendEmail } from '@/lib/emailService';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { to, config } = body;

    if (!to || !to.includes('@')) {
      return NextResponse.json({ success: false, error: 'Por favor ingresa un correo de destino válido.' }, { status: 400 });
    }

    const testHtml = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background: #15803d; padding: 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 700;">I.E. Teniente Miguel Cortés</h1>
          <p style="margin: 4px 0 0 0; font-size: 14px; opacity: 0.9;">Portal Académico Institucional</p>
        </div>
        <div style="padding: 32px 24px;">
          <h2 style="color: #1e293b; font-size: 18px; margin-top: 0;">¡Prueba de Conexión SMTP Exitosa! 🎉</h2>
          <p style="color: #475569; font-size: 14px; line-height: 1.6;">
            Este es un correo de prueba enviado desde el <strong>Portal Académico Miguel Cortés</strong> para verificar que la configuración de correo saliente (SMTP) funciona correctamente.
          </p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
            <p style="margin: 0 0 8px 0; font-size: 13px; color: #64748b; font-weight: 600;">DETALLES DE LA PRUEBA:</p>
            <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #334155; line-height: 1.8;">
              <li><strong>Destinatario:</strong> ${to}</li>
              <li><strong>Fecha y hora:</strong> ${new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' })}</li>
              <li><strong>Servidor de correo:</strong> ${config?.servidor || 'Servidor configurado'}</li>
              <li><strong>Seguridad:</strong> ${config?.seguridad || 'TLS'}</li>
            </ul>
          </div>
          <p style="color: #475569; font-size: 14px; line-height: 1.6;">
            A partir de este momento, las recuperaciones de contraseña y alertas académicas para docentes y estudiantes podrán enviarse de forma automática.
          </p>
        </div>
        <div style="background: #f1f5f9; padding: 16px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
          © ${new Date().getFullYear()} I.E. Teniente Miguel Cortés del Castillo · Sullana, Piura, Perú
        </div>
      </div>
    `;

    const result = await sendEmail({
      to,
      subject: 'Prueba de Conexión SMTP - Portal Académico Miguel Cortés',
      html: testHtml,
      customConfig: config,
    });

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: `¡Correo de prueba enviado con éxito a ${to}! Revisa tu bandeja de entrada o spam.`,
      messageId: result.messageId,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
