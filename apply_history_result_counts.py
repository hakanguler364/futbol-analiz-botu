from pathlib import Path
import shutil, tempfile, os

p = Path('/opt/futbol-analiz-botu/index.html')
s = p.read_text(encoding='utf-8')
old = "info.textContent=q.value?count+' kesinleşmiş kayıt (toplamlar tüm arşiv içindir).':''"
new = "const visible=all.filter(r=>!r.i.hasAttribute('data-history-hidden')),hit=visible.filter(r=>r.i.querySelector('b.recommendation-hit')).length,miss=visible.filter(r=>r.i.querySelector('b.recommendation-miss')).length;const pending=visible.length-hit-miss;info.textContent=(!q.value?'Listelenen kayıtlar':q.value+' puanlı kesinleşmiş kayıtlar')+' · Toplam: '+visible.length+' · ✓ Tuttu: '+hit+' · ✕ Yattı: '+miss+(!q.value?' · Bekleyen / belirsiz: '+pending:'')"
assert s.count(old) == 1 and 'historyScoreSelect' in s
backup = Path(tempfile.mkdtemp(prefix='history-results-', dir='/opt/futbol-analiz-backups')) / 'index.html'
shutil.copy2(p, backup)
fd, name = tempfile.mkstemp(prefix='.history-results-', dir=p.parent)
try:
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(s.replace(old, new, 1))
    shutil.copystat(p, name)
    os.chown(name, p.stat().st_uid, p.stat().st_gid)
    os.replace(name, p)
finally:
    if os.path.exists(name):
        os.unlink(name)
print('HISTORY_RESULTS_OK', backup)
