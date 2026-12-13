
import json, csv, re, glob, os, datetime, statistics
from urllib.parse import urlparse
B="/workspace/monad-seo"; TODAY="2026-12-13"
cands=json.load(open(B+"/input/candidatas.json",encoding="utf-8"))
cands=cands if isinstance(cands,list) else list(cands.values())[0]
LANGMK={"es":["ES"],"en":["US","GB"],"fr":["FR"]}
MKLANG={"ES":"es","US":"en","GB":"en","FR":"fr"}
def nc(s): return re.sub(r'[,"\n\r]',';',str(s)) if s is not None else ""
rows=[]; ev={"generated":TODAY,"timezone":"Europe/Madrid","project":"MONAD","note":"Observaciones externas reales. Sin volúmenes absolutos: ninguna fuente de volumen absoluto estuvo disponible sin login (Bing Keyword Research y Google Keyword Planner pendientes).","sources":{},"trends":[],"trendsDiscovered":[],"serp":[],"discoveredCandidatesAutocomplete":None,"brandAmbiguity":None,"pendingSources":[],"limitations":[]}
# ---------- Google Trends ----------
MON=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"]
def describe(vals,times):
    full=[v for v in vals]
    if not full or max(full)==0: return "sin interés medible en Google Trends relativo al lote (serie 0)",None
    last=full[-52:]; prev=full[-104:-52]
    a=statistics.mean(last); b=statistics.mean(prev) if prev else 0
    nz=sum(1 for v in full if v>0)/len(full)
    if b==0 and a>0: d="interés emergente (0 el año previo)"
    elif b==0: d="sin interés reciente"
    else:
        ch=(a-b)/b*100
        d=("al alza" if ch>15 else "a la baja" if ch<-15 else "estable")+" (%+d%% media 52 sem. vs 52 previas)"%round(ch)
    mi=full.index(max(full)); peak=times[mi]
    bym={}
    for v,t in zip(full,times):
        m=datetime.datetime.fromtimestamp(int(t)).month; bym.setdefault(m,[]).append(v)
    mm=max(bym,key=lambda k:statistics.mean(bym[k]))
    s=d+"; pico relativo en semana %s; mes medio más alto %s"%(datetime.datetime.fromtimestamp(int(peak)).strftime("%Y-%m-%d"),MON[mm-1])
    if nz<0.5: s+="; serie dispersa (%d%% semanas con valor>0)"%round(nz*100)
    return s,dict(mean52=round(a,2),meanPrev52=round(b,2),nonZeroShare=round(nz,3),peakWeek=datetime.datetime.fromtimestamp(int(peak)).strftime("%Y-%m-%d"),peakMonthAvg=MON[mm-1])
tcount={}
for f in sorted(glob.glob(B+"/raw/google-trends/*/trends_raw.json")):
    for rec in json.load(open(f)):
        m=rec["market"]; lang=MKLANG[m]
        ts=rec.get("timeseries")
        for i,term in enumerate(rec["terms"]):
            if not ts:
                ev["trends"].append(dict(term=term,lang=lang,market=m,engine="Google",source="Google Trends",status="sin serie temporal (respuesta vacía o error)",exploreStatus=rec["explore_status"],timeseriesStatus=rec.get("timeseries_status"),consulted=TODAY,sourceUrl=rec["explore_url"]))
                continue
            vals=[p["values"][i] for p in ts]; times=[p["ts"] for p in ts]
            desc,stats=describe(vals,times)
            rows.append(dict(term=term,lang=lang,market=m,volume=None,difficulty=None,adsCompetition=None,intent="",trend=nc(desc),source="Google Trends",consulted=TODAY))
            tcount[(m,"Google Trends")]=tcount.get((m,"Google Trends"),0)+1
            ev["trends"].append(dict(term=term,lang=lang,market=m,engine="Google",source="Google Trends",sourceUrl=rec.get("timeseries_url",rec["explore_url"]),uiUrl="https://trends.google.com/trends/explore?date=today%205-y&geo="+m+"&q="+",".join(rec["terms"]),period="today 5-y (~2021-12 a 2026-12; resolución semanal)",consulted=TODAY,measurementType="índice relativo 0-100 de interés de búsqueda; relativo al máximo del lote comparado en el mismo mercado; NO es volumen",comparisonBatch=rec["terms"],trendText=desc,stats=stats,maxInBatchSeries=max(vals),raw=[dict(week=p["time"],v=p["values"][i],partial=p.get("partial",False)) for p in ts]))
        for kw,rel in (rec.get("related") or {}).items():
            for kind in ("top","rising"):
                for q,val in rel.get(kind,[]) or []:
                    ev["trendsDiscovered"].append(dict(parentTerm=kw,term=q,market=m,lang=lang,kind=kind,value=val,source="Google Trends consultas relacionadas",sourceUrl=rel.get("url"),consulted=TODAY,measurementType="top: índice relativo 0-100 dentro de las consultas relacionadas; rising: % de crecimiento o 'Breakout' según Google; NO es volumen"))
                    tr=("descubierta; consulta relacionada top de '%s' índice %s"%(kw,val)) if kind=="top" else ("descubierta; consulta en aumento de '%s' %s"%(kw,val))
                    rows.append(dict(term=nc(q),lang=lang,market=m,volume=None,difficulty=None,adsCompetition=None,intent="",trend=nc(tr),source="Google Trends related",consulted=TODAY))
                    tcount[(m,"Google Trends related")]=tcount.get((m,"Google Trends related"),0)+1
