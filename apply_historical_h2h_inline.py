from pathlib import Path
import shutil,tempfile,os,re,subprocess
p=Path('/opt/futbol-analiz-botu/iddaa.html')
s=p.read_text(encoding='utf-8')
old=" const rivalryBlock=(label,x)=>{\n  const a=x?[x.home,x.draw,x.away]:[null,null,null],b=x?[x.away,x.draw,x.home]:[null,null,null];\n  return block(label+' · '+(x?x.count:0)+' kayıt',[[row.home,a],[row.away,b]])+\n   '<tr class=\"hc-extra\"><td colspan=\"4\">2,5 Üst: '+(x?value(x.over)+'/'+x.count:'—')+'　KG Var: '+(x?value(x.kg)+'/'+x.count:'—')+'</td></tr>';\n };\n const rivalry='<div class=\"hc-panel hc-rivalry\"><table><thead><tr><th>H2H</th><th>G</th><th>B</th><th>M</th></tr></thead><tbody>'+\n  rivalryBlock('GENEL SON 10',c.h2h[0])+rivalryBlock('EV SAHASI SON 5',c.h2h[1])+'</tbody></table></div>';\n"
new=" const rivalryBlock=(label,x)=>{\n  const a=x?[x.home,x.draw,x.away]:[null,null,null],b=x?[x.away,x.draw,x.home]:[null,null,null];\n  const side=(name,stats)=>'<div class=\"hc-h2h-team\"><b>'+esc(name)+'</b><span class=\"hc-h2h-counts\"><span class=\"hc-h2h-win\">'+value(stats[0])+'G</span> <span class=\"hc-h2h-draw\">'+value(stats[1])+'B</span> <span class=\"hc-h2h-loss\">'+value(stats[2])+'M</span></span></div>';\n  return '<div class=\"hc-h2h-section\"><div class=\"hc-h2h-heading\">'+esc(label)+' · '+(x?x.count:0)+' kayıt</div><div class=\"hc-h2h-pair\">'+side(row.home,a)+side(row.away,b)+'</div><div class=\"hc-h2h-extra\">2,5 Üst: '+(x?value(x.over)+'/'+x.count:'—')+'　KG Var: '+(x?value(x.kg)+'/'+x.count:'—')+'</div></div>';\n };\n const rivalry='<div class=\"hc-panel hc-rivalry hc-h2h-inline\">'+rivalryBlock('GENEL SON 10',c.h2h[0])+rivalryBlock('EV SAHASI SON 5',c.h2h[1])+'</div>';\n"
css="\n.hc-h2h-inline{display:grid;gap:4px}\n.hc-h2h-section+ .hc-h2h-section{border-top:1px solid #35536d;padding-top:3px}\n.hc-h2h-heading{color:#93c5fd;font-size:10px;font-weight:700}\n.hc-h2h-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:6px;margin:2px 0}\n.hc-h2h-team{display:flex;align-items:center;justify-content:space-between;gap:4px;min-width:0;flex-wrap:wrap}\n.hc-h2h-team b{font-size:11px;min-width:0;overflow-wrap:anywhere;line-height:1.2}\n.hc-h2h-team:last-child{flex-direction:row-reverse;text-align:right;justify-content:space-between;border-left:1px solid #35536d;padding-left:5px}\n.hc-h2h-counts{white-space:nowrap;font-size:10px;font-weight:700;letter-spacing:.1px}\n.hc-h2h-win{color:#86efac}.hc-h2h-draw{color:#fcd34d}.hc-h2h-loss{color:#fca5a5}\n.hc-h2h-extra{font-size:10px;text-align:center;color:#cbd5e1}\n"
assert s.count(old)==1, 'unexpected H2H layout'
assert '.hc-h2h-inline{' not in s
s=s.replace(old,new,1)
i=s.index('</style>',s.index('compact-historical-card-styles'))
s=s[:i]+css+s[i:]
if shutil.which('node'):
 for script in re.findall(r'<script(?:\s[^>]*)?>(.*?)</script>',s,re.S):
  with tempfile.NamedTemporaryFile('w',suffix='.js',encoding='utf-8') as check:
   check.write(script);check.flush()
   subprocess.run(['node','--check',check.name],check=True)
backup=Path(tempfile.mkdtemp(prefix='historical-h2h-inline-',dir='/opt/futbol-analiz-backups'))/p.name
shutil.copy2(p,backup)
fd,name=tempfile.mkstemp(prefix='.h2h-',dir=p.parent)
try:
 with os.fdopen(fd,'w',encoding='utf-8') as f:f.write(s)
 shutil.copystat(p,name)
 os.chown(name,p.stat().st_uid,p.stat().st_gid)
 os.replace(name,p)
finally:
 if os.path.exists(name):os.unlink(name)
print('H2H_INLINE_OK',backup)
