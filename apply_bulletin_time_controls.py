from pathlib import Path
import shutil, tempfile, os
root=Path('/opt/futbol-analiz-botu')
report=root/'index.html'
bulletin=root/'iddaa.html'
rs=report.read_text(encoding='utf-8')
bs=bulletin.read_text(encoding='utf-8')
old="<script>(()=>{if(location.pathname.replace(/\\/$/,'')!=='/sonuclar')return;const card=document.getElementById('datePredictionCard'),from=document.getElementById('timeFrom'),to=document.getElementById('timeTo');if(!card||!from||!to||!card.contains(from)||!card.contains(to))return;const group=from.closest('label')?.parentElement;if(group&&group.contains(to)&&!group.querySelector('#matchDate'))group.style.display='none';for(const btn of card.querySelectorAll('button'))if(btn.textContent.trim()==='Tüm Gün')btn.style.display='none';from.value='';to.value='';})()</script><!-- results-time-controls-hidden -->"
style="<style id=\"bulletin-time-controls-hidden\">.bulletin-time-fields,#bulletinAllDay{display:none!important}</style>"
assert rs.count(old)==1
assert bs.count('</head>')==1 and 'bulletin-time-controls-hidden' not in bs
assert 'bulletin-time-fields' in bs and 'bulletinAllDay' in bs and 'bulletinFrom' in bs and 'bulletinTo' in bs
backup=Path(tempfile.mkdtemp(prefix='bulletin-time-controls-',dir='/opt/futbol-analiz-backups'))
for p in (report,bulletin):
    shutil.copy2(p,backup/p.name)
def write(p,text):
    fd,name=tempfile.mkstemp(prefix='.bulletin-ui-',dir=p.parent)
    try:
        with os.fdopen(fd,'w',encoding='utf-8') as f:
            f.write(text)
        shutil.copystat(p,name)
        os.chown(name,p.stat().st_uid,p.stat().st_gid)
        os.replace(name,p)
    finally:
        if os.path.exists(name):
            os.unlink(name)
write(bulletin,bs.replace('</head>',style+'</head>',1))
write(report,rs.replace(old,'',1))
print('BULLETIN_TIME_CONTROLS_OK',backup)