# dedupe on importer key
seen=set(); ded=[]
for r in rows:
    k=(r["term"],r["lang"],r["market"],r["source"],r["consulted"])
    if k in seen: continue
    seen.add(k); ded.append(r)
rows=ded
# ---------- SERP (WebSearch tool) ----------
serp=json.load(open(B+"/raw/websearch-serp/serp_raw.json"))
SHOP=re.compile(r"(amazon\.|mediamarkt|elcorteingles|fnac|ebay|aliexpress|etsy|walmart|bestbuy|target\.com|darty|boulanger|pccomponentes|decathlon|/products?/|/dp/|/shop|/tienda|/collections/|/p/|/buy)",re.I)
COMM=re.compile(r"(best|mejor|meilleur|top ?\d|review|reseña|análisis|analisis|test |comparativ|comparatif|\bvs\b|versus|ranking|guía de compra|guide d'achat|buying guide|opiniones|avis)",re.I)
INFO=re.compile(r"(wikipedia|what is|qué es|que es|qu'est|how |cómo|comment |guide|guía|docs\.|learn|definition|explained|tutorial|funcionan|fonctionne)",re.I)
def cls(l):
    t=l["title"]+" "+l["url"]
    if "wikipedia.org" in l["url"] or re.search(r"docs\.|/docs/|/learn",l["url"]): return "informational"
    if SHOP.search(l["url"]): return "transactional"
    if COMM.search(t): return "commercial"
    if INFO.search(t): return "informational"
    return "other"
for s in serp:
    top=s["links"][:5]
    c=[cls(l) for l in top]
    cnt={k:c.count(k) for k in set(c)}
    intent=""
    best=max(cnt,key=cnt.get) if cnt else None
    if best and best!="other" and cnt[best]>=3: intent=best
    # navigational: >=3 of top5 from same registrable domain family
    doms=[urlparse(l["url"]).hostname or "" for l in top]
    base=[".".join(d.split(".")[-2:]) for d in doms]
    if base:
        mc=max(set(base),key=base.count)
        if base.count(mc)>=3 and not intent: intent="navigational"
    mk=""  # mercado no controlable con la herramienta
    rows.append(dict(term=nc(s["term"]),lang=s["lang"],market=mk,volume=None,difficulty=None,adsCompetition=None,intent=intent,trend="",source="WebSearch SERP cloud",consulted=TODAY))
    tcount[("sin mercado ("+s["lang"]+")","WebSearch SERP cloud")]=tcount.get(("sin mercado ("+s["lang"]+")","WebSearch SERP cloud"),0)+1
    ev["serp"].append(dict(term=s["term"],lang=s["lang"],area=s["area"],market=None,engine="motor no identificado (herramienta WebSearch del agente; IP cloud)",source="WebSearch SERP cloud",consulted=TODAY,measurementType="observación puntual de resultados orgánicos desde IP de nube; NO son posiciones universales ni de un mercado concreto",intent=intent or None,intentMethod="composición del top-5 observado: >=3 resultados de la misma clase (transaccional=tienda/ficha; comercial=best/mejores/review/vs; informacional=wiki/guía/qué es) o >=3 del mismo dominio (navegacional); si no hay mayoría se deja vacío",top5Classes=c,results=[dict(rank=l["rank"],title=l["title"],url=l["url"]) for l in s["links"][:10]]))
# ---------- autocomplete (discovered candidates, not importable) ----------
ac=json.load(open(B+"/raw/preliminary-seed-run/autocomplete_raw.json"))
disc={}
for a in ac:
    for sg in a["suggestions"]:
        k=(a["engine"],a["market"],sg.lower())
        disc.setdefault(k,a["query"])
