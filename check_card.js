const fs=require('node:fs'), assert=require('node:assert/strict');
const source=fs.readFileSync('analysis-view.js','utf8');
const render=new Function(source+';return currentAnalysis')();
for (const file of ['iddaa.html','index.html']){
 const page=fs.readFileSync(file,'utf8').replace('/* SHARED_ANALYSIS_VIEW */',()=>source);
 for(const part of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(part[1]);
 assert(page.includes('currentAnalysis('));
}
const data={home:'A',away:'B',sections:{},view:{html:'LEGACY'},prematch:{scores:{ms1:50,ms0:30,ms2:20,half05:79},ready:{ms1:true,ms0:true,ms2:true,half05:true}}};
const view=render(data,null);
assert(!view.html.includes('LEGACY'));
assert(view.html.includes('Maç öncesi puanları'));
assert(view.html.includes('>50</strong>')&&view.html.includes('>79</strong>'));
assert.throws(()=>render({view:data.view},null),/Kart sürümü/);
assert.equal(render({view},null),view);
assert.equal(render(data,[]).html,'');
assert(!render(data,['h2h']).html.includes('MS1'));
console.log('Card checks passed');

for(const [panel,limit,min] of [['h2h',10,7],['venue',5,5]]){
 for(let n=0;n<=limit;n++)for(let yes=0;yes<=n;yes++){
  const games=Array.from({length:n},(_,i)=>({date:'2026-11-'+(10+i),home_goals:1,away_goals:Number(i<yes),at_home:true}));
  const html=render({...data,sections:{head_to_head_last10:{games}}},[panel]).html;
  for(const [label,k] of [['KG Var',yes],['KG Yok',n-yes]]){
   if(!n){assert(!html.includes(label+' 0/0'));continue;}
   const color=k>=min?'#75e8a6;color:#102026':'#ac2038;color:#fff';
   assert(html.includes(color+'">'+label+' '+k+'/'+n+' · %'+Math.round(100*k/n)),panel+' '+label+' '+k+'/'+n);
  }
 }
}
console.log('KG checks passed');
