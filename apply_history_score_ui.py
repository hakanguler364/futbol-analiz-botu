from pathlib import Path
import shutil
import tempfile
import os

p = Path('/opt/futbol-analiz-botu/index.html')
s = p.read_text(encoding='utf-8')
assert s.count('</body>') == 1 and 'historyScoreSelect' not in s
assert 'id="categoryResults"' in s and 'id="recommendationRows"' in s
markup = r'''<style>[data-history-hidden]{display:none!important}</style>
<script>(()=>{const a=document.getElementById('categoryResults'),b=document.getElementById('recommendationRows');if(!a||!b)return;const box=document.createElement('div');box.innerHTML='<label for="historyScoreSelect">Geçmiş maç puanı</label> <select id="historyScoreSelect"><option value="">Tüm puanlar</option></select><p id="historyScoreInfo"></p>';a.before(box);const q=box.querySelector('select'),info=box.querySelector('p');function filter(){const all=[...a.querySelectorAll('li'),...b.querySelectorAll('li')].map(i=>({i,n:Number((i.textContent.match(/(\d+(?:\.\d+)?) puan/)||[])[1]),ok:!!i.querySelector('b.recommendation-hit,b.recommendation-miss')}));const v=q.value,ns=[...new Set(all.filter(r=>r.ok&&Number.isFinite(r.n)).map(r=>r.n))].sort((a,b)=>b-a);q.replaceChildren(new Option('Tüm puanlar',''),...ns.map(n=>new Option(n+' puan',String(n))));q.value=ns.map(String).includes(v)?v:'';let count=0;for(const r of all){const show=!q.value||r.ok&&r.n===Number(q.value);r.i.toggleAttribute('data-history-hidden',!show);if(show)count++}info.textContent=q.value?count+' kesinleşmiş kayıt (toplamlar tüm arşiv içindir).':''}q.addEventListener('change',filter);const o=new MutationObserver(filter);for(const e of [a,b])o.observe(e,{childList:true,subtree:true});filter()})()</script>'''
backup = Path(tempfile.mkdtemp(prefix='history-score-', dir='/opt/futbol-analiz-backups')) / 'index.html'
shutil.copy2(p, backup)
fd, name = tempfile.mkstemp(prefix='.history-score-', dir=p.parent)
try:
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(s.replace('</body>', markup + '</body>'))
    shutil.copystat(p, name)
    os.chown(name, p.stat().st_uid, p.stat().st_gid)
    os.replace(name, p)
finally:
    if os.path.exists(name):
        os.unlink(name)
print('HISTORY_FILTER_OK', backup)
