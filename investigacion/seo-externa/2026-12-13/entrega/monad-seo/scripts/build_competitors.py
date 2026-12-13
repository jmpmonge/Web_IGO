
import json, re
from urllib.parse import urlparse
B="/workspace/monad-seo"; TODAY="2026-12-13"
raw=json.load(open(B+"/raw/competitors_raw.json")); serp=json.load(open(B+"/raw/websearch-serp/serp_raw.json"))
META={
 "Ray-Ban Meta":dict(domain="ray-ban.com / meta.com",segment="vision",families=["Ray-Ban Meta (Gen 3)","Meta Ray-Ban Display"],positioning="Icono de moda + Meta AI: 'Listen, capture and ask questions with Meta AI'",webfetch=dict(url="https://www.ray-ban.com/usa/ray-ban-meta-ai-glasses",title="Shop the new Ray-Ban Meta Glasses online | Ray-Ban® USA",h1="RAY-BAN META GLASSES",note="curl directo 403; leído con WebFetch"),serpDomains=["ray-ban.com","meta.com"]),
 "Oakley Meta":dict(domain="oakley.com / meta.com",segment="vision-sport",families=["Oakley Meta HSTN","Oakley Meta (deporte)"],positioning="Rendimiento deportivo + Meta AI; vendido también en Meta Store",webfetch=dict(url="https://www.meta.com/ai-glasses/",title="AI Glasses and Smart Glasses: Ray-Ban, Oakley | Meta Store",h1="AI glasses for effortless connection",note="oakley.com/en-us/meta 404 y 403 con curl; Meta Store leído con WebFetch ('Starting at $224 $299')"),serpDomains=["oakley.com"]),
 "Even Realities":dict(domain="evenrealities.com",segment="vision",families=["Even G1","Even G2"],positioning="Gafas de uso diario con pantalla discreta; estética de óptica clásica ('Glasses you'd wear even without tech')",serpDomains=["evenrealities.com"]),
 "Solos":dict(domain="solosglasses.com",segment="vision-audio",families=["AirGo V2"],positioning="Gafas con audio e IA (SolosChat con OpenAI); traducción",serpDomains=["solosglasses.com"]),
 "Xreal":dict(domain="xreal.com",segment="AR (adyacente)",families=["One","X1"],positioning="Gafas AR/pantalla espacial; competidor indirecto",serpDomains=["xreal.com"]),
 "Rokid":dict(domain="global.rokid.com",segment="vision-AI/AR",families=["Rokid AI Glasses","Rokid AR"],positioning="IA conversacional, traducción, subtítulos",serpDomains=["rokid.com"]),
 "Brilliant Labs":dict(domain="brilliant.xyz",segment="vision-AI open source",families=["Halo","Frame"],positioning="Ecosistema abierto para desarrolladores",serpDomains=["brilliant.xyz"]),
 "Amazon Echo Frames":dict(domain="amazon.com",segment="vision-audio",families=["Echo Frames"],positioning="Audio + Alexa; ficha en marketplace (sin metadatos útiles vía curl)",serpDomains=["amazon.com"]),
 "Bose Frames":dict(domain="bose.com",segment="vision-audio",families=["Bose Frames (URL /c/frames 404 el %s)"%TODAY],positioning="Audio; URL de categoría consultada devolvió 404 (posible discontinuación: requiere confirmación)",serpDomains=["bose.com"]),
 "Lucyd":dict(domain="lucyd.co",segment="vision-audio graduadas",families=["Lucyd","Reebok","Nautica","Eddie Bauer","VIVE Eagle"],positioning="Audio abierto + IA + lentes graduadas; licencias de marcas",serpDomains=["lucyd.co"]),
 "Oura":dict(domain="ouraring.com",segment="wellness-ring",families=["Oura Ring 4"],positioning="Salud/longevidad ('Health is a gift'); membresía",note="<title> extraído = 'Klarna' (artefacto de un <title> SVG/componente previo; title real no fiable vía curl)",serpDomains=["ouraring.com"]),
 "Ultrahuman":dict(domain="ultrahuman.com",segment="wellness-ring",families=["Ring AIR","M1"],positioning="'world's most comfortable sleep tracker'; sin suscripción como argumento",serpDomains=["ultrahuman.com"]),
 "RingConn":dict(domain="ringconn.com",segment="wellness-ring",families=["Gen 3","Gen 2","Gen 2 Air"],positioning="'The One Ring'; batería y sin suscripción",serpDomains=["ringconn.com"]),
 "WHOOP":dict(domain="whoop.com",segment="wellness-band (sin pantalla)",families=["WHOOP 5.0","MG"],positioning="'Unlock Human Performance & Healthspan'; membresía anual ('Available at $199/yr')",webfetch=dict(url="https://www.whoop.com/us/en/",title="WHOOP | Unlock Human Performance & Healthspan",note="curl 403; leído con WebFetch"),serpDomains=["whoop.com"]),
 "Samsung Galaxy Ring":dict(domain="samsung.com",segment="wellness-ring",families=["Galaxy Ring"],positioning="Anillo de salud con Galaxy AI; titanio",serpDomains=["samsung.com"]),
 "Circular":dict(domain="circular.xyz",segment="wellness-ring",families=["Circular Ring 2"],positioning="ECG bajo demanda; 'No forced subscription'",serpDomains=["circular.xyz","circular-ring.com"]),
 "Amazfit Helio":dict(domain="amazfit.com",segment="wellness ring+band",families=["Helio Ring","Helio Strap"],positioning="'Recovery Tracker with No Subscription' (title de la ficha Strap)",serpDomains=["amazfit.com"]),
 "Polar Loop":dict(domain="polar.com",segment="wellness-band (sin pantalla)",families=["Polar Loop"],positioning="'Screen-Free Wearable Health Band' sin suscripción; ES: 'Wearable de actividad y bienestar sin pantalla'",serpDomains=["polar.com"]),
}
out={"generated":TODAY,"method":"HTML oficial vía curl (title, meta description, H1, H2, JSON-LD @type, hreflang, robots.txt, sitemaps, llms.txt) + WebFetch cuando curl fue bloqueado + presencia en SERP observadas con la herramienta WebSearch desde IP cloud (no rankings universales; sin mercado controlado). No se estiman tráfico, backlinks, DA ni posiciones.","competitors":{}}
for name,m in META.items():
    r=raw.get(name,{})
    pres=[]
    for s in serp:
        for l in s["links"][:10]:
            h=(urlparse(l["url"]).hostname or "")
            if any(h.endswith(d) for d in m["serpDomains"]):
                pres.append(dict(term=s["term"],lang=s["lang"],observedRank=l["rank"],url=l["url"])); break
    out["competitors"][name]=dict(domain=m["domain"],segment=m["segment"],families=m["families"],positioning=m["positioning"],
      pages=[{k:p.get(k) for k in ("url","finalUrl","status","title","metaDescription","h1","h2","jsonLdTypes","canonical","hreflang","metaRobots")} for p in r.get("pages",[])],
      webFetchObservation=m.get("webfetch"),note=m.get("note"),site=r.get("site"),
      urlArchitecture=sorted({urlparse(p["url"]).path for p in r.get("pages",[])}),
      observedSerpPresence=dict(label="Apariciones en top-10 de SERP WebSearch (IP cloud; motor no identificado)",count=len(pres),terms=pres[:25]),
      aiSearchPresence="no comprobado (sin acceso verificable a respuestas de ChatGPT/Perplexity/Gemini/AI Overviews desde este entorno); se registran solo las señales de robots.txt/llms.txt",
      consulted=TODAY)
