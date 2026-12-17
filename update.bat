@echo off
chcp 65001 >nul
title Mushaf Fast Deployer
echo ==========================================
echo      REPAIRING AND DEPLOYING MUSHAF
echo ==========================================

echo.
set /p DEPLOY_NAME="اكتب الاسم اللي عاوزه يظهر في صفحة جيت هاب (ثم اضغط Enter): "
if "%DEPLOY_NAME%"=="" set DEPLOY_NAME=Update Mushaf
echo.

echo [1/5] Installing Project Dependencies...
call npm install
if %ERRORLEVEL% neq 0 goto :error

echo [2/5] Building web project...
call npm run build
if %ERRORLEVEL% neq 0 goto :error

echo [3/5] Updating Android Platform...
call npx cap sync android
if %ERRORLEVEL% neq 0 goto :error

echo [4/5] Setting up Git and Committing...
if not exist ".git" git init
git branch -M main
git remote remove origin >nul 2>&1
git remote add origin https://github.com/alaa2008ahmed-ui/mushaf-al.git
git add .
git commit --allow-empty -m "%DEPLOY_NAME%"
if %ERRORLEVEL% neq 0 goto :error

echo [5/5] Pushing to GitHub...
git push -u origin main --force
if %ERRORLEVEL% neq 0 goto :error

echo ==========================================
echo      SUCCESS! %DEPLOY_NAME% is LIVE
echo ==========================================
timeout /t 5
exit

:error
echo.
echo !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
echo     ERROR DETECTED! Process Stopped.
echo !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
pause
exit