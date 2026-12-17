const $=(s,e=document)=>e.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path,method='GET',body){
  const r=await fetch('/api'+path,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin'});
  let j={};try{j=await r.json()}catch{}
  if(!r.ok){const e=new Error(j.error||'Error '+r.status);e.status=r.status;throw e}
  return j;
}
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),2600)}
function md(src){
  let s=esc(src||'');const blocks=[];
  s=s.replace(/```[a-z]*\n([\s\S]*?)```/g,(_,c)=>{blocks.push('<pre><code>'+c+'</code></pre>');return '\u0000'+(blocks.length-1)+'\u0000'});
  s=s.replace(/^### (.*)$/gm,'<h3>$1</h3>').replace(/^## (.*)$/gm,'<h2>$1</h2>').replace(/^# (.*)$/gm,'<h1>$1</h1>')
   .replace(/^&gt; (.*)$/gm,'<blockquote>$1</blockquote>')
   .replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`\n]+)`/g,'<code>$1</code>')
   .replace(/^(?:- |\d+\. )(.*)$/gm,'<li>$1</li>').replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g,m=>m).replace(/((?:<li>.*<\/li>\n?)+)/g,'<ul>$1</ul>');
  s=s.split(/\n{2,}/).map(p=>/^\s*<(h\d|ul|pre|blockquote)|^\u0000/.test(p)?p:'<p>'+p.replace(/\n/g,'<br>')+'</p>').join('\n');
  return s.replace(/\u0000(\d+)\u0000/g,(_,i)=>blocks[i]);
}
