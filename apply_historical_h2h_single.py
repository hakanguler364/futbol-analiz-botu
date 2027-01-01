from pathlib import Path
import shutil,tempfile,os,re,subprocess
p=Path('/opt/futbol-analiz-botu/iddaa.html')
s=p.read_text(encoding='utf-8')
old="  const a=x?[x.home,x.draw,x.away]:[null,null,null],b=x?[x.away,x.draw,x.home]:[null,null,null];\n  const side=(name,stats)=>'<div class=\"hc-h2h-team\"><b>'+esc(name)+'</b><span class=\"hc-h2h-counts\"><span class=\"hc-h2h-win\">'+value(stats[0])+'G</span> <span class=\"hc-h2h-draw\">'+value(stats[1])+'B</span> <span class=\"hc-h2h-loss\">'+value(stats[2])+'M</span></span></div>';\n  return '<div class=\"hc-h2h-section\"><div class=\"hc-h2h-heading\">'+esc(label)+' · '+(x?x.count:0)+' kayıt</div><div class=\"hc-h2h-pair\">'+side(row.home,a)+side(row.away,b)+'</div><div class=\"hc-h2h-extra\">2,5 Üst: '+(x?value(x.over)+'/'+x.count:'—')+'　KG Var: '+(x?value(x.kg)+'/'+x.count:'—')+'</div></div>';"
new="  const a=x?[x.home,x.draw,x.away]:[null,null,null];\n  const counts='<span class=\"hc-h2h-counts\" title=\"Ev sahibi takım açısından\"><span class=\"hc-h2h-win\">'+value(a[0])+'G</span> <span class=\"hc-h2h-draw\">'+value(a[1])+'B</span> <span class=\"hc-h2h-loss\">'+value(a[2])+'M</span></span>';\n  return '<div class=\"hc-h2h-section\"><div class=\"hc-h2h-heading\">'+esc(label)+' · '+(x?x.count:0)+' kayıt</div><div class=\"hc-h2h-pair hc-h2h-single\"><b class=\"hc-h2h-name\">'+esc(row.home)+'</b>'+counts+'<b class=\"hc-h2h-name\">'+esc(row.away)+'</b></div><div class=\"hc-h2h-extra\">2,5 Üst: '+(x?value(x.over)+'/'+x.count:'—')+'　KG Var: '+(x?value(x.kg)+'/'+x.count:'—')+'</div></div>';"
css="\n.hc-h2h-pair.hc-h2h-single{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:4px}\n.hc-h2h-single .hc-h2h-name{min-width:0;overflow-wrap:anywhere;font-size:11px;line-height:1.2}\n.hc-h2h-single .hc-h2h-name:last-child{text-align:right}\n.hc-h2h-single .hc-h2h-counts{text-align:center}\n"
assert s.count(old)==1, 'unexpected H2H layout'
assert '.hc-h2h-pair.hc-h2h-single{' not in s
s=s.replace(old,new,1)
i=s.index('</style>',s.index('compact-historical-card-styles'))
s=s[:i]+css+s[i:]
if shutil.which('node'):
 for script in re.findall(r'<script(?:\s[^>]*)?>(.*?)</script>',s,re.S):
  with tempfile.NamedTemporaryFile('w',suffix='.js',encoding='utf-8') as check:
   check.write(script);check.flush()
   subprocess.run(['node','--check',check.name],check=True)
backup=Path(tempfile.mkdtemp(prefix='historical-h2h-single-',dir='/opt/futbol-analiz-backups'))/p.name
shutil.copy2(p,backup)
fd,name=tempfile.mkstemp(prefix='.h2h-',dir=p.parent)
try:
 with os.fdopen(fd,'w',encoding='utf-8') as f:f.write(s)
 shutil.copystat(p,name)
 os.chown(name,p.stat().st_uid,p.stat().st_gid)
 os.replace(name,p)
finally:
 if os.path.exists(name):os.unlink(name)
print('H2H_SINGLE_OK',backup)
