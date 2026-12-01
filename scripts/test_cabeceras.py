"""Comprueba la política de Firebase Hosting contra el sitio ya compilado.

No publica. No añade CORS. No duplica HSTS: el borde de Firebase ya lo envía
y esta política no pone includeSubDomains ni preload.
"""
import json
import re
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
HOSTS = {
    "www.googletagmanager.com",
    "www.google-analytics.com",
    "region1.google-analytics.com",
    "www.google.com",
    "wearmonad.com",
}
ATRIBUTOS = re.compile(
    r"""<(?:script|link|img|video|source|iframe|form)\b[^>]*?\b(?:src|href|action)=["'](https?://[^"']+)""",
    re.I,
)
CSS = re.compile(r"""url\((['"]?)(https?://[^)'"]+)""", re.I)


class Cabeceras(unittest.TestCase):
    def test_politica_sin_cors_y_sin_hsts_duplicado(self):
        hosting = json.loads((RAIZ / "firebase.json").read_text(encoding="utf-8"))["hosting"]
        self.assertEqual(hosting["public"], "dist")
        plano = json.dumps(hosting).lower()
        self.assertNotIn("access-control-allow-origin", plano)
        self.assertNotIn("strict-transport-security", plano)
        self.assertNotIn("content-security-policy-report-only", plano)
        cabeceras = {h["key"]: h["value"] for h in hosting["headers"][0]["headers"]}
        csp = cabeceras["Content-Security-Policy"]
        for trozo in (
            "default-src 'self'",
            "script-src 'self' 'wasm-unsafe-eval' 'sha256-",
            "style-src 'self'",
            "font-src 'self'",
            "media-src 'self' blob: mediastream:",
            "worker-src 'self' blob:",
            "form-action 'self'",
            "connect-src 'self' https://www.googletagmanager.com",
            "frame-ancestors 'none'",
            "object-src 'none'",
        ):
            self.assertIn(trozo, csp)
        self.assertEqual(cabeceras["X-Content-Type-Options"], "nosniff")
        self.assertEqual(cabeceras["Referrer-Policy"], "strict-origin-when-cross-origin")
        self.assertEqual(cabeceras["X-Frame-Options"], "DENY")
        self.assertIn("camera=(self)", cabeceras["Permissions-Policy"])
        self.assertIn("microphone=()", cabeceras["Permissions-Policy"])
        self.assertNotIn("'unsafe-inline'", csp)
        self.assertNotIn("formspree.io", csp)
        self.assertIn("https://www.google-analytics.com", csp)

    def test_los_recursos_compilados_caben_en_la_politica(self):
        dist = RAIZ / "dist"
        self.assertTrue(dist.is_dir())
        ajenos = []
        for ruta in dist.rglob("*"):
            if not ruta.is_file() or ruta.suffix.lower() not in {".html", ".css", ".js"}:
                continue
            if "vendor" in ruta.parts:
                continue
            texto = ruta.read_text(encoding="utf-8", errors="replace")
            for match in list(ATRIBUTOS.finditer(texto)) + list(CSS.finditer(texto)):
                url = match.group(1) if match.re is ATRIBUTOS else match.group(2)
                host = url.split("/")[2].split(":")[0].lower()
                if host not in HOSTS:
                    ajenos.append("%s %s" % (ruta.relative_to(RAIZ), host))
        self.assertEqual(ajenos, [])
        ejecutables = []
        for ruta in dist.rglob("*.html"):
            texto = ruta.read_text(encoding="utf-8", errors="replace")
            for etiqueta in re.findall(r"<script\b([^>]*)>", texto, re.I):
                if re.search(r"\bsrc\s*=", etiqueta, re.I):
                    continue
                tipo = ""
                hallado = re.search(r"""type\s*=\s*['"]([^'"]+)['"]""", etiqueta, re.I)
                if hallado:
                    tipo = hallado.group(1).lower()
                if tipo not in {"importmap", "application/json", "application/ld+json"}:
                    ejecutables.append(str(ruta.relative_to(RAIZ)))
        self.assertEqual(ejecutables, [])


if __name__ == "__main__":
    unittest.main()
