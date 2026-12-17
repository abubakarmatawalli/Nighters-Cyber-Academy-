const app=$('#app');
const TABS=[['dash','Dashboard'],['levels','Levels'],['modules','Modules'],['challenges','Challenges'],['quizzes','Quizzes & Assessments'],['questions','Questions'],['labs','Labs'],['announcements','Announcements'],['users','Users'],['results','Results'],['account','Account']];
let tab='dash';
const FIELDS={
 levels:[['num','number','Level number (no limit!)'],['title','text','Title'],['summary','textarea','Summary'],['published','bool','Published']],
 modules:[['level_id','number','Level ID'],['platform','select:phone,pc,both','Platform'],['kind','select:lesson,guide,scenario','Kind'],['title','text','Title'],['body','textarea','Content (markdown: # heading, ``` code ```, - list, **bold**)'],['points','number','Points'],['position','number','Order'],['published','bool','Published']],
 challenges:[['level_id','number','Level ID'],['platform','select:both,phone,pc','Platform'],['title','text','Title'],['description','textarea','Description'],['flag','text','Flag (stored hashed; leave empty when editing to keep)'],['hint','text','Hint'],['points','number','Points'],['weekly','bool','Weekly featured'],['published','bool','Published']],
 quizzes:[['level_id','number','Level ID (empty for weekly/monthly)'],['kind','select:quiz,weekly,monthly','Kind'],['title','text','Title'],['starts_at','text','Opens (ISO e.g. 2026-12-20T00:00:00Z)'],['ends_at','text','Closes (ISO)'],['points_each','number','Points per question'],['published','bool','Published']],
 questions:[['quiz_id','number','Quiz ID'],['prompt','text','Question'],['options','options','Options (one per line)'],['answer','number','Correct option number (0 = first)'],['explain','text','Explanation']],
 labs:[['level_id','number','Level ID'],['title','text','Title'],['url','text','URL of your hosted vulnerable site'],['description','textarea','Description'],['difficulty','select:easy,medium,hard,insane','Difficulty'],['published','bool','Published']],
 announcements:[['title','text','Title'],['body','textarea','Body']]};
function renderNav(){$('#nav').innerHTML=TABS.map(([k,l])=>`<a class="${tab===k?'on':''}" onclick="show('${k}')">${l}</a>`).join('')+'<span class="sp"></span><a onclick="out()">Logout</a>'}
async function out(){await api('/admin/logout','POST');login()}
function login(){$('#nav').innerHTML='';app.innerHTML=`<div class="card" style="max-width:380px;margin:40px auto"><h2>Admin login</h2><label>Username</label><input id="u"><label>Password</label><input id="p" type="password"><p id="er" class="bad"></p><button id="go" style="width:100%">Login</button></div>`;
 $('#go').onclick=async()=>{try{await api('/admin/login','POST',{username:$('#u').value,password:$('#p').value});show('dash')}catch(e){$('#er').textContent=e.message}}}
async function show(t,parent){tab=t;renderNav();try{await V[t](parent)}catch(e){if(e.status===401)return login();app.innerHTML=`<div class="card bad">${esc(e.message)}</div>`}}
function form(table,row={}){
  return FIELDS[table].map(([k,type,label])=>{let v=row[k]??'';
   if(type==='textarea')return `<label>${label}</label><textarea id="f_${k}">${esc(v)}</textarea>`;
   if(type==='bool')return `<label><input type="checkbox" id="f_${k}" style="width:auto" ${(row[k]??1)?'checked':''}> ${label}</label><br>`;
   if(type.startsWith('select'))return `<label>${label}</label><select id="f_${k}">${type.split(':')[1].split(',').map(o=>`<option ${o===v?'selected':''}>${o}</option>`).join('')}</select>`;
   if(type==='options'){try{v=JSON.parse(v).join('\n')}catch{}return `<label>${label}</label><textarea id="f_${k}">${esc(v)}</textarea>`}
   return `<label>${label}</label><input id="f_${k}" type="${type==='number'?'number':'text'}" value="${esc(v)}">`}).join('');
}
function read(table){const o={};for(const [k,type] of FIELDS[table]){const e=$('#f_'+k);if(!e)continue;let v=type==='bool'?(e.checked?1:0):e.value;
  if(type==='number')v=v===''?null:Number(v);if(type==='options')v=v.split('\n').map(s=>s.trim()).filter(Boolean);o[k]=v}return o}
