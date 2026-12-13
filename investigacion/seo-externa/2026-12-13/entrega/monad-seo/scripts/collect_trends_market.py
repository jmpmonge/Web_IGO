
import sys; sys.path.insert(0,"scripts")
from seeds import SEEDS, MARKETS
import json, time, urllib.parse, urllib.request, http.cookiejar, random, datetime
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.addheaders=[("User-Agent",UA),("Accept-Language","en-US,en;q=0.9")]
def raw(url):
    for a in range(5):
        try:
            with op.open(url, timeout=30) as r: return r.status, r.read().decode("utf-8","replace")
        except urllib.error.HTTPError as e:
            if e.code==429:
                w=30*(a+1); print("429 backoff",w,flush=True); time.sleep(w)
                try: op.open("https://trends.google.com/trends/?geo=US",timeout=30).read()
                except Exception: pass
                continue
            return e.code, ""
        except Exception as e:
            print("err",e,flush=True); time.sleep(5)
    return 429, ""
def j(body):
    return json.loads(body[body.index("{"):]) if "{" in body else None
op.open("https://trends.google.com/trends/?geo=US",timeout=30).read()
TIME="today 5-y"
log=[]
def explore(terms, geo, hl):
    req={"comparisonItem":[{"keyword":t,"geo":geo,"time":TIME} for t in terms],"category":0,"property":""}
    u="https://trends.google.com/trends/api/explore?hl=%s&tz=-60&req=%s"%(hl,urllib.parse.quote(json.dumps(req)))
    st,b=raw(u); return st,(j(b) if st==200 else None),u
def widget(w, kind, hl):
    base={"TIMESERIES":"multiline","RELATED_QUERIES":"relatedsearches"}[kind]
    u="https://trends.google.com/trends/api/widgetdata/%s?hl=%s&tz=-60&req=%s&token=%s"%(base,hl,urllib.parse.quote(json.dumps(w["request"])),w["token"])
    st,b=raw(u); return st,(j(b) if st==200 else None),u
HL={"ES":"es","US":"en-US","GB":"en-GB","FR":"fr"}
batches=[]
ANCHOR={"es":["gafas inteligentes","anillo inteligente","pulsera inteligente","pulsera de actividad","gafas con cámara"],
 "en":["smart glasses","smart ring","fitness tracker","smart band","camera glasses"],
 "fr":["lunettes connectées","bague connectée","bracelet connecté","montre connectée","lunettes avec caméra"]}
ONLY=sys.argv[1]
for m,l in MARKETS.items():
    if m!=ONLY: continue
    batches.append((m,"cross_category",ANCHOR[l]))
    batches.append((m,"brand",["monad"]+[x for x in SEEDS["brand"][l] if x in ("wear monad","monad glasses","monad lunettes","monad gafas","monad vision","monad wellness")][:4]))
    for area,langs in SEEDS.items():
        if area=="brand": continue
        t=langs[l]
        for i in range(0,len(t),5): batches.append((m,area,t[i:i+5]))
now=datetime.datetime.now().astimezone().isoformat(timespec="seconds")
res=[]
for (m,area,terms) in batches:
    hl=HL[m]
    st,ex,eu=explore(terms,m,hl)
    rec=dict(market=m,area=area,terms=terms,time=TIME,geo=m,explore_status=st,explore_url=eu,consulted=now,timeseries=None,related={})
    if ex:
        for w in ex["widgets"]:
            if w["id"]=="TIMESERIES":
                s2,d,u=widget(w,"TIMESERIES",hl); rec["timeseries_url"]=u; rec["timeseries_status"]=s2
                if d: rec["timeseries"]=[dict(time=p["formattedTime"],ts=p["time"],values=p["value"],partial=p.get("isPartial",False)) for p in d["default"]["timelineData"]]
                time.sleep(4+random.random()*3)
            elif w["id"].startswith("RELATED_QUERIES"):
                kw=w["request"]["restriction"]["complexKeywordsRestriction"]["keyword"][0]["value"]
                if area in ("cross_category","brand"):
                    s2,d,u=widget(w,"RELATED_QUERIES",hl)
                    if d:
                        rl=d["default"]["rankedList"]
                        rec["related"][kw]=dict(url=u,top=[(q["query"],q["value"]) for q in rl[0]["rankedKeyword"]] if rl else [],rising=[(q["query"],q.get("formattedValue")) for q in rl[1]["rankedKeyword"]] if len(rl)>1 else [])
                    else: rec["related"][kw]=dict(url=u,status=s2)
                    time.sleep(4+random.random()*3)
    res.append(rec); print(m,area,terms[0],st,"ts" if rec["timeseries"] else "no-ts",flush=True)
    json.dump(res,open("raw/trends_raw_%s.json"%ONLY,"w"),ensure_ascii=False,indent=1)
    time.sleep(4+random.random()*3)
print("DONE",len(res))
