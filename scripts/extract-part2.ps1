Add-Type -AssemblyName System.IO.Compression.FileSystem
function Get-DocxText([string]$path) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($path)
  try {
    $entry = $zip.Entries | Where-Object { $_.FullName -eq 'word/document.xml' } | Select-Object -First 1
    if (-not $entry) { return "" }
    $reader = New-Object System.IO.StreamReader($entry.Open())
    $xml = $reader.ReadToEnd()
    $reader.Dispose()
    $xml = $xml -replace '</w:p>', "`n"
    $text = $xml -replace '<[^>]+>', ''
    $text = [System.Net.WebUtility]::HtmlDecode($text)
    return ($text -split "`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' }) -join "`n"
  } finally { $zip.Dispose() }
}
$root = "C:\Users\Repair\Desktop\Accounting Platform\CMA\CMA PART 2"
$outRoot = "F:\New folder (3)\my-app\scripts\part2-text"
$dirs = @("Content", "Questions")
$count = 0
foreach ($d in $dirs) {
  Get-ChildItem -LiteralPath "$root\$d" -Recurse -File -Filter *.docx | Where-Object { $_.Name -notlike '~$*' } | ForEach-Object {
    $rel = $_.FullName.Substring("$root\$d\".Length) -replace '\.docx$', '.txt'
    $out = Join-Path $outRoot "$d\$rel"
    New-Item -ItemType Directory -Force -Path (Split-Path $out) | Out-Null
    Set-Content -LiteralPath $out -Value (Get-DocxText $_.FullName) -Encoding UTF8
    $count++
  }
}
Get-ChildItem -LiteralPath "$root\MOKA" -File -Filter *.docx | Where-Object { $_.Name -notlike '~$*' } | ForEach-Object {
  $rel = $_.Name -replace '\.docx$', '.txt'
  $out = Join-Path $outRoot "MOKA\$rel"
  New-Item -ItemType Directory -Force -Path (Split-Path $out) | Out-Null
  Set-Content -LiteralPath $out -Value (Get-DocxText $_.FullName) -Encoding UTF8
  $count++
}
"extracted: $count files -> $outRoot"