out["opportunitiesForMonad"]=[
 "Arquetipo 'gafas que llevarías aunque no fueran tecnológicas' (Even Realities): MONAD Vision Casual puede competir por diseño editorial + uso diario sin depender de prestaciones aún no confirmadas.",
 "El argumento 'sin suscripción' es explícito en titles/H1 de Polar Loop, Amazfit Helio y Circular, y aparece como sugerencia real de autocompletado (smart ring without subscription; ver evidencia). Si MONAD Wellness confirma ausencia de suscripción, es el diferenciador SEO más claro frente a Oura y WHOOP (membresía).",
 "'Sin pantalla / screen-free' lo ocupa Polar Loop en ES/EN; WHOOP lo implica sin decirlo. MONAD Band puede disputar 'pulsera inteligente sin pantalla' con contenido editorial (requiere confirmación del producto).",
 "Datos estructurados: solo Ultrahuman, Samsung ES, Amazfit y Polar exponen Product/Offer; Even Realities y Lucyd usan FAQPage. MONAD debe preparar Organization + Product (sin Offer hasta tener precio real) + BreadcrumbList.",
 "Multilingüe: Oura, Xreal, Rokid, Ultrahuman y Polar implementan hreflang amplio; MONAD debe garantizar hreflang es/en/fr + x-default coherente.",
 "Las SERP de 'gafas inteligentes', 'lunettes connectées', 'anillo inteligente' están dominadas por medios/comparativas (intención comercial-investigación): hay espacio para guías propias neutrales (tallas, lentes, cuidado) más que para fichas.",
]
json.dump(out,open(B+"/monad-competitors-research.json","w"),ensure_ascii=False,indent=1)
print({k:v["observedSerpPresence"]["count"] for k,v in out["competitors"].items()})
