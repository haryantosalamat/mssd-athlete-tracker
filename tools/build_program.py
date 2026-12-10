import json, re, sys, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

SRC=json.load(open(sys.argv[1]))
SEED=json.loads(re.search(r'const SEED = (\{.*\});',open(sys.argv[2]).read(),re.S).group(1))
OUT=sys.argv[3]
START=dt.date(2027,2,1)          # Isnin, 1 Feb 2027
COMP_WEEK=21                     # anggaran MSSD 2027: minggu 21-25 Jun (sama seperti 2026)
HARI=['Isnin','Selasa','Rabu','Khamis','Jumaat']
SRC_HARI=['Ahad','Isnin','Selasa','Rabu','Khamis']

# Fasa: (nama, minggu baharu, julat minggu sumber, warna)
FASA=[('Persediaan Am',range(1,7),(1,17),'DDEBF7'),
      ('Persediaan Khusus',range(7,13),(18,30),'E2EFDA'),
      ('Pra-Pertandingan',range(13,19),(31,38),'FFF2CC'),
      ('Taper',range(19,21),(39,40),'FCE4D6'),
      ('Pertandingan',range(21,22),None,'F4B6B6')]
DELOAD={4,8,12,16}; UJIAN={4,8,12,16}
def fasa(w): return next(f for f in FASA if w in f[1])
def src_week(w):
    n,ws,rg,_=fasa(w); ws=list(ws)
    if rg is None: return None
    i=ws.index(w); a,b=rg
    return a if len(ws)==1 else round(a+i*(b-a)/(len(ws)-1))

def faktor(w,umur):
    f=1.0 if umur=='18' else 0.75
    if w in DELOAD: f*=0.7
    if w==19: f*=0.7
    if w==20: f*=0.5
    return f

ENDUR={'Jarak Sederhana','Jarak Jauh','Jalan Kaki'}
def skala(teks,f,grp):
    if abs(f-1)<1e-9: return teks
    def sets(m):
        n=int(m.group(1)); 
        return str(max(1,round(n*f)) if n>2 else n)+m.group(2)
    t=re.sub(r'(?<![\w.])(\d+)(\s*×)',sets,teks)                    # 3×30m -> set
    t=re.sub(r'(×\s*)(\d+)(?!\s*(?:m\b|km|h\b|\d|min|s\b|steps))',lambda m:m.group(1)+str(max(1,round(int(m.group(2))*f)) if int(m.group(2))>2 else m.group(2)),t)  # ×10 -> ulangan
    if grp in ENDUR:
        km=lambda v: f"{max(1,round(float(v)*f*2)/2):g}"
        t=re.sub(r'(?<!@)(?<![\d.])(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)\s*km(?!\s*(?:pace|race))',lambda m:f"{km(m.group(1))}–{km(m.group(2))} km" if km(m.group(1))!=km(m.group(2)) else f"{km(m.group(2))} km",t)
        t=re.sub(r'(?<![–\d.@])(\d+(?:\.\d+)?)\s*km(?!\w)(?!\s*(?:pace|race))',lambda m:f"{max(1,round(float(m.group(1))*f*2)/2):g} km",t)
        t=re.sub(r'(\d+)–(\d+)\s*min',lambda m:f"{round(int(m.group(1))*f)}–{round(int(m.group(2))*f)} min",t)
    return t

UJIAN_TEKS={'Pecut':'UJIAN: 30m dari blok + masa acara (100m/200m/400m) penuh','Lari Berpagar':'UJIAN: 30m ke pagar ke-3 + masa acara penuh',
 'Jarak Sederhana':'UJIAN: Time trial 800m atau 1500m (ikut acara)','Jarak Jauh':'UJIAN: Time trial 2 km (U15) / 3 km (U18)',
 'Jalan Kaki':'UJIAN: Time trial 1 km + 2 km jalan kaki, semak teknik 400m','Lompat Jauh':'UJIAN: 6 lompatan pendekatan penuh (format pertandingan)',
 'Lompat Kijang':'UJIAN: 6 lompatan pendekatan penuh (format pertandingan)','Lompat Tinggi':'UJIAN: Pertandingan simulasi, palang naik 3-5 cm',
 'Lontar Peluru':'UJIAN: 6 lontaran format pertandingan + standing throw','Lempar Cakera':'UJIAN: 6 lemparan format pertandingan + standing throw',
 'Rejam Lembing':'UJIAN: 6 rejaman format pertandingan + 5-step throw'}
