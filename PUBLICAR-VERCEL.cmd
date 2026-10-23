@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>&1
title Publicar learnmc en Vercel
pushd "%~dp0"
if errorlevel 1 exit /b 1

rem ============================================================
rem  learnmc - Publicar cambios en GitHub y desplegar en Vercel
rem  Proyecto   : learnmc
rem  Repositorio: https://github.com/Dontoti02/learnmc.git
rem  Despliegue : https://learnmc.vercel.app
rem  Vercel compila y despliega automaticamente al recibir 'main'
rem ============================================================

set "REPO_URL=https://github.com/Dontoti02/learnmc.git"
set "BRANCH=main"
set "WEB_URL=https://learnmc.vercel.app"
set "DEFAULT_MSG=Actualizacion de plataforma learnmc"
set "COMMIT_MSG="
set "NOPAUSE=0"
set "DRY=0"

:parse_args
if "%~1"=="" goto args_done
if /i "%~1"=="--no-pause" (
    set "NOPAUSE=1"
    shift
    goto parse_args
)
if /i "%~1"=="--dry-run" (
    set "DRY=1"
    shift
    goto parse_args
)
if "%COMMIT_MSG%"=="" (
    set "COMMIT_MSG=%~1"
    shift
    goto parse_args
)
shift
goto parse_args
:args_done

echo.
echo ==========================================================
echo    learnmc  -  Publicar en GitHub y desplegar en Vercel
echo ==========================================================
echo    Repositorio : %REPO_URL%
echo    Rama        : %BRANCH%
echo    Sitio Web   : %WEB_URL%
echo ==========================================================
echo.

rem --- Verificacion de herramientas necesarias ---
where git >nul 2>nul
if errorlevel 1 goto missing_git
where npm.cmd >nul 2>nul
if errorlevel 1 goto missing_node

rem --- Advertencia si no existe .env.local ---
if exist ".env.local" goto env_ok
echo [AVISO] No se encontro el archivo .env.local.
echo         Recuerda que en el panel de Vercel (Project Settings - Environment Variables)
echo         deben estar configuradas las variables de Supabase:
echo         - NEXT_PUBLIC_SUPABASE_URL
echo         - NEXT_PUBLIC_SUPABASE_ANON_KEY (o PUBLISHABLE_KEY)
echo.
:env_ok

rem --- Usar credenciales de GitHub CLI si esta instalado y autenticado ---
where gh >nul 2>nul
if errorlevel 1 goto gh_done
gh auth status >nul 2>nul
if errorlevel 1 goto gh_done
gh auth setup-git >nul 2>nul
:gh_done

rem --- Preparar el repositorio local ---
if exist ".git" goto repo_ready

echo [1/4] Inicializando repositorio Git local para learnmc...
git init -b %BRANCH% >nul 2>nul
if errorlevel 1 goto failed
git remote add origin "%REPO_URL%"
if errorlevel 1 goto failed

echo [2/4] Sincronizando con el repositorio en GitHub...
git fetch origin %BRANCH%
if errorlevel 1 goto failed
git branch -M %BRANCH% >nul 2>nul
git branch --set-upstream-to=origin/%BRANCH% %BRANCH% >nul 2>nul
git reset --mixed origin/%BRANCH% >nul
if errorlevel 1 goto failed
goto repo_ok

:repo_ready
echo [1/4] Repositorio Git detectado.
git remote get-url origin >nul 2>nul
if errorlevel 1 goto add_remote
git remote set-url origin "%REPO_URL%"
if errorlevel 1 goto failed
goto remote_ok
:add_remote
git remote add origin "%REPO_URL%"
if errorlevel 1 goto failed
:remote_ok

echo [2/4] Buscando cambios en GitHub (%BRANCH%)...
git fetch origin %BRANCH%
if errorlevel 1 goto failed

:repo_ok

rem --- Configurar identidad de autor de commit si aun no existe ---
git config user.name >nul 2>nul
if errorlevel 1 git config user.name "Dontoti02"
git config user.email >nul 2>nul
if errorlevel 1 git config user.email "116909181+Dontoti02@users.noreply.github.com"

