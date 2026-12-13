# MONAD SEO — infraestructura local

Fecha: 2026-12-13. El desarrollo sigue en local. No hay lanzamiento.

## Interruptores

Siguen apagados: `seo.publish`, `analytics.enabled`, `adsEnabled` y `puedeLanzar`. No se ha desplegado Firebase, no se ha publicado GTM, no se han enviado sitemaps, no se ha activado facturación y no se ha hecho ningún pago.

## Datos que se conservan

El paquete nuevo (`monad-seo-cierre.zip`, SHA-256 `2b2dcc7a9a5bdea6c10405a991fb47c7598cd00d2f0bcdeae040070a3a0ec63d`) trae el mismo `monad-keywords-bing.json` que el cierre anterior (`05fb8e93566f64a55abe52851606e516e83512def52b11c1e7039b6f2dc822eb`). No se vuelve a importar. El registro sigue con 351 observaciones anteriores y 4989 filas de Bing.

La copia del zip queda fuera de Git, en `copias-seguridad/monad-seo-cierre-2026-12-13-apis/`.

## Tag Manager

La configuración operativa ya usa `GTM-W5DJVRVL` y `G-RR0S2QTXYE`. `GTM-N656B4XV` y `GTM-WG6XVGSR` siguen solo como identificadores retirados y en la documentación de auditoría.

La exportación oficial no se ha modificado. El rechazo anterior era del contrato interno: recorría todas las claves JSON y trataba `name` (el título de cada etiqueta, activador y variable en el formato de Google) como un parámetro de analítica, y exigía el literal `send_page_view: false`. En el contenedor oficial el `page_view` lo envía la etiqueta Google y no hay una segunda etiqueta. El validador ya lee ese formato. `publicar` sigue en false y el contenedor no se publica.

## Conexiones

Search Console y GA4 usan el OAuth de solo lectura de la consola, en Integraciones. Bing usa una clave en `~/.config/monad/` y una sola llamada `GetKeyword` para comprobar. Los pasos están en `scripts/seo/renovacion-oauth.md`.

El módulo carga `~/.config/monad/google-api.env`. Desde este Mac, el 2026-12-13 a las 03:08 UTC, las tres consultas de solo lectura quedaron verificadas: Search Console devolvió 0 filas, GA4 Data devolvió 0 filas y Bing respondió a una sola llamada `GetKeyword`. Cero filas es un cero. No se repitieron las 4989 filas ya importadas.

La aplicación OAuth de `monad-seo-api` está en producción y no se ha pedido la verificación de Google. El token de renovación no tiene una caducidad fija de siete días. Para comprobar la renovación, el token de acceso se marcó como caducado y la primera consulta lo renovó una vez. La consulta de GA4, un instante después, reutilizó ese token y no volvió a llamar a Google. El token de renovación se conservó. La siguiente caducidad del token de acceso quedó en 2026-12-13T04:08:32.967Z.

La cuenta de servicio sigue bloqueada. Analítica, indexación, GTM, sitemaps y facturación siguen apagados.

## Lo que queda fuera

- Publicar GTM-W5DJVRVL.
- Keyword Planner, bloqueado porque el alta pide un pago.
- Merchant, sin feed.
- Despliegue, no autorizado.

## Remoto

`jmpmonge/Web_IGO` es público. Este cierre no se sube ahí.
