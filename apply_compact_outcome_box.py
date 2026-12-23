from pathlib import Path
import shutil, tempfile, os
p = Path('/opt/futbol-analiz-botu/index.html')
s = p.read_text(encoding='utf-8')
pairs = [["footer.style.cssText='margin-top:12px;padding:10px;border:1px solid #526785;border-radius:8px;display:grid;gap:6px';","footer.style.cssText='margin-top:8px;padding:4px;background:#1e293b;color:#fff;border-radius:5px;display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;font-size:11px;line-height:1.3';"],["title.textContent='Genel toplam · '+total+' tahmin';","title.textContent=total+' Tahmin';title.style.cssText='font-size:11px;font-weight:600;white-space:nowrap';"],["line.style.cssText='display:flex;flex-wrap:wrap;gap:8px 16px;font-weight:bold';","line.style.cssText='display:flex;flex:1;gap:4px;font-size:11px;font-weight:600;min-width:0';"],["item.textContent=pct(n)+' '+label+' ('+n+')';","item.style.cssText='flex:1;text-align:center;white-space:nowrap;padding:4px;border-radius:4px;color:#fff;font-size:11px;font-weight:600;line-height:1.3;background:'+(cls==='recommendation-hit'?'#15803d':'#dc2626');item.textContent=(cls==='recommendation-hit'?'✓ ':'✕ ')+pct(n)+' '+label;"],["meta.textContent='Kesinleşen: '+settled+' · Bekleyen: '+totals.pending+'. Aynı maçın farklı tahminleri ayrı kayıttır.';","meta.style.cssText='flex-basis:100%;font-size:10px;color:#cbd5e1';meta.textContent=(totals.pending?'Kesinleşen: '+settled+' · Bekleyen: '+totals.pending+' · ':'')+'Aynı maçın farklı tahminleri ayrı sayılır.';"]]
assert 'dailyOverallOutcome' in s
for old, new in pairs:
    assert s.count(old) == 1, old
    s = s.replace(old, new, 1)
backup = Path(tempfile.mkdtemp(prefix='compact-outcomes-', dir='/opt/futbol-analiz-backups')) / 'index.html'
shutil.copy2(p, backup)
fd, name = tempfile.mkstemp(prefix='.compact-outcomes-', dir=p.parent)
try:
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(s)
    shutil.copystat(p, name)
    os.chown(name, p.stat().st_uid, p.stat().st_gid)
    os.replace(name, p)
finally:
    if os.path.exists(name):
        os.unlink(name)
print('COMPACT_OUTCOMES_OK', backup)
