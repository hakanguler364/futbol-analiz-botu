from pathlib import Path
import shutil, tempfile, os
p = Path('/opt/futbol-analiz-botu/index.html')
s = p.read_text(encoding='utf-8')
assert s.count('</body>')==1 and 'results-time-controls-hidden' not in s
assert 'datePredictionCard' in s and 'timeFrom' in s and 'timeTo' in s
markup = "<script>(()=>{if(location.pathname.replace(/\\/$/,'')!=='/sonuclar')return;const card=document.getElementById('datePredictionCard'),from=document.getElementById('timeFrom'),to=document.getElementById('timeTo');if(!card||!from||!to||!card.contains(from)||!card.contains(to))return;const group=from.closest('label')?.parentElement;if(group&&group.contains(to)&&!group.querySelector('#matchDate'))group.style.display='none';for(const btn of card.querySelectorAll('button'))if(btn.textContent.trim()==='Tüm Gün')btn.style.display='none';from.value='';to.value='';})()</script><!-- results-time-controls-hidden -->"
backup = Path(tempfile.mkdtemp(prefix='result-time-controls-', dir='/opt/futbol-analiz-backups')) / 'index.html'
shutil.copy2(p, backup)
fd, name = tempfile.mkstemp(prefix='.result-time-controls-', dir=p.parent)
try:
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(s.replace('</body>',markup+'</body>'))
    shutil.copystat(p, name)
    os.chown(name, p.stat().st_uid, p.stat().st_gid)
    os.replace(name, p)
finally:
    if os.path.exists(name):
        os.unlink(name)
print('RESULT_TIME_CONTROLS_OK', backup)
