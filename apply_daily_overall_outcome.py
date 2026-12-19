from pathlib import Path
import shutil, tempfile, os
p = Path('/opt/futbol-analiz-botu/index.html')
s = p.read_text(encoding='utf-8')
anchor = " daily.append(heading,note);\n if(all.length)daily.append(table);else{const empty=document.createElement('p');empty.textContent='Kayıtlı tahmin bulunamadı.';daily.append(empty);}\n fragment.append(daily);"
new = " daily.append(heading,note);\n if(all.length){\n  daily.append(table);\n  const totals=all.reduce((a,c)=>({hit:a.hit+Number(c.hits),miss:a.miss+Number(c.misses),pending:a.pending+Number(c.pending)}),{hit:0,miss:0,pending:0});\n  const settled=totals.hit+totals.miss,total=settled+totals.pending;\n  const pct=n=>settled?'%'+fmt.format(100*n/settled):'—';\n  const footer=document.createElement('div');\n  footer.id='dailyOverallOutcome';\n  footer.style.cssText='margin-top:12px;padding:10px;border:1px solid #526785;border-radius:8px;display:grid;gap:6px';\n  const title=document.createElement('strong');\n  title.textContent='Genel toplam · '+total+' tahmin';\n  const line=document.createElement('div');\n  line.style.cssText='display:flex;flex-wrap:wrap;gap:8px 16px;font-weight:bold';\n  for(const [label,n,cls] of [['Tuttu',totals.hit,'recommendation-hit'],['Yattı',totals.miss,'recommendation-miss']]){\n   const item=document.createElement('span');\n   item.className='recommendation-badge '+cls;\n   item.textContent=pct(n)+' '+label+' ('+n+')';\n   line.append(item);\n  }\n  const meta=document.createElement('small');\n  meta.textContent='Kesinleşen: '+settled+' · Bekleyen: '+totals.pending+'. Aynı maçın farklı tahminleri ayrı kayıttır.';\n  footer.append(title,line,meta);daily.append(footer);\n }else{const empty=document.createElement('p');empty.textContent='Kayıtlı tahmin bulunamadı.';daily.append(empty);}\n fragment.append(daily);"
assert s.count(anchor) == 1 and 'dailyOverallOutcome' not in s
backup = Path(tempfile.mkdtemp(prefix='daily-overall-', dir='/opt/futbol-analiz-backups')) / 'index.html'
shutil.copy2(p, backup)
fd, name = tempfile.mkstemp(prefix='.daily-overall-', dir=p.parent)
try:
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(s.replace(anchor, new, 1))
    shutil.copystat(p, name)
    os.chown(name, p.stat().st_uid, p.stat().st_gid)
    os.replace(name, p)
finally:
    if os.path.exists(name):
        os.unlink(name)
print('DAILY_OVERALL_OK', backup)
