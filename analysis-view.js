const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({
'&':'&amp;','<':'&lt;','>':'&gt;',
'"':'&quot;',"'":'&#39;'
}[c]));

function matchResultScores(home,away,h2h){
 const hg=home?.games||[],ag=away?.games||[];
 const validGoals=x=>x&&Number.isFinite(x.count)&&x.count>=5&&Number.isFinite(x.scored)&&Number.isFinite(x.conceded);
 if(!validGoals(home)||!validGoals(away)||hg.length<3||ag.length<3)return {ms1:null,ms0:null,ms2:null,note:'Yeterli doğrulanmış maç verisi yok'};
 const ha=home.scored/home.count,hc=home.conceded/home.count,aa=away.scored/away.count,ac=away.conceded/away.count;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const recent=x=>x.slice(0,5),wins=x=>x.filter(g=>g.scored>g.conceded).length/x.length,draws=x=>x.filter(g=>g.scored===g.conceded).length/x.length;
 const hr=recent(hg),ar=recent(ag),hv=hg.filter(g=>g.venue==='home').slice(0,5),av=ag.filter(g=>g.venue==='away').slice(0,5);
 const venueStats=games=>({count:games.length,scored:games.reduce((n,g)=>n+Number(g.scored),0),conceded:games.reduce((n,g)=>n+Number(g.conceded),0)});
 const homeVenue=venueStats(hg.filter(g=>g.venue==='home'&&Number.isFinite(g.scored)&&Number.isFinite(g.conceded)));
 const awayVenue=venueStats(ag.filter(g=>g.venue==='away'&&Number.isFinite(g.scored)&&Number.isFinite(g.conceded)));
 const venueGoalsReady=homeVenue.count>=3&&awayVenue.count>=3;
 const vhAttack=venueGoalsReady?homeVenue.scored/homeVenue.count:ha;
 const vhConcede=venueGoalsReady?homeVenue.conceded/homeVenue.count:hc;
 const vaAttack=venueGoalsReady?awayVenue.scored/awayVenue.count:aa;
 const vaConcede=venueGoalsReady?awayVenue.conceded/awayVenue.count:ac;
 const generalGoalEdge=clamp(.5+(ha-aa)*.23+(ac-hc)*.23);
 const venueGoalEdge=clamp(.5+(vhAttack-vaAttack)*.23+(vaConcede-vhConcede)*.23);
 const homeEdge=venueGoalsReady? .35*generalGoalEdge+.65*venueGoalEdge:generalGoalEdge;
 const formEdge=clamp(.5+(wins(hr)-wins(ar))*.5);
 const venueEdge=hv.length>=3&&av.length>=3?clamp(.5+(wins(hv)-wins(av))*.5):.5;
 const venueH=h2h?.venue_last5?.count>=3?h2h.venue_last5:null;
 const h2hData=h2h?.count>=5?h2h:null;
 const h2hEdge=h2hData?clamp((h2hData.home_wins+.5*h2hData.draws)/h2hData.count):.5;
 const venueH2hEdge=venueH?clamp((venueH.home_wins+.5*venueH.draws)/venueH.count):.5;
 const recentH2h=h2h?.games?.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,5)||[];
 const recentH2hEdge=recentH2h.length>=3?clamp((recentH2h.filter(g=>g.winner==='home').length+.5*recentH2h.filter(g=>g.winner==='draw').length)/recentH2h.length):.5;
 const edge=clamp(.5+(homeEdge-.5)*.35+(formEdge-.5)*.15+(venueEdge-.5)*.15+(h2hEdge-.5)*.15+(venueH2hEdge-.5)*.1+(recentH2hEdge-.5)*.1);
 const attackClose=clamp(1-Math.abs(vhAttack-vaAttack)/1.2),defenseClose=clamp(1-Math.abs(vhConcede-vaConcede)/1.2);
 const recentDraw=(draws(hr)+draws(ar))/2;
 const h2hDraw=h2hData?h2hData.draws/h2hData.count:null;
 const venueDraw=hv.length>=3&&av.length>=3?(draws(hv)+draws(av))/2:null;
 const weighted=[[attackClose,25],[defenseClose,20],[recentDraw,25],[h2hDraw,20],[venueDraw,10]].filter(([v])=>v!==null);
 const drawEvidence=weighted.reduce((t,[v,w])=>t+v*w,0)/weighted.reduce((t,[v,w])=>t+w,0);
 // Independent model points, not probabilities; high draw evidence reduces winner confidence.
 const draw=clamp(drawEvidence);
 const winnerScale=1-.55*draw;
 const breakdown={homeScored:ha,homeConceded:hc,awayScored:aa,awayConceded:ac,homeVenueCount:homeVenue.count,awayVenueCount:awayVenue.count,homeVenueScored:homeVenue.count?homeVenue.scored/homeVenue.count:null,homeVenueConceded:homeVenue.count?homeVenue.conceded/homeVenue.count:null,awayVenueScored:awayVenue.count?awayVenue.scored/awayVenue.count:null,awayVenueConceded:awayVenue.count?awayVenue.conceded/awayVenue.count:null,venueGoalsReady};
 return {breakdown,ms1:Math.round(100*edge*winnerScale),ms0:Math.round(100*draw),ms2:Math.round(100*(1-edge)*winnerScale),note:(h2hData?'İkili rekabet: '+h2hData.home_wins+' ev galibiyeti · '+h2hData.draws+' beraberlik · '+h2hData.away_wins+' dep galibiyeti ('+h2hData.count+' maç). ':'İkili rekabet verisi sınırlı. ')+(venueGoalsReady?'İç/dış saha gol verisi ağırlığı %65. ':'İç/dış saha gol verisi yetersiz; genel ortalamalar kullanıldı. ')+'Model puanı · olasılık değildir'};
}
function matchResultCards(p){
 const entries=[['MS 1','Ev sahibi',p.ms1],['MS 0','Beraberlik',p.ms0],['MS 2','Deplasman',p.ms2]];
 const cards=entries.map(([label,name,score])=>{
  if(!Number.isFinite(score))return '';
  return '<div class="ms-score-item"><b>'+label+'</b><small>'+name+'</small><strong style="color:'+predictionColor(score)+'">'+score+'</strong><small>puan</small></div>';
 }).join('');
 return cards?'<div class="ms-score-grid">'+cards+'</div>':'';
}
function matchResultPanel(scores){
 return '<div class="panel full"><h3>🏆 Maç Sonucu (90 Dakika)</h3>'+matchResultCards(scores)+'</div>';
}

