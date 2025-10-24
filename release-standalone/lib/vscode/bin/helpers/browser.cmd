@echo off
setlocal
set ROOT_DIR=%~dp0..\..\..\..
set VSROOT_DIR=%~dp0..\..
call "%ROOT_DIR%\node.exe" "%VSROOT_DIR%\out\server-cli.js" "code-server" "1.73.0" "8fa188b2b301d36553cbc9ce1b0a146ccb93351f" "code-server.cmd" "--openExternal" %*
endlocal
