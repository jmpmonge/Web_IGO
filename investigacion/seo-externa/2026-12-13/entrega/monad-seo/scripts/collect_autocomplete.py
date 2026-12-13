
SEEDS = {
 "brand": {
  "es": ["monad","wear monad","monad gafas","monad gafas inteligentes","monad wearable","monad vision","monad wellness"],
  "en": ["monad","wear monad","monad glasses","monad smart glasses","monad wearable","monad technology","monad vision","monad wellness"],
  "fr": ["monad","wear monad","monad lunettes","monad lunettes connectées","monad wearable","monad vision","monad wellness"],
 },
 "vision_casual": {
  "es": ["gafas inteligentes","gafas inteligentes de uso diario","gafas inteligentes graduadas","gafas inteligentes de diseño clásico","gafas de sol inteligentes","gafas tecnológicas"],
  "en": ["smart glasses","everyday smart glasses","prescription smart glasses","smart sunglasses","wearable smart glasses"],
  "fr": ["lunettes connectées","lunettes intelligentes","lunettes connectées au quotidien","lunettes connectées correctrices","lunettes de soleil connectées"],
 },
 "vision_sport": {
  "es": ["gafas inteligentes deportivas","gafas deportivas inteligentes","gafas inteligentes para ciclismo","gafas con cámara para ciclismo","gafas deportivas con cámara"],
  "en": ["smart sports glasses","smart cycling glasses","cycling camera glasses","sports camera glasses","smart sunglasses for sports"],
  "fr": ["lunettes de sport connectées","lunettes connectées de sport","lunettes connectées pour le vélo","lunettes caméra vélo","lunettes de sport avec caméra"],
 },
 "camera_audio": {
  "es": ["gafas con cámara","gafas con cámara integrada","gafas para grabar vídeo","gafas bluetooth","gafas con altavoces","gafas inteligentes con audio","gafas con inteligencia artificial"],
  "en": ["camera glasses","glasses with built-in camera","video recording glasses","bluetooth glasses","glasses with speakers","smart audio glasses","ai smart glasses"],
  "fr": ["lunettes avec caméra","lunettes avec caméra intégrée","lunettes pour filmer","lunettes bluetooth","lunettes avec haut-parleurs","lunettes audio connectées","lunettes intelligentes ia"],
 },
 "ring": {
  "es": ["anillo inteligente","smart ring","anillo inteligente sin suscripción","anillo inteligente de titanio","anillo inteligente para dormir","anillo inteligente para bienestar"],
  "en": ["smart ring","smart ring without subscription","titanium smart ring","sleep tracking ring","wellness smart ring"],
  "fr": ["bague connectée","bague intelligente","bague connectée sans abonnement","bague connectée en titane","bague connectée pour le sommeil"],
 },
 "band": {
  "es": ["pulsera inteligente","pulsera de actividad","pulsera inteligente sin pantalla","pulsera inteligente sin suscripción","pulsera para monitorizar el sueño","pulsera para medir el estrés"],
  "en": ["smart band","fitness tracker","screenless fitness tracker","fitness tracker without subscription","sleep tracking wristband","wellness tracker","stress tracking wristband"],
  "fr": ["bracelet connecté","bracelet d'activité","bracelet connecté sans écran","bracelet connecté sans abonnement","bracelet de suivi du sommeil","bracelet connecté pour le stress"],
 },
}
MARKETS = {"ES":"es","US":"en","GB":"en","FR":"fr"}

import json, time, urllib.parse, urllib.request, random, sys, datetime
G = {"ES":("es","es"),"US":("en","us"),"GB":("en-GB","gb"),"FR":("fr","fr")}
BM = {"ES":"es-ES","US":"en-US","GB":"en-GB","FR":"fr-FR"}
DDG = {"ES":"es-es","US":"us-en","GB":"uk-en","FR":"fr-fr"}
MODS = {
 "es": [("{s}",""),("{s} ","trailing_space"),("mejor {s}","prefix_mejor"),("{s} vs","suffix_vs"),("qué {s}","prefix_que"),("{s} para","suffix_para")],
 "en": [("{s}",""),("{s} ","trailing_space"),("best {s}","prefix_best"),("{s} vs","suffix_vs"),("are {s}","prefix_are"),("{s} for","suffix_for")],
 "fr": [("{s}",""),("{s} ","trailing_space"),("meilleure {s}","prefix_meilleur"),("{s} vs","suffix_vs"),("quelle {s}","prefix_quelle"),("{s} pour","suffix_pour")],
}
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
def get(url):
    for a in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent":UA})
            with urllib.request.urlopen(req, timeout=8) as r:
                return r.status, r.read().decode("utf-8","replace")
        except urllib.error.HTTPError as e:
            if e.code in (429,503): time.sleep(5*(a+1)); continue
            return e.code, ""
        except Exception as e:
            time.sleep(2); last=str(e)
    return -1, ""

from concurrent.futures import ThreadPoolExecutor
now = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
jobs=[]
for area, langs in SEEDS.items():
  for market, lang in MARKETS.items():
    for seed in langs[lang]:
      mods = MODS[lang] if area!="brand" else [("{s}",""),("{s} ","trailing_space")]
      for tpl, modname in mods:
        q = tpl.format(s=seed); hl, gl = G[market]
        jobs.append(("google",area,market,lang,seed,q,modname,"https://suggestqueries.google.com/complete/search?client=firefox&hl=%s&gl=%s&q=%s" % (hl, gl, urllib.parse.quote(q))))
        if modname in ("","trailing_space","suffix_vs"):
          jobs.append(("bing",area,market,lang,seed,q,modname,"https://api.bing.com/qsonhs.aspx?type=cb&mkt=%s&q=%s" % (BM[market], urllib.parse.quote(q))))
def run(jb):
    eng,area,market,lang,seed,q,modname,u=jb
    st,body=get(u); sug=[]
    try:
        if eng=="google": sug=json.loads(body)[1] if st==200 else []
        else:
            d=json.loads(body)
            for grp in d.get("AS",{}).get("Results",[]):
                for s_ in grp.get("Suggests",[]): sug.append(s_["Txt"])
    except Exception: pass
    time.sleep(0.3)
    return dict(engine=eng,endpoint="suggestqueries.google.com client=firefox" if eng=="google" else "api.bing.com/qsonhs.aspx",area=area,market=market,lang=lang,seed=seed,query=q,modifier=modname,url=u,status=st,suggestions=sug,consulted=now)
print("jobs",len(jobs),flush=True)
with ThreadPoolExecutor(6) as ex: out=list(ex.map(run,jobs))
json.dump(out, open("raw/autocomplete_raw.json","w"), ensure_ascii=False, indent=1)
print("DONE", len(out), "ok", sum(1 for o in out if o["status"]==200))
