import re,sys,glob,html
from html.parser import HTMLParser
CJK=re.compile(r'[\u3400-\u9fff\uff00-\uffef\u3000-\u303f]')
class P(HTMLParser):
    def __init__(s):
        super().__init__(convert_charrefs=True); s.t={}; s.a={}; s.js=[]; s.stack=[]
    def handle_starttag(s,tag,attrs):
        s.stack.append(tag)
        for k,v in attrs:
            if v and CJK.search(v) and not k.startswith((':','x-','@')) and k!='style':
                s.a.setdefault(v.strip(),set()).add(k)
            if v and CJK.search(v) and k.startswith((':','x-','@')):
                s.js.append(v)
    def handle_endtag(s,tag):
        if s.stack and s.stack[-1]==tag: s.stack.pop()
    def handle_data(s,d):
        cur=s.stack[-1] if s.stack else ''
        if cur in('script','style'):
            if cur=='script': s.js.append(d)
            return
        d=d.strip()
        if d and CJK.search(d): s.t[d]=s.t.get(d,0)+1
files=sys.argv[1:]
T={};A={};J=[]
for f in files:
    p=P(); p.feed(open(f).read())
    for k,v in p.t.items(): T.setdefault(k,set()).add(f)
    for k,v in p.a.items(): A.setdefault(k,set()).update(v)
    J+=p.js
print('text',len(T),'attr',len(A))
lits=set()
for j in J:
    for m in re.finditer(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`",j):
        x=next(g for g in m.groups() if g is not None)
        if CJK.search(x): lits.add(x)
print('jslits',len(lits))
import json
json.dump({'text':sorted(T),'attr':sorted(A),'js':sorted(lits)},open('/tmp/ext.json','w'),ensure_ascii=False,indent=0)
