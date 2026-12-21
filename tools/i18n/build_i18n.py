import json,sys,os
import os as _os
HERE=_os.path.dirname(_os.path.abspath(__file__))+'/'
LIVE=_os.environ.get('LIVE',HERE+'live/')
import opencc
T=HERE+'tr/'
OUT=sys.argv[1]
keys=json.load(open(HERE+'keys.json'))
NEWS=52
PAT={
 'en':[('找到 {0} 篇','{0} found'),('第 {0} 屆徵稿活動 首獎','Caveduck Open Call #{0} · Grand Prize'),('第 {0} 屆徵稿 首獎','Caveduck Open Call #{0} · Grand Prize'),('第 {0} 張','Image {0}'),('{0} 張','{0} images'),('{0} 篇','{0} articles'),('放大 {0}','Enlarge {0}'),('目前：{0}','Current: {0}'),('{0}｜Sceneey Characters','{0}｜Sceneey Characters'),('{0}｜Sceneey Story','{0}｜Sceneey Story'),('{0}｜秘密 & 幕後花絮','{0}｜Secrets & Behind the Scenes'),('{0} 封面','{0} cover'),('{0} →','{0} →'),('更多分類：{0}','More filters: {0}')],
 'ja':[('找到 {0} 篇','{0} 件見つかりました'),('第 {0} 屆徵稿活動 首獎','第{0}回 公募 大賞'),('第 {0} 屆徵稿 首獎','第{0}回 公募 大賞'),('第 {0} 張','{0}枚目'),('{0} 張','{0}枚'),('{0} 篇','{0}件'),('放大 {0}','{0} を拡大'),('目前：{0}','現在：{0}'),('{0}｜Sceneey Characters','{0}｜Sceneey Characters'),('{0}｜Sceneey Story','{0}｜Sceneey Story'),('{0}｜秘密 & 幕後花絮','{0}｜秘密設定 & 制作裏話'),('{0} 封面','{0} カバー'),('{0} →','{0} →'),('更多分類：{0}','絞り込み：{0}')],
 'ko':[('找到 {0} 篇','{0}개 찾음'),('第 {0} 屆徵稿活動 首獎','제{0}회 공모전 대상'),('第 {0} 屆徵稿 首獎','제{0}회 공모전 대상'),('第 {0} 張','{0}번째 이미지'),('{0} 張','{0}장'),('{0} 篇','{0}편'),('放大 {0}','{0} 크게 보기'),('目前：{0}','현재: {0}'),('{0}｜Sceneey Characters','{0}｜Sceneey Characters'),('{0}｜Sceneey Story','{0}｜Sceneey Story'),('{0}｜秘密 & 幕後花絮','{0}｜비밀 설정 & 비하인드'),('{0} 封面','{0} 표지'),('{0} →','{0} →'),('更多分類：{0}','더 많은 분류: {0}')],
}
cc=opencc.OpenCC('tw2sp')
def _load(k):
    d=json.load(open(LIVE+k+'.json'))['data']
    return json.loads(d) if isinstance(d,str) else d
NAMES=[c['name'] for c in _load('chars')]+[t['title'] for t in _load('stories')]
# katakana names read better with a katakana initial in Japanese
FIX_INIT={'ja':{}}
os.makedirs(OUT,exist_ok=True)
for lang in ['en','ja','ko','zh-CN']:
    text={}
    if lang=='zh-CN':
        for k in keys: text[k]=cc.convert(k)
        pats={k:cc.convert(k) for k,_ in PAT['en']}
    else:
        rows={}
        for line in open(T+lang+'.txt'):
            line=line.rstrip('\n')
            if not line: continue
            i,v=line.split('\t',1); rows[int(i)]=v
        for i,k in enumerate(keys):
            if i==NEWS: text[k]=open(T+'news/'+lang+'.txt').read().rstrip('\n'); continue
            if i not in rows: print('MISSING',lang,i,k); continue
            text[k]=rows[i]
        pats=dict(PAT[lang])
    init={}
    for nm in NAMES:
        v=text.get(nm)
        if not v or nm[0] in init: continue
        f=v.strip()[0]
        init[nm[0]]=f.upper() if lang=='en' else f
    for c,v in FIX_INIT.get(lang,{}).items(): init[c]=v
    json.dump({'lang':lang,'text':text,'patterns':pats,'initials':init},open(os.path.join(OUT,lang+'.json'),'w'),ensure_ascii=False,indent=1)
    print(lang,len(text))
