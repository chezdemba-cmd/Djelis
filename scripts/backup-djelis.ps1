# Copie locale Windows. Les originaux restent intacts.
[CmdletBinding()]
param(
    [string]$Source = (Join-Path $HOME 'Downloads'),
    [string]$Destination = (Join-Path $HOME 'Sauvegardes-DjeliS'),
    [string]$RestoreTo
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
$pattern = '^(pg-dump-djelis-[0-9]+-[a-zA-Z0-9]+\.dmp|volume-[a-zA-Z0-9]+-djelis-media-[0-9]+\.tar\.gz)$'

function Write-NewArchive([string]$Path, [byte[]]$Bytes) {
    $stream = [IO.File]::Open($Path, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
    try { $stream.Write($Bytes, 0, $Bytes.Length) }
    finally { $stream.Dispose() }
}

function Get-ArchiveDigest([byte[]]$Bytes) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($Bytes)).Replace('-', '') }
    finally { $sha.Dispose() }
}

if ($RestoreTo) {
    if (Test-Path -LiteralPath $RestoreTo) { throw 'Choisir un nouveau dossier de restauration.' }
    $archives = @(Get-ChildItem -LiteralPath $Destination -File -Filter '*.dpapi' |
        Where-Object { $_.BaseName -match $pattern })
    if (!$archives.Count) { throw 'Aucune copie DjeliS.' }
    $restore = New-Item -ItemType Directory -Path $RestoreTo
    foreach ($file in $archives) {
        $data = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file.FullName), $null, $scope)
        Write-NewArchive (Join-Path $restore.FullName $file.BaseName) $data
        Write-Output ("Restauration : " + $file.BaseName + " " + (Get-ArchiveDigest $data))
    }
    return
}

$files = @(Get-ChildItem -LiteralPath $Source -File | Where-Object {
    $_.Name -match $pattern -and !($_.Attributes -band [IO.FileAttributes]::ReparsePoint)
})
if (!$files.Count) { throw 'Aucune archive DjeliS dans la source.' }
if (!(Test-Path -LiteralPath $Destination)) {
    New-Item -ItemType Directory -Path $Destination | Out-Null
}
$folder = Get-Item -LiteralPath $Destination
if (!$folder.PSIsContainer -or ($folder.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Destination locale invalide.'
}
foreach ($file in $files) {
    $target = Join-Path $folder.FullName ($file.Name + '.dpapi')
    $data = [IO.File]::ReadAllBytes($file.FullName)
    if ($data.Length -lt 5) { throw 'Archive incomplete.' }
    if ($file.Extension -eq '.dmp') {
        if ([Text.Encoding]::ASCII.GetString($data, 0, 5) -ne 'PGDMP') { throw 'Format PostgreSQL inattendu.' }
    } elseif ($data[0] -ne 31 -or $data[1] -ne 139) { throw 'Format gzip inattendu.' }
    $digest = Get-ArchiveDigest $data
    if (!(Test-Path -LiteralPath $target)) {
        $encrypted = [Security.Cryptography.ProtectedData]::Protect($data, $null, $scope)
        Write-NewArchive $target $encrypted
    }
    $copy = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($target), $null, $scope)
    if ((Get-ArchiveDigest $copy) -ne $digest) { throw "Copie differente : $target" }
    Write-Output ("Copie verifiee : " + $file.Name + " " + $digest)
}
