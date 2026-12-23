# Bitácora Sección ERA — Aplicación Móvil (PWA)

Aplicación web progresiva (PWA) offline-first diseñada para la gestión de equipos de respiración autocontenida (ERA) de bomberos, creada a partir de `Bitácora sección ERA.xlsx`.

## Características principales

- **Resumen Operativo**: KPIs en tiempo real de cilindros, arneses, operatividad por modelo (`MSA Firehawk M7`, `MSA G1`, `Scott X3 Pro`), distribución por carro/ubicación (`SECCION ERA`, `B-7 CABINA`, `B-7 CORTINA`, `RX-7 CABINA`, `RX-7 CORTINA`), alertas automáticas de mantenimiento y prioridad de revisión.
- **Escáner Rápido Unificado**: Escaneo por cámara (Code 39, Code 128, QR) o lector Bluetooth/manual para **Cilindros y Arneses en un solo flujo**, con **Modo Ronda** para revisar o trasladar múltiples equipos seguidos.
- **Inventario y Etiquetas**: Filtros avanzados, ficha de edición, control de **Prueba Hidrostática** (alerta a los 5 años), toggles individuales para fallas de arnés (`Sello`, `Pulmón`, `Arnés`, `Batería`, `Otra falla`) e impresión de etiquetas de código de barras **Code 39**.
- **Checklist Operativo**: Las 5 áreas y 16 tareas de la sala ERA con observaciones, firma de voluntario, historial de rondas y reinicio por guardia.
- **Offline-First + Exportación + Nube Supabase**:
  - Funciona 100% offline desde el primer instante usando **IndexedDB** + Service Worker.
  - Exporta un libro Excel `.xlsx` de 5 hojas compatible con Google Sheets.
  - Opcionalmente sincroniza entre múltiples teléfonos usando **Supabase** (esquema incluido en `supabase/schema.sql`) sin costos por usuario.

## Cómo ejecutar en desarrollo

```bash
cd era-app
npm install
npm run dev
```

## Cómo probar en tu teléfono

Existen **3 formas** de probar la app en el celular según lo que quieras verificar:

### Opción 1 (Recomendada para probar cámara e instalación PWA): Despliegue rápido con HTTPS

Los navegadores móviles (Android e iOS) **bloquean la cámara y la instalación PWA si la página no usa `HTTPS`**. La forma más simple y gratuita de tener un link `https://` en 1 minuto es:

1. Compila la app desde la carpeta `era-app`:
   ```bash
   cd era-app
   npm run build
   ```
   Esto genera la carpeta `era-app/dist`.
