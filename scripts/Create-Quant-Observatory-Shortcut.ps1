$ErrorActionPreference = "Stop"

$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$launcherPath = Join-Path $PSScriptRoot "Start-Quant-Observatory.ps1"
$desktopPath = [Environment]::GetFolderPath("DesktopDirectory")
$shortcutPath = Join-Path $desktopPath "Quant Observatory Research Workstation.lnk"

if (-not (Test-Path -LiteralPath $launcherPath -PathType Leaf)) {
    throw "The fixed Observatory launcher script is missing: $launcherPath"
}
if (Test-Path -LiteralPath $shortcutPath) {
    throw "The desktop shortcut already exists and was left unchanged: $shortcutPath"
}

$powershellPath = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $powershellPath
$shortcut.Arguments = "-NoExit -File `"$launcherPath`""
$shortcut.WorkingDirectory = $repositoryRoot
$shortcut.Description = "Start the local Quant Observatory research workstation in a visible PowerShell window."
$shortcut.WindowStyle = 1
$shortcut.Save()

Write-Host "Created the owner-operated desktop shortcut: $shortcutPath"
Write-Host "It opens a visible foreground terminal; press Ctrl+C in that window to stop the local server."
