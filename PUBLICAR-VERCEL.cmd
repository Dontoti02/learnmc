@echo off
setlocal EnableExtensions
title Publicar learnmc en Vercel
pushd "%~dp0"
if errorlevel 1 exit /b 1

rem ============================================================
rem  learnmc - Publicar cambios en GitHub y desplegar en Vercel
rem  Repositorio: https://github.com/Dontoti02/learnmc.git
rem  Vercel despliega automaticamente al recibir cambios en main
rem ============================================================

set "REPO_URL=https://github.com/Dontoti02/learnmc.git"
set "BRANCH=main"
set "WEB_URL=https://learnmc.vercel.app"
set "COMMIT_MSG=Configuracion institucional persistente con Supabase Storage"
set "NOPAUSE=0"
set "DRY=0"
if /i "%~1"=="--no-pause" set "NOPAUSE=1"
if /i "%~2"=="--no-pause" set "NOPAUSE=1"
if /i "%~1"=="--dry-run" set "DRY=1"
if /i "%~2"=="--dry-run" set "DRY=1"

echo.
echo ==========================================================
echo    learnmc  -  Publicar en GitHub y desplegar en Vercel
echo ==========================================================
echo    Repositorio : %REPO_URL%
echo    Sitio       : %WEB_URL%
echo.

where git >nul 2>nul
if errorlevel 1 goto missing_git
where npm.cmd >nul 2>nul
if errorlevel 1 goto missing_node

if exist ".env.local" goto env_ok
echo [AVISO] No existe .env.local.
echo         Sin las variables NEXT_PUBLIC_SUPABASE_URL y
echo         NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY el sitio no
echo         podra conectarse a Supabase.
echo.
:env_ok

rem --- Usar credenciales de GitHub CLI si estan disponibles ---
where gh >nul 2>nul
if errorlevel 1 goto gh_done
gh auth status >nul 2>nul
if errorlevel 1 goto gh_done
gh auth setup-git >nul 2>nul
:gh_done

rem --- Preparar el repositorio local ---
if exist ".git" goto repo_ready

echo [1/4] Inicializando repositorio Git local...
git init -b %BRANCH% >nul 2>nul
if errorlevel 1 goto failed
git remote add origin "%REPO_URL%"
if errorlevel 1 goto failed

echo [2/4] Sincronizando con el historial de GitHub...
git fetch origin %BRANCH%
if errorlevel 1 goto failed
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

echo [2/4] Buscando cambios en GitHub...
git fetch origin %BRANCH%
if errorlevel 1 goto failed

:repo_ok

rem --- Identidad para el commit (solo si no hay ninguna) ---
git config user.name >nul 2>nul
if errorlevel 1 git config user.name "Dontoti02"
git config user.email >nul 2>nul
if errorlevel 1 git config user.email "116909181+Dontoti02@users.noreply.github.com"

rem --- Verificacion de TypeScript (si esta instalado) ---
if not exist "node_modules\typescript" goto tsc_done
echo [3/4] Verificando TypeScript...
call npx.cmd --no-install tsc --noEmit
if errorlevel 1 goto type_error
:tsc_done

rem --- Preparar el commit ---
echo.
echo [4/4] Preparando cambios...
git add -A
if errorlevel 1 goto failed

git diff --cached --name-only | findstr /i /x /c:".env.local" >nul
if not errorlevel 1 goto secret_block

git status --porcelain | findstr /r /c:"." >nul
if errorlevel 1 goto nothing_to_commit

echo Archivos que se publicaran:
git status --short
echo.

if "%DRY%"=="1" goto dry_run

git commit -m "%COMMIT_MSG%"
if errorlevel 1 goto failed
goto do_push

:nothing_to_commit
echo No hay cambios nuevos que confirmar.
goto do_push

:do_push
if "%DRY%"=="1" goto dry_run

echo Subiendo cambios a GitHub (%BRANCH%)...
git push -u origin %BRANCH%
if errorlevel 1 goto push_failed

echo.
echo ==========================================================
echo   LISTO. Los cambios ya estan en GitHub.
echo   Vercel desplegara automaticamente en 1-3 minutos:
echo   %WEB_URL%
echo ==========================================================
echo.
goto end

:dry_run
echo [SIMULACION] No se hizo commit ni push.
goto end

:type_error
echo.
echo [ERROR] TypeScript encontro errores. Corrigelos antes de publicar.
goto failed

:secret_block
echo.
echo [ERROR] Se intento incluir .env.local en el commit.
echo         Revisa .gitignore y vuelve a ejecutar el script.
goto failed

:push_failed
echo.
echo [ERROR] GitHub rechazo el push.
echo         Puede que el repositorio tenga cambios nuevos.
echo         Ejecuta manualmente:
echo             git pull --rebase origin %BRANCH%
echo         y vuelve a ejecutar este archivo.
goto failed

:missing_git
echo [ERROR] No se encontro Git. Instalalo desde https://git-scm.com
goto failed

:missing_node
echo [ERROR] No se encontro npm. Instala Node.js desde https://nodejs.org
goto failed

:failed
echo.
echo La publicacion no se completo. Revisa el mensaje anterior.
echo.

:end
popd
if "%NOPAUSE%"=="0" pause
endlocal
exit /b 0
