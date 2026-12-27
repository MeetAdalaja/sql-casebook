import { cases, getCase } from './cases.js';
import { learningOutcomes, totalMissions } from './curriculum.js';
import { findCases, summarizeProgress, recommendedCase } from './library.js';
import { installExperience, enhanceRenderedUI } from './experience.js';
import { conceptsIn, gradeMission, explainPlan, scoreCase, buildDebrief } from './coach.js';
import { loadProgress, saveProgress, ensureRecord, resetCase } from './storage.js';

const app = document.getElementById('app');
const escape = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const compact = n => String(n).padStart(2,'0');
let progress = loadProgress();
let view = 'home';
let caseFilter = 'all';
let caseSearch = '';
let experience = null;
// Keep the original case IDs intact; recommend the gentler beginner tutorial first.
const beginnerCaseId = cases.find(c => c.id === 'missing-library-books')?.id ?? cases.find(c => c.difficulty === 'Rookie')?.id ?? cases[0].id;
let caseId = null;
let objectiveIndex = 0;
let tab = 'dossier';
let queryView = 'results';
let mode = new URLSearchParams(location.search).get('mode') === 'interview' ? 'interview' : 'guided';
let worker = null;
let workerReady = false;
let workerError = '';
let pending = new Map();
let sequence = 0;
let loading = false;
let currentResult = null;
let currentFeedback = null;
let toast = '';
let editorMemory = {};
let heroTimer = null;

