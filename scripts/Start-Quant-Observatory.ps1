$ErrorActionPreference = "Stop"

$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location -LiteralPath $repositoryRoot

if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw "npm.cmd was not found. Install Node.js 20.9 or newer, then retry."
}

$Host.UI.RawUI.WindowTitle = "Quant Observatory — Local Research Workstation"
Write-Host "Starting the local Observatory on 127.0.0.1:3003. Keep this window open; press Ctrl+C here to stop it."
Write-Host "The launcher checks port availability, builds in the isolated local output, and waits for verified readiness."

& npm.cmd run qo:serve -- --port 3003
$launcherExitCode = $LASTEXITCODE
Write-Host "Local launcher exited with code $launcherExitCode. Review the messages above before retrying."