STRENGTH_U15='U15: berat badan, medball, bar kosong atau beban ringan sahaja; teknik dahulu, tiada ulangan maksimum (1RM).'
EXTRA={'Lari Berpagar':'Hurdle Height','Lompat Jauh':'Approach Steps'}

# Alat gym tidak dibenarkan Isnin & Selasa. Setiap kumpulan ada hari gym sendiri (0=Isnin ... 4=Jumaat).
HARI_GYM={'Pecut':2,'Lari Berpagar':2,'Lompat Jauh':3,'Lompat Kijang':3,'Lompat Tinggi':3,
          'Lontar Peluru':4,'Lempar Cakera':4,'Rejam Lembing':4,'Jarak Sederhana':4,'Jarak Jauh':4,'Jalan Kaki':4}
KUMP_GYM={**{k:'Pecut & Berpagar (Rabu)' for k in ['Pecut','Lari Berpagar']},
          **{k:'Lompatan (Khamis)' for k in ['Lompat Jauh','Lompat Kijang','Lompat Tinggi']},
          **{k:'Power (Jumaat, slot 1)' for k in ['Lontar Peluru','Lempar Cakera','Rejam Lembing']},
          **{k:'Sederhana/Jauh/Jalan Kaki (Jumaat, slot 2)' for k in ['Jarak Sederhana','Jarak Jauh','Jalan Kaki']}}
ALAT=re.compile(r'\bgym\b|medball|\bMB\b|box jump|depth jump',re.I)
def gym(x): return 'Strength' in x['kat'] or bool(re.match(r'gym',x['sesi'],re.I))
def susun_hari_gym(grp,out):
    """Pindahkan sesi gym ke hari gym kumpulan, dan sesi beralat keluar dari Isnin/Selasa."""
    hg=HARI_GYM[grp]; at=lambda d: next((x for x in out if x['hari']==d),None)
    g=next((x for x in out if gym(x)),None)
    if g and g['hari']!=hg:
        o=at(hg)
        if o: o['hari']=g['hari']
        g['hari']=hg
    for x in out:
        if x['hari']<=1 and ALAT.search(x['sesi']):
            # tukar dengan sesi tanpa alat pada Rabu-Jumaat (bukan hari gym)
            c=next((y for d in (2,3,4) if d!=hg for y in [at(d)] if y and not ALAT.search(y['sesi']) and not gym(y)),None)
            if c: c['hari'],x['hari']=x['hari'],c['hari']

def sesi_minggu(grp,w,umur):
    n,_,_,_=fasa(w); f=faktor(w,umur); out=[]
    if w==COMP_WEEK:
        teks=['Aktivasi ringan: drills + 3 larian/percubaan teknik pendek @90%','Rehat aktif / regangan, semak alat & pakaian',
              'PERTANDINGAN MSSD (ikut jadual rasmi)','PERTANDINGAN MSSD (ikut jadual rasmi)','PERTANDINGAN MSSD (ikut jadual rasmi)']
        for d,t in enumerate(teks): out.append(dict(hari=d,kat='Pertandingan' if d>1 else 'Aktivasi',sesi=t,lokasi='Stadium/Trek',intens='—',extra='',nota='Catat keputusan dalam app'))
        return out
    sw=src_week(w)
    src=[s for s in SRC[grp]['sessions'] if int(float(s['Week']))==sw]
    for s in src:
        out.append(dict(hari=SRC_HARI.index(s['Day']),kat=s['Category'],sesi=skala(s['Session'],f,grp),lokasi=s.get('Location') or '',
            intens=s.get('Intensity (%)') or s.get('Intensity') or '',extra=str(s.get(EXTRA.get(grp),'') or ''),nota=[]))
    susun_hari_gym(grp,out)
    hari_ujian=3 if HARI_GYM.get(grp)==4 else 4
    for x in out:
        d=x['hari']; nota=x['nota']
        if w in UJIAN and d==hari_ujian:
            x.update(kat='Ujian',sesi=UJIAN_TEKS[grp],intens='100%',lokasi='Trek/Padang'); nota.append('Rekod keputusan dalam tab Catat app')
        elif w in DELOAD: nota.append('Minggu pemulihan: volum dikurangkan ~30%')
        if w in (19,20): nota.append('Taper: kekalkan kelajuan/intensiti, volum rendah')
        if gym(x) and x['kat']!='Ujian':
            nota.append(f"Hari gym {KUMP_GYM[grp]}")
            if umur=='15': nota.append(STRENGTH_U15)
        if umur=='15' and 'Plyo' in x['kat']: nota.append('U15: hadkan sentuhan lompatan, permukaan lembut')
        x['nota']=' '.join(nota)
    return sorted(out,key=lambda x:x['hari'])

