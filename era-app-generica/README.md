# Bitacora ERA | Equipos de bomberos

Aplicacion web progresiva para registrar, revisar y mantener equipos de respiracion autocontenida (ERA). Esta copia parte vacia y trae una lista de chequeo editable; cada cuerpo o compania puede ingresar sus equipos, ubicaciones, usuarios y configuracion de sincronizacion.

## Funciones

- Inventario de cilindros y arneses, con estado, ubicacion y fechas de inspeccion.
- Escaneo de codigos de barras y QR, mas lectura NFC en las aplicaciones nativas.
- Lista de chequeo operativo, registro de movimientos e historial.
- Uso local sin conexion y exportacion a Excel.
- Sincronizacion opcional entre dispositivos mediante un proyecto Supabase propio.

## Desarrollo

```bash
npm install
npm run dev
```

Para generar la version web instalable:

```bash
npm run build
```

La aplicacion se sirve desde `dist`. Para generar/sincronizar Android usa `npm run cap:sync:android`. iOS requiere macOS y Xcode; usa `npm run cap:ios`.

## Sincronizacion Supabase opcional

Crea un proyecto Supabase propio, aplica `supabase/schema.sql` y configura las credenciales desde la pestaña Bitacora en la app, o en un archivo `.env`:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-clave-publica
```

Cada equipo debe configurar su propia instancia para evitar mezclar datos entre organizaciones.
