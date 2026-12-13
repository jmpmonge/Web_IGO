# MONAD SEO 1.0 RC — cierre

Fecha: 2026-12-13. El desarrollo SEO queda cerrado en local. No hay lanzamiento.

## Interruptores

Siguen apagados: `seo.publish`, `analytics.enabled`, `adsEnabled` y `puedeLanzar`. No se ha desplegado Firebase, no se ha publicado GTM, no se han enviado sitemaps, no se ha activado facturación y no se ha hecho ningún pago.

## Qué entra de la entrega de cierre

La copia del zip queda fuera de Git, en `copias-seguridad/monad-seo-cierre-2026-12-13/`. Huella SHA-256: `a2a50876db7ac1be9ad80dfb61db3ca90054341351ac14bd30202de9ddf2204d`.

Se conservan las 351 observaciones anteriores. Se añaden 4989 filas de Bing, sin repetir Trends ni WebSearch. `bingImpressions` guarda impresiones acumuladas de 24 meses, incluido el cero exacto de la API. `volume`, `difficulty` y `adsCompetition` siguen vacíos. La clave de Bing no está en este equipo y no se vuelve a llamar a la API.

Bing Webmaster está verificado por DNS. No hay sitemaps ni IndexNow.

## APIs de Google

El zip documenta las APIs de Search Console y GA4 como pendientes de proyecto y de cuenta de servicio. No trae un token ni una prueba de OAuth. En este equipo no existe `~/.config/monad/` ni una sesión de `social@wearmonad.com`. La configuración local de gcloud apunta al proyecto `seivol` y no se ha usado.

`node scripts/seo/adaptadores.js --consultar` deja Search Console y GA4 en conexión no activa, sin última consulta y sin caducidad. Una cuenta de servicio se rechaza. La importación manual sigue disponible. La renovación está en `scripts/seo/renovacion-oauth.md`. La plantilla sin credenciales está en `scripts/seo/env.example`.

El vínculo GA4 ↔ Search Console ya existía desde el 2026-11-28. La compartición de datos de GA4 sigue pendiente de revisión.

## Lo que queda pendiente

- Token OAuth de solo lectura de `social@wearmonad.com`, fuera del repositorio.
- Cuenta de servicio, aplazada.
- Publicar GTM-W5DJVRVL. La exportación oficial no pasa el contrato local y no está en el repositorio.
- Keyword Planner, bloqueado porque el alta pide un pago.
- Propiedad GA4 duplicada 569465310, sin decisión del propietario.
- Volumen mensual, dificultad orgánica y competencia publicitaria.
- Merchant, sin feed.
- Despliegue, no autorizado.

## Remoto

`jmpmonge/Web_IGO` es público. Este cierre no se sube ahí. Los workflows de Firebase solo arrancan con `workflow_dispatch` y el de publicación, además, solo en `main`. Una etiqueta no despliega.
