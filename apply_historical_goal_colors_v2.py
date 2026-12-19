from pathlib import Path
import shutil,tempfile,os,re,subprocess
p=Path('/opt/futbol-analiz-botu/iddaa.html')
s=p.read_text(encoding='utf-8')
for old,new in [[" const tableRow=(name,stats)=>'<tr><td>'+esc(name)+'</td>'+stats.map(n=>'<td>'+value(n)+'</td>').join('')+'</tr>';"," const goalClass=(played,goals,index)=>{\n  if(index===0)return !Number.isInteger(played)||played<0?' class=\"hc-goals-negative\"':'';\n  if(!Number.isInteger(played)||played<0||!Number.isInteger(goals)||goals<0)return ' class=\"hc-goals-negative\"';\n  if(goals===played)return '';\n  if(played===0)return ' class=\"hc-goals-negative\"';\n  const positive=index===1?goals>played:goals<played;\n  return positive?' class=\"hc-goals-positive\"':' class=\"hc-goals-negative\"';\n };\n const tableRow=(name,stats)=>'<tr><td>'+esc(name)+'</td>'+stats.map((n,i)=>'<td'+goalClass(stats[0],n,i)+'>'+value(n)+'</td>').join('')+'</tr>';"],[".hc-card .hc-panel:not(.hc-rivalry) tr>:nth-child(3){color:#86efac} .hc-card .hc-panel:not(.hc-rivalry) tr>:nth-child(4){color:#fca5a5}",".hc-card .hc-panel:not(.hc-rivalry) td.hc-goals-positive{color:#86efac} .hc-card .hc-panel:not(.hc-rivalry) td.hc-goals-negative{color:#fca5a5}"]]:
 assert s.count(old)==1, old
 s=s.replace(old,new,1)
if shutil.which('node'):
 for script in re.findall(r'<script(?:\s[^>]*)?>(.*?)</script>',s,re.S):
  with tempfile.NamedTemporaryFile('w',suffix='.js',encoding='utf-8') as check:
   check.write(script);check.flush()
   subprocess.run(['node','--check',check.name],check=True)
backup=Path(tempfile.mkdtemp(prefix='historical-goal-colors-',dir='/opt/futbol-analiz-backups'))/p.name
shutil.copy2(p,backup)
fd,name=tempfile.mkstemp(prefix='.goal-colors-',dir=p.parent)
try:
 with os.fdopen(fd,'w',encoding='utf-8') as f:f.write(s)
 shutil.copystat(p,name)
 os.chown(name,p.stat().st_uid,p.stat().st_gid)
 os.replace(name,p)
finally:
 if os.path.exists(name):os.unlink(name)
print('GOAL_COLORS_OK',backup)
