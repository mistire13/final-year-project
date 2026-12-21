$ErrorActionPreference = 'Stop'
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class PresentationFonts {
 [DllImport("gdi32.dll", CharSet=CharSet.Unicode)] public static extern int AddFontResourceEx(string path, uint flags, IntPtr reserved);
 [DllImport("gdi32.dll", CharSet=CharSet.Unicode)] public static extern bool RemoveFontResourceEx(string path, uint flags, IntPtr reserved);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint flags, uint timeout, out IntPtr result);
}
"@
$base = 'C:\Users\Mistire\Desktop\final year project\presentation'
$fontBase = 'C:\Users\Mistire\Desktop\final year project\frontend\node_modules\@expo-google-fonts\quicksand'
$fonts = @((Join-Path $fontBase '400Regular\Quicksand_400Regular.ttf'), (Join-Path $fontBase '700Bold\Quicksand_700Bold.ttf'))
$loaded = @()
$app = $null
try {
 foreach ($fontPath in $fonts) { $count = [PresentationFonts]::AddFontResourceEx($fontPath,0,[IntPtr]::Zero); if ($count -gt 0) { $loaded += $fontPath }; Write-Output ('Font loaded: ' + $count) }
 $fontResult = [IntPtr]::Zero
 [void][PresentationFonts]::SendMessageTimeout([IntPtr]65535,29,[IntPtr]::Zero,[IntPtr]::Zero,2,1000,[ref]$fontResult)
 $app = New-Object -ComObject PowerPoint.Application
 $deck = $app.Presentations.Open((Join-Path $base 'Ankelba_Final_Year_Defense.pptx'), 0, 0, 0)
 Write-Output ('Opened slides: ' + $deck.Slides.Count)
 $deck.SaveAs((Join-Path $base 'Ankelba_Final_Year_Defense_Embedded.pptx'),24,-1)
 $deck.Export((Join-Path $base 'powerpoint-render'), 'PNG', 1600, 900)
 $deck.SaveAs((Join-Path $base 'Ankelba_Defense_Preview.pdf'),32)
 $deck.Close()
 $app.Quit(); $app = $null
 Move-Item -LiteralPath (Join-Path $base 'Ankelba_Final_Year_Defense_Embedded.pptx') -Destination (Join-Path $base 'Ankelba_Final_Year_Defense.pptx') -Force
} finally {
 if ($null -ne $app) { $app.Quit() }
 foreach ($fontPath in $loaded) { [void][PresentationFonts]::RemoveFontResourceEx($fontPath,0,[IntPtr]::Zero) }
}
Write-Output 'Final PowerPoint, embedded fonts and PDF exported.'