function predictionColor(p){return p>=50?'#34e981':'#ff7889';}
function analysisView(r, enabled, archive=null, fixture=null) {
const a=r.sections?.home_last5,b=r.sections?.away_last5;
const h=r.sections?.head_to_head_last10;
const validHalf=g=>['scored','conceded'].every(k=>Number.isInteger(g[k])&&
 Number.isInteger(g['first_half_'+k])&&g['first_half_'+k]>=0&&g['first_half_'+k]<=g[k]);
const mismatch=[a,b].some((section,i)=>{
 const total=r.season_goals?.[i?'away':'home'];
 return total&&['count','scored','conceded'].some(k=>section?.[k]!==total[k]);
});
const venueCount=(section,venue,half)=>{const rows=(section?.venue_games||section?.games||[]).filter(x=>x.venue===venue);return rows.filter(x=>!half||validHalf(x)).length;};
const counts={
 home:venueCount(a,'home',false),
 away:venueCount(b,'away',false),
 homeHalf:venueCount(a,'home',true),
 awayHalf:venueCount(b,'away',true)
};
const limitedMatchData=Math.min(...Object.values(counts))<8;
const color=p=>p>=75?'#34e981':p>=50?'#ffcf56':'#ff7889';
const scoreClass=p=>p>=75?'score-green':p>=50?'score-yellow':'score-red';
const metric=(label,value)=>'<div class="metric"><span>'+label+'</span><b>'+value+'</b></div>';
const bar=(label,p)=>{if(p===null)return '';const v=Math.max(0,Math.min(99,Math.round(p)));return '<div class="metric"><span>'+label+'</span><b class="'+scoreClass(v)+'">'+v+' puan</b></div><div class="bar-track"><div class="bar-fill" style="width:'+v+'%;background:'+color(v)+'"></div></div>';};
const valid=s=>s&&s.data_scope!=='season'&&Number.isFinite(s.count)&&s.count>0;
const pct=(s,venue,field)=>{const g=(s?.venue_games||s?.games||[]).filter(x=>x.venue===venue&&validHalf(x)&&Number.isFinite(x[field]));return g.length?Math.round(100*g.filter(x=>x[field]>0).length/g.length):null;};
const goalCountValid=value=>Number.isInteger(value)&&value>=0;
const verifiedVenueGames=(section,venue,scored,conceded)=>
 (section?.venue_games||section?.games||[]).filter(game=>
  game.venue===venue&&(scored==="scored"||validHalf(game))&&goalCountValid(game[scored])&&goalCountValid(game[conceded]));
const homeHalf=verifiedVenueGames(a,'home','first_half_scored','first_half_conceded');
const awayHalf=verifiedVenueGames(b,'away','first_half_scored','first_half_conceded');
const averageHalf=games=>games.reduce((sum,game)=>sum+game.first_half_scored+game.first_half_conceded,0)/games.length;
const homeReady=!mismatch&&homeHalf.length>=5&&homeHalf.length===counts.home;
const awayReady=!mismatch&&awayHalf.length>=5&&awayHalf.length===counts.away;
const lambda=homeReady&&awayReady?(averageHalf(homeHalf)+averageHalf(awayHalf))/2:null;
const fullCounts=[verifiedVenueGames(a,'home','scored','conceded').length,
 verifiedVenueGames(b,'away','scored','conceded').length];
const fullDataReady=(section,count)=>valid(section)&&section.count>=5&&
 goalCountValid(section.scored)&&goalCountValid(section.conceded)&&count>=5;

const poissonOver=(l,k)=>l===null?null:100*(1-Math.exp(-l)*Array.from({length:k+1},(_,i)=>{let factorial=1;for(let j=2;j<=i;j++)factorial*=j;return Math.pow(l,i)/factorial;}).reduce((x,y)=>x+y,0));
const fullLambda=!mismatch&&fullDataReady(a,fullCounts[0])&&fullDataReady(b,fullCounts[1])?((a.scored+a.conceded)/a.count+(b.scored+b.conceded)/b.count)/2:null;
const avg=(s,field)=>valid(s)?(s[field]/s.count):null;
const fmtAvg=v=>v===null?'':v.toFixed(2).replace('.',',');
const goalValueColor=v=>v===null?'':v>1?'score-green':v<1?'score-red':'';
const rankedTeam=(team,side)=>{
 const rank=r.standings?.[side];
 const label=Number.isInteger(rank)&&rank>0?rank+'. ':'';
 return '<span data-league-rank="'+side+'">'+label+'</span>'+esc(team);
};
const goalTableHeader='<table class="compact-table"><tr><th>Takım</th><th>Oynanan maç</th><th>Attı</th><th>Yedi</th><th>Ort. Attı</th><th>Ort. Yedi</th></tr>';
const halfTeams=[[r.home,'home','İç saha',homeHalf],[r.away,'away','Dış saha',awayHalf]];
const halfRows=halfTeams.map(([team,side,venue,games])=>{
  const rate=field=>{
   if(!games.length)return '—';
   const n=games.filter(g=>g[field]>0).length;
   const p=Math.round(100*n/games.length);
   return '<strong style="color:'+(p>=75?'#34e981':'#ff8796')+'">%'+p+'</strong> <small>('+n+'/'+games.length+')</small>';
  };
  const scored=games.reduce((sum,game)=>sum+game.first_half_scored,0);
  const conceded=games.reduce((sum,game)=>sum+game.first_half_conceded,0);
  return '<tr><td><b class="team-name-'+side+'">'+rankedTeam(team,side)+' · '+venue+'</b></td>'+
   '<td>'+counts[side]+'<br><small>İY skoru: '+games.length+'</small></td>'+(games.length?
   '<td class="'+goalValueColor(scored/games.length)+'">'+scored+'</td>'+
   '<td class="'+goalValueColor(conceded/games.length)+'">'+conceded+'</td><td>'+fmtAvg(scored/games.length)+'</td><td>'+fmtAvg(conceded/games.length)+'</td>'
   :'<td colspan="4">—</td>')+'</tr><tr><td colspan="3">İY gol atma '+rate('first_half_scored')+'</td><td colspan="3">İY gol yeme '+rate('first_half_conceded')+'</td></tr>';
 }).join('');
const halfMatchDetails=halfTeams.filter(([, , ,games])=>games.length)
 .map(([name,side,venue,games])=>'<h4 class="team-name-'+side+'">'+esc(name)+' · '+venue+'</h4>'+games.map(game=>{
  const home=side==='home';
  const opponent=game.opponent||'Rakip adı bilinmiyor';
  const homeGoals=home?game.first_half_scored:game.first_half_conceded;
  const awayGoals=home?game.first_half_conceded:game.first_half_scored;
  return '<div class="half-detail-row"><span>'+esc(game.date||'')+'</span><span>'+
   '<strong class="team-name-home">'+esc(home?name:opponent)+'</strong> <b>'+homeGoals+'–'+awayGoals+'</b> '+
   '<strong class="team-name-away">'+esc(home?opponent:name)+'</strong></span></div>';
 }).join('')).join('');
const overIndicatorStatus=(average,threshold)=>average===null?'unavailable':average>threshold?'positive':'below';
const overIndicatorCard=(label,average,threshold,detail='')=>{
 const status=overIndicatorStatus(average,threshold);
 return '<div class="system-prediction-item '+status+'"><b>'+label+'</b>'+
  (detail?'<span>'+detail+'</span>':'')+'</div>';
};
const halfIndicator=lambda;
const halfMini=(counts.home||counts.away)?'<div class="panel half-mini-panel"><h3>⏱ İlk Yarı Gol Analizi</h3>'+
 goalTableHeader+
 halfRows+'</table>'+(halfMatchDetails?'<details class="half-detail"><summary>Maçları gör</summary>'+halfMatchDetails+'</details>':'')+'</div>':'';
const season=r.season_goals;
const seasonOK=valid(season?.home)&&valid(season?.away);
const incomplete=!seasonOK||[a,b].some((x,i)=>['count','scored','conceded'].some(k=>x?.[k]!==season[i?'away':'home'][k]));
const seasonWarning=incomplete?'<div class="data-warning amber">'+(seasonOK?'Maç geçmişi sezon tablosuyla uyuşmuyor. Yeni puan hesaplanmadı.':'Sezon toplamı doğrulanamadı. Yalnızca mevcut maçlar gösteriliyor.')+'</div>':'';
const goalsPanel='<div class="panel"><h3>⚽ Gol İstatistikleri '+(seasonOK?'(Lig sezonu)':'(Mevcut maçlar)')+'</h3>'+seasonWarning+goalTableHeader+[[r.home,seasonOK?season.home:a],[r.away,seasonOK?season.away:b]].map(([n,x])=>'<tr><td><b class="team-name-'+(n===r.home?'home':'away')+'">'+rankedTeam(n,n===r.home?'home':'away')+'</b></td><td>'+(x?.count??'')+'</td><td class="'+goalValueColor(avg(x,'scored'))+'">'+(valid(x)?x.scored:'—')+'</td><td class="'+goalValueColor(avg(x,'conceded'))+'">'+(valid(x)?x.conceded:'—')+'</td><td>'+fmtAvg(avg(x,'scored'))+'</td><td>'+fmtAvg(avg(x,'conceded'))+'</td></tr>').join('')+'</table></div>';
const venueSummary=(s,venue)=>{const g=(s?.venue_games||s?.games||[]).filter(x=>x.venue===venue).slice(0,5);return g.length?g.filter(x=>x.scored>x.conceded).length+'G '+g.filter(x=>x.scored===x.conceded).length+'B '+g.filter(x=>x.scored<x.conceded).length+'M':'';};
const venuePerformance=(s,venue)=>{const g=(s?.venue_games||s?.games||[]).filter(x=>x.venue===venue&&Number.isFinite(x.scored)&&Number.isFinite(x.conceded)).slice(0,5);if(g.length<5)return '';const wins=g.filter(x=>x.scored>x.conceded).length,losses=g.filter(x=>x.scored<x.conceded).length,draws=g.filter(x=>x.scored===x.conceded).length;if(draws>=3)return '<span class="muted">Performansı dengeli (beraberlik ağırlıklı)</span>';return wins>=3&&wins>losses?'<span class="score-green">Performansı yüksek</span>':losses>=3&&losses>wins?'<span class="score-red">Performansı düşük</span>':'<span class="muted">Performansı dengeli</span>';};
const avgPanel='<div class="panel"><h3>🏠 Kendi Sahası / Deplasman (Son 5)</h3>'+metric('<span class="team-name-home">'+esc(r.home)+'</span> (Ev)',venueSummary(a,'home')+' · '+venuePerformance(a,'home'))+metric('<span class="team-name-away">'+esc(r.away)+'</span> (Dep)',venueSummary(b,'away')+' · '+venuePerformance(b,'away'))+'</div>';
const orderedH2hGames=(h?.games||[]).filter(game=>
 (!r.date||game.date<r.date.slice(0,10))&&
 /^\d{4}-\d{2}-\d{2}$/.test(game.date)&&goalCountValid(game.home_goals)&&goalCountValid(game.away_goals)
).sort((left,right)=>right.date.localeCompare(left.date));
const recentH2hGames=orderedH2hGames.slice(0,10);
const venueH2hGames=orderedH2hGames.filter(game=>game.at_home===true).slice(0,5);
const countH2h=predicate=>recentH2hGames.filter(predicate).length;
const latestH2h={
 count:recentH2hGames.length,
 home_wins:countH2h(game=>game.home_goals>game.away_goals),
 away_wins:countH2h(game=>game.away_goals>game.home_goals),
 draws:countH2h(game=>game.home_goals===game.away_goals),
 over25:countH2h(game=>game.home_goals+game.away_goals>=3),
 kg_var:countH2h(game=>game.home_goals>0&&game.away_goals>0)
};
const h2hHalfStats=(games,requiredGames,threshold)=>{
 const verified=games.filter(game=>Array.isArray(game.half_goals)&&
  game.half_goals.length===2&&game.half_goals.every(goalCountValid)&&
  game.half_goals[0]<=game.home_goals&&game.half_goals[1]<=game.away_goals);
 const over=verified.filter(game=>game.half_goals[0]+game.half_goals[1]>0).length;
 const bonus=verified.length===requiredGames&&over>=threshold?0.25:0;
 return {over,verified:verified.length,bonus};
};
const generalH2hHalf=h2hHalfStats(recentH2hGames,10,7);
const venueH2hHalf=h2hHalfStats(venueH2hGames,5,4);
const h2hHalfBonus=generalH2hHalf.bonus+venueH2hHalf.bonus;
const formatBonus=bonus=>'+'+bonus.toFixed(2).replace('.',',');
const halfBonusLabel='İkili rekabet katkısı';
const h2hHalfRow=(stats,requiredGames)=>{
 const label='İY 0,5 Üst';
 if(!stats.verified) return metric(label,'Devre skoru doğrulanamadı');
 const detail=stats.over+'/'+stats.verified+' · '+stats.verified+'/'+requiredGames+
  ' devre skoru doğrulandı · '+formatBonus(stats.bonus);
 if(stats.verified!==requiredGames) return metric(label,detail);
 const colors=stats.bonus>0?'background:#75e8a6;color:#102026':'background:#000;color:#fff';
 return '<div class="metric" style="'+colors+
  ';border-radius:5px;padding:5px 8px"><span>'+label+'</span><b>'+detail+'</b></div>';
};
const fullOverBonus=latestH2h.count===10&&latestH2h.over25>=7?0.5:0;
const fullOverIndicator=fullLambda===null?null:fullLambda+fullOverBonus;
const halfOverIndicator=halfIndicator===null?null:halfIndicator+h2hHalfBonus;
const drawRate=latestH2h.count?Math.round(100*latestH2h.draws/latestH2h.count):null;
const drawAlert=latestH2h.count>=5&&drawRate>=50;
const h2hNotice=latestH2h.count<10
 ?'<div class="data-warning amber">⚠️ Kendi aralarında oynadığı doğrulanmış maç sayısı yetersiz. <span>'+latestH2h.count+'/10 maç</span></div>'
 :'';
const rivalryLabel=(x)=>{if(!x?.count)return '';const w=Number(x.home_wins)||0,d=Number(x.draws)||0,l=Number(x.away_wins)||0;if(d>=Math.ceil(x.count*.5)||Math.abs(w-l)<=1)return 'İkili rekabet dengeli';return w>l?'Ev sahibi galibiyet üstünlüğü':'Deplasman galibiyet üstünlüğü';};
const rivalryTag=(x)=>!x?.count?'':'<div class="metric"><span>📈 Galibiyet performansı</span><b>'+rivalryLabel(x)+'</b></div>';
const rivalryRecent=(games,venueOnly=false)=>{const sorted=(Array.isArray(games)?games:[]).filter(g=>g&&/^\d{4}-\d{2}-\d{2}/.test(String(g.date||''))&&['home','away','draw'].includes(g.winner)&&(!venueOnly||g.at_home===true)).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5);if(!sorted.length)return '';const hw=sorted.filter(g=>g.winner==='home').length,aw=sorted.filter(g=>g.winner==='away').length,d=sorted.length-hw-aw;const label=d>=3||hw===aw?'Dengeli':hw>aw?'Ev sahibi üstün':'Deplasman üstün';const first=sorted[0].winner;let streak=0;if(first!=='draw'){for(const g of sorted){if(g.winner!==first)break;streak++;}}return '<div class="metric"><span>Son '+sorted.length+' ikili maç</span><b>'+hw+'G Ev · '+d+'B · '+aw+'G Dep — '+label+'</b></div>'+(streak>=2?'<div class="metric"><span>🔥 Güncel galibiyet serisi</span><b>'+(first==='home'?'Ev sahibi':'Deplasman')+' üst üste '+streak+' galibiyet</b></div>':'<div class="metric"><span>Güncel galibiyet serisi</span><b>Yok</b></div>');};
const h2hCountRow=(label,count,total=latestH2h.count,threshold=7,percentage=false)=>{
 const green=count>=threshold;
 return '<div class="metric"'+(green?' style="background:#75e8a6;color:#102026;border-radius:5px;padding:5px 8px"':'')+
  '><span>'+label+'</span><b class="'+(green?'':'score-red')+'">'+count+'/'+total+(percentage?' — %'+Math.round(100*count/total):'')+'</b></div>';
};
const rivalryResults=record=>{
 const {home_wins:w,away_wins:l,draws:d,count:n}=record;
 if(![w,l,d].every(v=>Number.isInteger(v)&&v>=0)||w+l+d!==n)
  return '<small>Galibiyet dağılımı doğrulanamadı.</small>';
 const team=(side,name,wins,losses)=>
  '<div><strong class="team-name-'+side+'" style="display:block;white-space:normal;overflow-wrap:anywhere">'+esc(name)+'</strong>'+
  '<b style="color:#34e981">'+wins+' galibiyet</b><br><b style="color:#ff8796">'+losses+' mağlubiyet</b></div>';
 return '<div style="display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:6px;align-items:center;text-align:center;background:#102026;color:white;padding:8px 4px;border-radius:6px;font-size:13px;line-height:1.45">'+
  team('home',r.home,w,l)+'<div>Beraberlik<br><strong>'+d+'</strong></div>'+team('away',r.away,l,w)+'</div>';
};
const h2hPanel='<div class="panel"><h3>🤝 Kendi Aralarındaki Son 10 Doğrulanmış Maç</h3>'+
 (latestH2h.count?rivalryResults(latestH2h)+rivalryTag(latestH2h)+metric('🤝 Beraberlik oranı','%'+drawRate+' ('+latestH2h.draws+'/'+latestH2h.count+')')+
 h2hCountRow('⚽ 2,5 Üst',latestH2h.over25,latestH2h.count,7,true)+h2hCountRow('🤝 KG Var',latestH2h.kg_var,latestH2h.count,7,true)+h2hHalfRow(generalH2hHalf,10)+
 (drawAlert?'<div class="recommend">⚠️ Beraberlik eğilimi yüksek — dikkat!</div>':'')+
 '<small>'+latestH2h.count+' doğrulanmış geçmiş karşılaşma. Geçmiş oranlar tahmin garantisi değildir.</small>'
 :'<small>Doğrulanmış geçmiş eşleşme bulunamadı.</small>')+h2hNotice+'</div>';
