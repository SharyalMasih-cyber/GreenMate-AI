$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

Write-Host "`nGREENMATE AI dependency repair" -ForegroundColor Green

try {
    $nodeVersionText = (& node -p "process.versions.node").Trim()
} catch {
    throw "Node.js install nahi mil raha. Node.js 22 LTS install karke PowerShell dobara kholo."
}
Write-Host "Node.js version: $nodeVersionText"

$projectDrive = [System.IO.Path]::GetPathRoot($PSScriptRoot).TrimEnd('\').TrimEnd(':')
$drive = Get-PSDrive -Name $projectDrive
$freeGB = [math]::Round($drive.Free / 1GB, 2)
Write-Host "Free space on $projectDrive`: $freeGB GB"
if ($drive.Free -lt 4GB) {
    throw "Drive mein sirf $freeGB GB free hain. Kam az kam 4 GB space free karo, phir script dobara chalao. Project files ya .env.local delete mat karna."
}

Write-Host "`nRemoving incomplete node_modules and stale lockfile..." -ForegroundColor Yellow
if (Test-Path -LiteralPath "node_modules") {
    Remove-Item -LiteralPath "node_modules" -Recurse -Force
}
if (Test-Path -LiteralPath "package-lock.json") {
    Remove-Item -LiteralPath "package-lock.json" -Force
}

Write-Host "`nCleaning npm cache..." -ForegroundColor Yellow
& npm cache clean --force
if ($LASTEXITCODE -ne 0) { throw "npm cache clean fail hua. Error output check karo." }

Write-Host "`nInstalling exact project dependencies. Is process ko complete hone do..." -ForegroundColor Yellow
& npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) {
    throw "npm install complete nahi hua. Upar wala npm error share karo; Vite start karne ki koshish abhi na karo."
}

if (-not (Test-Path -LiteralPath "node_modules/vite/bin/vite.js")) {
    throw "Vite package install ke baad bhi missing hai. npm install output share karo."
}
if (-not (Test-Path -LiteralPath "node_modules/framer-motion/dist")) {
    throw "Framer Motion install nahi hua. npm install output share karo."
}

$motionDomVersion = (& node -p "require('./node_modules/motion-dom/package.json').version").Trim()
$motionUtilsVersion = (& node -p "require('./node_modules/motion-utils/package.json').version").Trim()
Write-Host "motion-dom version: $motionDomVersion"
Write-Host "motion-utils version: $motionUtilsVersion"
if ($motionDomVersion -ne "12.23.12" -or $motionUtilsVersion -ne "12.23.6") {
    throw "Motion package versions mismatch. Expected motion-dom 12.23.12 and motion-utils 12.23.6; share npm install output."
}

Write-Host "`nDependencies successfully repaired." -ForegroundColor Green
Write-Host "Ab command chalao: npm run dev" -ForegroundColor Cyan
