# Manual de Instalación - Proyecto LearnMC

Este manual detalla los pasos necesarios para configurar y ejecutar el proyecto localmente desde cero, ideal para nuevos desarrolladores o si estás montando el entorno en un equipo nuevo.

## 1. Requisitos Previos

Antes de comenzar, asegúrate de tener instalado en tu sistema lo siguiente:

- **Node.js**: Versión 18.17 o superior (Recomendado versión 20+). Puedes descargarlo desde [nodejs.org](https://nodejs.org/).
- **Git** (Opcional, si vas a clonar el repositorio).
- Una cuenta en **[Supabase](https://supabase.com/)** (El proyecto usa Supabase como base de datos y backend).

## 2. Preparar el Entorno Local

1. **Descargar el proyecto**: Extrae el archivo ZIP del proyecto o clona el repositorio en una carpeta local de tu preferencia.
2. **Abrir la terminal**: Abre una terminal o consola de comandos y navega hasta la carpeta raíz del proyecto (donde se encuentra el archivo `package.json`).

## 3. Instalar Dependencias

En la terminal, ejecuta el siguiente comando para instalar todas las librerías necesarias del proyecto:

```bash
npm install
```

*(Si prefieres usar `yarn`, `pnpm` o `bun`, puedes ejecutar `yarn install`, `pnpm install` o `bun install` respectivamente).*

## 4. Configurar Base de Datos en Supabase

El proyecto utiliza Supabase para la base de datos (PostgreSQL), autenticación (opcional) y almacenamiento (Storage).

1. Crea un nuevo proyecto en **Supabase**.
2. Ve al apartado de **SQL Editor** en el panel de tu proyecto de Supabase.
3. Abre el archivo **`supabase_schema.sql`** (que se encuentra en la raíz del proyecto), copia todo su contenido y pégalo en el editor SQL de Supabase.
4. Haz clic en **Run** para ejecutar el script. Esto realizará lo siguiente:
   - Creará todas las tablas necesarias (`docentes`, `estudiantes`, `administradores`, etc.).
   - Insertará datos de prueba iniciales (semillas/seeds) para que el sistema no esté vacío.
   - Creará columnas de contraseñas por defecto.
   - Configurará políticas de seguridad para el Storage.
5. **Nota sobre Storage (Almacenamiento)**: Si el proyecto utiliza subida de archivos (tareas, comunicados o biblioteca), asegúrate de ir a la sección **Storage** en Supabase y crear los *Buckets* necesarios (te sugiero revisar el código para ver el nombre de los buckets que se están usando). El script SQL ya incluye una política general para permitir operaciones en `storage.objects`.

## 5. Configurar Variables de Entorno

Para que la aplicación Next.js pueda comunicarse con tu base de datos de Supabase, debes configurar las credenciales.

1. En la carpeta raíz del proyecto, busca el archivo llamado `.env.example`.
2. Haz una copia de ese archivo en la misma carpeta y renómbralo a **`.env.local`**.
3. Abre el nuevo archivo `.env.local` en tu editor de código. Verás lo siguiente:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url_here
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

4. Ve a la configuración de tu proyecto en Supabase (**Project Settings -> API**).
5. Copia el **URL** del proyecto y reemplaza `your_supabase_url_here`.
6. Copia la clave **anon / public** y reemplaza los valores de `your_supabase_publishable_key_here` y `your_supabase_anon_key_here`.

## 6. Ejecutar el Proyecto

Con las dependencias instaladas y las variables de entorno configuradas, ya puedes arrancar la aplicación en modo desarrollo:

```bash
npm run dev
```

El servidor se iniciará. Abre tu navegador y visita: **[http://localhost:3000](http://localhost:3000)**

## 7. Usuarios de Prueba (Seed Data)

El script SQL que ejecutaste en el paso 4 ya incluye usuarios con datos pre-cargados para que puedas iniciar sesión y probar el sistema inmediatamente:

**Administrador:**
- Email: `admin@iemc.edu.pe`
- Contraseña: `admin123`

**Docente (Ejemplo):**
- Email: `e.rodriguez@iemc.edu.pe`
- Contraseña: `123456`

**Estudiante (Ejemplo):**
- Email: `v.torres@iemc.edu.pe`
- Contraseña: `123456`

*(Puedes encontrar más correos de prueba abriendo el archivo `supabase_schema.sql` y revisando las secciones de "Insertar Docentes" e "Insertar Estudiantes").*

---
¡Listo! Siguiendo estos pasos cualquier desarrollador tendrá el entorno completamente configurado y funcional.
