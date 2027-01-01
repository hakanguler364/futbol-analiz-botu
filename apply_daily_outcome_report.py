from pathlib import Path
import shutil, tempfile, os
p = Path('/opt/futbol-analiz-botu/index.html')
s = p.read_text(encoding='utf-8')
anchor = " for(const category of categories || []){\n  const details = document.createElement('details');"
new = " const daily=document.createElement('div');\n daily.id='dailyOutcomeReport';\n daily.style.cssText='margin:10px 0;padding:12px;border:1px solid #526785;border-radius:9px;overflow-x:auto';\n const heading=document.createElement('h4');\n heading.textContent='Gün sonu · Tuttu / Yattı';\n heading.style.margin='0 0 6px';\n const note=document.createElement('p');\n note.style.cssText='font-size:13px;margin:0 0 10px';\n const date=el('matchDate').value;\n const all=categories||[];\n const hasPending=all.some(c=>Number(c.pending)>0);\n note.textContent=date+' · '+((date>=localDate()||hasPending)?'Geçici rapor (gün veya sonuçlar henüz tamamlanmamış olabilir).':'Kayıtlı sonuçlar kesinleşti.')+' Yüzdeler yalnızca kesinleşen tahminlere aittir. Puan filtresinden bağımsızdır.';\n const table=document.createElement('table');\n table.style.cssText='width:100%;border-collapse:collapse;font-size:13px;white-space:nowrap;text-align:left';\n const head=table.createTHead().insertRow();\n for(const label of ['Tahmin','Tuttu','Yattı','Bekleyen']){\n  const th=document.createElement('th');th.textContent=label;th.scope='col';th.style.cssText='padding:6px 5px;border-bottom:1px solid #526785';head.append(th);\n }\n const body=table.createTBody();\n const fmt=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:1});\n const short={'MS 1':'MS1','MS 0':'MS0','MS 2':'MS2','İY 0,5 Üst':'İY 0.5 ÜST','1,5 Üst':'MS 1.5 ÜST'};\n for(const c of all){\n  const hit=Number(c.hits),miss=Number(c.misses),pending=Number(c.pending),settled=hit+miss;\n  const pct=n=>settled>0?'%'+fmt.format(n*100/settled)+' ('+n+')':'— (0)';\n  const row=body.insertRow();\n  for(const [i,val] of [short[c.market]||c.market,pct(hit),pct(miss),String(pending)].entries()){\n   const cell=row.insertCell();cell.textContent=val;cell.style.cssText='padding:7px 5px;border-bottom:1px solid #526785';\n   if(i===1)cell.className='recommendation-hit';\n   if(i===2)cell.className='recommendation-miss';\n  }\n }\n daily.append(heading,note);\n if(all.length)daily.append(table);else{const empty=document.createElement('p');empty.textContent='Kayıtlı tahmin bulunamadı.';daily.append(empty);}\n fragment.append(daily);\n"
assert s.count(anchor) == 1 and 'dailyOutcomeReport' not in s
backup = Path(tempfile.mkdtemp(prefix='daily-outcomes-', dir='/opt/futbol-analiz-backups')) / 'index.html'
shutil.copy2(p, backup)
fd, name = tempfile.mkstemp(prefix='.daily-outcomes-', dir=p.parent)
try:
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(s.replace(anchor, new + anchor, 1))
    shutil.copystat(p, name)
    os.chown(name, p.stat().st_uid, p.stat().st_gid)
    os.replace(name, p)
finally:
    if os.path.exists(name):
        os.unlink(name)
print('DAILY_OUTCOMES_OK', backup)
