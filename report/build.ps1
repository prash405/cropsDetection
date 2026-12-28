$ErrorActionPreference = "Stop"
$dir = "G:\cropDetection\report"
$head = @"
<html><head><meta charset="utf-8"><style>
body { font-family: 'Times New Roman'; font-size: 12pt; }
p { text-align: justify; }
p.cover { text-align: center; font-size: 14pt; }
pre { font-family: Consolas; font-size: 9pt; }
table { border-collapse: collapse; width: 100%; }
td, th { border: 1px solid #000; padding: 3pt; font-size: 10.5pt; vertical-align: top; }
th { background: #d9d9d9; }
</style></head><body>
"@
$body = (Get-Content "$dir\front.html" -Raw -Encoding UTF8) + (Get-Content "$dir\part1.html" -Raw -Encoding UTF8) + (Get-Content "$dir\part2.html" -Raw -Encoding UTF8) + (Get-Content "$dir\part3.html" -Raw -Encoding UTF8)
$body = $body.Replace('<h1 class="front">Index</h1>', '<p class="cover" style="page-break-before:always"><b>INDEX</b></p>')
$body = $body.Replace('<h1 class="front">Abstract</h1>', '<h1 class="front" style="page-break-before:always">Abstract</h1>')
$body = $body.Replace('<h1>1. Introduction', '<h1 style="page-break-before:always">1. Introduction').Replace('<h1>References', '<h1 style="page-break-before:always">References')
Set-Content "$dir\report.html" ($head + $body + "</body></html>") -Encoding UTF8

$word = New-Object -ComObject Word.Application
$word.Visible = $false
try {
  $doc = $word.Documents.Open("$dir\report.html", $false, $false, $false)
  $doc.ActiveWindow.View.Type = 3
  $ps = $doc.PageSetup
  $ps.TopMargin = 64; $ps.BottomMargin = 64; $ps.LeftMargin = 72; $ps.RightMargin = 64
  $doc.Styles.Item("Normal").Font.Name = "Times New Roman"
  $doc.Styles.Item("Normal").Font.Size = 11
  foreach ($n in 1,2) {
    $s = $doc.Styles.Item("Heading $n")
    $s.Font.Name = "Times New Roman"; $s.Font.Color = 0; $s.Font.Bold = $true
    $s.Font.Size = $(if ($n -eq 1) { 18 } else { 14 })
    $s.ParagraphFormat.KeepWithNext = $true
  }
  foreach ($p in $doc.Paragraphs) {
    $st = $p.Style.NameLocal
    if ($st -in @("Normal","Normal (Web)","Body Text")) {
      if ($p.Range.Information(12) -eq $false -and $p.Range.Font.Name -notmatch "Consolas|Courier") {
        $p.Range.Font.Name = "Times New Roman"; $p.Range.Font.Size = 11
        $p.Format.LineSpacingRule = 5
        $p.Format.LineSpacing = 13.8
        $p.Format.SpaceAfter = 4
      }
    }
  }
  # page numbers
  $footer = $doc.Sections.Item(1).Footers.Item(1)
  $footer.PageNumbers.Add(1, $true) | Out-Null
  # TOC at placeholder
  $rng = $doc.Content
  $f = $rng.Find
  if ($f.Execute("[[TOC]]")) {
    $rng.Text = ""
    $doc.TablesOfContents.Add($rng, $true, 1, 2) | Out-Null
  }
  $doc.TablesOfContents.Item(1).Update()
  $doc.Repaginate()
  $pages = $doc.ComputeStatistics(2)
  Write-Output "Pages: $pages  Words: $($doc.ComputeStatistics(0))"
  $doc.SaveAs2("$dir\AgroScan_AI_Project_Report.docx", 16)
  $doc.ExportAsFixedFormat("$dir\AgroScan_AI_Project_Report.pdf", 17)
  $doc.Close($false)
} finally {
  $word.Quit()
}



