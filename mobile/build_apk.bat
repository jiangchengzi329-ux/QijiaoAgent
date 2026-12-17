@echo off
chcp 65001 >nul
setlocal
echo ============================================================
echo   启教 Agent (QijiaoAgent) —— 一键同步前端并编译安卓 APK
echo ============================================================

for /d %%D in ("E:\AndroidBuildTools\jdk17\jdk-17*") do set "JAVA_HOME=%%~fD"
set "ANDROID_HOME=E:\AndroidBuildTools\android-sdk"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"

echo [1/3] 同步前端代码到安卓工程...
call npx cap sync android
if errorlevel 1 goto :err

echo [2/3] 使用 Gradle 编译 Debug APK...
pushd android
call gradlew.bat assembleDebug --no-daemon
set "BUILD_RES=%ERRORLEVEL%"
popd
if not "%BUILD_RES%"=="0" goto :err

echo [3/3] 复制产物到项目根目录...
copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "QijiaoAgent-v3.0-debug.apk" >nul
echo.
echo ✅ 编译成功！安装包路径：
echo    %~dp0QijiaoAgent-v3.0-debug.apk
echo.
pause
exit /b 0

:err
echo ❌ 构建失败，请查看上方报错信息。
pause
exit /b 1
