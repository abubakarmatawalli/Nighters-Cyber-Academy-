let me=null,view='home',timers=[];
const app=$('#app');
const clearT=()=>{timers.forEach(clearInterval);timers=[]};
const NAV=[['home','Home'],['learn','Learn'],['practice','Practice'],['terminal','Terminal'],['assess','Assessments'],['board','Leaderboard'],['friends','Friends'],['me','Profile']];
function renderNav(){$('#nav').innerHTML=me?NAV.map(([k,l])=>`<a class="${view===k?'on':''}" onclick="go('${k}')">${l}</a>`).join('')+`<span class="sp"></span><span class="tag">⭐ ${me.points}</span><span class="tag">🔥 ${me.streak}</span>`:''}
async function go(v,arg){clearT();app.onclick=null;view=v;renderNav();try{await VIEWS[v](arg)}catch(e){if(e.status===401){me=null;renderNav();return auth()}app.innerHTML=`<div class="card bad">${esc(e.message)}</div>`}scrollTo(0,0)}
async function boot(){try{me=await api('/me');renderNav();go('home')}catch{auth()}}

/* ---------- auth ---------- */
function auth(mode='login'){
  let track='both';renderNav();
  app.innerHTML=`<div class="hero"><h1>NIGHTERS CYBER ACADEMY</h1><p class="muted">A real-life red team training ground. Learn on your phone, your laptop, or both. Legal, ethical, hands-on.</p></div>
  <div class="card" style="max-width:440px;margin:auto"><h2>${mode==='login'?'Log in':'Create account'}</h2>
  <label>Username</label><input id="u" autocomplete="username"><label>Password</label><input id="p" type="password" autocomplete="${mode==='login'?'current-password':'new-password'}">
  ${mode==='reg'?'<label>Email (optional)</label><input id="e"><label>Country (for country leaderboard)</label><input id="c" placeholder="e.g. Nigeria">':''}
  <label>${mode==='login'?'Log in with:':'Choose your learning path:'}</label>
  <div class="big" id="tr"><div class="tbtn" data-t="phone">📱<br><b>Phone</b><br><small class="muted">Termux and mobile tools only</small></div><div class="tbtn" data-t="pc">💻<br><b>Laptop</b><br><small class="muted">Kali, VMs, Burp, Metasploit</small></div><div class="tbtn sel" data-t="both">📱💻<br><b>Both</b><br><small class="muted">Everything</small></div></div>
  <p id="er" class="bad"></p><button id="go" style="width:100%">${mode==='login'?'Enter the Academy':'Join'}</button>
  <p class="muted" style="text-align:center">${mode==='login'?'New here? <a href="#" id="sw">Create account</a>':'Have an account? <a href="#" id="sw">Log in</a>'}</p>
  <div class="warn">Everything here is for <b>authorized, legal</b> practice only.</div></div>`;
  $('#tr').onclick=e=>{const t=e.target.closest('.tbtn');if(!t)return;track=t.dataset.t;[...$('#tr').children].forEach(c=>c.classList.toggle('sel',c===t))};
  $('#sw').onclick=e=>{e.preventDefault();auth(mode==='login'?'reg':'login')};
  $('#go').onclick=async()=>{try{
    await api(mode==='login'?'/login':'/register','POST',{username:$('#u').value,password:$('#p').value,track,email:$('#e')?.value,country:$('#c')?.value});
    me=await api('/me');renderNav();go('home')}catch(e){$('#er').textContent=e.message}};
}