# ---------- Peta acara -> program ----------
def program_acara(nama):
    n=nama.lower()
    if 'berpagar' in n: return 'Lari Berpagar'
    if 'jalan kaki' in n: return 'Jalan Kaki'
    if 'berhalangan' in n or n.startswith('3000'): return 'Jarak Jauh'
    if n.startswith('800') or n.startswith('1500'): return 'Jarak Sederhana'
    for k in ['Lompat Jauh','Lompat Kijang','Lompat Tinggi','Lontar Peluru','Lempar Cakera','Rejam Lembing']:
        if k.lower() in n: return k
    if 'thlon' in n: return 'Pecut'
    return 'Pecut'
def umur(kat): return '15' if kat.endswith('15') else '18'

# ---------- Gaya ----------
F=Font(name='Arial',size=10); FB=Font(name='Arial',size=10,bold=True); FH=Font(name='Arial',size=10,bold=True,color='FFFFFF')
FT=Font(name='Arial',size=14,bold=True,color='0B5394')
HEAD=PatternFill('solid',fgColor='0B5394'); GREY=PatternFill('solid',fgColor='F2F2F2')
thin=Side(style='thin',color='D0D7E2'); BOX=Border(top=thin,bottom=thin,left=thin,right=thin)
WRAP=Alignment(wrap_text=True,vertical='top')
def header(ws,row,cols,widths):
    for i,(c,wd) in enumerate(zip(cols,widths),1):
        x=ws.cell(row,i,c); x.font=FH; x.fill=HEAD; x.alignment=Alignment(wrap_text=True,vertical='center'); x.border=BOX
        ws.column_dimensions[get_column_letter(i)].width=wd

wb=Workbook()
# ---------- Panduan ----------
ws=wb.active; ws.title='Panduan'
ws['A1']='Program Latihan SMK Arshad: Jalan ke 10 Emas MSSD Kota Belud 2027'; ws['A1'].font=FT
rows=[('Mula','Isnin, 1 Februari 2027'),('Puncak','Minggu 21 (anggaran 21-25 Jun 2027, ikut tarikh MSSD 2026). Anjak jika tarikh rasmi berbeza.'),
('Hari latihan','Isnin hingga Jumaat (minggu persekolahan Sabah). Bahan asal guna Ahad hingga Khamis: hari pertama asal = Isnin.'),
('Sumber','12 fail program 40 minggu daripada jurulatih. Jalan Kaki guna RaceWalk_40Weeks_FULL_PACKAGE.'),
('Pemadatan','40 minggu sumber dipadatkan kepada 20 minggu latihan + 1 minggu pertandingan, mengikut urutan fasa asal.'),
('Kategori 18','Volum seperti sesi asal (100%).'),('Kategori 15','Bilangan set/ulangan ~75% daripada asal; jarak & masa larian dikurangkan untuk acara ketahanan; latihan beban ringan sahaja; sentuhan pliometrik dihadkan.'),
('Hari gym','Tiada alat/gym pada Isnin & Selasa. Rabu: Pecut & Berpagar. Khamis: Lompatan. Jumaat slot 1: Power (peluru/cakera/lembing). Jumaat slot 2: Sederhana/Jauh/Jalan Kaki.'),
('Ujian (kumpulan Jumaat)','Kumpulan yang gym pada Jumaat buat ujian pada Khamis minggu 4, 8, 12, 16.'),
('Minggu pemulihan','Minggu 4, 8, 12, 16: volum ~70%.'),('Ujian','Jumaat (atau Khamis bagi kumpulan gym Jumaat) minggu 4, 8, 12, 16. Rekod keputusan dalam tab Catat app.'),
('Taper','Minggu 19 (volum ~70%) dan 20 (~50%). Intensiti dikekalkan.'),
('Alat & pagar','Guna berat alat dan ketinggian pagar rasmi bagi kategori masing-masing (L15/P15/L18/P18).'),
('Kategori 2027','Senarai atlet guna kategori MSSD 2026. Semak pelajar yang naik ke kategori 18 atau sudah tamat sekolah.')]
for i,(a,b) in enumerate(rows,3):
    ws.cell(i,1,a).font=FB; c=ws.cell(i,2,b); c.font=F; c.alignment=WRAP
