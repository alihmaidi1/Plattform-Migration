# Windows can send Ctrl+C only to all programs of one console. This joins the console of the given program and
# presses it there. Stopping a program in another way, as Node.js does on Windows, would not test Ctrl+C.
param([Parameter(Mandatory)][uint32]$ProgramId)
$ErrorActionPreference = "Stop"

Add-Type -Namespace Native -Name Console -MemberDefinition @"
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool FreeConsole();
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool AttachConsole(uint id);
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetConsoleCtrlHandler(IntPtr handler, bool add);
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool GenerateConsoleCtrlEvent(uint kind, uint group);
"@

[void][Native.Console]::FreeConsole()
if (-not [Native.Console]::AttachConsole($ProgramId)) { exit 11 }
# This script is in the same console now, and must not stop itself.
if (-not [Native.Console]::SetConsoleCtrlHandler([IntPtr]::Zero, $true)) { exit 12 }
if (-not [Native.Console]::GenerateConsoleCtrlEvent(0, 0)) { exit 13 }
Start-Sleep -Milliseconds 500
exit 0
