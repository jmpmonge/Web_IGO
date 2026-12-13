#!/usr/bin/env python3
"""Comprobación previa al lanzamiento. Informa y no publica."""
from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
SECRETOS = re.compile(r"AKIA[0-9A-Z]{16}|-----BEGIN |sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{20,}")


def _leer(ruta: Path):
    return ruta.read_text(encoding="utf-8", errors="replace")


def comprobar(raiz: Path = RAIZ) -> dict:
    filas = []

    def fila(nombre, estado, detalle, bloquea=False):
        filas.append({"nombre": nombre, "estado": estado, "detalle": detalle, "bloquea": bloquea})

    sitio = json.loads(_leer(raiz / "scripts" / "site.json"))
    analitica = sitio.get("analytics") or {}
    seo = sitio.get("seo") or {}
    fila(
        "Analítica",
        "desactivado" if analitica.get("enabled") is False else "requiere autorización",
        "analytics.enabled=%s" % analitica.get("enabled"),
        analitica.get("enabled") is not False,
    )
    indexar = seo.get("publish") is not False
    fila(
        "Indexación",
        "desactivado" if not indexar else "requiere autorización",
        "seo.publish=%s siteUrl=%r" % (seo.get("publish"), sitio.get("siteUrl")),
        indexar,
    )
    hosting = json.loads(_leer(raiz / "firebase.json")).get("hosting") or {}
    fila(
        "Alojamiento",
        "configurado" if hosting.get("public") == "dist" else "pendiente",
        "firebase public=%r" % hosting.get("public"),
        hosting.get("public") != "dist",
    )
    flujo = _leer(raiz / ".github" / "workflows" / "firebase-hosting-deploy.yml")
    pruebas = flujo.find("node scripts/analytics.test.js")
    accion_nueva = flujo.find("deploy --only hosting")
    accion_vieja = flujo.find("FirebaseExtended/action-hosting-deploy")
    accion = accion_nueva if accion_nueva >= 0 else accion_vieja
    en_vivo = accion_nueva >= 0 or "channelId: live" in flujo
    manual = (
        "workflow_dispatch" in flujo
        and "refs/heads/main" in flujo
        and "push:" not in flujo
        and en_vivo
        and 0 <= pruebas < accion
    )
    fila("Publicación", "configurado" if manual else "pendiente", "Manual, solo main, y las pruebas van antes del despliegue." if manual else "El workflow no coincide con la regla.", not manual)
    recuperar = _leer(raiz / ".github" / "workflows" / "firebase-hosting-recuperar.yml")
    recuperacion = (
        "workflow_dispatch" in recuperar
        and "refs/heads/main" in recuperar
        and "push:" not in recuperar
        and "default: listar" in recuperar
        and "sites/monad-8d217/versions/" in recuperar
    )
    fila(
        "Recuperación",
        "configurado" if recuperacion else "pendiente",
        "Manual, solo main. Lista versiones y solo restaura un identificador explícito." if recuperacion else "Falta el workflow de recuperación.",
        not recuperacion,
    )
    wif = _leer(raiz / ".github" / "workflows" / "wif-autenticacion.yml")
    wif_ok = "workflow_dispatch" in wif and "id-token: write" in wif and "action-hosting-deploy" not in wif and "providers/web-igo" in wif
    fila(
        "WIF",
        "configurado" if wif_ok else "pendiente",
        "La prueba autentica y no publica." if wif_ok else "La prueba de identidad no está cerrada.",
        not wif_ok,
    )
    pages = raiz / ".github" / "workflows" / "pages.yml"
    fila(
        "GitHub Pages en el repo",
        "desactivado" if not pages.exists() else "operativo",
        "No hay pages.yml activo." if not pages.exists() else "pages.yml volvería a publicar.",
        pages.exists(),
    )
    preview = raiz / ".github" / "workflows" / "firebase-hosting-pull-request.yml"
    fila(
        "Previsualización pública",
        "desactivado" if not preview.exists() else "requiere autorización",
        "El workflow de previsualización no está activo." if not preview.exists() else "Un pull request publicaría una vista previa.",
        preview.exists(),
    )
    fuente = _leer(raiz / "scripts" / "analytics.js")
    inicio = fuente.find("function fragmento")
    fin = fuente.find("module.exports")
    fragmento = fuente[inicio:fin] if inicio >= 0 and fin > inicio else fuente
    fila(
        "GTM en el HTML generado",
        "desactivado" if "googletagmanager.com" not in fragmento else "requiere autorización",
        "El fragmento de cabecera no incluye gtm.js.",
        "googletagmanager.com" in fragmento,
    )
    acceso = _leer(raiz / "assets" / "early-access.js")
    guarda_correo = bool(re.search(r"""setItem\(\s*['"]igo-visitante-correo['"]""", acceso))
    fila(
        "Correo en localStorage",
        "verificado" if not guarda_correo else "pendiente",
        "La lista de espera borra las copias locales y no vuelve a guardar el correo.",
        guarda_correo,
    )
    dist = raiz / "dist"
    idiomas = all((dist / idioma / "index.html").exists() for idioma in ("es", "en", "fr"))
    fila("Idiomas", "verificado" if idiomas else "pendiente", "ES, EN y FR en dist." if idiomas else "Falta una home compilada.", not idiomas)
    soporte = sitio.get("supportEndpoint") or ""
    fila(
        "Formulario de soporte",
        "desactivado" if not soporte else "configurado",
        "supportEndpoint vacío: el formulario no envía." if not soporte else "Hay endpoint.",
        False,
    )
    lista = sitio.get("formEndpoint") or ""
    fila(
        "Lista de espera",
        "configurado" if lista.startswith("https://") else "pendiente",
        "Endpoint HTTPS." if lista.startswith("https://") else "Sin endpoint HTTPS.",
        False,
    )
    plano = json.dumps(hosting).lower()
    csp = ""
    for bloque in hosting.get("headers") or []:
        for cabecera in bloque.get("headers") or []:
            if str(cabecera.get("key", "")).lower() == "content-security-policy":
                csp = cabecera.get("value") or ""
    cabeceras_ok = (
        "frame-ancestors 'none'" in csp
        and "formspree.io" not in csp
        and "www.googletagmanager.com" in csp
        and "wasm-unsafe-eval" in csp
        and "access-control-allow-origin" not in plano
        and "strict-transport-security" not in plano
    )
    fila(
        "Cabeceras HTTP",
        "configurado" if cabeceras_ok else "pendiente",
        "CSP de aplicación, sin CORS y sin un segundo HSTS." if cabeceras_ok else "Falta la política o hay CORS/HSTS duplicado.",
        not cabeceras_ok,
    )
    sospechosos = []
    if dist.exists():
        for ruta in dist.rglob("*"):
            if not ruta.is_file() or ruta.suffix.lower() not in {".html", ".js", ".json", ".css"}:
                continue
            if "vendor" in ruta.parts or "node_modules" in ruta.parts:
                continue
            texto = _leer(ruta)
            if SECRETOS.search(texto):
                sospechosos.append(str(ruta.relative_to(raiz)))
            if ruta.suffix == ".html" and "googletagmanager.com" in texto:
                sospechosos.append(str(ruta.relative_to(raiz)) + " (gtm)")
    fila(
        "Secretos en dist",
        "verificado" if not sospechosos else "requiere autorización",
        "Sin patrones de secreto ni gtm.js en el HTML." if not sospechosos else "Revisar: " + ", ".join(sospechosos[:8]),
        bool(sospechosos),
    )
    bloquea = any(f["bloquea"] for f in filas)
    return {"listo": not bloquea, "publica": False, "comprobaciones": filas}


def sondear(url: str) -> str:
    try:
        req = urllib.request.Request(url, method="HEAD")
        with urllib.request.urlopen(req, timeout=12) as resp:
            return "HTTP %s" % resp.status
    except Exception as exc:
        codigo = getattr(exc, "code", None)
        if codigo:
            return "HTTP %s" % codigo
        return "sin respuesta"


def informe(resultado: dict, red: dict | None = None) -> str:
    lineas = ["Comprobación previa. No publica.", "Bloqueos en el código local: %s" % ("no" if resultado["listo"] else "sí")]
    for f in resultado["comprobaciones"]:
        lineas.append("- %s · %s · %s" % (f["nombre"], f["estado"], f["detalle"]))
    if red:
        lineas.append("Red, solo lectura:")
        for nombre, valor in red.items():
            lineas.append("- %s · %s" % (nombre, valor))
    return "\n".join(lineas)


def main() -> int:
    resultado = comprobar()
    red = {
        "wearmonad.com": sondear("https://wearmonad.com"),
        "GitHub Pages": sondear("https://jmpmonge.github.io/Web_IGO/"),
    }
    print(informe(resultado, red))
    return 0 if resultado["listo"] else 1


if __name__ == "__main__":
    sys.exit(main())