ws.column_dimensions['A'].width=20; ws.column_dimensions['B'].width=100
r=len(rows)+5; ws.cell(r,1,'Fasa').font=FB
header(ws,r+1,['Fasa','Minggu','Tarikh','Fokus'],[20,100,24,60]); ws.column_dimensions['B'].width=100
FOKUS={'Persediaan Am':'Teknik asas, kecergasan am, kekuatan asas','Persediaan Khusus':'Kelajuan & kuasa khusus acara, teknik penuh',
'Pra-Pertandingan':'Intensiti tinggi, latihan ala pertandingan','Taper':'Kurangkan volum, kekalkan kelajuan, rehat cukup','Pertandingan':'MSSD Kota Belud 2027'}
for j,(n,wk,_,col) in enumerate(FASA):
    wk=list(wk); d1=START+dt.timedelta(weeks=wk[0]-1); d2=START+dt.timedelta(weeks=wk[-1]-1,days=4)
    vals=[n,f'{wk[0]}-{wk[-1]}' if len(wk)>1 else str(wk[0]),f'{d1:%d/%m/%Y} - {d2:%d/%m/%Y}',FOKUS[n]]
    for k,v in enumerate(vals,1):
        c=ws.cell(r+2+j,k,v); c.font=F; c.fill=PatternFill('solid',fgColor=col); c.border=BOX
ws.column_dimensions['B'].width=100

# ---------- Atlet ----------
wa=wb.create_sheet('Atlet')
ACARA={a['key']:a for a in SEED['acara']}
ACARA_J={f"{a['kategori']} {a['acara']}":a['jenis'] for a in SEED['acara']}
best={}
for c in SEED['catatan']:
    a=ACARA[c['acara']]; k=(c['atletId'],c['acara'])
    if k not in best or ((c['nilai']<best[k]) if a['jenis']=='masa' else (c['nilai']>best[k])): best[k]=c['nilai']
baris=[]
for at in SEED['atlet']:
    if at.get('ahli'): continue
    for key in at['acara']:
        ac=ACARA[key]; grp=program_acara(ac['acara']); u=umur(at['kategori']) if not ac['kategori'].endswith('T') else umur(at['kategori'])
        b=best.get((at['id'],key)); e=ac['emas']
        jur=None if b is None or not e else ((b-e)/e if ac['jenis']=='masa' else (e-b)/e)
        baris.append(dict(nama=at['nama'],bib=at['bib'],kat=at['kategori'],acara=f"{ac['kategori']} {ac['acara']}",grp=grp,u=u,best=b,emas=e,jur=jur))
# program utama = acara paling hampir emas
utama={}
for x in baris:
    k=x['nama']; 
    if k not in utama or (x['jur'] is not None and (utama[k]['jur'] is None or x['jur']<utama[k]['jur'])): utama[k]=x
wa['A1']='Atlet SMK Arshad dan program masing-masing'; wa['A1'].font=FT
wa['A2']='Program utama = acara yang paling hampir dengan standard emas 2026. Klik nama program untuk ke helaian program. Jurang positif = belum capai emas.'; wa['A2'].font=F
cols=['Nama','BIB','Kategori 2026','Acara','Terbaik 2026','Emas 2026','Jurang ke emas','Program','Utama?']
header(wa,4,cols,[44,8,13,30,13,12,14,24,9])
r=5
for x in sorted(baris,key=lambda x:(x['kat'],x['nama'],x['jur'] if x['jur'] is not None else 9)):
    sheet=f"{x['grp']} {x['u']}"
    vals=[x['nama'],x['bib'],x['kat'],x['acara'],x['best'],x['emas']]
    for k,v in enumerate(vals,1):
        c=wa.cell(r,k,v); c.font=F; c.border=BOX
    wa.cell(r,5).number_format='0.00'; wa.cell(r,6).number_format='0.00'
    c=wa.cell(r,7); c.border=BOX; c.font=F; c.number_format='0.0%;[Color10]-0.0%'
    if x['best'] is not None and x['emas']:
        c.value=f'=IF(E{r}="","",(E{r}-F{r})/F{r})' if ACARA_J.get(x['acara'])=='masa' else f'=IF(E{r}="","",(F{r}-E{r})/F{r})'
    c=wa.cell(r,8,sheet); c.hyperlink=f"#'{sheet}'!A1"; c.font=Font(name='Arial',size=10,color='0563C1',underline='single'); c.border=BOX
    c=wa.cell(r,9,'Ya' if utama[x['nama']] is x else ''); c.font=FB; c.border=BOX
    r+=1
