# MONAD — Buscadores con IA, Google Merchant Center y estrategia de autoridad externa

Generado: 2026-12-13 (Europe/Madrid). Fase: prelanzamiento. Indexación, analítica y publicidad desactivadas. Presupuesto: 0 €.
No se ha modificado robots.txt, ni se ha contactado con terceros, ni se ha publicado nada.

---

## 1. Visibilidad en buscadores con IA (auditoría y recomendaciones)

### 1.1 Lo que dicen las fuentes oficiales (consultadas el 2026-12-13)

| Sistema | Rastreador / control | Qué dice la documentación oficial | Fuente |
|---|---|---|---|
| Google Search: AI Overviews / AI Mode | Googlebot (indexación normal) | Las funciones generativas usan los mismos sistemas de ranking. No hacen falta archivos especiales: «LLMS.txt files and other "special" markup: You don't need to create new machine readable files… as Google Search itself doesn't use them». Tampoco hace falta un schema especial: «Structured data isn't required for generative AI search… However, it's a good idea to continue using it». | https://developers.google.com/search/docs/appearance/ai-features |
| Gemini / Vertex AI (entrenamiento y grounding) | Token de robots.txt «Google-Extended» | No tiene user-agent HTTP propio; es un token de control en robots.txt. No afecta a la inclusión en Google Search. | https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers |
| Bing y Copilot | Bingbot | «Bing and Copilot search experiences rely on the same core crawling, indexing, and ranking foundation as traditional search.» | https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a |
| ChatGPT Search | OAI-SearchBot (búsqueda) frente a GPTBot (entrenamiento) | «OAI-SearchBot is used to surface websites in search results in ChatGPT's search features»; «Disallowing GPTBot indicates a site's content should not be used in training». Los cambios en robots.txt tardan unas 24 h en aplicarse. | https://platform.openai.com/docs/bots |
| Perplexity | PerplexityBot (índice) y Perplexity-User (acciones del usuario) | Perplexity-User «is not used for web crawling or to collect content for training». | https://docs.perplexity.ai/guides/bots |
| llms.txt | — | Es una **propuesta** comunitaria (llmstxt.org, Jeremy Howard). **No es un estándar oficial** y Google Search lo ignora. Debe tratarse como experimental. | https://llmstxt.org/ |

### 1.2 Estado observado de la entidad MONAD (SEO, no jurídico)
- **Wikidata** (API wbsearchentities, «Monad»): no hay ninguna entidad MONAD de wearables. Los resultados son el álbum de Vidoll, el concepto filosófico, la mónada en programación funcional y en teoría de categorías, el término de la gnosis, etc.
- **Página de desambiguación de Wikipedia «Monad»**: gnosis, biología, teoría de categorías, programación funcional, música, filosofía, Monad University, Monad shell, Monadology.
- **SERP observadas** con la herramienta WebSearch (IP de nube, motor no identificado, **no son rankings universales**):
  - «monad»: Wikipedia (programación funcional), CoinStats, 1inch y Codemia, es decir, programación y cripto.
  - «monad smart glasses»: publicaciones en X y blog.monad.xyz sobre **Rayvo, unas gafas Web3 del ecosistema Monad blockchain**. Hay colisión directa en la categoría.
  - «wear monad»: Highsnobiety y Pitti Uomo sobre **Monad London**, una marca de moda slow-fashion.
  - «monad wearable»: apps de Wear OS para la cripto MON y un proyecto de GitHub en Monad.
  - «MONAD trademark EUIPO»: aparecen registros «MONAD» (por ejemplo, monad GmbH en Trademarkia y entradas de WIPO Madrid Monitor). **Esto no es asesoramiento jurídico.** La disponibilidad de la marca en la clase 9 o 14 debe revisarla un profesional.
- **Veredicto de ambigüedad: muy alta.** «monad» a secas no es un objetivo SEO viable a corto plazo. La marca debe posicionarse siempre como «MONAD + categoría».

### 1.3 Recomendaciones para Cursor (sin promesas de posicionamiento)
1. **Organization JSON-LD** en la home: name «MONAD», alternateName «Wear MONAD», url https://wearmonad.com, logo, description del tipo «Spanish consumer technology brand designing smart eyewear and wellness wearables», foundingLocation España, founder (si el usuario lo aprueba) y **sameAs solo con perfiles oficiales reales** (LinkedIn de empresa cuando exista, X, Instagram o TikTok oficiales). La description debe incluir siempre términos de categoría para desambiguar frente a Monad blockchain.
2. **Product JSON-LD** por familia (Vision Casual, Vision Sport, Ring, Band): name, brand y description factual. **Sin Offer, price ni availability** hasta que existan datos reales. No hace falta para las funciones de IA, pero ayuda a que el producto pueda optar a resultados enriquecidos.
3. **BreadcrumbList** y **hreflang es/en/fr con x-default** coherentes. Los competidores con más presencia (Oura, Polar, Ultrahuman, Xreal) lo implementan.
4. **Contenido factual**: una página «Sobre MONAD», especificaciones solo cuando estén confirmadas, FAQ real y políticas de envío y devolución. Es lo que citan los sistemas de grounding (Bing/Copilot, Perplexity y ChatGPT Search).
5. **Rastreadores**: cuando se active la indexación, decidir por separado **búsqueda** (Googlebot, Bingbot, OAI-SearchBot, PerplexityBot) y **entrenamiento** (GPTBot, Google-Extended, CCBot). Bloquear OAI-SearchBot impediría aparecer en las respuestas de ChatGPT Search. **No se toca robots.txt ahora**: es una decisión del usuario.
6. **llms.txt**: opcional y experimental. No afecta a Google, según su documentación. Si se crea, debe ser un resumen factual idéntico a la web.
7. **Medición**: GSC no separa el tráfico de AI Overviews. En Bing Webmaster hay informes de Copilot o AI (revisar cuando el sitio esté verificado).

