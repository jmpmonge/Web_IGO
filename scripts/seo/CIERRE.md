# MONAD SEO — cierre definitivo

Fecha del cierre: 2026-12-13. El desarrollo SEO queda congelado hasta la fase de lanzamiento comercial. No hay nuevas funciones, ni cambios de arquitectura, ni publicación de GTM, ni despliegue.

El código de ese cierre es el commit `0b10ae2647a9fe78a381953588412c53b2719e78` en `seo/v1.0.0-rc.2`. Ese commit se conserva. Este documento registra el estado final encima de él y no lo sustituye.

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

La comprobación de persistencia OAuth del 21 de diciembre de 2026 se mantiene y no se adelanta. Ese día se comprueba que el token de renovación, guardado solo en `~/.config/monad`, sigue sirviendo para una consulta de solo lectura. Las pruebas de `scripts/seo/conexiones.test.js` siguen exigiendo que la fecha `2026-12-21` no aparezca en el estado público del adaptador. Este cierre no reautoriza ni vuelve a consultar.

## Lo que queda fuera, hasta el lanzamiento comercial

- Publicar GTM-W5DJVRVL.
- Keyword Planner, bloqueado porque el alta pide un pago.
- Merchant, sin feed.
- Despliegue, no autorizado.
- La comprobación de persistencia OAuth, que espera al 21 de diciembre de 2026.

## Reproducibilidad

El commit `0b10ae2` se conserva. El commit de integridad que lo sigue no reabre el SEO: deja el build reproducible y versiona las imágenes que el HTML ya enlaza.

Bing sigue verificado por DNS. `BingSiteAuth.xml` no entra en el repositorio y no es la clave de la API. `scripts/build.js` lo copia a `dist` solo si el archivo está en la raíz. Un clon limpio construye sin él.

Las ocho imágenes WebP que Vision y Wellness enlazan están ahora en el repositorio, en `assets/` y en `dist/`. Salen de maestros ya versionados: los JPG `casual.jpg` y `sport.jpg`, y los PNG `vision-casual-lifestyle.png`, `vision-technology-detail.png` y `wellness-yoga-user.png`. El resto de imágenes que el HTML referencia ya estaba en Git. El favicon sigue siendo `assets/monad/simbolo-v4/`.

## Archivos que siguen fuera

No se añaden ni se borran.

| Qué queda fuera | ¿Hace falta para reproducir la web? |
|---|---|
| `assets/monad/simbolo-2026-12/` y su copia en `dist/` | No. El favicon publicado es `simbolo-v4`. |
| `estudio/`, `borrador-estudio/` y `scripts/estudio-local.js`, `scripts/estudio-local.test.js`, `scripts/diseno-experimental.test.js` | No. Maqueta de conceptos, con publicación, captación, analítica y publicidad apagadas, y sin salida en `dist`. |
| `BingSiteAuth.xml` | No. La verificación es por DNS. El build no lo exige. |
| `.agents/`, `.claude/`, `.firebase/hosting.ZGlzdA.cache`, `services/monad-api/`, `skills-lock.json` | No. Guías del editor, caché local, correo en sink y un candado de herramientas. |

## Congelación

Comprobado el build en un clon limpio, el proyecto queda congelado hasta el lanzamiento comercial. No hay funciones nuevas, ni publicación de GTM, ni despliegue, ni analítica, ni indexación, ni cambios en las conexiones de las API. La comprobación de persistencia OAuth del 21 de diciembre de 2026 sigue en su fecha.

## Remoto

`jmpmonge/Web_IGO` es público y guarda el código de la web en `seo/v1.0.0-rc.2`, a partir de `0b10ae2647a9fe78a381953588412c53b2719e78`. Este documento definitivo queda también en el repositorio privado `jmpmonge/creador-web`.
