# QO-QA002 — Owner Run Guide

## Safety first

**Do not launch and browse the canonical checkout for this QA task.** On initial page load, `ObservatoryShell` requests `/api/global-status`; the normal route calls the Futures and Polymarket adapters, which read their fixed source repositories. QO-QA002 forbids those accesses.

Use a disposable Git worktree and replace only its `src/app/api/global-status/route.ts` with the QA-only 503 stub below before building or opening the app. The shell will show a monitor error because the route is intentionally disabled; this is test isolation, not an engine status. The Market Data workspace reads the existing bundled local PD001 JSON and verifies its normalized digest. Do not click the external Binance archive link during this task.

## Create the isolated QA checkout

Run in PowerShell. The commands stop if the canonical checkout is dirty or the dedicated target already exists; choose a new explicit path if needed.

```powershell
$repo = 'C:\quant\quant-observatory-starter'
$qaRoot = 'C:\quant\quant-observatory-qa002'
$base = (git -C $repo rev-parse HEAD).Trim()
$dirty = @(git -C $repo status --porcelain)

if ($dirty.Count -ne 0) {
  throw 'Canonical checkout is not clean; stop and review it first.'
}
if (Test-Path -LiteralPath $qaRoot) {
  throw 'QA target already exists; select another explicit path.'
}
git -C $repo worktree add --detach $qaRoot $base
if ($LASTEXITCODE -ne 0) { throw 'Could not create the QA worktree.' }
```

Replace the **disposable worktree's** global-status route with this isolated stub. It imports no adapter and returns no project data:

```powershell
$route = Join-Path $qaRoot 'src\app\api\global-status\route.ts'
@'
// QA ONLY: prevent all source-repository reads during owner visual checks.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return new Response(null, {
    status: 503,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
'@ | Set-Content -LiteralPath $route -Encoding utf8
Get-Content -LiteralPath $route
```

The expected 503 keeps the shell's global monitor in its existing unavailable/error state. It does not claim that any engine is `ERROR`. Verify the route file contains only the stub before continuing. Keep this patch confined to the disposable worktree.

## Start the accepted application

In a PowerShell window:

```powershell
Set-Location $qaRoot
npm ci
npm run build
npm run start -- --port 3001
```

`npm ci` installs the project's locked application dependencies; it does not install browser automation. If dependency installation cannot complete, stop rather than adding automation tools. The app's `start` script binds to loopback (`127.0.0.1`); expected address: `http://127.0.0.1:3001/`.

Open that address manually in the owner's permitted Edge session. Do not use an agent-controlled browser for this task. The 503 global-status stub must be installed before opening the page. The Market Data route does not start a collector, trading engine, backtest, live feed, external polling, or new market-data download.

Stop the server with **Ctrl+C** in its PowerShell window. Do not close the window before the process exits.

## Exercise Market Data

1. Select **Market Data** in the left navigation; the workspace title is **Market Data Explorer**. Confirm it identifies the display as historical market data and shows the verified local BTCUSDT sample as available.
2. Use the top-right **Use light theme** and **Use dark theme** controls. Confirm each updates the theme and its pressed/active state.
3. In **Moving-average overlays**, toggle SMA 10, SMA 20, EMA 10, and EMA 20. Confirm the selected overlays appear/disappear and their accessible chart description follows the toggles.
4. Test **Restart**, **Pause**, **Step**, playback speed, and **Timeline**. Move to the first candle and confirm lookback-dependent metrics say `INSUFFICIENT HISTORY`; return to the end and confirm the end-of-data state.
5. Expand **Source and integrity evidence**. Check the displayed evidence against the mission record; do not click the external archive link.
6. Expand **Calculation method and limitations**. Review the formulas, lookback windows, gap behavior, non-annualized volatility label, and one-day limitations.
7. Use Tab navigation within the page and record whether focus remains visible and controls can be reached.

Record observations in `EVIDENCE_INTAKE_TEMPLATE.md`. These are owner-observed results; this guide itself does not claim visual acceptance.

## Clean up the disposable worktree

After stopping the server, review the disposable worktree. Restore only the two paths intentionally changed for QA. If any other changes appear, stop and preserve them for review.

```powershell
git -C $qaRoot status --short
git -C $qaRoot restore -- src/app/api/global-status/route.ts src/components/market-data-explorer.tsx
if ((git -C $qaRoot status --porcelain).Length -ne 0) {
  throw 'Unexpected worktree changes remain; do not remove this worktree.'
}

$expected = [System.IO.Path]::GetFullPath($qaRoot)
$actual = [System.IO.Path]::GetFullPath((Get-Item -LiteralPath $qaRoot).FullName)
if ($actual -ne $expected) { throw 'Resolved cleanup path differs from the QA target.' }
$remaining = @(git -C $qaRoot status --porcelain)
if ($remaining.Count -ne 0) { throw 'QA worktree is not clean; do not remove it.' }
git -C $repo worktree remove $expected
if ($LASTEXITCODE -ne 0) { throw 'Git refused cleanup; preserve the remaining worktree.' }
git -C $repo status --short --branch
```

`git worktree remove` is deliberately non-forced; it refuses a dirty worktree. Do not use recursive deletion, `git clean`, or `--force`. Save screenshots outside the repository, for example in a newly created `C:\quant\quant-observatory-qa002-evidence` folder, and record their exact filenames in the evidence template.
