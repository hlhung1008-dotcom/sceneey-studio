import json,re,glob,html
import os as _os
HERE=_os.path.dirname(_os.path.abspath(__file__))+'/'
LIVE=_os.environ.get('LIVE',HERE+'live/')
miss=json.load(open('/tmp/missing.json'))
L=LIVE
def txt(h): return html.unescape(re.sub(r'<[^>]+>','\n',h))
def segs(t): return set(x.strip() for x in t.split('\n') if x.strip())
art=''
for f in glob.glob(L+'blog_*.json')+glob.glob(L+'story_*.json'):
    d=json.load(open(f)).get('data') or ''
    art+='\n'+txt(d)
user=''
for w in json.load(open(L+'wall.json'))['data']['items']:
    user+='\n'+'\n'.join(str(w.get(k,'')) for k in ('text','title','name','site'))
for m in json.load(open(L+'gb.json'))['messages']:
    user+='\n'+str(m.get('text') or '')+'\n'+str(m.get('reply') or '')+'\n'+str(m.get('name') or '')
AS=segs(art); US=segs(user)
keep=[];A=[];U=[]
for s in miss:
    if s.startswith('article '): continue
    if s in AS and len(s)>12: A.append(s); continue
    if s in US or (len(s)>40 and s in user): U.append(s); continue
    keep.append(s)
print(len(keep),len(A),len(U))
json.dump(keep,open('/tmp/keep.json','w'),ensure_ascii=False,indent=0)
