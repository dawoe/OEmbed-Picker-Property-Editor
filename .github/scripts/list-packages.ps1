<#
.SYNOPSIS
  Writes a deterministic listing of every .nupkg in a directory (snupkg skipped):
  nuspec id, version, dependency groups (id + version range) and all zip entry paths, ordinally sorted.

  Excluded because they legitimately vary per pack run (random ids / timestamps):
    _rels/.rels
    package/services/metadata/core-properties/*.psmdcp
#>
param(
    [Parameter(Mandatory)] [string] $PackageDirectory,
    [Parameter(Mandatory)] [string] $OutFile
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$lines = [System.Collections.Generic.List[string]]::new()
$packages = Get-ChildItem -Path $PackageDirectory -Filter *.nupkg |
    Where-Object { $_.Name -notlike '*.snupkg' } |
    Sort-Object { $_.Name } -Culture '' -CaseSensitive

foreach ($pkg in $packages) {
    $zip = [System.IO.Compression.ZipFile]::OpenRead($pkg.FullName)
    try {
        $nuspecEntry = $zip.Entries | Where-Object { $_.FullName -like '*.nuspec' -and $_.FullName -notlike '*/*' } | Select-Object -First 1
        $reader = [System.IO.StreamReader]::new($nuspecEntry.Open())
        try { [xml] $nuspec = $reader.ReadToEnd() } finally { $reader.Dispose() }

        $meta = $nuspec.package.metadata
        $lines.Add("PACKAGE: $($meta.id)")
        $lines.Add("VERSION: $($meta.version)")
        $lines.Add('DEPENDENCIES:')
        $groups = @($meta.dependencies.group)
        if ($groups.Count -eq 0 -or $null -eq $groups[0]) {
            $lines.Add('  (none)')
        }
        else {
            foreach ($group in $groups) {
                $tfm = if ($group.targetFramework) { $group.targetFramework } else { '(any)' }
                $lines.Add("  [$tfm]")
                $deps = @($group.dependency) | Where-Object { $_ } |
                    Sort-Object { $_.id } -Culture '' -CaseSensitive
                if (-not $deps) { $lines.Add('    (none)') }
                foreach ($dep in $deps) { $lines.Add("    $($dep.id) $($dep.version)") }
            }
        }
        $lines.Add('FILES:')
        $names = $zip.Entries | ForEach-Object { $_.FullName } |
            Where-Object { $_ -ne '_rels/.rels' -and $_ -notlike 'package/services/metadata/core-properties/*.psmdcp' }
        $sorted = [string[]] @($names)
        [Array]::Sort($sorted, [System.StringComparer]::Ordinal)
        foreach ($n in $sorted) { $lines.Add("  $n") }
        $lines.Add('')
    }
    finally { $zip.Dispose() }
}

$dir = Split-Path -Parent $OutFile
if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
[System.IO.File]::WriteAllText($OutFile, (($lines -join "`n") + "`n"), [System.Text.UTF8Encoding]::new($false))
