$ErrorActionPreference = 'Stop'
$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$stagingRoot = [System.IO.Path]::GetFullPath((Join-Path $projectRoot '.package-stage'))
if ($stagingRoot -ne (Join-Path $projectRoot '.package-stage')) { throw 'Unexpected staging path' }
if (Test-Path -LiteralPath $stagingRoot) { Remove-Item -LiteralPath $stagingRoot -Recurse -Force }
$packageRoot = Join-Path $stagingRoot 'stream-mascots'
New-Item -ItemType Directory -Path $packageRoot -Force | Out-Null
$files = @('index.html', 'preview.html', 'contact-sheet.html', 'style.css', 'preview.css', 'app.js', 'config.js', 'preview.js', 'contact-sheet.js', 'README.md', 'TEST-REPORT.md', 'SECURITY-REVIEW.md', 'src', 'assets', 'tools')
foreach ($file in $files) { Copy-Item -LiteralPath (Join-Path $projectRoot $file) -Destination $packageRoot -Recurse }
$evidence = Join-Path $packageRoot 'test-results'
New-Item -ItemType Directory -Path $evidence | Out-Null
Get-ChildItem -LiteralPath (Join-Path $projectRoot 'test-results') -File | Where-Object { $_.Extension -in @('.json','.png','.md') } | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $evidence }
$zipPath = Join-Path $projectRoot 'stream-mascots.zip'
Compress-Archive -LiteralPath $packageRoot -DestinationPath $zipPath -Force
Write-Output $zipPath