const venueH={
 count:venueH2hGames.length,
 home_wins:venueH2hGames.filter(g=>g.home_goals>g.away_goals).length,
 away_wins:venueH2hGames.filter(g=>g.home_goals<g.away_goals).length,
 draws:venueH2hGames.filter(g=>g.home_goals===g.away_goals).length,
 over25:venueH2hGames.filter(g=>g.home_goals+g.away_goals>=3).length,
 kg_var:venueH2hGames.filter(g=>g.home_goals>0&&g.away_goals>0).length
};
const venueHPanel='<div class="panel"><h3>🏟 Kendi Aralarında Ev Sahibinin Sahasında (Son 5)</h3>'+(venueH?.count<5?'<div class="data-warning '+(venueH?.count<3?'red':'amber')+'">⚠️ SINIRLI İÇ SAHA REKABET VERİSİ <span>Bulunan: '+(venueH?.count||0)+' / 5 maç</span></div>':'')+(venueH?.count?
rivalryResults(venueH)+rivalryTag(venueH)+rivalryRecent(venueH2hGames,true)+
h2hCountRow('⚽ 2,5 Üst',venueH.over25,venueH.count,4,true)+
h2hCountRow('🤝 KG Var',venueH.kg_var,venueH.count,4,true)+h2hHalfRow(venueH2hHalf,5)+
'<small>'+venueH.count+'/5 doğrulanmış karşılaşma. Üst ve KG Var oranları yalnızca bu sahadaki ikili maçlara dayanır; tahmin garantisi değildir.</small>':
'<small>Bu sahada doğrulanmış karşılaşma bulunamadı.</small>')+'</div>';
const homeAttack=avg(a,'scored'),awayConcede=avg(b,'conceded'),awayAttack=avg(b,'scored'),homeConcede=avg(a,'conceded');
const comparePanel='<div class="panel"><h3>📊 Karşılaştırmalı Analiz (90 Dakika)</h3>'+[['🏠 Ev sahibi gol atma (Ort.)',homeAttack],['🏠 Ev sahibi gol yeme (Ort.)',homeConcede],['✈️ Deplasman gol atma (Ort.)',awayAttack],['✈️ Deplasman gol yeme (Ort.)',awayConcede]].map(([n,v])=>'<div class="metric"><span>'+n+'</span><b class="'+goalValueColor(v)+'">'+fmtAvg(v)+'</b></div><div class="bar-track"><div class="bar-fill" style="width:'+(v===null?0:Math.min(100,v/2*100))+'%;background:'+(v===null?'#68798e':v<0.85?'#ff7c99':v>=1.25?'#43e982':'#ffe05a')+'"></div></div>').join('')+'<small>Genel maç ortalaması; ilk yarı ortalaması değildir.</small></div>';
const homeHalfAttack=pct(a,'home','first_half_scored'),awayHalfDefense=pct(b,'away','first_half_conceded');
const awayHalfAttack=pct(b,'away','first_half_scored'),homeHalfDefense=pct(a,'home','first_half_conceded');
const homeDefenseRisk=homeHalfAttack!==null&&awayHalfDefense!==null&&homeHalfAttack>75&&awayHalfDefense<40;
const awayDefenseRisk=awayHalfAttack!==null&&homeHalfDefense!==null&&awayHalfAttack>75&&homeHalfDefense<40;
const defenseRiskCount=Number(homeDefenseRisk)+Number(awayDefenseRisk);
const halfScore=poissonOver(lambda,0),adjustedHalfScore=halfScore===null?null:Math.max(0,halfScore-15*defenseRiskCount),generalScore=poissonOver(fullLambda,1);
const scores={over15:generalScore,homeHalf:homeReady?Math.round(100*homeHalf.filter(game=>game.first_half_scored>0).length/homeHalf.length):null,awayHalf:awayReady?Math.round(100*awayHalf.filter(game=>game.first_half_scored>0).length/awayHalf.length):null,half05:adjustedHalfScore,half15:poissonOver(lambda,1)};
const championsRule=r.champions_league_data_rule===true;
let championsHalfRisk=false,championsHomeHalfRisk=false;
let championsFullCounts=null,halfCounts=[homeHalf.length,awayHalf.length];
if(championsRule){
 const kickoffDay=r.date.slice(0,10);
 const year=Number(kickoffDay.slice(0,4));
 const seasonStart=(year-(Number(kickoffDay.slice(5,7))<7))+'-07-01';
 const venueResults=(section,venue)=>(section?.venue_games||section?.games||[])
  .filter(row=>row.champions_league===true&&row.venue===venue&&row.date>=seasonStart&&row.date<kickoffDay)
  .sort((left,right)=>right.date.localeCompare(left.date));
 const latestWithScores=(rows,scored,conceded)=>rows.filter(row=>
  [row[scored],row[conceded]].every(goals=>Number.isInteger(goals)&&goals>=0)).slice(0,5);
 const homeRows=venueResults(a,'home'),awayRows=venueResults(b,'away');
 const fullHome=latestWithScores(homeRows,'scored','conceded');
 const fullAway=latestWithScores(awayRows,'scored','conceded');
 const halfHome=fullHome.filter(validHalf);
 const halfAway=fullAway.filter(validHalf);
 championsFullCounts=[fullHome.length,fullAway.length];
 halfCounts=[halfHome.length,halfAway.length];
 const averageTotal=(rows,scored,conceded)=>rows.reduce((sum,row)=>sum+row[scored]+row[conceded],0)/rows.length;
 const rate=(rows,field)=>100*rows.filter(row=>row[field]>0).length/rows.length;
 scores.over15=fullHome.length===5&&fullAway.length===5
  ?poissonOver((averageTotal(fullHome,'scored','conceded')+averageTotal(fullAway,'scored','conceded'))/2,1):null;
 scores.homeHalf=null;
 scores.half05=null;
 if(halfHome.length===5&&halfAway.length===5){
  const homeAttackRate=rate(halfHome,'first_half_scored');
  const awayConcedeRate=rate(halfAway,'first_half_conceded');
  const homeRisk=homeAttackRate>75&&awayConcedeRate<40;
  const awayRisk=rate(halfAway,'first_half_scored')>75&&rate(halfHome,'first_half_conceded')<40;
  const halfMean=(averageTotal(halfHome,'first_half_scored','first_half_conceded')+
   averageTotal(halfAway,'first_half_scored','first_half_conceded'))/2;
  scores.homeHalf=(homeAttackRate+awayConcedeRate)/2;
  scores.half05=Math.max(0,poissonOver(halfMean,0)-15*(Number(homeRisk)+Number(awayRisk)));
  championsHalfRisk=homeRisk||awayRisk;
  championsHomeHalfRisk=homeRisk;
 }
}
if(mismatch){
 for(const key of Object.keys(scores))scores[key]=null;
}
const msResult=matchResultScores(mismatch?null:a,b,{...latestH2h,venue_last5:venueH});
const verifiedAwayResults=verifiedVenueGames(b,'away','scored','conceded')
 .filter(game=>!r.date||!game.date||game.date.slice(0,10)<r.date.slice(0,10))
 .sort((left,right)=>String(right.date||'').localeCompare(String(left.date||''))).slice(0,5);
