$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Read-Utf8([string]$relPath) {
  return [System.IO.File]::ReadAllText((Join-Path $root $relPath), [System.Text.Encoding]::UTF8)
}

function Strip-ModuleSyntax([string]$code) {
  $lines = $code -split "`r?`n"
  $out = New-Object System.Collections.Generic.List[string]
  foreach ($line in $lines) {
    if ($line -match '^\s*import\s+.*from\s+[''"].*[''"];?\s*$') {
      continue
    }
    $clean = $line -replace '^(\s*)export\s+(?=(const|let|var|function|class|async\s+function)\b)', '$1'
    $out.Add($clean)
  }
  return ($out -join "`n")
}

# 1. Encode all assets to base64 data URIs
$assetMap = [ordered]@{}
$assetFiles = Get-ChildItem -Path (Join-Path $root 'assets') -Recurse -File
foreach ($file in $assetFiles) {
  $rel = './' + $file.FullName.Substring($root.Length + 1).Replace('\', '/')
  $ext = $file.Extension.TrimStart('.').ToLowerInvariant()
  $mime = switch ($ext) {
    'webp' { 'image/webp' }
    'png'  { 'image/png' }
    'jpg'  { 'image/jpeg' }
    'jpeg' { 'image/jpeg' }
    'svg'  { 'image/svg+xml' }
    default { 'application/octet-stream' }
  }
  $bytes = [System.IO.File]::ReadAllBytes($file.FullName)
  $b64 = [Convert]::ToBase64String($bytes)
  $assetMap[$rel] = "data:$mime;base64,$b64"
}

# 2. Inline CSS and replace title_bg url
$cssMain = Read-Utf8 'css/main.css'
$cssThemes = Read-Utf8 'css/themes.css'
if ($assetMap.Contains('./assets/bg/title_bg.webp')) {
  $cssMain = $cssMain.Replace("url('../assets/bg/title_bg.webp')", "url('$($assetMap['./assets/bg/title_bg.webp'])')")
}
$combinedCss = $cssMain + "`n`n" + $cssThemes

# 3. Load JSON data
$chapterFiles = [ordered]@{
  '1'      = 'data/chapter1.json'
  '2'      = 'data/chapter2.json'
  'office' = 'data/chapter_office.json'
  '3'      = 'data/chapter3.json'
  '4'      = 'data/chapter4.json'
  '5'      = 'data/chapter5.json'
}

$chaptersParts = New-Object System.Collections.Generic.List[string]
foreach ($entry in $chapterFiles.GetEnumerator()) {
  $rawJson = (Read-Utf8 $entry.Value).Trim()
  $chaptersParts.Add("`"$($entry.Key)`": $rawJson")
}
$chaptersJsObj = "{`n" + ($chaptersParts -join ",`n") + "`n}"
$itemsJsObj = (Read-Utf8 'data/items.json').Trim()

$assetsParts = New-Object System.Collections.Generic.List[string]
foreach ($entry in $assetMap.GetEnumerator()) {
  $assetsParts.Add("`"$($entry.Key)`": `"$($entry.Value)`"")
}
$assetsJsObj = "{`n" + ($assetsParts -join ",`n") + "`n}"

# 4. Bundle JS modules in dependency order
$jsFiles = @(
  'js/engine/state.js',
  'js/engine/audio.js',
  'js/engine/puzzles.js',
  'js/engine/runner.js',
  'js/main.js'
)

$jsParts = New-Object System.Collections.Generic.List[string]
foreach ($jf in $jsFiles) {
  $rawJs = Read-Utf8 $jf
  $jsParts.Add("// --- $jf ---`n" + (Strip-ModuleSyntax $rawJs))
}

$bundleScript = @"
(function () {
  window.__LOCKER_ASSETS__ = $assetsJsObj;
  window.__LOCKER_ITEMS__ = $itemsJsObj;
  window.__LOCKER_CHAPTERS__ = $chaptersJsObj;

$($jsParts -join "`n`n")
})();
"@

# Prevent accidental </script> termination
$bundleScript = $bundleScript -replace '</script', '<\/script'

# 5. Transform index.html into standalone HTML
$html = Read-Utf8 'index.html'
$html = $html -replace '<link rel="stylesheet" href="\./css/main\.css" />\r?\n\s*<link rel="stylesheet" href="\./css/themes\.css" />', "<style>`n$combinedCss`n  </style>"
$html = $html -replace '<script type="module" src="\./js/main\.js"></script>', "<script>`n$bundleScript`n  </script>"

$outPath = Join-Path $root 'locker-13b-standalone.html'
[System.IO.File]::WriteAllText($outPath, $html, $utf8NoBom)

$sizeKb = [Math]::Round((Get-Item $outPath).Length / 1KB, 1)
Write-Host "Built $outPath ($sizeKb KB)"