ev["discoveredCandidatesAutocomplete"]=dict(note="Sugerencias reales de autocompletado (Google suggestqueries client=firefox con hl/gl por mercado; Bing api.bing.com/qsonhs.aspx con mkt por mercado), obtenidas el %s a partir de semillas propias previas a recibir las 144 candidatas de Cursor. Son CANDIDATAS descubiertas, no observaciones métricas: sin volumen ni orden fiable de popularidad. Fuera del archivo importable."%TODAY,requests=len(ac),uniqueSuggestions=len(disc),rawFile="raw/preliminary-seed-run/autocomplete_raw.json",byEngineMarket={"%s/%s"%(e,m):sum(1 for (e2,m2,_) in disc if e2==e and m2==m) for e in ("google","bing") for m in ("ES","US","GB","FR")},sample={ "%s/%s"%(e,m):sorted({s for (e2,m2,s) in disc if e2==e and m2==m and ("sin suscrip" in s or "without subscription" in s or "sans abonnement" in s or "sin pantalla" in s or "screenless" in s or "sans écran" in s or "graduad" in s or "prescription" in s or "correct" in s)})[:15] for e in ("google","bing") for m in ("ES","US","GB","FR")})
ev["sources"]={
 "Google Trends":{"status":"funciona","endpoint":"https://trends.google.com/trends/api/explore + /widgetdata/multiline + /widgetdata/relatedsearches (no oficial; con cookie de sesión anónima de trends.google.com)","notes":"429 inicial sin cookie; resuelto obteniendo cookie anónima. Lotes de hasta 5 términos por mercado; valores relativos dentro de cada lote."},
 "Google SERP directa":{"status":"bloqueada","detail":"google.com/search devuelve página que exige JavaScript (enablejs) desde la IP del box; no se capturaron SERP de Google por mercado."},
 "Bing SERP directa":{"status":"bloqueada","detail":"bing.com/search devuelve desafío Cloudflare Turnstile sin resultados (0 b_algo); format=rss devuelve canal vacío."},
 "WebSearch del agente":{"status":"funciona","detail":"motor subyacente no identificado; sin control de mercado/idioma; usado como observación SERP etiquetada 'WebSearch SERP cloud' con market vacío."},
 "Google Autocomplete":{"status":"funciona","detail":"suggestqueries.google.com client=firefox; hl/gl por mercado"},
 "Bing Autocomplete":{"status":"funciona","detail":"api.bing.com/qsonhs.aspx (osjson.aspx devolvió 204 vacío)"},
 "Wikidata/Wikipedia API":{"status":"funciona"},
 "Bing Keyword Research":{"status":"pendiente","detail":"Requiere sesión en Bing Webmaster Tools; lo gestiona el agente principal por navegador. Placeholder: sus volúmenes deberán importarse con source='Bing Keyword Research' y nunca sumarse a datos de Google."},
 "Google Keyword Planner":{"status":"pendiente","detail":"Requiere cuenta de Google Ads (puede crearse sin campaña activa, pero exige alta de cuenta; no intentado por la restricción de 0 € y sin login). Planner muestra rangos de volumen sin gasto activo: los rangos NO deben ir al campo volume del importador."}}
ev["pendingSources"]=["Bing Keyword Research (volúmenes Bing por mercado)","Google Keyword Planner (rangos Google por mercado)","SERP Google/Bing por mercado desde navegador real o API oficial"]
ev["limitations"]=["Los índices de Trends son relativos a cada lote y mercado; no comparables entre lotes ni mercados.","Términos con serie 0 indican volumen insuficiente para Trends en ese mercado; no implican volumen nulo.","SERP observadas desde IP de nube sin mercado controlado; no son rankings universales.","Intención solo asignada cuando la composición del top-5 tenía mayoría clara; resto vacío.","No se ha asignado dificultad SEO: no hay fuente con metodología válida accesible sin login.","Consultas relacionadas de Trends se asignan al idioma del mercado aunque algunas estén en otro idioma (p. ej. 'smart ring' en ES)."]
ev["brandAmbiguity"]={"verdict":"ambigüedad muy alta; análisis SEO, NO jurídico","wikidataSearch":"https://www.wikidata.org/w/api.php?action=wbsearchentities&search=Monad&language=en&limit=20&format=json","wikidataTopMeanings":["Q1579914 monad (programación funcional)","Q12370437 monad (concepto filosófico)","Q1630568 monad (teoría de categorías)","Q6897848 Monad (gnosticismo)","Q3860387 Monad (álbum de Vidoll)"],"wikipediaDisambiguation":"https://en.wikipedia.org/wiki/Monad","homonymsObservedInSerp":["Monad blockchain/criptomoneda MON (monad.xyz; docs.monad.xyz; CoinStats; CoinGecko; 1inch)","Haskell/programación funcional (Wikipedia)","Monad London (moda slow-fashion; Highsnobiety; Pitti Uomo) en 'wear monad'","Rayvo smart glasses en el ecosistema Monad blockchain en 'monad smart glasses'","monad GmbH (registro de marca EU en Trademarkia) y entradas WIPO Madrid Monitor"],"serpEvidence":"ver ev.serp términos de área 'marca'","recommendation":"Usar siempre MONAD + categoría; Organization con description de categoría y sameAs oficiales; dominar 'wear monad' y 'wearmonad'. Revisión jurídica de marca por profesional (clases 9/14)."}
FIELDS=["term","lang","market","volume","difficulty","adsCompetition","intent","trend","source","consulted"]
json.dump(rows,open(B+"/monad-keywords-research.json","w"),ensure_ascii=False,indent=1)
with open(B+"/monad-keywords-research.csv","w",encoding="utf-8",newline="") as f:
    f.write(",".join(FIELDS)+"\n")
    for r in rows: f.write(",".join("" if r[k] is None else nc(r[k]) for k in FIELDS)+"\n")
ev["counts"]={"%s | %s"%k:v for k,v in sorted(tcount.items())}
ev["importableRows"]=len(rows)
json.dump(ev,open(B+"/monad-keywords-evidence.json","w"),ensure_ascii=False,indent=1)
print("rows",len(rows)); print(json.dumps(ev["counts"],ensure_ascii=False))