function caseRecord(c) { return ensureRecord(progress, c.id); }
function memoryKey(c, obj) { return `${c.id}/${obj.id}/${mode}`; }
function editorValue(c, obj) { const key = memoryKey(c,obj); return editorMemory[key] ?? (mode === 'guided' ? obj.starter : ''); }
function persist() { saveProgress(progress); }
function notify(text) { toast = text; render(); clearTimeout(heroTimer); heroTimer = setTimeout(() => { toast='';render(); }, 3000); }
function updateUrl() {
  const url = new URL(location.href);
  if (caseId) url.searchParams.set('case',caseId); else url.searchParams.delete('case');
  url.searchParams.set('mode',mode);
  history.replaceState({},'',url);
}
function shutdownWorker() {
  if (worker) worker.terminate();
  for (const entry of pending.values()) { clearTimeout(entry.timeout); entry.reject(new Error('Investigation changed.')); }
  pending.clear(); worker = null; workerReady = false;
}
async function bootEngine(c) {
  shutdownWorker(); workerError = '';
  const thisWorker = new Worker(new URL('./engine.worker.js', import.meta.url));
  worker = thisWorker;
  thisWorker.onmessage = event => {
    const payload = event.data;
    const promise = pending.get(payload.id);
    if (!promise) return;
    clearTimeout(promise.timeout);
    pending.delete(payload.id);
    payload.ok ? promise.resolve(payload) : promise.reject(new Error(payload.message));
  };
  thisWorker.onerror = () => { workerError = 'SQLite could not initialize. Reload the case to try again.'; workerReady = false; render(); };
  render();
  try {
    await workerCall('init',c.database,12000);
    if (worker !== thisWorker) return;
    workerReady = true; workerError = ''; render();
  } catch (error) { if (worker !== thisWorker) return; workerError = error.message; workerReady = false; render(); }
}
function workerCall(type,sql, timeoutMs=4000) {
  if (!worker) return Promise.reject(new Error('SQL runtime unavailable.'));
  const thisWorker = worker;
  return new Promise((resolve,reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => {
      pending.delete(id);
      if (worker === thisWorker) { shutdownWorker(); workerError='Query timed out. The SQL runtime was reset to keep your browser responsive.'; }
      reject(new Error(`SQL exceeded the ${Math.round(timeoutMs/1000)}-second safety limit. Restart the case to retry.`));
    },timeoutMs);
    pending.set(id,{resolve,reject,timeout});
    thisWorker.postMessage({id,type,sql});
  });
}
function openCase(id) {
  const c = getCase(id);
  caseId = c.id; view = 'case'; tab='dossier'; queryView='results';
  const record=caseRecord(c);
  objectiveIndex = Math.max(0,Math.min(c.objectives.length-1,record.solved.length));
  currentResult=null;currentFeedback=null; persist();updateUrl();
  bootEngine(c);
  window.scrollTo(0,0);
  requestAnimationFrame(() => window.scrollTo(0,0));
}
function home() { shutdownWorker();caseId=null;view='home';updateUrl();render();window.scrollTo(0,0); }
function showLibrary() {
  if (view !== 'home') { shutdownWorker();caseId=null;view='home';updateUrl(); }
  caseFilter='all';caseSearch='';render();
  requestAnimationFrame(() => {
    document.getElementById('case-files')?.scrollIntoView({block:'start',behavior:'smooth'});
    document.getElementById('case-library-title')?.focus({preventScroll:true});
  });
}
function setObjective(index) {
  const c=getCase(caseId),record=caseRecord(c);
  if (index > record.solved.length) return notify('Clear the preceding objective first.');
  objectiveIndex=index;currentResult=null;currentFeedback=null;queryView='results';render();
}
function showMode(next) {
  if (next === mode) return;
  mode=next;currentResult=null;currentFeedback=null;updateUrl();render();
}
async function runSql() {
  if (!caseId || !workerReady || loading) return;
  const c=getCase(caseId), obj=c.objectives[objectiveIndex], record=caseRecord(c);
  const editor=document.getElementById('sql-editor');
  const sql=(editor?.value || editorValue(c,obj)).trim();
  editorMemory[memoryKey(c,obj)] = sql;
  if (!sql) return notify('Write a SQL query before running it.');
  loading=true; currentFeedback=null; currentResult=null; render();
  record.attempts[obj.id]=(record.attempts[obj.id]||0)+1;
  record.history.unshift({sql,at:Date.now(),objectiveId:obj.id});
  record.history=record.history.slice(0,25);persist();
  try {
    const response=await workerCall('query',sql,4500);
    const result=response.data;
    const grade=gradeMission(obj,sql,result);
    currentResult={...result,sql};
    currentFeedback=grade;
    if (grade.passed && !record.solved.includes(obj.id)) {
      record.solved.push(obj.id);
      if (record.solved.length===c.objectives.length) record.completedAt=Date.now();
      persist();
    }
  } catch(error) {currentFeedback={passed:false,error:true,message:error.message};}
  loading=false;queryView='results';render();
}
function pinEvidence() {
  if (!caseId || !currentResult || !currentFeedback?.passed) return notify('First verify a correct answer for this objective.');
  const c=getCase(caseId),obj=c.objectives[objectiveIndex],record=caseRecord(c);
  if (record.evidence.some(entry => entry.objectiveId===obj.id)) return notify('Exhibit already pinned.');
  record.evidence.push({objectiveId:obj.id,label:obj.evidenceLabel,sql:currentResult.sql,
    columns:currentResult.columns,rows:currentResult.values.slice(0,8),at:Date.now()});
  persist();notify('Evidence pinned to your notebook.');
}
function revealHint() {
  if (mode === 'interview') return notify('Hints are disabled in interview mode.');
  const c=getCase(caseId),obj=c.objectives[objectiveIndex],record=caseRecord(c);
  record.hints[obj.id]=Math.min(obj.hints.length,(record.hints[obj.id]||0)+1);
  persist();render();
}
function restartCase() {
  const c=getCase(caseId);
  if (!window.confirm(`Reset your progress and saved evidence for “${c.title}”?`)) return;
  resetCase(progress,c.id);persist();objectiveIndex=0;tab='dossier';currentResult=null;currentFeedback=null;
  for (const key of Object.keys(editorMemory)) if (key.startsWith(`${c.id}/`)) delete editorMemory[key];
  bootEngine(c);notify('Investigation reset.');
}
async function copyText(text, message='Copied to clipboard.') {
  try {await navigator.clipboard.writeText(text);notify(message);} catch {notify('Clipboard unavailable. Select and copy the text manually.');}
}
function shareCase() {
  const c=getCase(caseId),record=caseRecord(c),score=scoreCase(c,record);
  const url=new URL(location.href);url.searchParams.set('case',c.id);url.searchParams.set('mode','interview');
  const text=`I ${score.completed ? 'solved' : 'investigated'} “${c.title}” on SQL Casebook${score.completed ? ` with ${score.score}/1000 points` : ''}. Can you crack it? ${url}`;
  copyText(text,'Challenge link copied. Share it on LinkedIn!');
}
function footer() {return `<footer class="footer"><span>SQL CASEBOOK <span class="muted">/ an original SQL interview detective lab</span></span><span>Browser-only SQLite · Synthetic evidence · No account required</span><a href="https://github.com/MeetAdalaja/sql-casebook/issues/new/choose" target="_blank" rel="noopener noreferrer">Report feedback ↗</a></footer>`;}
function nav() {
  const solved=cases.reduce((total,c)=>total+(progress.cases[c.id]?.solved||[]).length,0);
  return `<header class="nav wrap"><button type="button" class="brand" data-action="home" aria-label="Go to case library"><span class="brand-mark">&gt;_</span><span>SQL<span class="brand-accent">CASEBOOK</span><small>THE DATA DETECTIVE LAB</small></span></button><div class="nav-end"><span class="nav-online"><i></i> ${solved} / ${totalMissions(cases)} OBJECTIVES</span><button class="nav-link" data-action="library" aria-label="Browse case library">Case Library ↓</button><button class="palette-trigger" data-action="open-palette" type="button" aria-label="Quick search cases (Control or Command K)" title="Find a case · Ctrl/⌘ K">⌕ <span>⌘ K</span></button>${caseId ? `<button class="btn btn-small btn-outline" data-action="share">Share challenge ↗</button>` : `<button class="btn btn-small btn-primary" data-action="start-first">Start investigating <span>↗</span></button>`}</div></header>`;
}
function card(c) {
  const record=progress.cases[c.id]||{solved:[]},solved=record.solved?.length||0;
  const done=solved===c.objectives.length;
  const learning=learningOutcomes(c);
  return `<button class="case-card ${c.accent}" data-action="case" data-id="${escape(c.id)}" data-reveal>
    <div class="case-top"><span class="case-number">CASE / ${c.number}</span><span class="level">${done?'✓ SOLVED':escape(c.difficulty)}</span></div>
    <div class="card-art"><span class="art-bracket">[</span><span class="art-glyph">${['⌁','◇','▤','⌖','◷','◈','▦','◎'][(Number(c.number)-1)%8]}</span><span class="art-bracket">]</span><div class="art-dots">··· ··· ···</div></div>
    <div class="case-info"><p class="eyebrow accent-text">${escape(c.category)}</p><h3>${escape(c.title)}</h3><p>${escape(c.kicker)}</p></div>
    <div class="card-learning"><span class="learning-kicker">SQL SKILLS INSIDE</span><div class="learning-skills">${learning.slice(0,4).map(([topic])=>`<span>${escape(topic)}</span>`).join('')}</div></div>
    <div class="case-bottom"><div class="card-meta"><span>◷ ${c.minutes} MIN</span><span>◈ ${c.objectives.length} MISSIONS</span></div><div class="progress-track"><span style="width:${(solved/c.objectives.length)*100}%"></span></div><div class="case-cta">${done?'Replay solved case':solved?'Continue investigation':'Open case file'}<span>↗</span></div></div>
  </button>`;
}
function progressHub(stats,next) {
  const active=next.item;
  const ratio=stats.percentage;
  const hasProgress=stats.objectivesSolved>0;
  return `<section class="progress-portal wrap" data-reveal aria-label="Your investigation progress">
    <div class="portal-lead"><span class="portal-overline">✦ YOUR DETECTIVE DESK</span>
      <div class="portal-heading"><h2>${hasProgress?'Keep following the clues.':'Your first clue is waiting.'}</h2>
        <p>${hasProgress?'Every solved objective adds to your investigation record.':'No account needed. Start exploring real SQL, one mystery at a time.'}</p></div>
      <div class="portal-metrics"><span><strong>${compact(stats.completed)}</strong> CASES CLOSED</span><span><strong>${compact(stats.objectivesSolved)}</strong> / ${stats.totalObjectives} OBJECTIVES</span></div>
    </div>
    <div class="portal-ring" role="progressbar" aria-label="Overall SQL practice progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${ratio}" style="--completion:${ratio}%">
      <div class="portal-ring-inner"><strong>${ratio}%</strong><span>COMPLETE</span></div>
    </div>
    ${active?`<div class="portal-next"><span class="portal-overline">${escape(next.label.toUpperCase())}</span>
      <h3>${escape(active.title)}</h3><p>${escape(next.reason)}</p>
      <div class="portal-next-meta">${escape(active.difficulty)} · ${active.objectives.length} SQL missions · ~${active.minutes} min</div>
      <button class="btn btn-primary" type="button" data-action="recommended" data-id="${escape(active.id)}">${hasProgress?'Continue learning':'Start investigating'} <span aria-hidden="true">↗</span></button>
    </div>`:''}
  </section>`;
}
function emptyCaseSearch() {
  return `<div class="library-empty"><span aria-hidden="true">⌕</span><strong>No matching case files</strong><p>Try a different SQL skill, title or difficulty.</p><button class="btn btn-outline btn-small" type="button" data-action="reset-search">Show all cases</button></div>`;
}
function updateLibraryResults() {
  const grid=document.getElementById('library-grid');
  if (!grid) return;
  const results=findCases(cases,{difficulty:caseFilter,query:caseSearch});
  grid.innerHTML=results.length?results.map(card).join(''):emptyCaseSearch();
  const count=document.getElementById('library-count');
  if (count) count.textContent=`${results.length} CASE${results.length===1?'':'S'} FOUND`;
  enhanceRenderedUI(app);
}
function setCaseFilter(next) {
  if (!['all','Rookie','Analyst','Specialist'].includes(next)) return;
  caseFilter=next;
  for (const button of app.querySelectorAll('[data-action="filter"]')) {
    const chosen=button.dataset.filter===next;
    button.classList.toggle('active',chosen);
    button.setAttribute('aria-pressed',String(chosen));
  }
  updateLibraryResults();
}

