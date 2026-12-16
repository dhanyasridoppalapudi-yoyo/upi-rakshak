Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot "..\extension\icons"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

foreach ($size in @(16, 48, 128)) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  # Rounded navy square background
  $radius = [float]($size * 0.22)
  $rect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
  $bgPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $radius * 2
  $bgPath.AddArc(0, 0, $d, $d, 180, 90)
  $bgPath.AddArc($size - $d, 0, $d, $d, 270, 90)
  $bgPath.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
  $bgPath.AddArc(0, $size - $d, $d, $d, 90, 90)
  $bgPath.CloseFigure()
  $navy = [System.Drawing.Color]::FromArgb(255, 11, 31, 58)
  $g.FillPath((New-Object System.Drawing.SolidBrush($navy)), $bgPath)

  # White shield
  function P([double]$x, [double]$y) {
    return New-Object System.Drawing.PointF([float]($x * $size), [float]($y * $size))
  }
  $shield = [System.Drawing.PointF[]]@(
    (P 0.50 0.13),
    (P 0.82 0.25),
    (P 0.82 0.52),
    (P 0.50 0.88),
    (P 0.18 0.52),
    (P 0.18 0.25)
  )
  $white = [System.Drawing.Color]::FromArgb(255, 255, 255, 255)
  $g.FillPolygon((New-Object System.Drawing.SolidBrush($white)), $shield)

  # Emerald check mark inside the shield
  $green = [System.Drawing.Color]::FromArgb(255, 11, 122, 85)
  $penWidth = [Math]::Max([float]1.4, [float]($size * 0.095))
  $pen = New-Object System.Drawing.Pen($green, $penWidth)
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $check = [System.Drawing.PointF[]]@(
    (P 0.33 0.50),
    (P 0.45 0.62),
    (P 0.68 0.37)
  )
  $g.DrawLines($pen, $check)

  $outFile = Join-Path $outDir ("icon{0}.png" -f $size)
  $bmp.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Output ("Wrote {0}" -f $outFile)
}