const awayScoreless=verifiedAwayResults.filter(game=>game.scored===0).length;
const scorelessAdjustment=verifiedAwayResults.length===5&&awayScoreless>=3&&Number.isFinite(msResult.ms1);
if(scorelessAdjustment){
 msResult.ms1=Math.min(100,msResult.ms1+3);
 msResult.ms0=Math.max(0,msResult.ms0-3);
}
scores.ms1=msResult.ms1;scores.ms0=msResult.ms0;scores.ms2=msResult.ms2;
const riskFlag=(homeAttack!==null&&homeAttack<1)||(awayConcede!==null&&awayConcede<1)||lambda===null||defenseRiskCount>0;
const recommended=[['1,5 Üst',championsRule?null:generalScore],['2,5 Alt',fullLambda===null?null:100-poissonOver(fullLambda,2)],['İY 0,5 Üst',championsRule?null:adjustedHalfScore],['İY 1,5 Üst',poissonOver(lambda,1)]].filter(x=>x[1]!==null).sort((x,y)=>y[1]-x[1]);
const safest=recommended.find(x=>!riskFlag||x[0]!=='İY 0,5 Üst')||recommended[0];
const msOptions=[['MS 1',msResult.ms1],['MS 0',msResult.ms0],['MS 2',msResult.ms2]].filter(x=>Number.isFinite(x[1])).sort((a,b)=>b[1]-a[1]);
const msLeader=msOptions[0],msRisk=msOptions[1];
const msClose=msLeader&&msRisk&&(msLeader[1]-msRisk[1]<5);
const msSummary=msLeader?'<div class="inner"><h4>🏆 Maç Sonucu Önerisi</h4><div class="metric"><span>En yüksek MS puanı</span><b style="color:'+(msLeader[1]>=50?'#34e981':'#ff7889')+'">'+(msClose?'⚠️ ':'')+msLeader[0]+' ('+msLeader[1]+' puan)</b></div></div>':'';
const homeAttackAvg=avg(a,'scored'),homeDefenseAvg=avg(a,'conceded');
const awayAttackAvg=avg(b,'scored'),awayDefenseAvg=avg(b,'conceded');
const goalDataReady=[homeAttackAvg,homeDefenseAvg,awayAttackAvg,awayDefenseAvg].every(Number.isFinite)&&a.count>=5&&b.count>=5;
const homeGoalEdge=goalDataReady?(homeAttackAvg+awayDefenseAvg-awayAttackAvg-homeDefenseAvg)/2:null;
const goalConflict=goalDataReady&&msLeader&&((msLeader[0]==='MS 1'&&homeGoalEdge<=-0.35)||(msLeader[0]==='MS 2'&&homeGoalEdge>=0.35)||(msLeader[0]==='MS 0'&&Math.abs(homeGoalEdge)>=0.75));
const goalConflictWarning=goalConflict?'<div class="inner" style="border:2px solid #ef4444;background:rgba(220,38,38,.12);padding:12px;border-radius:8px;margin-top:12px"><h4 style="color:#ff6b6b">⚠️ SİSTEM ÖNERİSİNDE GOL VERİSİ TUTARSIZLIĞI</h4><p>Önerilen '+msLeader[0]+' sonucu, takımların gol atma ve gol yeme ortalamalarıyla çelişiyor. Bu nedenle maç sonucu önerisi riskli olabilir; yalnızca MS puanına dayanarak karar vermeyin.</p><p><small>Ev sahibi: maç başına '+homeAttackAvg.toFixed(2)+' gol atıyor, '+homeDefenseAvg.toFixed(2)+' gol yiyor. Deplasman: maç başına '+awayAttackAvg.toFixed(2)+' gol atıyor, '+awayDefenseAvg.toFixed(2)+' gol yiyor.</small></p><small>Gol verilerinin işaret ettiği taraf: '+(homeGoalEdge>0?'Ev sahibi': 'Deplasman')+'. Bu karşılaştırma kesin maç sonucu değildir.</small></div>':'';

