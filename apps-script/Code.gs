/* Report and Fix backend — Apps Script web app bound to the "Report and Fix" Google Sheet
   (Execute as: Me, Access: Anyone).
   - Class list: a second, private script file Roster.gs defines ROSTER (same as Causative Lab); not in the repo.
   - Claude API key: read server-side from the teacher's Sheet (bound, or SHEET_ID in the private block) (any cell whose value starts with "sk-ant-").
     It never reaches the browser or the repo.
   - Pairs and scores live in Script Properties (P:<code> per pair, T:<code> per board row).
   - Every finished task is also logged to the "Log" sheet so the teacher has each pair's work afterwards. */
var P = PropertiesService.getScriptProperties();
var MODEL = 'claude-haiku-5-5';

function out(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function timer_(){ var t = P.getProperty('timer'); t = t ? JSON.parse(t) : {expirationMs:0, running:false};
  if (t.running && t.expirationMs && Date.now() > t.expirationMs) t.running = false; return t; }
function epoch_(){ return P.getProperty('epoch') || '1'; }
function cleanCode_(c){ return String(c || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 8).toUpperCase(); }
function pair_(code){ var p = P.getProperty('P:' + code); return p ? JSON.parse(p) : null; }
function savePair_(p){
  P.setProperty('P:' + p.code, JSON.stringify(p));
  if (p.a && p.b) {
    var rec = {team: p.a + ' & ' + p.b, score: Math.max(0, p.score), asked: p.asked, first: p.first,
      firstTry: p.first, second: 0, secondTry: 0, bestStreak: 0, cases: p.step,
      accuracy: p.asked ? Math.round(p.first / p.asked * 100) : 0, mode: ''};
    P.setProperty('T:' + p.code, JSON.stringify(rec));
  }
}
function pub_(p){ return p ? {code:p.code, a:p.a, b:p.b, step:p.step, parts:p.parts, score:p.score, last:p.last || {}} : null; }

function doGet(e){
  var q = (e && e.parameter) || {};
  if (q.action === 'roster') return out({ok:true, roster:(typeof ROSTER !== 'undefined' && ROSTER) ? ROSTER : []});
  if (q.action === 'pair') return out({ok:true, pair:pub_(pair_(cleanCode_(q.code))), timer:timer_(), epoch:epoch_(), now:Date.now()});
  var all = P.getProperties(), teams = [];
  for (var k in all) if (k.indexOf('T:') === 0) { try { teams.push(JSON.parse(all[k])); } catch (err) {} }
  return out({ok:true, teams:teams, timer:timer_(), epoch:all.epoch || '1', now:Date.now()});
}

function doPost(e){
  var b = {}; try { b = JSON.parse(e.postData.contents); } catch (err) { return out({ok:false, error:'bad json'}); }
  var a = b.action;
  if (a === 'ai') return out(aiCheck_(b));
  if (a === 'join' || a === 'done') {
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try { return out(a === 'join' ? join_(b) : done_(b)); } finally { lock.releaseLock(); }
  }
  if (a === 'start') { var m = Math.max(1, Math.min(60, Number(b.minutes) || 20));
    P.setProperty('timer', JSON.stringify({expirationMs: Date.now() + m * 60000, running:true})); return out({ok:true}); }
  if (a === 'stop') { var t = timer_(); t.running = false; P.setProperty('timer', JSON.stringify(t)); return out({ok:true}); }
  if (a === 'reset') { var ep2 = String(Number(epoch_()) + 1); P.deleteAllProperties(); P.setProperty('epoch', ep2); return out({ok:true}); }
  return out({ok:false, error:'unknown action'});
}

function join_(b){
  var code = cleanCode_(b.code), name = String(b.name || '').trim().slice(0, 24);
  if (!code || !name) return {ok:false, error:'Enter your name and a pair code.'};
  var p = pair_(code) || {code:code, a:'', b:'', step:0, parts:{}, score:0, asked:0, first:0, last:{}};
  var role;
  if (p.a === name) role = 'A';
  else if (p.b === name) role = 'B';
  else if (!p.a) { p.a = name; role = 'A'; }
  else if (!p.b) { p.b = name; role = 'B'; }
  else return {ok:false, error:'Pair ' + code + ' already has two players (' + p.a + ' and ' + p.b + '). Check your code.'};
  savePair_(p);
  return {ok:true, role:role, pair:pub_(p), timer:timer_(), epoch:epoch_(), now:Date.now()};
}

/* {code, step, part ('rep'|'fix'|'spot'|'cor'), pts, asked, first, name, text, mode} */
function done_(b){
  var code = cleanCode_(b.code), p = pair_(code);
  if (!p) return {ok:false, error:'no pair'};
  if (String(b.epoch) !== epoch_()) return {ok:true, stale:true, epoch:epoch_()};
  if (Number(b.step) !== p.step || p.parts[b.part]) return {ok:true, pair:pub_(p)};
  var pts = Math.max(-10, Math.min(10, Number(b.pts) || 0));
  p.parts[b.part] = true; p.score += pts;
  p.asked += Math.max(0, Number(b.asked) || 0); p.first += Math.max(0, Number(b.first) || 0);
  if (b.text) p.last[b.part] = String(b.text).slice(0, 300);
  var m1 = (p.step % 4) < 2;
  if ((m1 && p.parts.rep && p.parts.fix) || (!m1 && p.parts.spot && p.parts.cor)) { p.step++; p.parts = {}; }
  savePair_(p);
  try { log_([new Date(), code, b.name || '', b.mode || '', b.part, b.item || '', b.word || '', String(b.text || '').slice(0, 300), pts, p.score]); } catch (err) {}
  return {ok:true, pair:pub_(p)};
}

/* The Sheet: bound container, or SHEET_ID defined in the private editor-only block (never in the repo). */
function ss_(){ var ss = null; try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (!ss && typeof SHEET_ID !== 'undefined') ss = SpreadsheetApp.openById(SHEET_ID); return ss; }
function log_(row){
  var ss = ss_(); if (!ss) return;
  var sh = ss.getSheetByName('Log');
  if (!sh) { sh = ss.insertSheet('Log'); sh.appendRow(['Time', 'Pair code', 'Student', 'Mode', 'Task', 'Item', 'Keyword', 'Answer', 'Points', 'Pair total']); }
  sh.appendRow(row);
}

function key_(){
  var c = CacheService.getScriptCache(), k = c.get('k');
  if (k) return k;
  var ss = ss_(); if (!ss) return '';
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var v = sheets[i].getDataRange().getValues();
    for (var r = 0; r < v.length; r++) for (var j = 0; j < v[r].length; j++) {
      var mm = String(v[r][j]).match(/sk-ant-[A-Za-z0-9_\-]+/);
      if (mm) { c.put('k', mm[0], 21600); return mm[0]; }
    }
  }
  return '';
}

