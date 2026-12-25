# Checks that the tools needed to run the project are installed.
# Run from PowerShell:  powershell -ExecutionPolicy Bypass -File help\check_requirements.ps1

$root = Split-Path -Parent $PSScriptRoot
$missing = 0

function Check($name, $cmd, $minMajor, $installHint) {
  $out = $null
  try { $out = & { Invoke-Expression $cmd } 2>&1 | Select-Object -First 1 } catch {}
  if (-not $out -or "$out" -match "not recognized|not found|No suitable") {
    Write-Host "[MISSING] $name  -> install: $installHint" -ForegroundColor Red
    $script:missing++
    return
  }
  $ver = "$out"
  if ($minMajor -and $ver -match "(\d+)\.\d+") {
    if ([int]$Matches[1] -lt $minMajor) {
      Write-Host "[TOO OLD] $name $ver  (need $minMajor or newer) -> $installHint" -ForegroundColor Yellow
      $script:missing++
      return
    }
  }
  Write-Host "[OK]      $name  $ver" -ForegroundColor Green
}

Write-Host "`n--- Tools ---"
Check "Git"     "git --version"  0  "https://git-scm.com/downloads"
Check "Node.js" "node -v"        18 "https://nodejs.org (LTS)"
Check "npm"     "npm -v"         0  "comes with Node.js"
Check "Python"  "py --version"   3  "https://www.python.org/downloads (tick 'Add python.exe to PATH')"

Write-Host "`n--- Project files ---"
$files = @(
  "model\disease\weights\model.pt",
  "model\disease\weights\classes.json",
  "model\pest_detection\weights\pest.pt",
  "model\pest_detection\weights\weed.pt"
)
foreach ($f in $files) {
  if (Test-Path (Join-Path $root $f)) { Write-Host "[OK]      $f" -ForegroundColor Green }
  else {
    Write-Host "[MISSING] $f  -> train on Colab and copy it here (see help\README.md section 6)" -ForegroundColor Red
    $missing++
  }
}

Write-Host "`n--- Installed packages ---"
$pkgs = @(
  @{ Path = "model\.venv";           Fix = "cd model; py -m venv .venv; .venv\Scripts\activate; pip install -r requirements.txt" },
  @{ Path = "backend\node_modules";  Fix = "cd backend; npm install" },
  @{ Path = "frontend\node_modules"; Fix = "cd frontend; npm install" }
)
foreach ($p in $pkgs) {
  if (Test-Path (Join-Path $root $p.Path)) { Write-Host "[OK]      $($p.Path)" -ForegroundColor Green }
  else {
    Write-Host "[MISSING] $($p.Path)  -> run: $($p.Fix)" -ForegroundColor Red
    $missing++
  }
}

Write-Host ""
if ($missing -eq 0) { Write-Host "All requirements are met. You can start the project (see help\HOW_TO_RUN.txt)." -ForegroundColor Green }
else { Write-Host "$missing item(s) need attention. Fix them, then run this check again." -ForegroundColor Yellow }