const over25Score=poissonOver(fullLambda,2);
const limitedMsData=(venueH.count??0)<3;
const requiredScores=[msResult.ms1,msResult.ms0,msResult.ms2,over25Score,scores.half05];
if(championsRule)requiredScores.push(scores.over15,scores.homeHalf);
const insufficientSystemData=requiredScores.some(score=>!Number.isFinite(score));
const showMissingDataRibbon=mismatch||counts.home!==homeHalf.length||counts.away!==awayHalf.length||insufficientSystemData||limitedMatchData||limitedMsData;
const msReady=fullCounts.every(count=>count>=5)&&!limitedMsData;
const marketReady={
 over15:Number.isFinite(scores.over15),
 homeHalf:Number.isFinite(scores.homeHalf),
 awayHalf:Number.isFinite(scores.awayHalf),
 half05:Number.isFinite(scores.half05),
 half15:Number.isFinite(scores.half15),
 ms1:msReady&&Number.isFinite(scores.ms1),
 ms0:msReady&&Number.isFinite(scores.ms0),
 ms2:msReady&&Number.isFinite(scores.ms2)
};
const marketRisk={
 half05:championsRule?championsHalfRisk:riskFlag,
 homeHalf:championsRule?championsHomeHalfRisk:homeDefenseRisk,
 awayHalf:awayDefenseRisk,
 ms1:msLeader?.[0]==='MS 1'&&Boolean(msClose||goalConflict),
 ms0:msLeader?.[0]==='MS 0'&&Boolean(msClose||goalConflict),
 ms2:msLeader?.[0]==='MS 2'&&Boolean(msClose||goalConflict)
};
const optionRow=(market,label,score,extraRisk=false,archiveOption=true)=>{
 const points=Number.isFinite(score)?Math.round(score):null;
 if(points===null)return '';
 const green=points>=80&&!extraRisk;
 if(!mismatch&&archiveOption&&archive&&market&&green)archive[market]=points;
 const background=green?'#75e8a6':'#000';
 const foreground=green?'#101826':'#fff';
 const status=points+' puan'+(extraRisk?' · Riskli':'');
 return '<div style="margin:3px 0;padding:3px 7px;border-radius:5px;background:'+background+';color:'+foreground+'"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><span>'+label+'</span><b style="text-align:right">'+status+'</b></div></div>';
};
if(msLeader&&!limitedMsData)optionRow(msLeader[0],msLeader[0],msLeader[1],Boolean(msClose||goalConflict));
const recommendedStatus=safest?optionRow(safest[0],'⚽ '+safest[0],safest[1],Boolean(riskFlag&&safest[0]==='İY 0,5 Üst')):'';
const extraFullStatus=!championsRule&&safest?.[0]!=='1,5 Üst'
 ?optionRow(null,'⚽ 90 dk 1,5 Üst',scores.over15,false,false):'';
