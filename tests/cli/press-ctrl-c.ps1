# Starts Node.js in the console of this script, and presses Ctrl+C there as soon as the marker file exists.
#
# Windows sends Ctrl+C only to all programs of one console. A program also ignores it when the one that started it
# does, as on the computers of GitHub. So this script starts Node.js itself and first stops ignoring Ctrl+C.
param([Parameter(Mandatory)][string]$Marker)
$ErrorActionPreference = "Stop"

Add-Type -Namespace Native -Name Console -MemberDefinition @"
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetConsoleCtrlHandler(IntPtr handler, bool add);
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool GenerateConsoleCtrlEvent(uint kind, uint group);
"@

if (-not [Native.Console]::SetConsoleCtrlHandler([IntPtr]::Zero, $false)) { exit 11 }

$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = $env:NODE_PROGRAM
$start.Arguments = $env:NODE_ARGUMENTS
$start.UseShellExecute = $false
$program = [System.Diagnostics.Process]::Start($start)

# Node.js has already taken over the setting above. This script must not stop itself.
if (-not [Native.Console]::SetConsoleCtrlHandler([IntPtr]::Zero, $true)) { exit 12 }

$end = (Get-Date).AddSeconds(20)
while (-not (Test-Path -LiteralPath $Marker) -and (Get-Date) -lt $end) { Start-Sleep -Milliseconds 50 }
if (-not [Native.Console]::GenerateConsoleCtrlEvent(0, 0)) { exit 13 }

if (-not $program.WaitForExit(10000)) {
  taskkill.exe /T /F /PID $program.Id | Out-Null
  exit 14
}
exit $program.ExitCode