const VIEWS={
/* ---------- home ---------- */
async home(){
  me=await api('/me');renderNav();
  const [ann,weekly]=await Promise.all([api('/announcements'),api('/weekly')]);
  app.innerHTML=`<h1>Welcome back, ${esc(me.username)} <span class="tag ${me.track}">${me.track==='pc'?'Laptop':me.track==='phone'?'Phone':'Phone + Laptop'} path</span></h1>
  <div class="grid"><div class="card stat"><div class="n">${me.points}</div>Points</div><div class="card stat"><div class="n">#${me.rank}</div>Worldwide rank</div><div class="card stat"><div class="n">🔥 ${me.streak}</div>Day streak (best ${me.best_streak})</div></div>
  <div class="card row"><div><h2>Daily attendance</h2><span class="muted">Check in every day to grow your streak and earn bonus points.</span></div><span class="sp"></span><button id="ci" ${me.checkedInToday?'disabled':''}>${me.checkedInToday?'Checked in ✔':'Check in now'}</button></div>
  <div class="card"><h2>⚔️ Weekly challenge</h2>${weekly.length?weekly.map(c=>`<div class="item" onclick="go('challenge',${c.id})"><b>${esc(c.title)}</b><span class="sp"></span><span class="tag">${c.points} pts</span></div>`).join(''):'<span class="muted">No weekly challenge yet.</span>'}</div>
  <div class="card"><h2>📢 Announcements</h2>${ann.map(a=>`<div><b>${esc(a.title)}</b><div class="muted">${esc(a.body)}</div></div><hr style="border-color:#1e2a3a">`).join('')}</div>
  <div class="row"><button onclick="go('learn')">Continue learning</button><button class="ghost" onclick="go('terminal')">Open terminal</button></div>`;
  $('#ci').onclick=async()=>{const r=await api('/checkin','POST');toast(r.already?'Already checked in':`+${r.awarded} pts - ${r.streak} day streak!`);go('home')};
},
/* ---------- learn ---------- */
async learn(){
  const lv=await api('/levels');
  app.innerHTML=`<h1>Levels</h1><p class="muted">You see only what matches your path (${me.track}). Change it in Profile to unlock the other tools. Levels never end: new content is added constantly.</p>`+
  lv.map(l=>{const tot=l.modules.length+l.challenges.length+l.quizzes.length,d=[...l.modules,...l.challenges,...l.quizzes].filter(x=>x.done).length;
  return `<div class="card"><div class="row"><h2>${l.num===5?'♾️ ':''}Level ${l.num}: ${esc(l.title)}</h2><span class="sp"></span><span class="tag">${d}/${tot}</span></div><div class="muted">${esc(l.summary)}</div>
  ${l.modules.map(m=>`<div class="item ${m.done?'done':''}" onclick="go('module',${m.id})"><span class="tag ${m.platform}">${m.platform==='pc'?'laptop':m.platform}</span><span class="tag">${m.kind}</span><b>${esc(m.title)}</b><span class="sp"></span><span class="muted">${m.points} pts</span></div>`).join('')}
  ${l.challenges.map(c=>`<div class="item ${c.done?'done':''}" onclick="go('challenge',${c.id})">🚩<b>${esc(c.title)}</b>${c.weekly?'<span class="tag">weekly</span>':''}<span class="sp"></span><span class="muted">${c.points} pts</span></div>`).join('')}
  ${l.quizzes.map(q=>`<div class="item ${q.done?'done':''}" onclick="go('quiz',${q.id})">📝<b>${esc(q.title)}</b></div>`).join('')}</div>`}).join('');
},
async module(id){
  const m=await api('/modules/'+id);
  app.innerHTML=`<div class="card"><button class="ghost" onclick="go('learn')">← Levels</button><div class="row" style="margin-top:10px"><span class="tag ${m.platform}">${m.platform==='pc'?'laptop':m.platform}</span><span class="tag">${m.kind}</span></div><h1>${esc(m.title)}</h1><div class="md">${md(m.body)}</div><hr style="border-color:#1e2a3a"><button id="cm" ${m.done?'disabled':''}>${m.done?'Completed ✔':`Mark complete (+${m.points} pts)`}</button></div>`;
  $('#cm').onclick=async()=>{const r=await api(`/modules/${id}/complete`,'POST');toast(`+${r.awarded} pts`);go('learn')};
},
async challenge(id){
  const c=await api('/challenges/'+id);
  app.innerHTML=`<div class="card"><button class="ghost" onclick="go('learn')">← Levels</button><h1>🚩 ${esc(c.title)}</h1><span class="tag">${c.points} pts</span>${c.weekly?'<span class="tag">weekly</span>':''}<div class="md"><p>${esc(c.description)}</p></div>
  ${c.hint?`<details><summary class="muted">Need a hint?</summary><p>${esc(c.hint)}</p></details>`:''}
  ${c.done?'<p class="ok">Solved ✔</p>':'<input id="fl" placeholder="NCA{...}"><button id="sb">Submit flag</button><p id="rs"></p>'}<p class="muted">Tip: use the <a href="#" onclick="go('terminal');return false">Terminal</a> for decoding.</p></div>`;
  if(!c.done)$('#sb').onclick=async()=>{const r=await api(`/challenges/${id}/submit`,'POST',{flag:$('#fl').value});$('#rs').innerHTML=r.correct?`<span class="ok">Correct! +${r.awarded} pts</span>`:'<span class="bad">Wrong flag. Try again.</span>';if(r.correct){me=await api('/me');renderNav()}};
},
async quiz(id){
  const q=await api('/quizzes/'+id),ans={};
  app.innerHTML=`<div class="card"><button class="ghost" onclick="go('${q.kind==='quiz'?'learn':'assess'}')">← Back</button><h1>${esc(q.title)}</h1>${q.kind!=='quiz'?'<div class="warn">One attempt only.</div>':''}
  ${q.questions.map((x,i)=>`<div class="card"><b>${i+1}. ${esc(x.prompt)}</b><div class="choices" data-q="${x.id}">${x.options.map((o,j)=>`<div class="choice" data-j="${j}">${esc(o)}</div>`).join('')}</div><div class="muted" id="ex${x.id}"></div></div>`).join('')}
  <button id="sq">Submit</button><p id="rs"></p></div>`;
  app.onclick=e=>{const c=e.target.closest('.choice');if(!c)return;const p=c.parentElement;[...p.children].forEach(x=>x.classList.toggle('sel',x===c));ans[p.dataset.q]=c.dataset.j};
  $('#sq').onclick=async()=>{const r=await api(`/quizzes/${id}/submit`,'POST',{answers:ans});$('#sq').disabled=true;
    r.review.forEach(v=>{const box=$(`[data-q="${v.id}"]`);[...box.children].forEach((c,j)=>{if(j===v.answer)c.style.borderColor='#00ff9c';else if(c.classList.contains('sel'))c.style.borderColor='#ff3860'});const ex=$('#ex'+v.id);if(ex)ex.textContent=v.explain||''});
    $('#rs').innerHTML=`<b class="ok">${r.correct}/${r.total} correct. Score ${r.score}. +${r.awarded} pts</b>`;app.onclick=null;me=await api('/me');renderNav()};
},
/* ---------- assessments ---------- */
async assess(){
  const a=await api('/assessments');const f=d=>d?new Date(d).toLocaleString():'-';
  const sec=(k,t)=>`<h2>${t}</h2>`+(a.filter(x=>x.kind===k).map(x=>`<div class="item" ${x.open&&!x.taken?`onclick="go('quiz',${x.id})"`:''}><b>${esc(x.title)}</b><span class="sp"></span><span class="muted">closes ${f(x.ends_at)}</span>${x.taken?`<span class="tag ok">score ${x.score}</span>`:x.open?'<span class="tag ok">OPEN - start</span>':'<span class="tag bad">closed</span>'}</div>`).join('')||'<p class="muted">None yet.</p>');
  app.innerHTML=`<h1>Assessments</h1><div class="card">${sec('weekly','📅 Weekly')}</div><div class="card">${sec('monthly','🗓️ Monthly')}</div>`;
},
/* ---------- leaderboard ---------- */
async board(){
  app.innerHTML='<h1>🏆 Worldwide Leaderboard</h1><div class="card"><div class="row"><input id="cf" placeholder="Filter by country (optional)" style="max-width:260px;margin:0"><button id="f">Filter</button></div><div id="lb"></div></div>';
  const load=async()=>{const r=await api('/leaderboard?country='+encodeURIComponent($('#cf').value));$('#lb').innerHTML='<table><tr><th>#</th><th>Hacker</th><th>Country</th><th>🔥</th><th>Points</th></tr>'+r.map(x=>`<tr style="${x.id===me.id?'background:#0b2a1e':''}"><td>${x.rank<=3?['🥇','🥈','🥉'][x.rank-1]:x.rank}</td><td>${esc(x.username)}</td><td>${esc(x.country)}</td><td>${x.streak}</td><td><b>${x.points}</b></td></tr>`).join('')+'</table>'};
  $('#f').onclick=load;load();
},
/* ---------- practice labs ---------- */
async practice(){
  const l=await api('/labs');
  app.innerHTML=`<h1>Practice Lab</h1><div class="warn">Rules: only attack the targets listed here or machines you own. Never anything else.</div>
  <div class="card"><h2>🖥️ Browser terminal</h2><p class="muted">A safe simulated Linux box with a practice network.</p><button onclick="go('terminal')">Open terminal</button></div>
  <div class="card"><h2>🎯 Vulnerable targets</h2>${l.map(x=>`<div class="item"><span class="tag">Level ${x.level_num??'-'}</span><span class="tag">${esc(x.difficulty)}</span><div><b>${esc(x.title)}</b><div class="muted">${esc(x.description)}</div></div><span class="sp"></span><a class="btn" style="text-decoration:none" target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">Launch</a></div>`).join('')||'<p class="muted">No targets yet.</p>'}</div>`;
},
/* ---------- terminal ---------- */
async terminal(){
  app.innerHTML=`<h1>Terminal Lab</h1><p class="muted">Simulated Linux shell. Try: help, ls, cat, nmap 10.10.10.5, echo ... | base64 -d, sudo -l</p><div class="term" id="tm"></div>`;
  const tm=$('#tm');let cwd='/home/student';
  const fs={'/home/student':{d:{'notes.txt':'f','todo.txt':'f','.secret':'f'}},'/etc':{d:{'passwd':'f','hosts':'f'}},'/':{d:{home:'d',etc:'d',var:'d'}}};
  const files={'/home/student/notes.txt':'Lab notes: target is 10.10.10.5. Scope: practice lab only.\nRemember the Golden Rule.',
   '/home/student/todo.txt':'1. recon\n2. enumerate\n3. report\nSecret decoder string: TkNBe2xpbnV4X2lzX2Zvcl9ldmVyeW9uZX0=',
   '/home/student/.secret':'Hidden files start with a dot. Use ls -la.','/etc/passwd':'root:x:0:0:root:/root:/bin/bash\nstudent:x:1000:1000::/home/student:/bin/bash','/etc/hosts':'127.0.0.1 localhost\n10.10.10.5 labtarget'};
  const out=t=>{tm.insertAdjacentHTML('beforeend',esc(t)+'\n');tm.scrollTop=tm.scrollHeight};
  const hist=[];let hi=0;
  const run=(line)=>{
    const [pipeA,pipeB]=line.split('|').map(s=>s.trim());let a=pipeA.split(/\s+/),c=a[0],args=a.slice(1);
    const abs=p=>p.startsWith('/')?p:(cwd==='/'?'':cwd)+'/'+p;
    if(pipeB&&/^base64\s+(-d|--decode)/.test(pipeB)&&c==='echo'){try{return atob(args.join(' ').replace(/^["']|["']$/g,''))}catch{return 'base64: invalid input'}}
    switch(c){
     case '':return '';case 'help':return 'help ls cd cat pwd whoami id echo clear nmap ping sudo find grep base64 uname date hostname';
     case 'clear':tm.innerHTML='';return '';case 'pwd':return cwd;case 'whoami':return 'student';case 'id':return 'uid=1000(student) gid=1000(student) groups=1000(student)';
     case 'hostname':return 'nca-lab';case 'uname':return 'Linux nca-lab 6.1.0 x86_64 GNU/Linux';case 'date':return new Date().toString();
     case 'echo':{const t=args.join(' ').replace(/^["']|["']$/g,'');return t}
     case 'ls':{const d=fs[cwd];if(!d)return '';const all=args.includes('-la')||args.includes('-a');return Object.keys(d.d).filter(n=>all||!n.startsWith('.')).join('  ')}
     case 'cd':{const t=args[0]||'/home/student';const p=t==='..'?(cwd.split('/').slice(0,-1).join('/')||'/'):abs(t);if(fs[p]){cwd=p;return ''}return `cd: ${t}: No such directory`}
     case 'cat':{const p=abs(args[0]||'');return files[p]??`cat: ${args[0]}: No such file`}
     case 'grep':{const w=args.filter(x=>!x.startsWith('-'))[0],p=abs(args.filter(x=>!x.startsWith('-'))[1]||'');return (files[p]||'').split('\n').filter(l=>w&&l.includes(w)).join('\n')}
     case 'find':return Object.keys(files).join('\n');
     case 'base64':return 'usage: echo STRING | base64 -d';
     case 'sudo':return args[0]==='-l'?'User student may run the following commands:\n    (ALL) NOPASSWD: /usr/bin/less':'sudo: a password is required';
     case 'ping':return `PING ${args[0]}: 64 bytes, time=0.4ms (simulated)`;
     case 'nmap':{const t=args[args.length-1];if(t!=='10.10.10.5')return `Refused: ${t||''} is out of scope. Only 10.10.10.5 is in this lab. (Golden Rule!)`;
      return `Starting Nmap (simulated)\nNmap scan report for 10.10.10.5\nPORT    STATE SERVICE VERSION\n22/tcp  open  ssh     OpenSSH 7.2\n80/tcp  open  http    Apache 2.4.18\n443/tcp open  https   Apache 2.4.18\n3306/tcp open mysql   MySQL 5.5 (exposed!)\nNote: an exposed database is a finding. Write it in your report.`}
     default:return `${c}: command not found (type help)`}
  };
  const prompt=()=>{const d=document.createElement('div');d.style.display='flex';d.innerHTML=`<span>student@nca-lab:${esc(cwd)}$&nbsp;</span><input autocomplete="off" autocapitalize="off" spellcheck="false">`;tm.append(d);const i=d.querySelector('input');i.focus();
    i.onkeydown=e=>{if(e.key==='ArrowUp'&&hist.length){hi=Math.max(0,hi-1);i.value=hist[hi]||''}if(e.key==='Enter'){const v=i.value;i.disabled=true;if(v.trim()){hist.push(v);hi=hist.length}const r=run(v);if(r)out(r);prompt()}}};
  tm.onclick=()=>tm.querySelector('input:not([disabled])')?.focus();
  out('Nighters Cyber Academy lab shell v1.0 - type "help"\n');prompt();
},
/* ---------- friends & chat ---------- */
async friends(){
  const f=await api('/friends');
  app.innerHTML=`<h1>Friends</h1><div class="cols"><div>
  <div class="card"><h3>Add a friend</h3><input id="fs" placeholder="Search username"><div id="sr"></div></div>
  ${f.incoming.length?`<div class="card"><h3>Requests</h3>${f.incoming.map(r=>`<div class="row"><b>${esc(r.username)}</b><span class="sp"></span><button onclick="fr(${r.request_id},'accept')">✔</button><button class="red" onclick="fr(${r.request_id},'decline')">✖</button></div>`).join('')}</div>`:''}
  <div class="card"><h3>My friends</h3>${f.friends.map(x=>`<div class="item" onclick="chat(${x.id},'${esc(x.username)}')"><b>${esc(x.username)}</b><span class="sp"></span><span class="muted">${x.points}</span></div>`).join('')||'<span class="muted">No friends yet.</span>'}${f.outgoing.length?'<div class="muted">Pending: '+f.outgoing.map(o=>esc(o.username)).join(', ')+'</div>':''}</div></div>
  <div class="card" id="ch"><span class="muted">Select a friend to chat and ask for help with a level.</span></div></div>`;
  let t;$('#fs').oninput=()=>{clearTimeout(t);t=setTimeout(async()=>{const r=await api('/users/search?q='+encodeURIComponent($('#fs').value));$('#sr').innerHTML=r.map(u=>`<div class="row"><span>${esc(u.username)}</span><span class="sp"></span><button onclick="addF('${esc(u.username)}')">Add</button></div>`).join('')},300)};
},
async me_(){
  const a=await api('/attendance');
  app.innerHTML=`<h1>Profile</h1><div class="card"><h2>${esc(me.username)}</h2><p>Path: <b>${me.track}</b> | Points ${me.points} | Rank #${me.rank} | Streak ${me.streak} (best ${me.best_streak})</p>
  <label>Switch learning path</label><select id="tk"><option value="phone">📱 Phone only</option><option value="pc">💻 Laptop only</option><option value="both">📱💻 Both</option></select><button id="st">Save path</button></div>
  <div class="card"><h3>Attendance (last 60 days)</h3>${a.map(d=>`<span class="tag">${d}</span>`).join('')||'<span class="muted">No check-ins yet.</span>'}</div>
  <div class="card"><h3>Change password</h3><input id="cp" type="password" placeholder="Current password"><input id="np" type="password" placeholder="New password (8+)"><button id="pw">Update</button></div>
  <button class="red" id="lo">Log out</button>`;
  $('#tk').value=me.track;
  $('#st').onclick=async()=>{await api('/me/track','POST',{track:$('#tk').value});me.track=$('#tk').value;toast('Path updated');renderNav()};
  $('#pw').onclick=async()=>{try{await api('/me/password','POST',{current:$('#cp').value,next:$('#np').value});toast('Password changed')}catch(e){toast(e.message)}};
  $('#lo').onclick=async()=>{await api('/logout','POST');me=null;auth()};
}};
VIEWS.me=VIEWS.me_;
async function fr(id,a){await api(`/friends/${id}/${a}`,'POST');go('friends')}
async function addF(u){try{await api('/friends/request','POST',{username:u});toast('Request sent')}catch(e){toast(e.message)}}
async function chat(uid,name){
  clearT();let last=0;const box=$('#ch');
  box.innerHTML=`<h3>Chat with ${esc(name)}</h3><div class="chatbox" id="cb"></div><div class="row" style="margin-top:8px"><input id="mi" style="margin:0;flex:1" maxlength="1000" placeholder="Ask for help with a level..."><button id="ms">Send</button></div>`;
  const cb=$('#cb');
  const pull=async()=>{try{const r=await api(`/messages/${uid}?after=${last}`);r.forEach(m=>{last=m.id;cb.insertAdjacentHTML('beforeend',`<div class="msg ${m.from_id===me.id?'me':''}">${esc(m.body)}</div>`)});if(r.length)cb.scrollTop=cb.scrollHeight}catch{}};
  const send=async()=>{const v=$('#mi').value.trim();if(!v)return;$('#mi').value='';await api('/messages/'+uid,'POST',{body:v});pull()};
  $('#ms').onclick=send;$('#mi').onkeydown=e=>{if(e.key==='Enter')send()};
  await pull();timers.push(setInterval(pull,3000));
}
boot();
