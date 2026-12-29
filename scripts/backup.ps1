$ErrorActionPreference='Stop'
$raw = & supabase.cmd db query --linked --file "$PSScriptRoot/backup.sql" 2>$null
if($LASTEXITCODE){throw 'Falló la lectura de la base'}
try {
 $blob=[Convert]::FromBase64String(($raw -join "`n" | ConvertFrom-Json).rows[0].payload)
 $doc=[Text.Encoding]::UTF8.GetString($blob)|ConvertFrom-Json -AsHashtable -Depth 100
 if(!$doc.tables.Contains('auth.users') -or !$doc.tables.Contains('public.events') -or !$doc.columns){throw 'Incomplete'}
 $sealed=[Security.Cryptography.ProtectedData]::Protect($blob,$null,'CurrentUser')
 $file=Join-Path $env:TEMP ("Gestiona-"+[guid]::NewGuid().ToString()+".json.dpapi")
 [IO.File]::WriteAllBytes($file,$sealed)
 $check=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file),$null,'CurrentUser')
 if(![Linq.Enumerable]::SequenceEqual[byte]($blob,$check)){throw 'Mismatch'}
 Write-Output $file
 Write-Output $doc.tables.Count
 Write-Output (Get-FileHash -LiteralPath $file).Hash
} catch { throw 'No fue posible verificar el archivo. No subir.' }