2. **Con Netlify Drop (sin usar terminal ni Git)**:
   - Entra a [https://app.netlify.com/drop](https://app.netlify.com/drop) desde tu navegador.
   - Arrastra la carpeta `era-app/dist` dentro de la página.
   - Netlify te entregará al instante un enlace `https://xxxxx.netlify.app` para abrir en tu celular.
   *(Alternativa con Vercel: ejecuta `npx vercel --prod` dentro de `era-app` y selecciona la carpeta `dist`).*

### Opción 2 (Sin subir archivos, directo desde tu PC con HTTPS): Cloudflare Tunnel

Si quieres probar cambios en vivo desde tu PC **con cámara funcionando en el celular**:

1. Levanta la app en tu PC:
   ```bash
   cd era-app
   npm run dev
   ```
2. En otra terminal ejecuta un túnel HTTPS temporal (requiere `cloudflared` instalado):
   ```bash
   cloudflared tunnel --url http://localhost:5173
   ```
3. Abre en tu teléfono la URL `https://....trycloudflare.com` que imprime la terminal.

### Opción 3 (Solo interfaz y datos por Wi-Fi local, sin cámara)

Si solo quieres revisar pantallas, inventario, checklist y Supabase sin usar la cámara del teléfono:

1. Inicia Vite exponiendo la red local:
   ```bash
   cd era-app
   npm run dev -- --host
   ```
2. Revisa la IP de tu PC en Windows ejecutando `ipconfig` (busca **Dirección IPv4**, por ejemplo `192.168.1.45`).
3. Conecta el teléfono al **mismo Wi-Fi** que el PC y abre en el navegador del celular:
   `http://192.168.1.45:5173` *(cambia por tu IP)*.
   > **Nota:** En `http://` (sin HTTPS), Android/iOS no permitirán abrir la cámara ni instalar la PWA, pero puedes usar el buscador manual del escáner o un lector Bluetooth.

---

### Cómo instalarla en el teléfono como app (PWA)

Una vez abierta la URL con **HTTPS** (Opción 1 o 2):

- **En Android (Google Chrome)**:
  1. Toca el menú de tres puntos (`⋮`) arriba a la derecha.
  2. Elige **Instalar aplicación** (o *Agregar a la pantalla principal*).
  3. Confirma y ábrela desde el ícono **Bitácora ERA** en tu pantalla de inicio (abrirá sin barra de navegador y funcionará offline).

- **En iPhone / iPad (Safari — obligatorio usar Safari, no Chrome)**:
  1. Toca el botón **Compartir** (cuadrado con flecha hacia arriba en la barra inferior).
  2. Baja y toca **Agregar a inicio** (*Add to Home Screen*).
  3. Toca **Agregar** y ábrela desde el ícono en la pantalla de inicio.

### Cómo probar el modo Offline en el teléfono

1. Abre la app instalada ya una vez con internet para que el Service Worker guarde los archivos en caché.
2. Activa el **Modo Avión** en el teléfono: verás el indicador **Offline** arriba.
3. Escanea o edita un equipo y marca tareas del checklist; los cambios quedan guardados localmente y en cola (`Cola (N)`).
4. Desactiva el Modo Avión y presiona **Cola (N)** o espera unos segundos para que se suban automáticamente a Supabase.

## Sincronización multiusuario opcional con Supabase

1. Crea un proyecto gratuito en [Supabase](https://supabase.com).
2. Abre **SQL Editor** y ejecuta el contenido completo de `supabase/schema.sql`.
3. Copia tu **Project URL** (en *Project Settings → Data API*, formato `https://xxxx.supabase.co`) y tu clave pública desde *Project Settings → API Keys*: puedes usar la **Publishable key** (`sb_publishable_...`) o la clave **`anon`** de la pestaña *Legacy anon, service_role API keys*.
4. **Configuración por teléfono o precargada para toda la compañía**:
   - **Manual en cada celular**: pégala dentro de la app en **Bitácora → Usuario / Nube** y presiona **Guardar y Sincronizar**.
   - **Precargada en el build (recomendado para compartir el link)**: crea un archivo `era-app/.env` antes de correr `npm run build` con:
     ```env
     VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
     VITE_SUPABASE_ANON_KEY=sb_publishable_tu_clave
     ```
     Así cualquier bombero que instale la app desde tu enlace quedará conectado automáticamente sin tener que configurar nada.

## App nativa con lectura RFID/NFC

La pestaña **Escáner → Lectura y vínculo RFID / NFC** permite vincular uno o varios UID a un equipo existente. Al leer una etiqueta ya vinculada, la app abre ese equipo para la inspección rápida. Para vincular otro UID, acércalo al teléfono, busca el equipo por serie o número interno y confirma el vínculo. Desde la ficha abierta también se puede quitar una etiqueta.

Los UID quedan guardados junto al equipo localmente, se exportan a Excel y se sincronizan con Supabase. Si el proyecto Supabase ya tiene el esquema anterior, ejecuta una vez `supabase/add_equipment_nfc_uids.sql` en SQL Editor antes de sincronizar desde la versión actualizada. Las instalaciones nuevas pueden ejecutar el esquema completo `supabase/schema.sql`.

En una app nativa, la lectura usa Core NFC en iOS (sesión de etiquetas ISO 15693) y NFC del sistema en Android. En Safari y otros navegadores iOS, Web NFC sigue sin estar disponible. El proyecto iOS requiere macOS con Xcode para compilar y firmar; el proyecto Android se puede compilar con Android Studio o Codemagic.
- Para generar/sincronizar los recursos web y Android: `npm run cap:sync:android`.
- Para sincronizar/abrir iOS desde macOS: `npm run cap:ios`.
- Para compilar Android desde Android Studio, abre la carpeta `android` y ejecuta la configuración `app`. El build de depuración está en `android/app/build/outputs/apk/debug/app-debug.apk`.

La lectura en celulares físicos debe validarse con los modelos de iPhone y Android disponibles antes de usar el UID para vincular equipos.
