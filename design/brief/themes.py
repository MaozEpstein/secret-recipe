import json
def lum(h):
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)];c=[x/12.92 if x<=.03928 else((x+.055)/1.055)**2.4 for x in c];return .2126*c[0]+.7152*c[1]+.0722*c[2]
def cr(a,b):
    a,b=sorted((lum(a),lum(b)),reverse=True);return(a+.05)/(b+.05)
# hero: background field; heroSoft: lighter fill on hero; deep: ingredient field and text on hero/pop; deep2: bar; line: rules on deep; pop: steps field, active state, big amounts on deep; chip: live amounts on pop
T={
'cakes':  dict(name='עוגות וקינוחים',hero='#FF9DB0',heroSoft='#FFCBD6',deep='#5A0F38',deep2='#3F0727',line='#8A3A63',pop='#FFDD57',chip='#FFB3C2'),
'meat':   dict(name='בשר ועוף',hero='#F4604F',heroSoft='#FFB1A3',deep='#46080F',deep2='#2E0308',line='#7E2E33',pop='#FFD9A8',chip='#FFB39E'),
'dairy':  dict(name='חלבי',hero='#6DB1FF',heroSoft='#C3E0FF',deep='#0D2A66',deep2='#071A45',line='#3A5796',pop='#FFF3C4',chip='#B5D8FF'),
'soups':  dict(name='מרקים',hero='#FF9A3C',heroSoft='#FFD0A0',deep='#5B2207',deep2='#3D1402',line='#8E4B26',pop='#FFE9B8',chip='#FFC78A'),
'salads': dict(name='סלטים וירקות',hero='#86CF62',heroSoft='#CDEFB9',deep='#123F2B',deep2='#08291A',line='#3C6B53',pop='#FFF0A3',chip='#BFE6A6'),
'breads': dict(name='לחמים ומאפים',hero='#F6C445',heroSoft='#FFE7A6',deep='#4B2C0C',deep2='#321B04',line='#7C5930',pop='#FFF1D6',chip='#FADB8C'),
}
for k,t in T.items():
    r={'deep/hero':cr(t['deep'],t['hero']),'deep/pop':cr(t['deep'],t['pop']),'deep/chip':cr(t['deep'],t['chip']),'hero/deep':cr(t['heroSoft'],t['deep'])}
    print(k,{a:round(b,1) for a,b in r.items()},'LOW' if min(r.values())<4.5 else '')
open('canvas/brief/themes.js','w',encoding='utf8',newline='\n').write('// category colour themes, shared by every screen\nconst THEMES = '+json.dumps(T,ensure_ascii=False,indent=2)+';\n')