const over25Status=optionRow('2,5 Üst','⚽ 90 dk 2,5 Üst',over25Score);
const championsOption=(market,label,key,risk=false)=>optionRow(market,label,scores[key],risk);
const half05Status=r.prematch?.scores && 'half05' in r.prematch.scores ?optionRow(null,'İlk yarı 0,5 Üst · maç öncesi',r.prematch.scores.half05,!r.prematch.ready.half05,false):championsRule
 ?championsOption('İY 0,5 Üst','⏱️ İlk Yarı 0,5 Üst','half05',championsHalfRisk)
 :optionRow('İY 0,5 Üst','⏱️ İlk Yarı 0,5 Üst',adjustedHalfScore,Boolean(riskFlag));
const championsStatus=championsRule
 ?championsOption('1,5 Üst','⚽ 90 dk 1,5 Üst','over15')+
  championsOption(null,'Ev ilk yarı gol atar','homeHalf',championsHomeHalfRisk)
 :'';
const systemTeams=esc(r.home)+' - '+esc(r.away);
const systemMsCards=[['MS 1',msResult.ms1],['MS 0',msResult.ms0],['MS 2',msResult.ms2]]
 .filter(([,score])=>msReady&&Number.isFinite(score)).map(([label,score])=>{
 const risky=msLeader?.[0]===label&&Boolean(msClose||goalConflict);
 const green=score>=50&&!risky;
 const background=green?'#75e8a6':'#000';
 const foreground=green?'#101826':'#fff';
 return '<div style="padding:4px;text-align:center;border-radius:5px;background:'+background+';color:'+foreground+'"><div>'+label+'</div><strong>'+score+'</strong>'+(risky?'<small style="display:block;color:inherit">Riskli</small>':'')+'</div>';
}).join('');
const missingDataRibbon=showMissingDataRibbon?'<div class="missing-data-ribbon" aria-hidden="true">EKSİK VERİ</div>':'';
const systemPanel=!(recommendedStatus||extraFullStatus||over25Status||half05Status||championsStatus||systemMsCards)?'':'<div class="panel full system-panel'+(showMissingDataRibbon?' has-missing-data':'')+'" style="border-width:1px;padding:7px"><h3 style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>🎯 Sistem Önerisi</span>' +'</h3><div class="inner"><h4>⚽ '+systemTeams+'</h4>'+recommendedStatus+extraFullStatus+over25Status+half05Status+championsStatus+'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-top:5px">'+systemMsCards+'</div></div><small>Yeşil MS kartı: model puanı 50 veya üzeri ve risk kontrolü uygun. Diğer önerilerde eşik 80 puandır. Eksik Veri uyarısı maçın diğer analizlerini de kapsar. Model puanı başarı garantisi değildir.</small>'+goalConflictWarning+missingDataRibbon+'</div>';

