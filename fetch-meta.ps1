$ProgressPreference = 'SilentlyContinue'
$root = 'C:\Users\AUVIGHA TECH\Desktop\bouke'
$ids = @(
  'lJfo0UOe5I4','5tuhaZebxCw','LcauWLp8r9E','g5XNGKyfXZ0','sBDw8ukXtWA',
  'dJRB8N9n2_k','O3Fx8sa0WtI','UUiLNcJw2lc','1T18EoPjKJo','QsvXEp7SHhc',
  'w65dXqP2FV0','BN79y95-TG4','uXg80fkjqv8','1kh21c3U4mI','X1SkIkdN7Mw',
  '1w1R6js19ok','4HJHtlRVgAA','q0vrrgNAWD8','4cteHPk-Y2U','2nPeldTl-Gk',
  '4hjifE6h0wU','nsXBsNZgoR0','wIdwu7vc8oc','Eg7Xaqdsu3E','2Wmp_Rt0H7M',
  '8vhlGV4uwfc','FNWrQCP4Xxo','yra9u2VrqIE','9Q0Xk-3JY8I','rsC06NZLQdg',
  'mC1GToMkNgQ','qwnw1qfPU4Y'
)
$h = @{
  'User-Agent'      = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36'
  'Accept-Language' = 'en-US,en;q=0.9'
}
$out = @()
foreach ($id in $ids) {
  try {
    $html = (Invoke-WebRequest -UseBasicParsing "https://www.youtube.com/watch?v=$id" -Headers $h).Content
    $pm = [regex]::Match($html, '"videoDetails":(\{.*?"isLiveContent":(?:true|false)\})')
    $title = ''; $len = 0; $desc = ''; $author = ''
    if ($pm.Success) {
      $vd = $pm.Groups[1].Value | ConvertFrom-Json
      $title = $vd.title; $len = [int]$vd.lengthSeconds; $desc = $vd.shortDescription; $author = $vd.author
    } else {
      $t = [regex]::Match($html,'"title":"((?:[^"\\]|\\.)*)"'); if($t.Success){$title=$t.Groups[1].Value}
      $d = [regex]::Match($html,'"lengthSeconds":"(\d+)"'); if($d.Success){$len=[int]$d.Groups[1].Value}
    }
    $chapters = @()
    foreach ($m in [regex]::Matches($html, '"macroMarkersListItemRenderer":\{"title":\{"simpleText":"((?:[^"\\]|\\.)*)"')) {
      $chapters += $m.Groups[1].Value
    }
    $out += [pscustomobject]@{ id = $id; title = $title; author = $author; seconds = $len; chapters = $chapters; description = $desc }
    Write-Output "ok $id chapters=$($chapters.Count)"
  } catch { Write-Output "ERR $id $($_.Exception.Message)" }
}
$out | ConvertTo-Json -Depth 5 | Out-File -Encoding utf8 (Join-Path $root 'transcripts\meta.json')
