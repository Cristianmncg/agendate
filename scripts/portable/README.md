# Continuidad de Gestiona con Cristian

## Custodia

Conserva dos copias privadas de identidad.agekey en medios independientes. Guarda una en tu gestor de contraseñas y otra en un medio cifrado fuera del computador. No subas esa llave a Drive, al repositorio ni a GitHub Secrets. El archivo recipient.txt contiene únicamente el destinatario público. Antes de habilitar el proceso comprueba que coincide con la llave custodiada.

## Copias desde Supabase

La función private-backup consulta la base en una transacción de lectura coherente y cifra el JSON dentro del entorno de Supabase con la llave pública de bundle.ts. Google Drive recibe el archivo .json.age. No configures la contraseña de PostgreSQL en GitHub. Mantén desactivado el antiguo flujo portable.yml.

Para renovar el permiso, usa desde una carpeta privada el JSON del cliente de escritorio de Google, con la misma cuenta y la carpeta privada creada por esa aplicación. Desde la raíz del repositorio ejecuta:

    node scripts/portable/connect-drive.mjs "RUTA-PRIVADA-DEL-CLIENTE.json" "ID-DE-CARPETA"

El asistente solicita drive.file, comprueba la carpeta y configura los secretos de Edge Functions mediante la CLI de Supabase. El HK permite solicitar una copia con segundo factor y revisar el historial. El trabajo gc-private-backup se invoca a las 08:00 UTC. Los fallos de ejecución antes de llegar a la función pueden requerir revisar cron y los registros de Supabase.

Las copias incluyen tablas y metadatos de public, gc_private, auth y storage, y los trabajos de cron. No incluyen archivos binarios de Storage, proveedores externos, secretos de servicios ni imágenes externas. Una copia lógica requiere reconstrucción y pruebas en un entorno separado.

## Recuperación en otro equipo

Instala Node 24 y descarga esta carpeta desde una revisión confiable. Desde la raíz del proyecto ejecuta

```powershell
npm.cmd ci --prefix scripts/portable --ignore-scripts
node scripts/portable/recover.mjs "C:\Privado\copia.json.age" "E:\identidad.agekey"
```

Sin tercer argumento el comando verifica en memoria. Para extraer añade al final la ruta a un archivo nuevo en un volumen privado cifrado. Un .json.age contiene una copia lógica de emergencia que requiere reconstrucción por tablas. No sobrescribas producción.
