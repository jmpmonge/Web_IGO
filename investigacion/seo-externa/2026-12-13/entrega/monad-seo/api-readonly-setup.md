# Conexión de solo lectura a Search Console y GA4 para el módulo SEO local de MONAD

Fecha: 2026-12-13T00:02:12+01:00 (Europe/Madrid). No se han generado credenciales ni se ha cambiado nada en Google Cloud, Search Console ni GA4.

## 1. Resumen y recomendación

| Elemento | Search Console API | GA4 Data API |
|---|---|---|
| Alcance (scope) | `https://www.googleapis.com/auth/webmasters.readonly` | `https://www.googleapis.com/auth/analytics.readonly` |
| Endpoints necesarios | `searchAnalytics.query`, `sitemaps.list`, `urlInspection.index.inspect`, `sites.list` | `properties.runReport` (opcional: `runRealtimeReport`, `getMetadata`) |
| Recurso | `sc-domain:wearmonad.com` | `properties/566159681` |
| Coste | Gratuita (doc oficial) | Sin tarifa publicada en la doc oficial consultada (ver §5) |
| Cuotas | ver §4 | ver §4 |

**Autenticación recomendada: cuenta de servicio dedicada, solo lectura, sin clave descargada cuando sea posible.**
Motivo: no depende de la sesión de una persona, se concede por usuario a cada producto (permiso mínimo) y el scope `*.readonly` impide escribir aunque el rol fuese mayor.

Orden de preferencia:
1. **ADC con suplantación de cuenta de servicio** (sin archivo de clave): `gcloud auth application-default login --impersonate-service-account=SA_EMAIL --scopes=https://www.googleapis.com/auth/webmasters.readonly,https://www.googleapis.com/auth/analytics.readonly`. La doc de ADC describe esta vía (impersonation con `--scopes`). Requiere que tu usuario tenga el rol *Service Account Token Creator* sobre esa cuenta de servicio.
2. **Cliente OAuth "aplicación de escritorio" + ADC de usuario** (`gcloud auth application-default login --client-id-file=... --scopes=...`): sirve si no puedes crear la cuenta de servicio; el token queda ligado al usuario que autoriza (debería ser social@wearmonad.com, no una cuenta personal).
3. **Clave JSON de cuenta de servicio**: último recurso. La doc oficial de ADC la califica de riesgo de seguridad y no recomendada. Si se usa: fuera del repo, permisos 600, rotación y caducidad.

Para el módulo local usa la opción 1 o 2 y deja la 3 solo si el entorno bloquea las demás.

## 2. Proyecto de Google Cloud

- Recomendado: **`monad-8d217`** (proyecto de Firebase de MONAD), para no multiplicar proyectos. El vínculo de Firebase de la propiedad GA4 apunta a `projects/14162899956` (número de proyecto); que ese número sea monad-8d217 **no está verificado** (se comprueba en Consola GCP > Configuración del proyecto).
- Habilitar en ese proyecto solo: *Google Search Console API* (`searchconsole.googleapis.com`) y *Google Analytics Data API* (`analyticsdata.googleapis.com`). Habilitar APIs gratuitas no exige facturación en principio, pero **no se ha comprobado el estado de facturación del proyecto**; si la consola pide añadir método de pago o los 30 € mencionados, detenerse y no pagar.
- Estado actual de APIs habilitadas: no comprobable con las herramientas disponibles (requiere consola GCP).

## 3. Concesión de acceso (mínimo privilegio) — acciones que debe hacer el propietario en UI

> Estas acciones modifican permisos: no se han ejecutado y requieren autorización explícita.

**Search Console** (Ajustes > Usuarios y permisos > Añadir usuario; solo propietarios): añadir el email de la cuenta de servicio con permiso **Restringido**. Según la ayuda oficial, el usuario restringido tiene vista de rendimiento, y en Inspección de URL aparece como "Fetch only"; probar y, si inspect falla, valorar *Completo* (el scope readonly sigue impidiendo escribir por API). Fuente: https://support.google.com/webmasters/answer/7687615
**GA4** (Administrador > Gestión de acceso de la propiedad 566159681): añadir la cuenta de servicio con rol **Lector** (Viewer). Rol Analista solo si hiciera falta.
No añadir como Propietario/Administrador.

## 4. Endpoints y cuotas (fuente oficial)

**Search Console API** — https://developers.google.com/webmaster-tools/limits (actualizada 2025-08-28)
- Search Analytics: 1.200 QPM por sitio y por usuario; por proyecto 40.000 QPM y 30.000.000 QPD; además cuota de "carga" a corto (10 min) y largo plazo (1 día): son caras las consultas agrupadas por página y/o query y los rangos largos.
- URL Inspection: 2.000 QPD y 600 QPM por sitio; 10.000.000 QPD y 15.000 QPM por proyecto.
- Resto de recursos (sitemaps.list, sites.list): 20 QPS y 200 QPM por usuario; 100.000.000 QPD por proyecto.
- Datos de rendimiento: ~16 meses; días finales con 2-3 días de retraso. `startDate/endDate` en hora del Pacífico.
- Referencia inspect: https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect (scope `webmasters.readonly` válido).

