# Autorización de solo lectura en el Mac

La medición, la indexación y la publicación siguen apagadas. Autorizar no enciende `analytics.enabled`, no publica GTM y no envía sitemaps.

No pegues secretos en el chat de Cursor. El módulo no los guarda en Git.

## Dónde viven

Carpeta `~/.config/monad`, modo `700`. Archivos modo `600`.

| Archivo | Qué es |
|---|---|
| `google-oauth-client-monad-seo-desktop.json` | JSON del cliente de escritorio `monad-seo-desktop`, proyecto `monad-seo-api`. Lo descargas tú desde Google Cloud. |
| `google-oauth-token-social.json` | Lo crea la consola al volver de Google. Contiene el token de renovación. |
| `bing-webmaster-api-key` | Una línea con la clave de Bing Webmaster. |
| `consultas.json` | Fecha y resultado de la última consulta. No contiene secretos. |

La plantilla sin valores está en `scripts/seo/env.example`.

## Qué tienes que hacer

1. Crea la carpeta:

```bash
mkdir -p ~/.config/monad
chmod 700 ~/.config/monad
```

2. Entra en Google Cloud como `social@wearmonad.com`, proyecto `monad-seo-api`, Google Auth Platform, cliente `monad-seo-desktop`, y descarga el JSON. Guárdalo con este nombre:

```bash
chmod 600 ~/.config/monad/google-oauth-client-monad-seo-desktop.json
```

3. Arranca la consola que ya usa el puerto 8765:

```bash
python3 modulos/seo/analisis/pipeline/servidor.py --sin-navegador
```

Abre `http://127.0.0.1:8765/modulos/seo/analisis/index.html`, pestaña Integraciones, y pulsa **Autorizar Google**. Entra como `social@wearmonad.com` y acepta solo estos dos permisos:

- `https://www.googleapis.com/auth/webmasters.readonly`
- `https://www.googleapis.com/auth/analytics.readonly`

Google vuelve a `http://localhost:8765/`. La consola canjea el código, guarda el token fuera del repositorio y hace la consulta de solo lectura. No hace falta copiar ningún código.

4. En Bing Webmaster, con la misma cuenta, Ajustes, Acceso a API, copia la clave al archivo local (no al chat):

```bash
chmod 600 ~/.config/monad/bing-webmaster-api-key
```

Vuelve a Integraciones y pulsa **Comprobar conexiones**. La comprobación usa una sola llamada `GetKeyword`. No repite las 4989 filas ya importadas.

## Estados

- Pendiente de autorización: falta el cliente, el token o la clave.
- Autorizado: el secreto está en el Mac y todavía no hay una consulta real del módulo.
- Conectado y verificado: el módulo recibió una respuesta real. Cero filas es un cero, no un error.
- Necesita reautorización: el token de renovación caducó o Google lo retiró. Pulsa otra vez Autorizar Google. No se reintenta en bucle.
- Error de permisos: la cuenta no tiene acceso o el alcance no es el de solo lectura. No se amplían permisos desde aquí.
- Error temporal de conexión: red, 429 o 5xx. La siguiente comprobación lo reintenta, con espera de 1,5 s, 3 s, 4,5 s y 6 s.

## Caducidad

La aplicación OAuth de `monad-seo-api` está en producción. No se ha solicitado la verificación de Google. El token de renovación no tiene una caducidad fija de siete días. Puede dejar de valer si se revoca el acceso, si pasa seis meses sin uso, si se superan 100 tokens de esa cuenta y cliente, o por una política del administrador.

El token de acceso dura cerca de una hora. La consulta lo renueva sola cuando falta o está a punto de caducar, y también una vez si la API responde 401. Si Google responde `invalid_grant`, el estado pasa a Necesita reautorización y no se reintenta en bucle.

La cuenta de servicio `monad-seo-readonly@monad-seo-api.iam.gserviceaccount.com` sigue bloqueada. Un JSON con `type: service_account` se rechaza.

## Qué no hacer

No guardar el token, el secreto de cliente ni la clave de Bing en Git. No habilitar facturación. No usar la clave de Bing para `SubmitUrl`, `SubmitUrlBatch`, `SubmitFeed` ni IndexNow. No publicar GTM ni enviar sitemaps.