const coverage = [
 ['İç saha maçları', fullCounts[0], 8, ['goals', 'averages', 'halftime']],
 ['Deplasman maçları', fullCounts[1], 8, ['goals', 'averages', 'halftime']],
 ['İç saha ilk yarı skorları', homeHalf.length, Math.max(5, fullCounts[0]), ['halftime']],
 ['Deplasman ilk yarı skorları', awayHalf.length, Math.max(5, fullCounts[1]), ['halftime']],
 ['Genel ikili rekabet', latestH2h.count, 10, ['h2h']],
 ['Ev sahibinin sahasındaki ikili rekabet', venueH.count ?? 0, 5, ['venue']]
].filter(([, , , panels]) => enabled === null || enabled.includes('systemPrediction') ||
 panels.some(panel => enabled.includes(panel)))
 .map(([label, count, target]) => ({label, count, target}));
const predictionWarnings=[];
if(mismatch)predictionWarnings.push('Maç sayısı veya gol toplamı sezon tablosuyla uyuşmuyor.');
for(const [name,section,venue,full,half] of [[r.home,a,'İç saha',fullCounts[0],homeHalf.length],[r.away,b,'Dış saha',fullCounts[1],awayHalf.length]]){
 const total=section?.games?.length||0;
 if(total<5)predictionWarnings.push(esc(name)+': geçmiş maç '+total+'/5');
 if(full<5)predictionWarnings.push(esc(name)+': '+venue+' 90 dk skorları '+full+'/5');
 if(half<5||half<full)predictionWarnings.push(esc(name)+': '+venue+' ilk yarı skorları '+half+'/'+Math.max(5,full));
 if(full<8)predictionWarnings.push(esc(name)+': '+venue+' örneklem sınırlı ('+full+'/8)');
}
if(latestH2h.count<10)predictionWarnings.push('Genel H2H: '+latestH2h.count+'/10 maç');
if((venueH.count||0)<5)predictionWarnings.push('Ev sahası H2H: '+(venueH.count||0)+'/5 maç');
if(msClose)predictionWarnings.push('MS puanları birbirine yakın.');
if(goalConflict)predictionWarnings.push('MS puanı ile gol ortalamaları çelişiyor.');
const predictionTile=(label,score,ready,risky=false,scoreOnly=false,minimum=80)=>{
 const known=Number.isFinite(score),green=known&&ready&&!risky&&score>=minimum;
 return '<div style="min-width:0;padding:9px 4px;text-align:center;border-radius:7px;background:'+(green?'#75e8a6':'#252b36')+';color:'+(green?'#102026':'#fff')+'"><b style="font-size:13px">'+label+'</b><strong style="display:block;font-size:22px">'+(known&&(!scoreOnly||ready)?Math.round(score):'—')+'</strong>'+(scoreOnly?'':'<small style="color:inherit">'+(!ready?'Veri eksik':risky?'Riskli':'Model puanı')+'</small>')+'</div>';
};
const systemPredictionPanel='<section class="panel system-prediction-panel"><h3>Sistem tahmini</h3><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-bottom:8px">'+
 [['MS 1','ms1'],['MS 0','ms0'],['MS 2','ms2']].map(([label,key])=>predictionTile(label,scores[key],marketReady[key],marketRisk[key],false,50)).join('')+
 '</div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px">'+
 predictionTile('İlk yarı 0,5 ÜST',scores.half05,marketReady.half05,marketRisk.half05,true)+
 predictionTile('90 dk 2,5 ÜST',over25Score,Number.isFinite(over25Score),false,true)+
 '</div><div style="margin-top:10px;font-size:14px;line-height:1.5"><b>Veri uyarıları</b>'+
 (predictionWarnings.length?predictionWarnings.map(w=>'<div style="color:#ff9292">⚠ '+w+'</div>').join(''):'<div style="color:#86efac">Belirtilen veri kontrollerinde eksik bulunmadı.</div>')+
 '<small>Model puanı başarı garantisi değildir.</small></div></section>';
