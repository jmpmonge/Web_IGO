# Renovación de la autorización de solo lectura

La medición, la indexación y la publicación siguen apagadas. Renovar el acceso no enciende `analytics.enabled`, no publica GTM y no envía sitemaps.

## Qué se renueva

Search Console y GA4 Data API usan un `access_token` de usuario de `social@wearmonad.com`, con los alcances `webmasters.readonly` y `analytics.readonly`. La cuenta de servicio queda aplazada: un JSON con `type: service_account` o `private_key` se rechaza.

## Dónde vive

Fuera del repositorio, en `~/.config/monad/`, carpeta `700` y archivos `600`. Las variables son `MONAD_GSC_CREDENTIALS` y `MONAD_GA4_CREDENTIALS`, y apuntan a un JSON con `access_token`, `expiry` y `scope`. La plantilla vacía está en `scripts/seo/env.example`.

## Cuándo

Cuando `expiry` haya pasado, o cuando la consulta responda 401. El módulo no renueva el token solo y no publica la aplicación OAuth: el consentimiento se queda en prueba y lo repite el propietario con la misma cuenta.

## Comprobación

Desde `modulos/web`:

```bash
node scripts/seo/adaptadores.js --consultar
```

Una consulta válida deja `connected` en true, `lastQuery` en la fecha y `caducidad` en el `expiry` del fichero. Sin token, los tres quedan vacíos. La importación manual sigue disponible con `importarManual` y no cuenta como consulta a la API.

## Qué no hacer

No guardar el token, el secreto de cliente ni la clave de Bing en Git. No habilitar facturación. No usar la clave de Bing para `SubmitUrl`, `SubmitUrlBatch`, `SubmitFeed` ni IndexNow.
