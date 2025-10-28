@echo off
setlocal
set ROOT_DIR=%~dp0..\..\..\..
set VSROOT_DIR=%~dp0..\..
call "%ROOT_DIR%\node.exe" "%VSROOT_DIR%\out\server-cli.js" "code-server" "1.73.0" "234a424275fb120ef05ab9b1369fe4cb2db07f70" "code-server.cmd" "--openExternal" %*
endlocal
