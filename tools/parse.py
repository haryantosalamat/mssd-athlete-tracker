import re, json, sys
txt = open(sys.argv[1]).read()
blocks = re.split(r'\n(?=NO ACARA :)', txt)[1:]
DATES = {'1':'2026-06-22','2':'2026-06-23','3':'2026-06-24','4':'2026-06-25','5':'2026-06-26'}
MARK = r'(\d+ : \d+(?:\.\d+)? s|\d+ m \d+(?:\.\d+)? s|\d+(?:\.\d+)? [ms]\b|\d+ mata|DNS|DNF|NM|DQ|DSQ|BATAL)'
TEAM = r'(SMKA TUN SAID|SMK TAUN GUSI(?: 2| II)?|SMK PEKAN(?: 2| II)?|SMK NARINANG|SMK TAMBULION|SMK USUKAN|SMK ARSHAD|SMS [A-Z]+(?: [A-Z]+)*|SK [A-Z]+(?: [A-Z]+)*|SSMS|ZON [A-Z]+)'
def tosec(m):
    m=m.strip()
    a=re.match(r'(\d+) : (\d+(?:\.\d+)?) s',m) or re.match(r'(\d+) m (\d+(?:\.\d+)?) s',m)
    if a: return round(int(a.group(1))*60+float(a.group(2)),2)
    a=re.match(r'(\d+(?:\.\d+)?) [ms]',m)
    if a: return float(a.group(1))
    a=re.match(r'(\d+) mata',m)
    if a: return float(a.group(1))
    return None
out=[]
for b in blocks:
    lines=b.split('\n')
    no=re.search(r'NO ACARA : (\S+)\s+(.*)',lines[0]); 
    m=re.search(r'ACARA : (.+?)\s{2,}((?:LELAKI|PEREMPUAN|CAMPURAN) (?:\d+|TERBUKA))',b)
    if not m: print('??',lines[0],file=sys.stderr); continue
    acara=re.sub(r'\s+',' ',m.group(1)).strip(); kat=m.group(2)
    peringkat=no.group(2).strip()
    rek=re.search(r'REKOD MSSD\s+(\S+(?: [ms])?(?: \d+(?:\.\d+)? s)?)',b)
    relay = acara.startswith('4 x')
    rows=[]
    for i,l in enumerate(lines):
        r=re.match(r'^\s*(\d+|-)\s+(\d+)\s+(\d{4}|[A-Z]-)\s+(.*)$',l)
        if not r: continue
        rest=r.group(4)
        t=re.search(TEAM,rest)
        if not t: continue
        nama=re.sub(r'\s+',' ',rest[:t.start()]).strip()
        mk=re.search(MARK,rest[t.end():])
        mark=mk.group(1) if mk else None
        if not mark and i>0:
            pm=re.match(r'^\s+(\d+\.\d+ m)\s',lines[i-1])
            if pm: mark=pm.group(1)
        ahli=[]
        if relay:
            for j in (i-2,i-1,i+1,i+2):
                if 0<=j<len(lines):
                    q=re.match(r'^\s+(\d) (\d{4}) (.+)$',lines[j])
                    if q: ahli.append({'bib':q.group(2),'nama':re.sub(r'\s+',' ',q.group(3)).strip()})
        rows.append({'kedudukan':r.group(1),'bib':r.group(3),'nama':nama,'pasukan':t.group(1),'catatan':mark,'nilai':tosec(mark) if mark else None,'ahli':ahli})
    out.append({'no':no.group(1),'peringkat':peringkat,'acara':acara,'kategori':kat,'tarikh':DATES.get(no.group(1)[0]),'rekodMSSD':rek.group(1) if rek else None,'keputusan':rows})
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)