**GA4 Data API** — https://developers.google.com/analytics/devguides/reporting/data/v1/quotas
- Propiedad estándar (Core): 200.000 tokens/día, 40.000/hora, 14.000/hora por proyecto y propiedad, 10 solicitudes concurrentes, 10 errores de servidor/hora por proyecto. Realtime y Funnel con las mismas cifras en categorías separadas.
- La mayoría de peticiones cuestan ≤10 tokens. Peticiones con pagePath o dimensiones personalizadas, muchas filas o rangos largos cuestan más. Cuota diaria se renueva a medianoche (Pacífico).
- runReport requiere scope `analytics.readonly`: https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport
- Medición real en esta auditoría: una runReport y una realtime consumieron ~1 y 21 tokens (propertyQuota devuelto).
- Umbrales: 120 peticiones/hora "potencialmente con umbral" (demografía, audiencias).

## 5. Coste (verificado en documentación oficial)

- Search Console API: «All use of Google Search Console API is free of charge. However, it is subject to usage limits.» → https://developers.google.com/webmaster-tools/pricing
- GA4 Data API: **la documentación oficial consultada** (overview, quickstart y página de cuotas) **no publica una tarifa ni una declaración explícita de "gratuita"**; solo describe cuotas, y dice que las peticiones requieren un proyecto de Google Cloud y que las cuotas se imputan al proyecto y a la propiedad. Por tanto: sin tarifa publicada y, en la práctica, sin facturación por uso, pero la frase "gratuita" no la he podido citar de fuente oficial. Fuentes: https://developers.google.com/analytics/devguides/reporting/data/v1 y https://developers.google.com/analytics/devguides/reporting/data/v1/quotas
- Ninguna de las dos requiere activar facturación según lo leído, pero el estado de facturación del proyecto no es comprobable desde aquí.

## 6. Procedimiento local seguro

1. Credenciales **fuera del repositorio**: p. ej. `~/.config/monad/` (fuera del árbol del proyecto); carpeta 700, archivos 600.
2. `.gitignore` del repo (añadir si faltan): 
   ```
   .env
   .env.*
   *.json.key
   service-account*.json
   *credentials*.json
   client_secret*.json
   application_default_credentials.json
   ```
   Mejor aún, no dejar ningún archivo de credenciales dentro del repo y añadir un hook de pre-commit con detección de secretos.
3. Variables de entorno (sin valores secretos en el repo):
   ```
   MONAD_GSC_SITE=sc-domain:wearmonad.com
   MONAD_GA4_PROPERTY=properties/566159681
   GOOGLE_CLOUD_PROJECT=monad-8d217
   # Solo si se usa clave de cuenta de servicio (opción 3):
   GOOGLE_APPLICATION_CREDENTIALS=$HOME/.config/monad/sa-readonly.json
   ```
   Con la opción 1/2 no hace falta `GOOGLE_APPLICATION_CREDENTIALS`: ADC encuentra el archivo creado por gcloud.
4. El módulo solo debe pedir los scopes `readonly`, usar una lista blanca de métodos (`sites.list`, `sitemaps.list`, `searchanalytics.query`, `urlInspection.index.inspect`, `runReport`) y **no importar** `sitemaps.submit/delete`, `sites.add/delete`.
5. No registrar tokens ni cuerpos de autorización en logs; cachear respuestas para respetar cuotas (no repetir consultas de rangos largos).
6. Prueba de humo (sin escritura): `sites.list` debe devolver solo `sc-domain:wearmonad.com`; `runReport` de 7 días debe devolver 0 filas mientras la analítica esté desactivada.
7. Mantener `seo.publish=false`, `analytics.enabled=false`: leer datos no los activa.

## 7. Qué NO cubre la API y queda para el navegador

Search Console: lista de usuarios, acciones manuales, problemas de seguridad, asociaciones y mensajes. GA4 (conector actual): medición mejorada, señales de Google, personalización de anuncios, vínculos con Search Console/otros productos, gestión de accesos, filtros de tráfico interno.

## 8. Hallazgos de la auditoría relevantes para esta conexión

- La API de Search Console aparece "no conectada" en tu brief, pero los conectores de Grok Bot sí leen la propiedad (`siteOwner`). Esto no sustituye a la conexión local del módulo SEO.
- Propietario/configuración GA4 hechos desde jmpmonge@gmail.com; usar social@wearmonad.com como identidad oficial para la autorización OAuth o como propietario de la cuenta de servicio es lo recomendable.
- Detalle completo: `/workspace/monad-seo/gsc-ga4-audit.json`.
