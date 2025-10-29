@echo off
setlocal
set ROOT_DIR=%~dp0..\..\..\..
set VSROOT_DIR=%~dp0..\..
call "%ROOT_DIR%\node.exe" "%VSROOT_DIR%\out\server-cli.js" "code-server" "1.73.0" "1c3c6b32fe58cfb65c251f673ee3951d78b70684" "code-server.cmd" "--openExternal" %*
endlocal
