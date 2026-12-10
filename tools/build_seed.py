import json, re, sys
d=json.load(open(sys.argv[1]))
SCHOOL='SMK ARSHAD'
def kat(k):
    a,b=k.split(' ',1); return {'LELAKI':'L','PEREMPUAN':'P','CAMPURAN':'C'}[a]+('T' if b=='TERBUKA' else b)
def jenis(ac):
    if 'THLON' in ac: return 'mata'
    if re.search(r'LOMPAT|LONTAR|LEMPAR|REJAM',ac): return 'jarak'
    return 'masa'
def tajuk(ac):
    return ac.title().replace(' M ',' m ').replace(' X ',' x ').replace('Okta','OKTA').replace('Hepta','HEPTA')
def fix_m(ac): return re.sub(r'(\d) M\b',r'\1m',tajuk(ac)).replace('X 1','x 1').replace('X 4','x 4').replace('X 2','x 2')
acara={}; atlet={}; catatan=[]
def better(j,a,b): return (a<b) if j=='masa' else (a>b)
for e in d:
    if e['kategori'].split()[-1]=='12': continue
    if re.match(r'(OKTA|HEPTA) \d',e['acara']): continue
    k=kat(e['kategori']); nama=re.sub(r'(\d) M\b',r'\1 m',e['acara'].title()).replace(' X ',' x '); key=f"{k}|{nama}"; j=jenis(e['acara'])
    ev=acara.setdefault(key,{'key':key,'kategori':k,'acara':nama,'jenis':j,'emas':None,'pemenang':None,'pasukanPemenang':None,'rekodMSSD':e['rekodMSSD'],'relay':e['acara'].startswith('4 x')})
    if e['peringkat']=='AKHIR':
        w=[r for r in e['keputusan'] if r['kedudukan']=='1' and r['nilai']]
        if w:
            ev['emas']=w[0]['nilai']; ev['pasukanPemenang']=w[0]['pasukan']
            ev['pemenang']=w[0]['nama'] or ', '.join(m['nama'] for m in w[0]['ahli'])
    for r in e['keputusan']:
        if r['pasukan']!=SCHOOL: continue
        if ev['relay']:
            aid='R-'+key; nm=f"Pasukan {nama} {k}"
            a=atlet.setdefault(aid,{'id':aid,'nama':nm,'bib':'','kategori':k,'acara':[],'ahli':[]})
            for m in r['ahli']:
                if m['nama'] not in a['ahli']: a['ahli'].append(m['nama'])
        else:
            aid=r['bib']; a=atlet.setdefault(aid,{'id':aid,'nama':r['nama'],'bib':r['bib'],'kategori':k,'acara':[]})
            if a['kategori'] in ('LT','PT','CT') and k not in ('LT','PT','CT'): a['kategori']=k
        if key not in a['acara']: a['acara'].append(key)
        if r['nilai'] is not None:
            catatan.append({'id':f"m26-{e['no']}-{aid}",'atletId':aid,'acara':key,'tarikh':e['tarikh'],'nilai':r['nilai'],
              'nota':f"MSSD 2026 {e['peringkat'].lower()}, tempat {r['kedudukan']}"})
        else:
            catatan_n=None
order=['L15','P15','L18','P18','LT','PT','CT']
ev=sorted(acara.values(),key=lambda x:(order.index(x['kategori']),x['acara']))
seed={'sumber':'Buku Keputusan Kejohanan Olahraga MSSD Kota Belud ke-57, 22-26 Jun 2026','acara':ev,'atlet':sorted(atlet.values(),key=lambda a:(order.index(a['kategori']),a['nama'])),'catatan':catatan}
open(sys.argv[2],'w').write('// Dijana daripada buku keputusan MSSD Kota Belud 2026. Jangan edit dengan tangan.\nconst SEED = '+json.dumps(seed,ensure_ascii=False,indent=1)+';\n')
emas26=[x for x in ev if x['pasukanPemenang']==SCHOOL]
print('acara',len(ev),'atlet',len(atlet),'catatan',len(catatan),'emas Arshad 2026',len(emas26))
for x in emas26: print('  ',x['key'],x['emas'])
for x in ev:
    if x['emas'] is None: print('NO GOLD',x['key'])