/* {kind:'rep'|'fix', problem, word, text} → {ok, structure, keyword, fits, hint} */
function aiCheck_(b){
  var key = key_(); if (!key) return {ok:false, error:'no key'};
  var kind = b.kind === 'fix' ? 'fix' : 'rep';
  var text = String(b.text || '').slice(0, 300), word = String(b.word || '').slice(0, 30), problem = String(b.problem || '').slice(0, 300);
  var task = kind === 'rep'
    ? 'a short news HEADLINE or sentence that reports the problem using the PASSIVE voice (be + past participle; headline style may leave out "be", e.g. "Homes Destroyed by Flood")'
    : 'a sentence that solves the problem using the CAUSATIVE passive: have/get + object + past participle (e.g. "The owner had the roof repaired.", "They got new nets hung.")';
  var sys = 'You check sentences written by Thai M5 students (CEFR A2-C1) in a classroom game. Use British English. Be fair and encouraging: accept small spelling slips, and accept any correct tense. '
    + 'Reply with JSON only, no other text: {"structure":true|false,"keyword":true|false,"fits":true|false,"hint":"..."}. '
    + '"structure": the required structure is present and correctly formed. "keyword": the keyword (or a correct form of it, e.g. a different tense or word form that keeps its meaning) is used correctly and naturally. '
    + '"fits": true if the sentence reports the problem in the picture or describes a sensible way to solve it. '
    + 'Be generous with the keyword: if it is used with the right meaning (any correct form), mark it true even if the sentence is a little awkward. '
    + 'For the Reporter, a headline that leaves out "be" (e.g. "Homes Submerged After Storm") counts as a correct passive. '
    + 'For the Fixer, the causative may appear in any clause of the sentence. "hint": at most 18 words; if anything is wrong, give a hint that points to the fix without writing the full answer; if all is right, give short praise.';
  var user = 'Problem in the picture: ' + problem + '\nTask: ' + task + '\nKeyword: ' + word + '\nStudent sentence: ' + text;
  try {
    var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method:'post', contentType:'application/json', muteHttpExceptions:true,
      headers:{'x-api-key':key, 'anthropic-version':'2023-06-01'},
      payload: JSON.stringify({model:MODEL, max_tokens:200, system:sys, messages:[{role:'user', content:user}]})
    });
    if (r.getResponseCode() !== 200) return {ok:false, error:'api ' + r.getResponseCode()};
    var t = JSON.parse(r.getContentText()).content[0].text;
    var m = t.match(/\{[\s\S]*\}/); var j = JSON.parse(m ? m[0] : t);
    return {ok:true, structure:!!j.structure, keyword:!!j.keyword, fits:j.fits !== false, hint:String(j.hint || '').slice(0, 200)};
  } catch (err) { return {ok:false, error:String(err).slice(0, 120)}; }
}

/* Run once from the editor to grant permissions and test the key + model. */
function keyInfo(){ var ss = ss_();
  Logger.log(JSON.stringify({bound: !!ss, name: ss ? ss.getName() : '', sheets: ss ? ss.getSheets().map(function(x){ return x.getName() + ':' + x.getLastRow() + 'x' + x.getLastColumn(); }) : [], keyFound: !!key_()})); }
function testAI(){ keyInfo(); Logger.log(JSON.stringify(aiCheck_({kind:'fix', problem:'The roof leaks.', word:'mitigate', text:'To mitigate the damage, we had the roof repaired.'}))); }
