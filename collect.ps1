$pattern = '<button|data-act|data-m=|title=|\.onclick|addEventListener\(|ctrlKey|e\.key|^\s*(async\s+)?function\s+\w+|^\s*(/\*|//)|const CMDS|oviora [a-z]+'
$out = New-Object System.Collections.Generic.List[string]

$files = Get-ChildItem -Path . -File | Where-Object { $_.Extension -in '.js', '.html' }
foreach ($f in $files) {
    $out.Add("`n=== $($f.Name) ===")
    Get-Content -LiteralPath $f.FullName -Encoding UTF8 |
        Where-Object { $_ -match $pattern } |
        ForEach-Object {
            $line = $_.Trim()
            if ($line.Length -gt 160) { $line = $line.Substring(0, 160) }
            $out.Add($line)
        }
}

if (Get-Command oviora -ErrorAction SilentlyContinue) {
    $out.Add("`n=== oviora --help ===")
    oviora --help --plain | ForEach-Object { $out.Add($_) }
}

$text = $out -join "`r`n"
$text | Set-Content -LiteralPath .\project-info.txt -Encoding UTF8
Set-Clipboard -Value $text
Write-Host "Done: $($text.Length) characters copied, and saved to project-info.txt"
