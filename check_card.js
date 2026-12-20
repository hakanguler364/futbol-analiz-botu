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
