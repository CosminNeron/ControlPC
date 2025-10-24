@echo off
REM === Activa el entorno virtual venv311 ===
call "%~dp0venv311\Scripts\activate.bat"

REM === Limpia carpetas previas ===
echo Limpiando build y dist...
if exist build rmdir /s /q build
if exist dist rmdir /s /q dist
if exist server_tray.spec del /q server_tray.spec

REM === Ejecuta PyInstaller ===
echo Compilando server_tray.py...
pyinstaller --onefile --noconsole --add-data "templates;templates" --add-data "static;static" --add-data "users.json;." server_tray.py

REM === Mensaje final ===
echo.
echo ===============================
echo  Compilacion terminada
echo  EXE generado en dist\server_tray.exe
echo ===============================
pause