rem --- Verificacion rapida de TypeScript para evitar fallos de build en Vercel ---
if not exist "node_modules\typescript" goto tsc_done
echo [3/4] Verificando compilacion TypeScript...
call npx.cmd --no-install tsc --noEmit
if errorlevel 1 goto type_error
:tsc_done

rem --- Solicitar mensaje de commit si no fue pasado por parametro ---
if "%COMMIT_MSG%"=="" (
    if "%DRY%"=="0" (
        echo.
        echo Ingrese una descripcion para estos cambios:
        echo (Presione ENTER para usar: "%DEFAULT_MSG%")
        set /p "USER_INPUT_MSG=> "
    )
)
if not "%USER_INPUT_MSG%"=="" set "COMMIT_MSG=%USER_INPUT_MSG%"
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=%DEFAULT_MSG%"

rem --- Preparar archivos para el commit ---
echo.
echo [4/4] Preparando cambios locales...
git add -A
if errorlevel 1 goto failed

rem --- Proteccion de seguridad: nunca subir credenciales locales ---
git diff --cached --name-only | findstr /i /x /c:".env.local" >nul
if not errorlevel 1 goto secret_block
git diff --cached --name-only | findstr /i /x /c:".env" >nul
if not errorlevel 1 goto secret_block

git status --porcelain | findstr /r /c:"." >nul
if errorlevel 1 goto nothing_to_commit

echo.
echo Archivos que se actualizaran en GitHub y Vercel:
git status --short
echo.
echo Mensaje del commit: "%COMMIT_MSG%"
echo.

if "%DRY%"=="1" goto dry_run

git commit -m "%COMMIT_MSG%"
if errorlevel 1 goto failed
goto do_push

:nothing_to_commit
echo [INFO] No hay archivos modificados ni pendientes por confirmar.
goto check_push_needed

:check_push_needed
rem Verificar si hay commits locales pendientes por subir
git log origin/%BRANCH%..%BRANCH% --oneline 2>nul | findstr /r /c:"." >nul
if errorlevel 1 (
    echo [INFO] Tu repositorio local ya esta sincronizado con GitHub y Vercel.
    goto end
)

:do_push
if "%DRY%"=="1" goto dry_run

echo.
echo Subiendo cambios a GitHub (%REPO_URL% / %BRANCH%)...
git push -u origin %BRANCH%
if errorlevel 1 goto push_failed

echo.
echo ==========================================================
echo   [EXITO] Cambios enviados a GitHub correctamente!
echo   Vercel comenzara el despliegue automatico en breve:
echo   %WEB_URL%
echo ==========================================================
echo.
goto end

:dry_run
echo.
echo [SIMULACION] Modo dry-run activo. No se realizo commit ni push.
echo.
goto end

:type_error
echo.
echo [ERROR] TypeScript detecto errores de tipado o compilacion.
echo         Vercel fallara al compilar si no se corrigen estos errores primero.
echo         Revisa la salida anterior para ver los archivos afectados.
goto failed

:secret_block
echo.
echo [ERROR DE SEGURIDAD] Se intento incluir un archivo con secretos (.env o .env.local).
echo                     Estos archivos jamas deben subirse a GitHub.
echo                     Verifica tu .gitignore antes de continuar.
goto failed

:push_failed
echo.
echo [ERROR] GitHub rechazo la subida (push).
echo         Esto ocurre normalmente si se hicieron commits directamente en GitHub
echo         o desde otra maquina.
echo         Puedes solucionarlo ejecutando en la consola:
echo             git pull --rebase origin %BRANCH%
echo         y luego vuelve a ejecutar este archivo.
goto failed

:missing_git
echo [ERROR] No se encontro Git instalado en tu sistema.
echo         Descargalo e instalalo desde https://git-scm.com
goto failed

:missing_node
echo [ERROR] No se encontro Node.js / npm en tu sistema.
echo         Descargalo e instalalo desde https://nodejs.org
goto failed

:failed
echo.
echo [FALLO] La publicacion no se pudo completar.
echo.

:end
popd
if "%NOPAUSE%"=="0" pause
endlocal
exit /b 0
