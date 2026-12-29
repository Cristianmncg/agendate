param([Parameter(Mandatory)][string]$Path)
$ErrorActionPreference='Stop'
try {
 $file=(Resolve-Path -LiteralPath $Path).Path
 $plain=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file),$null,'CurrentUser')
 $db=[Text.Encoding]::UTF8.GetString($plain)|ConvertFrom-Json -AsHashtable -Depth 100
 foreach($name in @('public.events','auth.users','storage.objects','gc_private.content_snapshots')){
  if(!$db.tables.Contains($name)){throw 'Missing table'}
 }
 [pscustomobject]@{Date=$db.captured;Tables=$db.tables.Count;StorageObjects=$db.tables['storage.objects'].Count;SHA256=(Get-FileHash -LiteralPath $file).Hash}
}catch{throw 'No se pudo leer la copia con este perfil de Windows o faltan tablas.'}
