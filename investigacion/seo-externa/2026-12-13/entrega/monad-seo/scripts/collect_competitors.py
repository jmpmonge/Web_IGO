
import json, re, urllib.request, urllib.parse, html, datetime
from concurrent.futures import ThreadPoolExecutor
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
C={
 "Ray-Ban Meta":["https://www.ray-ban.com/usa/ray-ban-meta-ai-glasses","https://www.ray-ban.com/spain/gafas-ray-ban-meta","https://www.meta.com/ai-glasses/"],
 "Oakley Meta":["https://www.oakley.com/en-us/meta","https://www.meta.com/ai-glasses/oakley-meta-hstn/"],
 "Even Realities":["https://www.evenrealities.com/","https://www.evenrealities.com/g1"],
 "Solos":["https://solosglasses.com/"],
 "Xreal":["https://www.xreal.com/"],
 "Rokid":["https://global.rokid.com/"],
 "Brilliant Labs":["https://brilliant.xyz/"],
 "Amazon Echo Frames":["https://www.amazon.com/echo-frames/dp/B0BPTDS3S9"],
 "Bose Frames":["https://www.bose.com/c/frames"],
 "Lucyd":["https://lucyd.co/"],
 "Oura":["https://ouraring.com/","https://ouraring.com/es","https://ouraring.com/fr"],
 "Ultrahuman":["https://www.ultrahuman.com/ring/"],
 "RingConn":["https://ringconn.com/"],
 "WHOOP":["https://www.whoop.com/us/en/","https://www.whoop.com/es/es/"],
 "Samsung Galaxy Ring":["https://www.samsung.com/us/rings/galaxy-ring/","https://www.samsung.com/es/rings/galaxy-ring/"],
 "Circular":["https://www.circular.xyz/"],
 "Amazfit Helio":["https://us.amazfit.com/products/helio-ring","https://us.amazfit.com/products/helio-strap"],
 "Polar Loop":["https://www.polar.com/en/loop","https://www.polar.com/es/loop"],
}
def get(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":UA,"Accept-Language":"en-US,en;q=0.8,es;q=0.6"}),timeout=20)
        return r.status, r.geturl(), r.read(3_000_000).decode("utf-8","replace")
    except urllib.error.HTTPError as e: return e.code,u,""
    except Exception as e: return -1,u,str(e)[:100]
def clean(s): return re.sub(r"\s+"," ",html.unescape(re.sub(r"<[^>]+>"," ",s))).strip()
def types(obj,acc):
    if isinstance(obj,dict):
        t=obj.get("@type")
        if t: acc.update(t if isinstance(t,list) else [t])
        for v in obj.values(): types(v,acc)
    elif isinstance(obj,list):
        for v in obj: types(v,acc)
def parse(u):
    st,final,b=get(u)
    d=dict(url=u,finalUrl=final,status=st,bytes=len(b))
    if st==200 and b:
        m=re.search(r"<title[^>]*>(.*?)</title>",b,re.S|re.I); d["title"]=clean(m.group(1)) if m else None
        m=re.search(r'<meta[^>]+name=["\']description["\'][^>]*content=["\']([^"\']*)',b,re.I) or re.search(r'<meta[^>]+content=["\']([^"\']*)["\'][^>]*name=["\']description',b,re.I)
        d["metaDescription"]=html.unescape(m.group(1)).strip() if m else None
        d["h1"]=[clean(x) for x in re.findall(r"<h1[^>]*>(.*?)</h1>",b,re.S|re.I)][:3]
        d["h2"]=[c for c in (clean(x) for x in re.findall(r"<h2[^>]*>(.*?)</h2>",b,re.S|re.I)) if c][:15]
        acc=set()
        for blk in re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)<\/script>',b,re.S|re.I):
            try: types(json.loads(blk.strip()),acc)
            except Exception: acc.add("UNPARSEABLE_JSONLD")
        d["jsonLdTypes"]=sorted(acc)
        m=re.search(r'<link[^>]+rel=["\']canonical["\'][^>]*href=["\']([^"\']+)',b,re.I); d["canonical"]=m.group(1) if m else None
        d["hreflang"]=sorted(set(re.findall(r'hreflang=["\']([^"\']+)',b,re.I)))[:20]
        m=re.search(r'<meta[^>]+name=["\']robots["\'][^>]*content=["\']([^"\']*)',b,re.I); d["metaRobots"]=m.group(1) if m else None
        d["faqSignals"]= len(re.findall(r"FAQ|Frequently asked|Preguntas frecuentes|Questions fréquentes",b,re.I))
    return d
def site(root):
    p=urllib.parse.urlparse(root); base=p.scheme+"://"+p.netloc
    st,_,rb=get(base+"/robots.txt")
    sm=re.findall(r"(?im)^sitemap:\s*(\S+)",rb) if st==200 else []
    ai={}
    for bot in ["GPTBot","OAI-SearchBot","ChatGPT-User","Google-Extended","PerplexityBot","ClaudeBot","CCBot","Bingbot","Applebot-Extended"]:
        ai[bot]=bool(re.search(r"(?im)^user-agent:\s*"+re.escape(bot)+r"\s*$",rb))
    st2,_,lb=get(base+"/llms.txt")
    return dict(base=base,robotsStatus=st,sitemaps=sm[:10],robotsMentionsAgents=ai,llmsTxtStatus=st2,llmsTxtLooksReal=(st2==200 and not lb.lstrip().startswith("<")))
now=datetime.datetime.now().astimezone().isoformat(timespec="seconds")
def doall(item):
    name,urls=item
    return name,dict(pages=[parse(u) for u in urls],site=site(urls[0]),consulted=now)
with ThreadPoolExecutor(8) as ex: res=dict(ex.map(doall,C.items()))
json.dump(res,open("raw/competitors_raw.json","w"),ensure_ascii=False,indent=1)
for n,v in res.items():
    print(n,"|",[ (p["status"],(p.get("title") or "")[:70]) for p in v["pages"]],"| sm",len(v["site"]["sitemaps"]),"llms",v["site"]["llmsTxtStatus"])