Señales observadas en los competidores (robots.txt y llms.txt, 2026-12-13): Solos, Rokid, Brilliant Labs, Lucyd, Ultrahuman, RingConn, Samsung, Circular y Amazfit sirven /llms.txt. Amazon, Samsung, Circular, Ultrahuman y Polar mencionan agentes de IA en robots.txt. Detalle en monad-competitors-research.json.

---

## 2. Google Merchant Center: requisitos futuros (solo documentación; no se ha creado nada)

Fuentes oficiales consultadas el 2026-12-13:
- Directrices de Merchant Center: https://support.google.com/merchants/answer/6363310
- Especificación de datos de producto: https://support.google.com/merchants/answer/7052112
- Identificadores únicos de producto (GTIN, MPN, brand): https://support.google.com/merchants/answer/160161
- Enlace de imagen [image_link]: https://support.google.com/merchants/answer/6324350

Checklist para el lanzamiento:
| Requisito | Estado MONAD | Nota |
|---|---|---|
| Identidad comercial (nombre de empresa, contacto, dirección) | pendiente | Debe coincidir con la web. Hoy la empresa no está constituida legalmente (según la memoria del usuario, 2026-10). |
| Verificación y reclamación del dominio wearmonad.com | pendiente | Puede reutilizar la verificación de Search Console o GTM con la misma cuenta oficial. |
| Catálogo: id, title, description, link, image_link | pendiente | Sin feeds ficticios. |
| Identificadores: GTIN si existen; si no, brand + MPN | pendiente | MONAD como fabricante deberá obtener GTIN (GS1) o declarar identifier_exists según las reglas. |
| Imágenes | pendiente | Foto real del producto, sin marcas de agua ni texto promocional. |
| Precio y moneda (price) por país | pendiente | Debe coincidir con la página de destino. |
| Disponibilidad (availability) | pendiente | Si hay preventa, availability preorder con availability_date. |
| Envíos (por país ES, US, GB, FR) | pendiente | Configurados en Merchant Center o en el feed. |
| Devoluciones | pendiente | Política visible en la web (la página de Soporte es la base). |
| Políticas comerciales (Shopping policies, productos sanitarios) | pendiente | Wellness: evitar afirmaciones médicas no autorizadas. |
| Listados gratuitos frente a anuncios | — | Los listados orgánicos gratuitos no requieren campaña. **No activar Ads.** |

---

## 3. Estrategia de autoridad externa a coste cero (priorizada)

No se compran enlaces, no se hace spam, no hay altas masivas en directorios y no se ha contactado con nadie.

| Prioridad | Acción | Por qué (evidencia) | Dependencias |
|---|---|---|---|
| 1 | **Consolidar la entidad**: perfiles oficiales coherentes (mismo nombre, descripción y URL), todos enlazando a wearmonad.com y listados en sameAs | La ambigüedad de «monad» es muy alta (Wikidata, Wikipedia, SERP) | Decisión del usuario sobre las redes |
| 2 | **CES 2027 Las Vegas (6–9 de enero de 2027)**, con el pase Standard ya registrado: preparar un press kit (página /prensa con logo, fotos y una ficha factual) y un one-pager | Las ferias generan menciones naturales en medios de wearables | Press kit factual; sin prometer prestaciones |
| 3 | **Contenido experto propio**: guía de tallas de anillo, guía de lentes y graduación en gafas inteligentes, cuidado y limpieza | Son consultas informacionales observadas en SERP y candidatas de Cursor. Las SERP de categoría están dominadas por medios y comparativas | Datos de producto confirmados |
| 4 | **Medios especializados ES/FR/EN** (Xataka, Frandroid, Notebookcheck, Hola/Hogar y Cocina en ES; Frandroid y Ouest-France en FR) que publican comparativas, observados en SERP de «anillo inteligente sin suscripción», «bague connectée sans abonnement» y «lunettes connectées» | Son los dominios que aparecen en las SERP observadas | **Requiere autorización** para contactar; solo cuando haya producto |
| 5 | **Comunidades** (r/SmartGlasses, r/ouraring, r/QuantifiedSelf, Product Hunt en el lanzamiento): participación genuina como fundador, sin spam | Menciones de marca y enlaces naturales | Autorización; lanzamiento |
| 6 | **Directorios legítimos y selectivos** (Crunchbase, LinkedIn Company cuando el usuario lo decida, Google Business Profile solo si hay sede física) | Entidad y consistencia NAP | La empresa debe estar constituida; el usuario no quiere página de LinkedIn todavía |
| 7 | **Relaciones con fabricantes OEM/ODM** y ecosistema: casos o menciones conjuntas | Enlaces contextuales de calidad | Acuerdos reales |
| 8 | **Programa universitario**, aprovechando el MULCIA (Universidad de Sevilla) y la UI1: charla o artículo técnico | Menciones .edu/.es legítimas | Autorización |

KPIs (cuando se active la medición): menciones de marca con la categoría, dominios de referencia nuevos (GSC/Bing), impresiones de consultas «monad + categoría».