async function crud(table,title,cols){
  const rows=await api('/admin/'+table);
  app.innerHTML=`<h1>${title}</h1><div class="card"><h3>Add new</h3>${form(table)}<button id="add">Create</button></div><div class="card"><table><tr>${cols.map(c=>`<th>${c}</th>`).join('')}<th></th></tr>${rows.map(r=>`<tr>${cols.map(c=>`<td>${esc(String(r[c]??'').slice(0,60))}</td>`).join('')}<td><button class="ghost" data-e="${r.id}">Edit</button> <button class="red" data-d="${r.id}">Del</button></td></tr>`).join('')}</table></div><div id="ed"></div>`;
  $('#add').onclick=async()=>{try{await api('/admin/'+table,'POST',read(table));toast('Created');show(table)}catch(e){toast(e.message)}};
  app.onclick=async e=>{const d=e.target.dataset;if(d.d&&confirm('Delete #'+d.d+'?')){await api(`/admin/${table}/${d.d}`,'DELETE');show(table)}
   if(d.e){const r=rows.find(x=>x.id==d.e);$('#ed').innerHTML=`<div class="card"><h3>Edit #${r.id}</h3>${form(table,r)}<button id="sv">Save</button></div>`;scrollTo(0,document.body.scrollHeight);
    $('#sv').onclick=async()=>{try{const b=read(table);if(table==='challenges'&&!b.flag)delete b.flag;await api(`/admin/${table}/${r.id}`,'PUT',b);toast('Saved');show(table)}catch(er){toast(er.message)}}}};
}
const V={
 async dash(){const s=await api('/admin/stats');app.onclick=null;app.innerHTML=`<h1>Dashboard</h1><div class="grid">${Object.entries(s).filter(([k])=>k!=='by_track').map(([k,v])=>`<div class="card stat"><div class="n">${v}</div>${k.replace('_',' ')}</div>`).join('')}</div><div class="card">Users by path: ${s.by_track.map(t=>`<span class="tag">${t.track}: ${t.c}</span>`).join('')}</div>
 <div class="card"><h3>How to add new content (Level Infinity)</h3><p class="muted">1) Levels: create a level with the next number. 2) Modules: add lessons/guides/scenarios (choose phone, pc or both). 3) Challenges: add flags. 4) Quizzes: create quiz, then add Questions. Weekly/monthly assessments: kind weekly/monthly with open/close times.</p></div>`},
 levels:()=>crud('levels','Levels',['id','num','title','published']),
 modules:()=>crud('modules','Modules',['id','level_id','platform','kind','title','points']),
 challenges:()=>crud('challenges','Challenges',['id','level_id','platform','title','points','weekly']),
 quizzes:()=>crud('quizzes','Quizzes & Assessments',['id','level_id','kind','title','starts_at','ends_at']),
 questions:()=>crud('questions','Questions',['id','quiz_id','prompt','answer']),
 labs:()=>crud('labs','Practice Labs / Vulnerable Targets',['id','level_id','title','url','difficulty']),
 announcements:()=>crud('announcements','Announcements',['id','title','body']),
 async users(){const u=await api('/admin/users');app.innerHTML=`<h1>Users (${u.length})</h1><div class="card"><table><tr><th>ID</th><th>User</th><th>Path</th><th>Country</th><th>Pts</th><th></th></tr>${u.map(x=>`<tr><td>${x.id}</td><td>${esc(x.username)}</td><td>${x.track}</td><td>${esc(x.country)}</td><td>${x.points}</td><td><button class="ghost" data-r="${x.id}">Reset pw</button> <button class="red" data-x="${x.id}">Delete</button></td></tr>`).join('')}</table></div>`;
  app.onclick=async e=>{const d=e.target.dataset;if(d.r){const p=prompt('New password (8+ chars):');if(p){try{await api(`/admin/users/${d.r}/reset`,'POST',{password:p});toast('Reset')}catch(er){toast(er.message)}}}if(d.x&&confirm('Delete user?')){await api('/admin/users/'+d.x,'DELETE');show('users')}}},
 async results(){const r=await api('/admin/results');app.onclick=null;app.innerHTML=`<h1>Quiz & assessment results</h1><div class="card"><table><tr><th>User</th><th>Quiz</th><th>Kind</th><th>Score</th><th>When</th></tr>${r.map(x=>`<tr><td>${esc(x.username)}</td><td>${esc(x.title)}</td><td>${x.kind}</td><td>${x.score}</td><td>${x.done_at}</td></tr>`).join('')}</table></div>`},
 async account(){app.onclick=null;app.innerHTML=`<h1>Admin account</h1><div class="card"><label>New username (optional)</label><input id="nu"><label>Current password</label><input id="cp" type="password"><label>New password (10+ chars)</label><input id="np" type="password"><button id="sv">Change</button></div>`;
  $('#sv').onclick=async()=>{try{await api('/admin/password','POST',{current:$('#cp').value,next:$('#np').value,username:$('#nu').value||undefined});toast('Updated')}catch(e){toast(e.message)}}}
};
api('/admin/me').then(()=>show('dash')).catch(login);