wa.cell(r+1,1,'Nota: masa dalam saat, jarak dalam meter. Nilai negatif (hijau) = sudah melepasi standard emas 2026.').font=Font(name='Arial',size=9,italic=True)
wa.freeze_panes='A5'; wa.auto_filter.ref=f'A4:I{r-1}'

# ---------- Helaian program ----------
ORDER=['Pecut','Lari Berpagar','Jarak Sederhana','Jarak Jauh','Jalan Kaki','Lompat Jauh','Lompat Kijang','Lompat Tinggi','Lontar Peluru','Lempar Cakera','Rejam Lembing']
for grp in ORDER:
    for u in ('15','18'):
        ws=wb.create_sheet(f'{grp} {u}')
        ws['A1']=f'Program {grp}: Kategori L{u} / P{u}'; ws['A1'].font=FT
        nm=sorted({x['nama'] for x in baris if x['grp']==grp and x['u']==u})
        ws['A2']=('Atlet: '+', '.join(nm)) if nm else 'Atlet: (tiada atlet SMK Arshad 2026 dalam kategori ini)'; ws['A2'].font=F; ws['A2'].alignment=WRAP
        ws.merge_cells('A2:K2'); ws.row_dimensions[2].height=max(15,15*(1+len(ws['A2'].value)//160))
        ex=EXTRA.get(grp)
        cols=['Minggu','Tarikh','Hari','Fasa','Jenis sesi','Sesi latihan','Lokasi','Intensiti',
              {'Hurdle Height':'Ketinggian pagar','Approach Steps':'Langkah pendekatan'}.get(ex,'—'),'Nota','Siap ✓']
        header(ws,4,cols,[8,11,9,17,16,60,15,11,14,45,8])
        r=5
        for w in range(1,COMP_WEEK+1):
            n,_,_,col=fasa(w); fill=PatternFill('solid',fgColor=col)
            for s in sesi_minggu(grp,w,u):
                d=START+dt.timedelta(weeks=w-1,days=s['hari'])
                vals=[w,d,HARI[s['hari']],n+(' (pemulihan)' if w in DELOAD else ''),s['kat'],s['sesi'],s['lokasi'],s['intens'],s['extra'] or '',s['nota'],'']
                for k,v in enumerate(vals,1):
                    c=ws.cell(r,k,v); c.font=FB if s['kat']=='Ujian' or w==COMP_WEEK else F; c.alignment=WRAP; c.border=BOX
                    if k<=4: c.fill=fill
                ws.cell(r,2).number_format='dd/mm/yyyy'
                r+=1
            ws.cell(r,1,f'Jumlah sesi minggu {w}').font=Font(name='Arial',size=9,italic=True)
            c=ws.cell(r,6,f'=COUNTA(F{r-5}:F{r-1})&" sesi, "&COUNTIF(K{r-5}:K{r-1},"✓")&" siap"'); c.font=Font(name='Arial',size=9,italic=True)
            for k in range(1,12): ws.cell(r,k).fill=GREY
            r+=1
        ws.freeze_panes='A5'
        ws.cell(r+1,1,'Cara guna: tandakan ✓ di lajur "Siap" bila sesi selesai. Baris kelabu mengira sesi siap setiap minggu.').font=Font(name='Arial',size=9,italic=True)
        ws.page_setup.orientation='landscape'; ws.page_setup.fitToWidth=1; ws.sheet_properties.pageSetUpPr.fitToPage=True; ws.page_setup.fitToHeight=0
wb.save(OUT)
print('ok',len(wb.sheetnames),'sheets',len(baris),'baris atlet-acara',len(utama),'atlet')

# ---------- Eksport untuk app (pilihan) ----------
if len(sys.argv)>4:
    plan={'mula':START.isoformat(),'mingguPertandingan':COMP_WEEK,'deload':sorted(DELOAD),
          'fasa':[{'nama':n,'dari':list(wk)[0],'hingga':list(wk)[-1]} for n,wk,_,_ in FASA],'program':{}}
    for grp in ORDER:
        for u in ('15','18'):
            weeks=[]
            for w in range(1,COMP_WEEK+1):
                weeks.append([[s['hari'],s['kat'],s['sesi'],s['intens'],s['extra'],s['nota']] for s in sesi_minggu(grp,w,u)])
            plan['program'][f'{grp} {u}']=weeks
    open(sys.argv[4],'w').write('// Dijana oleh tools/build_program.py daripada program 40 minggu jurulatih. Jangan edit dengan tangan.\nconst PLAN = '+json.dumps(plan,ensure_ascii=False,separators=(',',':'))+';\n')
    print('plan js written')
