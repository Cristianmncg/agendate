# Agéndate

Coordinador de disponibilidad de reuniones con panel de administrador,
exportación a CSV y envío automático de correo con recomendación de
horario al cerrar un asunto.

Para la guía completa de despliegue (Supabase + Resend + Vercel, todo en
capa gratuita), ve el archivo **Manual_Implementacion_Agendate.docx**.

## Inicio rápido (desarrollo local)

```bash
npm install
cp .env.example .env   # completa con tus datos de Supabase
npm run dev
```

## Estructura

```
src/
  App.jsx              # toda la interfaz (público + admin)
  main.jsx             # punto de entrada de React
  lib/supabaseClient.js
supabase/
  schema.sql           # tablas + seguridad (RLS) — ejecutar en Supabase
  functions/close-topic-email/index.ts  # Edge Function que envía el correo
```
