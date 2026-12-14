const {chromium}=require('playwright');const fs=require('fs'),vm=require('vm'),path=require('path');
const REPO='/home/user/reportedfix', SHOTS=process.argv[2]||'/tmp/shots'; fs.mkdirSync(SHOTS,{recursive:true});
// ---- in-memory Code.gs ----
const props={};const ctx={
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k in props?props[k]:null,setProperty:(k,v)=>{props[k]=String(v)},getProperties:()=>({...props}),deleteAllProperties:()=>{for(const k in props)delete props[k]}})},
 ContentService:{createTextOutput:s=>({s,setMimeType(){return this}}),MimeType:{JSON:1}},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},
 SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheets:()=>[{getDataRange:()=>({getValues:()=>[['key','sk-ant-test']]})}],getSheetByName:()=>({appendRow(){}}),insertSheet:()=>({appendRow(){}})})},
 UrlFetchApp:{fetch:(u,o)=>{const p=JSON.parse(o.payload);const t=p.messages[0].content;const s=t.split('Student sentence: ')[1]||'';const kw=(t.match(/Keyword: (.*)/)||[])[1]||'';
   const fix=/CAUSATIVE/.test(t);const st=fix?/\b(had|got|have|get)\b.+\b\w+(ed|en|ung)\b/i.test(s):/\b\w+(ed|en)\b/i.test(s);const k=s.toLowerCase().includes(kw.slice(0,5));
   const j={structure:st,keyword:k,fits:true,hint:st&&k?'Great headline: clear passive and the keyword used well.':(!st?(fix?'Use have/get + the thing + V3, e.g. had the ... repaired.':'Add be + V3 to show what happened to the homes.'):'Use your keyword in the sentence.')};
   return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({content:[{text:JSON.stringify(j)}]})}}},
 Logger:{log:console.log},Date,JSON,Math,String,Number,console};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(REPO+'/apps-script/Code.gs','utf8')+'\nvar ROSTER=["1 Ploy","2 Mint","3 Fern","4 Pim","Guest#1","Guest#2","Guest#3"];',ctx);
const API='https://mock.exec/x';
async function route(page){
 await page.route(API+'**',async r=>{const req=r.request();const u=new URL(req.url());let res;
  if(req.method()==='GET'){const q={};u.searchParams.forEach((v,k)=>q[k]=v);res=ctx.doGet({parameter:q});}
  else res=ctx.doPost({postData:{contents:req.postData()}});
  await new Promise(z=>setTimeout(z,60));
  r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:res.s});});
 await page.route('**/config.js*',r=>r.fulfill({contentType:'text/javascript',body:`window.API_URL="${API}";`}));
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch();const errs=[];
 const mk=async()=>{const c=await b.newContext({viewport:{width:1180,height:820},deviceScaleFactor:1});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await route(p);await p.goto('file://'+REPO+'/index.html');return p};
 const A=await mk(),B=await mk();
 await A.waitForSelector('#nm option:nth-child(3)',{state:'attached'});await A.screenshot({path:SHOTS+'/01-join.png'});
 await A.selectOption('#nm','1 Ploy');await A.fill('#pc','2468');await A.click('#joinBtn');await sleep(500);await A.screenshot({path:SHOTS+'/02-wait-partner.png'});
 await B.waitForSelector('#nm option:nth-child(3)',{state:'attached'});await B.selectOption('#nm','2 Mint');await B.fill('#pc','2468');await B.click('#joinBtn');await sleep(2000);await A.screenshot({path:SHOTS+'/03-ready.png'});
 // board
 const bc=await b.newContext({viewport:{width:1366,height:768}});const BD=await bc.newPage();BD.on('pageerror',e=>errs.push('board:'+e.message));BD.on('dialog',d=>d.accept());await route(BD);await BD.goto('file://'+REPO+'/leaderboard.html');await sleep(1500);
 ctx.doPost({postData:{contents:JSON.stringify({action:'start',minutes:20})}});await sleep(2500);
 const info=async p=>p.evaluate(()=>({step:pair.step,info:stepInfo(pair.step)}));
 let shot=4;
 for(let round=0;round<6;round++){
  const ia=await info(A);console.log('step',ia.step,'mode',ia.info.mode,'Arole',ia.info.myRole);
  if(ia.info.mode===1){
   for(const [p,who] of [[A,'A'],[B,'B']]){const i=(await info(p)).info;const w=i.myRole==='rep'?i.rep:i.fix;
     if(round===0&&who==='A'){await p.screenshot({path:SHOTS+`/0${shot++}-m1-${i.myRole}.png`});
       await p.fill('#tx','Homes '+'were flooded badly');await p.click('#sub');await sleep(900);await p.fill('#tx','The homes is very bad now');await p.click('#sub');await sleep(900);await p.screenshot({path:SHOTS+'/model.png'});continue;}
     const txt=i.myRole==='rep'?`Village homes were badly damaged and ${w} by the water`:`The owner had the house repaired to deal with the ${w} problem`;
     await p.fill('#tx',txt);await p.click('#sub');await sleep(900);
     if(round===0&&who==='A')await p.screenshot({path:SHOTS+`/0${shot++}-m1-ok.png`});}
   await sleep(2200);
  } else {
   const sp=(ia.info.myRole==='spot')?A:B, co=sp===A?B:A; const it=ia.info.item;
   if(round===2){await sp.screenshot({path:SHOTS+'/07-m2-spot.png'});await co.screenshot({path:SHOTS+'/08-m2-cor-wait.png'});}
   const wrong=it.e===0?1:0; await sp.click(`#sent .w[data-i="${wrong}"]`);await sleep(300);
   await sp.click(`#sent .w[data-i="${it.e}"]`);await sleep(2200);
   if(round===2)await co.screenshot({path:SHOTS+'/09-m2-cor.png'});
   await co.fill('#cx',it.ok[0]);await co.click('#csub');await sleep(600);
   if(round===2)await co.screenshot({path:SHOTS+'/10-m2-cor-ok.png'});
   await sleep(2000);
  }
 }
 const pa=await A.evaluate(()=>pair);console.log('pair',JSON.stringify(pa));
 await BD.screenshot({path:SHOTS+'/11-board.png'});
 ctx.doPost({postData:{contents:JSON.stringify({action:'stop'})}});await sleep(3500);
 await A.screenshot({path:SHOTS+'/12-timeup.png'});await BD.screenshot({path:SHOTS+'/13-podium.png'});
 console.log('errors',errs);await b.close();
})();
