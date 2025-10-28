@echo off
setlocal
set ROOT_DIR=%~dp0..\..\..\..
set VSROOT_DIR=%~dp0..\..
call "%ROOT_DIR%\node.exe" "%VSROOT_DIR%\out\server-cli.js" "code-server" "1.73.0" "6a2bc569a277e9d24c883de968f4f4f27503c057" "code-server.cmd" "--openExternal" %*
endlocal
