# Asserts that the packed NuGet packages are complete.
# Guards against a stale --no-build manifest producing packages without the
# assemblies or the compiled backoffice client assets, and against the
# umbraco-package.json version drifting from the VersionPrefix of the packages.
param(
    [Parameter(Mandatory = $true)]
    [string] $PackageDirectory,

    # The props file with the VersionPrefix that umbraco-package.json must match.
    [string] $VersionPropsPath = (Join-Path $PSScriptRoot '../../src/Directory.Build.props')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$entryId = 'Dawoe.OEmbedPickerPropertyEditor'
$coreId = 'Dawoe.OEmbedPickerPropertyEditor.Core'
$uiId = 'Dawoe.OEmbedPickerPropertyEditor.UI'
$expectedIds = @($entryId, $coreId, $uiId)
$clientPrefix = 'staticwebassets/App_Plugins/Dawoe.OEmbedPickerPropertyEditor/'

$files = @(Get-ChildItem -Path $PackageDirectory -Filter '*.nupkg' -Recurse -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notlike '*.snupkg' -and $_.Name -notlike '*.symbols.nupkg' })

if ($files.Count -ne 3) {
    throw "Expected 3 packages in '$PackageDirectory' but found $($files.Count): $($files.Name -join ', ')"
}

$problems = [System.Collections.Generic.List[string]]::new()
$packages = @{}

foreach ($file in $files) {
    $zip = [System.IO.Compression.ZipFile]::OpenRead($file.FullName)
    try {
        $entries = @($zip.Entries | ForEach-Object { $_.FullName })

        $nuspecEntry = $zip.Entries | Where-Object { $_.FullName -like '*.nuspec' -and $_.FullName -notlike '*/*' } | Select-Object -First 1
        if (-not $nuspecEntry) {
            $problems.Add("Package '$($file.Name)' has no nuspec.")
            continue
        }
        $reader = [System.IO.StreamReader]::new($nuspecEntry.Open())
        try { [xml] $nuspec = $reader.ReadToEnd() } finally { $reader.Dispose() }

        $id = $nuspec.package.metadata.id
        $dependencies = @($nuspec.package.metadata.dependencies.ChildNodes |
            ForEach-Object { if ($_.LocalName -eq 'group') { $_.ChildNodes } else { $_ } } |
            Where-Object { $_.LocalName -eq 'dependency' } |
            ForEach-Object { $_.id })

        # The client is configured at runtime: no dev-machine server URL may end up in the shipped bundle.
        $withLocalhost = @()
        $packageJsonVersion = $null
        if ($id -eq $uiId) {
            $packageJsonEntry = $zip.GetEntry("${clientPrefix}umbraco-package.json")
            if ($packageJsonEntry) {
                $r = [System.IO.StreamReader]::new($packageJsonEntry.Open())
                try { $packageJsonVersion = ($r.ReadToEnd() | ConvertFrom-Json).version } finally { $r.Dispose() }
            }

            $withLocalhost = @($zip.Entries |
                Where-Object { $_.FullName.StartsWith($clientPrefix) -and $_.Length -gt 0 } |
                Where-Object {
                    $r = [System.IO.StreamReader]::new($_.Open())
                    try { $r.ReadToEnd() -match 'localhost' } finally { $r.Dispose() }
                } |
                ForEach-Object { $_.FullName })
        }

        $packages[$id] = [pscustomobject]@{ File = $file.Name; Entries = $entries; Dependencies = $dependencies; WithLocalhost = $withLocalhost; PackageJsonVersion = $packageJsonVersion }
    }
    finally {
        $zip.Dispose()
    }
}

$foundIds = @($packages.Keys | Sort-Object)
if (($foundIds -join '|') -ne (($expectedIds | Sort-Object) -join '|')) {
    throw "Expected packages [$($expectedIds -join ', ')] but found [$($foundIds -join ', ')]."
}

function Assert-Entry($id, $path) {
    if ($packages[$id].Entries -notcontains $path) {
        $problems.Add("Package '$id' is missing '$path'.")
    }
}

Assert-Entry $coreId "lib/net11.0/$coreId.dll"
Assert-Entry $uiId "lib/net11.0/$uiId.dll"
Assert-Entry $uiId "${clientPrefix}umbraco-package.json"
if (-not ($packages[$uiId].Entries | Where-Object { $_.StartsWith($clientPrefix) -and $_.EndsWith('.js') })) {
    $problems.Add("Package '$uiId' has no .js file under '$clientPrefix'.")
}

foreach ($dep in @($coreId, $uiId)) {
    if ($packages[$entryId].Dependencies -notcontains $dep) {
        $problems.Add("Package '$entryId' does not depend on '$dep'.")
    }
}

foreach ($id in $expectedIds) {
    Assert-Entry $id 'icon.png'
    Assert-Entry $id 'readme.md'
}

if ($packages[$uiId].WithLocalhost.Count -gt 0) {
    $problems.Add("Package '$uiId' has 'localhost' in the client bundle: $($packages[$uiId].WithLocalhost -join ', ')")
}

# The backoffice shows the umbraco-package.json version, so it must be the version the packages are built with.
# A missing umbraco-package.json is already reported by the entry assertion above.
$versionPrefix = $null
if (-not (Test-Path -LiteralPath $VersionPropsPath)) {
    $problems.Add("Version props file '$VersionPropsPath' not found.")
}
else {
    [xml] $props = Get-Content -Raw -Path $VersionPropsPath
    $versionPrefix = @($props.Project.PropertyGroup | ForEach-Object { $_.VersionPrefix } | Where-Object { $_ }) | Select-Object -First 1
    if (-not $versionPrefix) {
        $problems.Add("No VersionPrefix in '$VersionPropsPath'.")
    }
    elseif ($null -ne $packages[$uiId].PackageJsonVersion -and $packages[$uiId].PackageJsonVersion -ne $versionPrefix) {
        $problems.Add("Package '$uiId' has umbraco-package.json version '$($packages[$uiId].PackageJsonVersion)', but VersionPrefix in '$VersionPropsPath' is '$versionPrefix'.")
    }
}

if ($problems.Count -gt 0) {
    foreach ($id in $expectedIds) {
        Write-Host "Package '$id' entries:"
        $packages[$id].Entries | ForEach-Object { Write-Host "  $_" }
    }
    throw "Package check failed:`n - $($problems -join "`n - ")"
}

Write-Host "All $($files.Count) packages contain the expected files: $($files.Name -join ', ')"
if ($versionPrefix -and $packages[$uiId].PackageJsonVersion) { Write-Host "umbraco-package.json version $($packages[$uiId].PackageJsonVersion) matches VersionPrefix $versionPrefix." }