const panels={system:seasonWarning+systemPanel,systemPrediction:seasonWarning+systemPredictionPanel,goals:seasonOK||valid(a)||valid(b)?goalsPanel:'',averages:counts.home||counts.away?avgPanel:'',h2h:h2hPanel,venue:venueH?.count?venueHPanel:"",halftime:halfMini+(halfOverIndicator===null?metric(halfBonusLabel,formatBonus(h2hHalfBonus)): ''),comparison:comparePanel,result:matchResultPanel(msResult)};
const saved=r.prematch;
if(saved?.scores&&saved?.ready){
 for(const key of Object.keys(scores)){
  if(!Object.prototype.hasOwnProperty.call(saved.scores,key))continue;
  scores[key]=saved.scores[key];
  marketReady[key]=!!saved.ready[key];
  marketRisk[key]=false;
 }
}
const hasAnalysisData=[scores.ms1, scores.over15, scores.half05, scores.half15].some(Number.isFinite);
const all=enabled===null;
if(!all){
 for(const key of Object.keys(scores)){
  const msKey=key.startsWith('ms');
  const visible=msKey?enabled.includes('result')||enabled.includes('system'):
    ['homeHalf','awayHalf'].includes(key)?enabled.includes('halftime')||
     (championsRule&&key==='homeHalf'&&enabled.includes('system')):enabled.includes('system');
  if(!visible)delete scores[key];
 }
}
return {
 capturedAt:saved?.captured_at||null, restored:!!saved?.restored,
 html:Object.entries(panels).filter(([key])=>all||enabled.includes(key)).map(([,html])=>html).join(''),
 scores,
 marketReady:Object.fromEntries(Object.keys(scores).map(key=>[key,marketReady[key]&&!marketRisk[key]])),
 insufficient:Object.keys(scores).filter(key=>scores[key]===null),
 ...(all||enabled.includes('systemPrediction')?{systemPrediction:{
  half05:{value:halfOverIndicator,status:overIndicatorStatus(halfOverIndicator,1.5),h2hBonus:h2hHalfBonus},
  full25:{value:fullOverIndicator,status:overIndicatorStatus(fullOverIndicator,3.5),h2hBonus:fullOverBonus}
 }}:{}),
 coverage,
 standings:r.standings,
 missingData:showMissingDataRibbon,
 hasAnalysisData,
 hasMatchHistory:[a,b,h].some(section=>section?.count>0),
 ...(all?{counts}:{})
};
}
