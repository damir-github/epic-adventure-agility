<#
.SYNOPSIS
  Exports every mockup screen in docs/mockups/*.html as a separate PNG.

.DESCRIPTION
  Opens each mockup page in headless Microsoft Edge (or Chrome) and captures
  the device frame of every <figure class="shot"> through the DevTools protocol.
  Output: docs/mockups/png/<page>/<NN>-<MM>-<caption>.png, where NN is the
  section number and MM the screen's position in that section.
  Needs no extra installs: Windows PowerShell 5.1+ and Edge or Chrome.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/export-mockup-images.ps1
#>
param(
  [double]$Scale = 2,
  [int]$Port = 9333
)
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$mockups = Join-Path $root 'docs/mockups'
$outRoot = Join-Path $mockups 'png'

$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { throw 'Microsoft Edge or Google Chrome not found.' }

$profileDir = Join-Path ([IO.Path]::GetTempPath()) "mockup-export-$PID"
$proc = Start-Process $browser -PassThru -ArgumentList @(
  '--headless=new', "--remote-debugging-port=$Port", "--user-data-dir=$profileDir",
  '--no-first-run', '--disable-extensions', '--hide-scrollbars', 'about:blank')

$script:ws = $null
$script:nextId = 0

function Send-Cdp([string]$method, [hashtable]$params = @{}) {
  $script:nextId++
  $id = $script:nextId
  $json = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 10 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $script:ws.SendAsync([ArraySegment[byte]]$bytes, 'Text', $true, [Threading.CancellationToken]::None).Wait()
  $buf = New-Object byte[] 1048576
  while ($true) {
    $ms = New-Object IO.MemoryStream
    do {
      $r = $script:ws.ReceiveAsync([ArraySegment[byte]]$buf, [Threading.CancellationToken]::None).Result
      $ms.Write($buf, 0, $r.Count)
    } while (-not $r.EndOfMessage)
    $msg = [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
    if ($msg.id -eq $id) {
      if ($msg.error) { throw "$method failed: $($msg.error.message)" }
      return $msg.result
    }
  }
}

function Get-Slug([string]$text) {
  $t = $text.ToLowerInvariant() -replace '[’'']', '' -replace '[^a-z0-9]+', '-'
  $t = $t.Trim('-')
  if ($t.Length -gt 60) { $t = $t.Substring(0, 60).Trim('-') }
  return $t
}

try {
  # Wait for the DevTools endpoint and pick the page target.
  $target = $null
  for ($i = 0; $i -lt 50 -and -not $target; $i++) {
    try {
      $target = (Invoke-RestMethod "http://127.0.0.1:$Port/json/list") |
        Where-Object { $_.type -eq 'page' } | Select-Object -First 1
    } catch { Start-Sleep -Milliseconds 200 }
  }
  if (-not $target) { throw 'Could not connect to the headless browser.' }

  $script:ws = New-Object Net.WebSockets.ClientWebSocket
  $script:ws.ConnectAsync([Uri]$target.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait()
  Send-Cdp 'Page.enable' | Out-Null

  $pages = @(
    @{ File = 'mobile-app.html';    Folder = 'mobile' },
    @{ File = 'admin-web-app.html'; Folder = 'admin' }
  )

  foreach ($p in $pages) {
    $outDir = Join-Path $outRoot $p.Folder
    if (Test-Path $outDir) { Get-ChildItem $outDir -Filter *.png | Remove-Item }
    New-Item -ItemType Directory -Force $outDir | Out-Null

    Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1600; height = 1000; deviceScaleFactor = $Scale; mobile = $false } | Out-Null
    $url = ([Uri](Join-Path $mockups $p.File)).AbsoluteUri
    Send-Cdp 'Page.navigate' @{ url = $url } | Out-Null

    # Wait until the page and its scripts have run.
    for ($i = 0; $i -lt 50; $i++) {
      Start-Sleep -Milliseconds 200
      $state = (Send-Cdp 'Runtime.evaluate' @{ expression = 'document.readyState'; returnByValue = $true }).result.value
      if ($state -eq 'complete') { break }
    }
    Start-Sleep -Milliseconds 500

    $js = @'
(() => {
  const out = [];
  document.querySelectorAll('section.group').forEach((sec, si) => {
    const num = ((sec.querySelector('h2') || {}).textContent || '').match(/^\s*(\d+)/);
    const n = num ? +num[1] : si + 1;
    sec.querySelectorAll('figure.shot').forEach((fig, fi) => {
      const el = fig.firstElementChild;
      const r = el.getBoundingClientRect();
      const b = fig.querySelector('figcaption b');
      out.push({ section: n, index: fi + 1, title: b ? b.textContent.trim() : 'screen',
                 x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
    });
  });
  return JSON.stringify(out);
})()
'@
    $shots = (Send-Cdp 'Runtime.evaluate' @{ expression = $js; returnByValue = $true }).result.value | ConvertFrom-Json

    foreach ($s in $shots) {
      $name = '{0:D2}-{1:D2}-{2}.png' -f $s.section, $s.index, (Get-Slug $s.title)
      $clip = @{ x = [math]::Floor($s.x); y = [math]::Floor($s.y); width = [math]::Ceiling($s.w); height = [math]::Ceiling($s.h); scale = 1 }
      $img = Send-Cdp 'Page.captureScreenshot' @{ format = 'png'; clip = $clip; captureBeyondViewport = $true }
      [IO.File]::WriteAllBytes((Join-Path $outDir $name), [Convert]::FromBase64String($img.data))
      Write-Output "$($p.Folder)/$name"
    }
  }
} finally {
  if ($script:ws) { $script:ws.Dispose() }
  if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
  Start-Sleep -Milliseconds 500
  Remove-Item -Recurse -Force $profileDir -ErrorAction SilentlyContinue
}
