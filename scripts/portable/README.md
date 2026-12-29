# Continuidad de Gestiona con Cristian

## Custodia

Conserva dos copias privadas de identidad.agekey en medios independientes. Guarda una en tu gestor de contraseñas y otra en un medio cifrado fuera del computador. No subas esa llave a Drive, al repositorio ni a GitHub Secrets. El archivo recipient.txt contiene únicamente el destinatario público. Antes de habilitar el proceso comprueba que coincide con la llave custodiada.

## Autorización inicial

Usa Node 24, PowerShell y GitHub CLI desde la raíz del proyecto en un equipo privado. Instala GitHub CLI con `winget install --id GitHub.cli -e` si hace falta. Abre una nueva terminal y ejecuta `gh auth login --web` con la cuenta administradora del repositorio.

1. En [Google Cloud](https://console.cloud.google.com/apis/library/drive.googleapis.com) habilita Drive API. Configura Google Auth Platform y crea un cliente OAuth de tipo **Aplicación de escritorio**. Descarga el JSON fuera del proyecto. La automatización pide únicamente drive.file. Para uso recurrente revisa el estado de publicación y la vigencia del consentimiento. Una autorización de prueba puede caducar.
2. En la raíz del repositorio ejecuta `node scripts/portable/authorize.mjs "RUTA-PRIVADA-DEL-CLIENTE.json"`. Abre la URL localmente y autoriza con tu cuenta de Drive. El asistente crea una carpeta privada nueva y registra sus credenciales como secretos de Actions. Guarda el enlace que devuelve. Si falla antes de completar los cuatro secretos, no actives la programación.
3. En [Secrets de Actions](https://github.com/Cristianmncg/agendate/settings/secrets/actions) configura GC_PGHOST, GC_PGUSER y GC_PGPASSWORD con los datos de conexión de Supabase en modo Session pooler, puerto 5432. Usa una cuenta de respaldo con acceso a lectura completa de los cuatro esquemas y escritura limitada al historial. No introduzcas una URL completa en el host. No uses la clave anónima ni la clave de servicio. Restringe quién puede modificar main y los workflows.
4. En [Actions](https://github.com/Cristianmncg/agendate/actions/workflows/portable.yml) ejecuta Run workflow en main. Verifica el resultado en Drive y HK → Estado del sistema. Habilita notificaciones de fallos de GitHub Actions en tu cuenta. Si falla la conexión a la base, el fallo solo se verá en GitHub.
5. Descarga esa primera copia y verifica que puedes abrirla con la llave privada. Solo después, crea [la variable de Actions](https://github.com/Cristianmncg/agendate/settings/variables/actions) GC_BACKUP_READY con valor yes. El horario previsto es 08:00 UTC. GitHub puede retrasar la ejecución. Ajusta frecuencia y conservación en el HK con segundo factor.

## Recuperación en otro equipo

Instala Node 24 y descarga esta carpeta desde una revisión confiable. Desde la raíz del proyecto ejecuta

```powershell
npm.cmd ci --prefix scripts/portable --ignore-scripts
node scripts/portable/recover.mjs "C:\Privado\copia.dump.age" "E:\identidad.agekey"
```

Sin tercer argumento el comando verifica en memoria. Para extraer añade al final la ruta a un archivo nuevo en un volumen privado cifrado. Un .json.age contiene una copia lógica de emergencia que requiere reconstrucción por tablas. Un .dump.age contiene un archivo PostgreSQL. Verifica con `pg_restore --list` y ensaya en una instancia aislada compatible con Supabase, sin envíos de correo ni cron. Revisa extensiones, propietarios, roles, políticas y dependencias. Valida los recuentos y los accesos antes de cambiar la aplicación. Nunca restaures directamente sobre producción.

El flujo programado incluye public, gc_private, auth y storage. Los objetos binarios de Storage, la configuración de proveedores, las funciones desplegadas, los secretos, los roles globales y los trabajos de cron requieren recuperación aparte. El código y las migraciones disponibles están en GitHub. Los archivos de Imgur dependen del proveedor. Trata el respaldo como datos confidenciales y respeta las solicitudes de supresión al restaurar.
