import openpyxl, json, glob, os, sys
FILES={'Pecut':'c4a80e65','Lari Berpagar':'110a2157','Jarak Sederhana':'07d3d081','Jarak Jauh':'b5b18247','Jalan Kaki':'cd0eae76',
'Lompat Jauh':'7496e5d9','Lompat Kijang':'1829a2ef','Lompat Tinggi':'b20b5555','Lontar Peluru':'35d93657','Lempar Cakera':'49bf82ec','Rejam Lembing':'a808b6f1'}
out={}
for k,pre in FILES.items():
    f=glob.glob(f'/mnt/user-data/uploads/{pre}-*.xlsx')[0]
    ws=openpyxl.load_workbook(f,data_only=True).worksheets[0]
    rows=list(ws.iter_rows(values_only=True)); h=[str(x) for x in rows[0]]
    sess=[]
    for r in rows[1:]:
        if r[0] is None or r[2] is None: continue
        d=dict(zip(h,r)); sess.append(d)
    out[k]={'file':os.path.basename(f),'header':h,'sessions':sess}
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False,default=str,indent=0)
for k,v in out.items():
    weeks=sorted({int(float(s['Week'])) for s in v['sessions']})
    days={s['Day'] for s in v['sessions']}
    extra=[c for c in v['header'] if c not in('Week','Date','Day','Category','Session','Location','Intensity (%)','Intensity','Total (m)','Weekly Total (m)','Notes')]
    notes={s.get('Notes') for s in v['sessions']}-{None,''}
    print(k,len(v['sessions']),'weeks',weeks[0],weeks[-1],days,'extra',extra,{e:sorted({str(s[e]) for s in v['sessions']})[:8] for e in extra},'notes',list(notes)[:3])