function renderHome() {
  const done=cases.filter(c=>(progress.cases[c.id]?.solved||[]).length===c.objectives.length).length;
  const visibleCases=findCases(cases,{difficulty:caseFilter,query:caseSearch});
  const stats=summarizeProgress(cases,progress);
  const next=recommendedCase(cases,progress);
  const filters=['all','Rookie','Analyst','Specialist'];
  return `${nav()}<main><section class="hero wrap"><div class="hero-copy"><div class="hero-kicker"><span class="pulse"></span> NOW ACCEPTING DETECTIVES <span class="kicker-line"></span> FREE BROWSER GAME</div><h1>Every query<br/>uncovers <em>a clue.</em></h1><p class="hero-description">A production mystery. A database full of evidence. You bring the SQL. Investigate realistic incidents, interrogate the data, and learn to think like an engineer under interview pressure.</p><div class="hero-actions"><button class="btn btn-primary btn-large" data-action="start-first">Start with Rookie SQL <span>↗</span></button><a class="btn btn-outline btn-large" href="#case-files">Browse case files ↓</a></div><div class="hero-stats"><span><b>${compact(cases.length)}</b> ORIGINAL CASES</span><span><b>${compact(totalMissions(cases))}</b> SQL MISSIONS</span><span><b>100%</b> FREE</span></div></div><div class="hero-visual" aria-hidden="true"><div class="visual-header"><span>● ● ●</span><span>DATABASE / LIVE</span></div><div class="visual-code"><div><span class="code-num">01</span> <span class="sql-blue">SELECT</span> suspect, COUNT(*)</div><div><span class="code-num">02</span> <span class="sql-blue">FROM</span> evidence</div><div><span class="code-num">03</span> <span class="sql-blue">WHERE</span> alibi = <span class="sql-yellow">'missing'</span></div><div><span class="code-num">04</span> <span class="sql-blue">GROUP BY</span> suspect;</div></div><div class="visual-result"><div class="visual-caption">QUERY RESULT <span>◉ EVIDENCE FOUND</span></div><div class="result-line"><span>suspect</span><span>count</span></div><div class="result-line"><span>unknown_actor</span><span>04</span></div></div><div class="visual-stamp">CLASSIFIED<br/><strong>CASE 001</strong></div></div></section>
    ${progressHub(stats,next)}<section class="section wrap" id="case-files"><div class="section-header"><div><span class="eyebrow">01 / YOUR NEXT INVESTIGATION</span><h2 id="case-library-title" tabindex="-1">Choose a case file<span class="dot">.</span></h2><p>Start with Rookie fundamentals, then progress to incident analysis. Filter by difficulty to find your next lesson.</p></div><div class="section-count">${compact(done)} / ${compact(cases.length)} SOLVED</div></div><div class="library-toolbar"><label class="library-search" for="case-search"><span aria-hidden="true">⌕</span><input id="case-search" type="search" placeholder="Search cases, SQL concepts, industries..." autocomplete="off" spellcheck="false" value="${escape(caseSearch)}" aria-label="Search case library" /></label><span class="library-search-tip">Find your next clue</span></div><div class="library-controls"><div class="case-filters" role="group" aria-label="Filter investigations by difficulty">${filters.map(level=>`<button type="button" data-action="filter" data-filter="${level}" aria-pressed="${caseFilter===level}" class="${caseFilter===level?'active':''}">${level==='all'?'All cases':level} <span>${level==='all'?cases.length:cases.filter(c=>c.difficulty===level).length}</span></button>`).join('')}</div><span class="library-count" id="library-count" role="status" aria-live="polite">${visibleCases.length} CASES FOUND</span></div><div class="case-grid" id="library-grid">${visibleCases.length?visibleCases.map(card).join(''):emptyCaseSearch()}</div></section>
    <section class="feature-band"><div class="wrap"><div class="section-header"><div><span class="eyebrow">02 / THE METHOD</span><h2>More than getting the right answer<span class="dot">.</span></h2></div></div><div class="feature-grid"><article><span class="feature-number">01 / INVESTIGATE</span><span class="feature-icon">⌕</span><h3>Real SQL, real reasoning</h3><p>Execute SELECT queries against actual SQLite databases in your browser. No fake answer dropdowns.</p></article><article><span class="feature-number">02 / DOCUMENT</span><span class="feature-icon">▣</span><h3>Build your evidence trail</h3><p>Pin verified findings, connect the clues, and revisit how you reached your conclusion.</p></article><article><span class="feature-number">03 / DEBRIEF</span><span class="feature-icon">≋</span><h3>Think like an interviewer</h3><p>Inspect query plans, track attempts and hints, and export a shareable investigation report.</p></article></div></div></section>
    <section class="bottom-cta wrap"><div><span class="eyebrow">YOUR FIRST ASSIGNMENT AWAITS</span><h2>The database won't<br/>solve itself.</h2></div><button class="btn btn-primary btn-large" data-action="start-first">Start Rookie case ↗</button></section></main>${footer()}`;
}
function sidebar(c,record) {
  return `<aside class="workspace-sidebar"><div class="sidebar-title">CASE ARCHIVE <span>${cases.length} FILES</span></div>${cases.map(item=>{const p=progress.cases[item.id]?.solved||[];const selected=item.id===c.id;return `<button data-action="case" data-id="${item.id}" class="sidebar-case ${selected?'active':''}"><span class="sidebar-case-num">${item.number}</span><span class="sidebar-case-label">${escape(item.title)}<small>${p.length}/${item.objectives.length} missions</small></span><span>${p.length===item.objectives.length?'✓':selected?'◉':'↗'}</span></button>`}).join('')}<div class="sidebar-divider"></div><div class="sidebar-title">INVESTIGATION STEPS <span>${record.solved.length}/${c.objectives.length}</span></div>${c.objectives.map((obj,i)=>`<button class="step ${i===objectiveIndex?'active':''} ${i>record.solved.length?'locked':''}" data-action="step" data-index="${i}" ${i>record.solved.length?'disabled':''}><span class="step-check">${record.solved.includes(obj.id)?'✓':compact(i+1)}</span><span>${escape(obj.title)}</span></button>`).join('')}<div class="sidebar-divider"></div><div class="sidebar-note"><span>◉ LOCAL-FIRST</span><p>SQL executes on your device. Progress stays in this browser unless you clear its storage.</p></div></aside>`;
}
function dossier(c) { const outcomes=learningOutcomes(c); return `<div class="dossier"><div class="dossier-stamp">CONFIDENTIAL / CASE ${c.number}</div><h3>Incident briefing</h3><p>${escape(c.situation)}</p><div class="mission-stake"><span>MISSION OBJECTIVE</span><p>${escape(c.stake)}</p></div><section class="case-learnings" aria-label="SQL concepts you will learn"><div class="learning-heading"><span class="learning-spark">✦</span><span>SKILLS YOU WILL LEARN</span><strong>${outcomes.length} CONCEPTS</strong></div><div class="learning-outcomes">${outcomes.map(([topic,detail],i)=>`<div class="learning-outcome"><span class="learning-count">${compact(i+1)}</span><div><strong>${escape(topic)}</strong><p>${escape(detail)}</p></div></div>`).join('')}</div></section><div class="schema-stat"><span>◈ ${c.schema.length} DATABASE TABLES</span><span>◷ ~${c.minutes} MIN</span><span>◆ ${c.objectives.length} SQL CHALLENGES</span></div></div>`; }
function schema(c) {return `<div class="schema-panel"><h3>Database schema</h3><p>These tables are real. Explore them with SELECT * or PRAGMA via the descriptions below; your workbench only accepts SELECT/WITH queries.</p>${c.schema.map(table=>`<div class="table-schema"><div class="table-schema-name">▦ ${escape(table.name)} <button data-action="insert-table" data-table="${escape(table.name)}" title="Insert a SELECT query">↗ Inspect</button></div>${table.columns.map((col,i)=>`<div class="schema-col"><span>${escape(col)}</span><span>${i===0?'PRIMARY':'TEXT / INTEGER'}</span></div>`).join('')}</div>`).join('')}</div>`;}
function notebook(c,record) {return `<div class="notebook"><div class="pane-title"><h3>Evidence notebook</h3><span>${record.evidence.length} EXHIBITS</span></div><p class="subtle">Pin a verified query result after solving an objective. This becomes your investigation trail.</p>${record.evidence.length?record.evidence.map((ev,i)=>`<div class="exhibit"><div class="exhibit-head"><span>EXHIBIT ${compact(i+1)}</span><span>VERIFIED OUTPUT</span></div><p>${escape(ev.label)}</p><code>${escape(ev.sql)}</code><div class="exhibit-foot">${ev.rows.length} ROWS CAPTURED</div></div>`).join(''):`<div class="empty-evidence">◈<h4>No exhibits pinned yet</h4><p>Solve an objective and select “Pin verified result.”</p></div>`}</div>`;}
function missionHeading(c,record,obj) {
  return `<div class="objective-head"><span class="eyebrow">MISSION ${compact(objectiveIndex+1)} OF ${compact(c.objectives.length)} <span class="muted">/ ${escape(obj.concept.toUpperCase())}</span></span><h3>${escape(obj.title)}</h3><p>${escape(obj.question)}</p><div class="mission-track" aria-label="Investigation milestone progress">${c.objectives.map((step,i)=>`<span class="${record.solved.includes(step.id)?'done':i===objectiveIndex?'current':''}" title="Mission ${i+1}: ${escape(step.title)}"></span>`).join('')}</div><div class="mission-tags">${obj.required.map(concept=>`<span>${escape(concept)}</span>`).join('')}</div><div class="mission-focus"><span>LEARNING GOAL</span><strong>${escape(obj.concept)}</strong><p>Solve this objective with the highlighted SQL techniques to verify your understanding.</p></div></div>`;
}
function renderResults() {
  if (loading) return `<div class="result-empty"><span class="loader"></span><p>Interrogating the database...</p></div>`;
  if (!currentResult) return `<div class="result-empty"><span class="terminal-prompt">&gt;_</span><p>Run your SQL query to reveal evidence here.</p></div>`;
  const r=currentResult;
  if (queryView==='plan') {
    const plan=explainPlan(r.plan);
    return `<div class="plan-view"><p class="plan-note">SQLite's query planner shows how it expects to access tables. Plans are diagnostic, not a universal performance grade.</p>${plan.details.map((line,i)=>`<div class="plan-line"><span>${compact(i+1)}</span><code>${escape(line)}</code></div>`).join('')}<div class="plan-insights"><span class="eyebrow">QUERY PLAN NOTES</span>${plan.notes.map(note=>`<p>↳ ${escape(note)}</p>`).join('')}</div></div>`;
  }
  return `<div class="table-scroll"><table class="result-table"><thead><tr><th>#</th>${r.columns.map(col=>`<th>${escape(col)}</th>`).join('')}</tr></thead><tbody>${r.values.map((row,i)=>`<tr><td>${i+1}</td>${row.map(val=>`<td>${escape(val===null?'NULL':val)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="result-foot">${r.values.length} ROW${r.values.length===1?'':'S'} RETURNED${r.truncated?' · FIRST 200 ROWS SHOWN':''} <span>SQLITE · READ ONLY</span></div>`;
}
function workbench(c,record,obj) {
  const hintCount=record.hints[obj.id]||0;
  const passed=!!currentFeedback?.passed;
  return `<div class="workbench"><div class="workbench-header"><div><span class="workbench-led"></span> SQL WORKBENCH <span class="workbench-version">/ SQLite</span></div><div class="workbench-controls"><span>⌘ / Ctrl + Enter to run</span><button data-action="copy-query" class="text-btn" title="Copy SQL query">Copy SQL</button><span class="toolbar-separator" aria-hidden="true"></span><button data-action="clear-editor" class="text-btn">Clear</button></div></div>
    <div class="editor-shell"><div class="line-guide" aria-hidden="true"></div><textarea id="sql-editor" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" aria-label="SQL query editor" placeholder="-- Start your investigation...">${escape(editorValue(c,obj))}</textarea></div>
    <div class="editor-toolbar"><div class="engine-status"><span class="${workerReady?'engine-dot':'engine-dot offline'}"></span>${workerError?`<span class="danger">${escape(workerError)}</span>`:workerReady?'SQLITE ENGINE ONLINE':'CONNECTING TO SQLITE…'}</div><div class="editor-buttons"><button class="btn btn-outline btn-small" data-action="hint" ${mode==='interview'?'disabled title="Unavailable in interview mode"':''}>✧ Hints ${mode==='interview'?'locked':`(${hintCount}/3)`}</button><button class="btn btn-primary btn-small" data-action="run" ${!workerReady||loading?'disabled':''}>${loading?'Running…':'▶ Run query'}</button></div></div>
    ${mode==='guided' && hintCount ? `<div class="hint-stack">${obj.hints.slice(0,hintCount).map((hint,i)=>`<div class="hint-item"><span>HINT ${compact(i+1)}</span><p>${escape(hint)}</p></div>`).join('')}</div>`:''}
    ${currentFeedback?`<div class="feedback ${passed?'success':'unsolved'}" role="status"><div class="feedback-icon">${passed?'✓':currentFeedback.error?'!':'↻'}</div><div><strong>${passed?'OBJECTIVE VERIFIED':currentFeedback.error?'SQL EXECUTION ERROR':'KEEP INVESTIGATING'}</strong><p>${escape(currentFeedback.message)}</p></div></div>`:''}
    <div class="results-header"><div class="results-tabs"><button class="${queryView==='results'?'selected':''}" data-action="results-tab" data-tab="results">Query results</button><button class="${queryView==='plan'?'selected':''}" data-action="results-tab" data-tab="plan" ${!currentResult?'disabled':''}>Query plan <span class="tag-new">EXPLAIN</span></button></div><span class="muted">OUTPUT / ${currentResult?.values.length??'—'} ROWS</span></div>
    <div class="results-panel">${renderResults()}</div>
    <div class="result-actions">${passed?`<button data-action="pin" class="btn btn-outline btn-small" ${record.evidence.some(e=>e.objectiveId===obj.id)?'disabled':''}>${record.evidence.some(e=>e.objectiveId===obj.id)?'✓ Evidence pinned':'▣ Pin verified result'}</button>`:''}${record.solved.includes(obj.id) && objectiveIndex<c.objectives.length-1?`<button class="btn btn-primary btn-small" data-action="next">Next objective →</button>`:''}${record.solved.length===c.objectives.length?`<button class="btn btn-primary btn-small" data-action="debrief">View case debrief ↗</button>`:''}</div>
  </div>`;
}
function historyPanel(record) {return `<div class="history-panel"><div class="pane-title"><h3>Query history</h3><span>${record.history.length} QUERIES</span></div>${record.history.length?record.history.slice(0,8).map((item,i)=>`<button class="history-query" data-action="reuse" data-history="${i}"><span>${compact(i+1)}</span><code>${escape(item.sql.slice(0,90))}</code><span>↗</span></button>`).join(''):`<p class="subtle">Your recent queries will appear here.</p>`}</div>`;}
function debrief(c,record) {
  const summary=scoreCase(c,record);
  return `<div class="debrief"><div class="debrief-banner"><span>INVESTIGATION REPORT / CASE ${c.number}</span><h3>${summary.completed?'CASE CLOSED':'CASE IN PROGRESS'} <span>✓</span></h3><p>${escape(summary.grade)} — ${escape(c.title)}</p></div><div class="debrief-stats"><div><strong>${summary.score}</strong><span>POINTS / 1000</span></div><div><strong>${summary.attempts}</strong><span>QUERY ATTEMPTS</span></div><div><strong>${summary.hints}</strong><span>HINT REVEALS</span></div><div><strong>${summary.elapsed}m</strong><span>ELAPSED</span></div></div><section><span class="eyebrow">THE CONCLUSION</span><p>${escape(c.resolution)}</p></section><section><span class="eyebrow">YOUR SQL TOOLKIT</span><div class="mission-tags">${c.tags.map(x=>`<span>${escape(x)}</span>`).join('')}</div><p class="subtle">Your score reflects completion, query attempts and revealed hints. It is a learning signal, not a validated hiring assessment.</p></section><section><span class="eyebrow">INTERVIEWER'S FOLLOW-UP</span><p>Can you explain your join keys, why you chose your filters, and what the query plan suggests? How would your solution change for millions of rows?</p></section><div class="debrief-buttons"><button class="btn btn-primary" data-action="copy-debrief">▣ Copy interview debrief</button><button class="btn btn-outline" data-action="share">Share challenge ↗</button><button class="btn btn-outline" data-action="restart">Replay case</button></div></div>`;
}
function renderCase() {
  const c=getCase(caseId),record=caseRecord(c),obj=c.objectives[objectiveIndex],summary=scoreCase(c,record);
  return `${nav()}<main class="work-area wrap"><div class="breadcrumb"><button data-action="library">← CASE LIBRARY</button><span>/</span><span>CASE ${c.number}</span><span>/</span><strong>${escape(c.title.toUpperCase())}</strong></div><div class="case-banner"><div><div class="eyebrow"><span class="pulse"></span> ACTIVE INVESTIGATION / CASE ${c.number} <span class="badge-difficulty">${escape(c.difficulty.toUpperCase())}</span></div><h1>${escape(c.title)}<span class="dot">.</span></h1><p>${escape(c.kicker)}</p></div><div class="case-banner-right"><div class="case-progress-num">${compact(summary.count)} <span>/ ${compact(summary.total)}</span></div><span>MISSIONS CLEARED</span><div class="case-progress-meter" role="progressbar" aria-label="Missions completed in this case" aria-valuemin="0" aria-valuemax="${summary.total}" aria-valuenow="${summary.count}"><span style="width:${Math.round(summary.count/summary.total*100)}%"></span></div></div></div><div class="workspace-layout">${sidebar(c,record)}<div class="workspace-main"><div class="content-toolbar"><div class="content-tabs"><button class="${tab==='dossier'?'active':''}" data-action="tab" data-tab="dossier">▤ Briefing</button><button class="${tab==='schema'?'active':''}" data-action="tab" data-tab="schema">▦ Schema</button><button class="${tab==='notebook'?'active':''}" data-action="tab" data-tab="notebook">▣ Notebook <span>${record.evidence.length}</span></button><button class="${tab==='debrief'?'active':''}" data-action="tab" data-tab="debrief">◈ Debrief</button></div><div class="mode-controls"><button class="${mode==='guided'?'selected':''}" data-action="mode" data-mode="guided">Guided</button><button class="${mode==='interview'?'selected':''}" data-action="mode" data-mode="interview">Interview</button></div></div>${tab==='dossier'?dossier(c):tab==='schema'?schema(c):tab==='notebook'?notebook(c,record):debrief(c,record)}<div class="work-spacer"></div>${missionHeading(c,record,obj)}${workbench(c,record,obj)}${historyPanel(record)}<div class="workspace-foot"><span>CASE ${c.number} / ENGINEERING INVESTIGATION</span><button data-action="restart">↺ Reset investigation</button></div></div></div></main>${footer()}`;
}
function syncLineNumbers() {
  const editor=document.getElementById('sql-editor');
  const guide=app.querySelector('.line-guide');
  if (!editor || !guide) return;
  const count=Math.max(12,editor.value.split('\n').length);
  guide.textContent=Array.from({length:count},(_,i)=>String(i+1).padStart(2,'0')).join('\n');
  guide.style.height=editor.clientHeight+'px';
  guide.scrollTop=editor.scrollTop;
}
function render() {
  app.innerHTML=(view==='home'?renderHome():renderCase())+(toast?`<div role="status" class="toast">${escape(toast)}</div>`:'');
  syncLineNumbers();
  enhanceRenderedUI(app);
}
app.addEventListener('input',event=>{
  if (event.target.id==='case-search') {caseSearch=event.target.value;updateLibraryResults();return;}
  if (event.target.id!=='sql-editor'||!caseId) return;
  const c=getCase(caseId),obj=c.objectives[objectiveIndex];
  editorMemory[memoryKey(c,obj)] = event.target.value;
  syncLineNumbers();
});
app.addEventListener('scroll',event=>{
  if (event.target.id==='sql-editor') syncLineNumbers();
},true);
app.addEventListener('keydown',event=>{
  if ((event.ctrlKey||event.metaKey)&&event.key==='Enter' && event.target.id==='sql-editor') {event.preventDefault();runSql();}
});
app.addEventListener('click',event=>{
  const target=event.target.closest('[data-action]'); if (!target) return;
  const action=target.dataset.action;
  if (action==='home') home();
  else if (action==='library') showLibrary();
  else if (action==='start-first') openCase(beginnerCaseId);
  else if (action==='case') openCase(target.dataset.id);
  else if (action==='filter') setCaseFilter(target.dataset.filter);
  else if (action==='recommended') openCase(target.dataset.id);
  else if (action==='reset-search') {caseSearch='';caseFilter='all';app.querySelector('#case-search').value='';setCaseFilter('all');app.querySelector('#case-search')?.focus();}
  else if (action==='open-palette') experience?.openPalette();
  else if (action==='step') setObjective(Number(target.dataset.index));
  else if (action==='tab') {tab=target.dataset.tab;render();}
  else if (action==='mode') showMode(target.dataset.mode);
  else if (action==='run') runSql();
  else if (action==='hint') revealHint();
  else if (action==='next') {setObjective(objectiveIndex+1);tab='dossier';}
  else if (action==='debrief') {tab='debrief';render();window.scrollTo({top:170,behavior:'smooth'});}
  else if (action==='results-tab') {queryView=target.dataset.tab;render();}
  else if (action==='pin') pinEvidence();
  else if (action==='share') shareCase();
  else if (action==='restart') restartCase();
  else if (action==='copy-debrief') copyText(buildDebrief(getCase(caseId),caseRecord(getCase(caseId))),'Debrief copied.');
  else if (action==='copy-query') {const sql=document.getElementById('sql-editor')?.value || '';if(sql.trim()) copyText(sql,'SQL query copied.');else notify('Write a query before copying.');}
  else if (action==='clear-editor') {const c=getCase(caseId),obj=c.objectives[objectiveIndex];editorMemory[memoryKey(c,obj)]='';const el=document.getElementById('sql-editor');if(el){el.value='';el.focus();}}
  else if (action==='insert-table') {const c=getCase(caseId),obj=c.objectives[objectiveIndex];const sql=`SELECT * FROM ${target.dataset.table} LIMIT 10;`;editorMemory[memoryKey(c,obj)]=sql;render();document.getElementById('sql-editor')?.focus();}
  else if (action==='reuse') {const c=getCase(caseId),record=caseRecord(c),obj=c.objectives[objectiveIndex];editorMemory[memoryKey(c,obj)]=record.history[Number(target.dataset.history)]?.sql||'';render();document.getElementById('sql-editor')?.focus();}
});
experience=installExperience({app,cases,onSelectCase:openCase,onGoLibrary:showLibrary});
const params=new URLSearchParams(location.search);
const deepLink=params.get('case');
if (deepLink && cases.some(c=>c.id===deepLink)) openCase(deepLink);
else render();
