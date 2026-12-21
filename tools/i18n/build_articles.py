import json,glob,os,sys,re
import os as _os
HERE=_os.path.dirname(_os.path.abspath(__file__))+'/'
LIVE=_os.environ.get('LIVE',HERE+'live/')
import opencc
LIVE=LIVE; ART=HERE+'art/'; OUT=sys.argv[1]
def fp(s):
    h=0x811c9dc5
    u=s.encode('utf-16-le'); n=len(u)//2
    for i in range(n):
        c=u[2*i]|(u[2*i+1]<<8)
        h^=c; h=(h*0x01000193)&0xffffffff
    return '%08x-%d'%(h,n)
src={}
for f in glob.glob(LIVE+'blog_*.json')+glob.glob(LIVE+'story_*.json'):
    k=os.path.basename(f)[:-5]; d=json.load(open(f)).get('data') or ''
    if d: src[k]=d
cc=opencc.OpenCC('tw2sp')
for lang in ['en','ja','ko','zh-CN']:
    os.makedirs(os.path.join(OUT,lang),exist_ok=True)
    tr={}
    if lang=='zh-CN':
        tr={k:cc.convert(v) for k,v in src.items()}
    else:
        for f in sorted(glob.glob(ART+lang+'/*.txt')):
            for part in open(f).read().split('@@@ ')[1:]:
                k,html=part.split('\n',1); tr[k.strip()]=html.strip()
    for k,html in tr.items():
        if k not in src: print('no source for',lang,k); continue
        json.dump({'src':fp(src[k]),'html':html},open(os.path.join(OUT,lang,k+'.json'),'w'),ensure_ascii=False)
    print(lang,len(tr),'/',len(src),'missing:',sorted(set(src)-set(tr)))
