$ProgressPreference = 'SilentlyContinue'
$root = 'C:\Users\AUVIGHA TECH\Desktop\bouke'
$outDir = Join-Path $root 'transcripts'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$ids = @(
  'lJfo0UOe5I4','5tuhaZebxCw','LcauWLp8r9E','g5XNGKyfXZ0','sBDw8ukXtWA',
  'dJRB8N9n2_k','O3Fx8sa0WtI','UUiLNcJw2lc','1T18EoPjKJo','QsvXEp7SHhc',
  'w65dXqP2FV0','BN79y95-TG4','uXg80fkjqv8','1kh21c3U4mI','X1SkIkdN7Mw',
  '1w1R6js19ok','4HJHtlRVgAA','q0vrrgNAWD8','4cteHPk-Y2U','2nPeldTl-Gk',
  '4hjifE6h0wU','nsXBsNZgoR0','wIdwu7vc8oc','Eg7Xaqdsu3E','2Wmp_Rt0H7M',
  '8vhlGV4uwfc','FNWrQCP4Xxo','yra9u2VrqIE','9Q0Xk-3JY8I','rsC06NZLQdg',
  'mC1GToMkNgQ','qwnw1qfPU4Y'
)

$headers = @{
  'User-Agent'      = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36'
  'Accept-Language' = 'en-US,en;q=0.9'
}

foreach ($id in $ids) {
  $file = Join-Path $outDir "$id.txt"
  if (Test-Path $file) { Write-Output "skip $id"; continue }
  try {
    $r = Invoke-WebRequest -UseBasicParsing "https://www.youtube.com/watch?v=$id" -Headers $headers
    $html = $r.Content
    $tm = [regex]::Match($html, '"title":"((?:[^"\\]|\\.)*)"')
    $title = if ($tm.Success) { $tm.Groups[1].Value } else { '' }
    $dm = [regex]::Match($html, '"lengthSeconds":"(\d+)"')
    $dur = if ($dm.Success) { [int]$dm.Groups[1].Value } else { 0 }
    $cm = [regex]::Match($html, '"captionTracks":(\[.*?\])')
    if (-not $cm.Success) { Write-Output "NO CAPTIONS $id"; continue }
    $tracks = $cm.Groups[1].Value | ConvertFrom-Json
    $track = $tracks | Where-Object { $_.languageCode -eq 'en' } | Select-Object -First 1
    if (-not $track) { $track = $tracks | Select-Object -First 1 }
    $url = $track.baseUrl + '&fmt=json3'
    $cr = Invoke-WebRequest -UseBasicParsing $url -Headers $headers
    $j = $cr.Content | ConvertFrom-Json
    $lines = foreach ($ev in $j.events) {
      if ($ev.segs) { ($ev.segs | ForEach-Object { $_.utf8 }) -join '' }
    }
    $text = ($lines -join ' ') -replace '\s+', ' '
    [pscustomobject]@{ id=$id; title=$title; duration=$dur; chars=$text.Length } | ConvertTo-Json -Compress | Out-File -Append -Encoding utf8 (Join-Path $root 'transcripts\index.jsonl')
    $text | Out-File -Encoding utf8 $file
    Write-Output "ok $id ($($text.Length) chars) $title"
  } catch {
    Write-Output "ERR $id $($_.Exception.Message)"
  }
}
