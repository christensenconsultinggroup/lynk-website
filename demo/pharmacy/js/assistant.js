/* Ask Claude: a side panel that helps staff on every screen. Patient names, health numbers, dates of birth and contact details are never sent. */
const AIP={hist:[],busy:false};
/* de-identified context for the current screen */
const ini=p=>p?`${(p.first||'?')[0]}.${(p.last||'?')[0]}.`:'patient';
/* replace every patient's name, health number, birth date, phone and email with initials or a placeholder */
function deid(txt){let out=String(txt);const rx=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  for(const p of list('patients')){const i=ini(p);
    for(const v of [[p.first,p.last].filter(Boolean).join(' '),[p.last,p.first].filter(Boolean).join(', ')])if(v&&v.length>3)out=out.replace(new RegExp(rx(v),'gi'),i);
    if(p.last&&p.last.length>2)out=out.replace(new RegExp('\\b'+rx(p.last)+'\\b','gi'),i);
    for(const v of [p.hin,p.phone,p.email,p.dob,p.address,...(p.cards||[]).map(c=>c.id||c.number)])if(v&&String(v).length>3)out=out.split(String(v)).join('[removed]')}
  return out.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,'[email]').replace(/\(?\b\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g,'[phone]')}
function aiScreen(){const v=route();const t=today();
  const items=(typeof todoItems==='function'?todoItems():[]).filter(x=>!x.snoozed).map(x=>({priority:x.pri,for:x.roles.map(r=>TD_ROLE[r]||r).join('/'),job:x.title,detail:x.sub}));
  const msgs=list('inbox').filter(m=>!m.done&&(m.store||'main')===curStore).map(m=>({from:m.fromName,to:m.to,priority:m.pri,text:m.text,replies:(m.replies||[]).map(r=>`${r.name}: ${r.text}`)}));
  const hand=list('handover').filter(h=>(h.store||'main')===curStore).sort((a,b)=>b.t-a.t).slice(0,5).map(h=>({when:new Date(h.t).toLocaleString(),by:h.name,text:h.text}));
  const tasks=openTasks().map(k=>({task:k.title,due:k.due,assignee:k.assignee}));
  const inc=list('incidents').filter(i=>(i.store||'main')===curStore).sort((a,b)=>b.t-a.t).slice(0,30).map(i=>({date:i.date,type:i.type,stage:i.stage,category:i.category,harm:i.harm,description:i.desc,causes:i.causes,action:i.action}));
  return{v,t,items,msgs,hand,tasks,inc}}
const AI_ACTIONS={
  shift:['Summarize what needs doing','Give me a short, prioritized plan for this shift from the to-do list below. Group by Pharmacist and Technician. Urgent first. Under 180 words.',c=>({todo:c.items})],
  handover:['Draft a handover note','Write the end-of-shift handover note for the next pharmacist and technician: what is unfinished, what is waiting on others, anything urgent. Plain sentences, under 150 words.',c=>({todo:c.items,openMessages:c.msgs,openTasks:c.tasks,recentHandover:c.hand})],
  notes:['Summarize notes and messages','Summarize the recent handover notes and open staff messages: what was asked, what is still open, who should act. Under 150 words.',c=>({handover:c.hand,messages:c.msgs})],
  incidents:['Feedback on incident reports','Review these medication incident and near-miss reports. Name the patterns (stage, category, contributing factors) and suggest 3 to 5 specific, practical prevention steps for the team. Under 220 words.',c=>({incidents:c.inc})],
  review:['Give feedback on my note','Give constructive feedback on the note below as a pharmacy professional would: clarity, missing information (what, when, who follows up), and tone. Then give an improved version. Keep the facts; do not invent any.',null],
  counsel:['Counselling points for a drug','Give concise patient counselling points a community pharmacist would cover for the drug below: how to take it, common side effects, when to get help, key interactions. Plain words, under 150 words.',null]};
function aiPrompt(kind,extra){const c=aiScreen();const a=AI_ACTIONS[kind];const data=a&&a[2]?a[2](c):{};
  return `You are a helpful assistant inside a Canadian community pharmacy dispensing system, supporting licensed pharmacists and pharmacy technicians at ${store(curStore).name}. Today is ${c.t}. Be concise and practical. You support, and never replace, the pharmacist's professional judgement: for clinical questions say what to verify in the product monograph or with the prescriber. Patient names are replaced by initials; never ask for identifying details.

App help (how this software works): ${JSON.stringify(typeof HELP==='object'?HELP:{})}

${a?a[1]:''}${extra?`\n\n${extra}`:''}${Object.keys(data).length?`\n\nData (JSON):\n${deid(JSON.stringify(data))}`:''}`}
function aiPanel(open){let p=$('ai-panel');if(!p){p=document.createElement('aside');p.id='ai-panel';p.setAttribute('aria-label','Ask Claude');p.innerHTML=`<div class="aih"><b>Ask Claude</b><span class="sp" style="flex:1"></span><button type="button" class="btn sm" data-a="aiclear">New chat</button><button type="button" class="btn sm" data-a="aiclose" aria-label="Close">✕</button></div>
  <div class="aiq" id="ai-quick"></div><div id="ai-log" class="ailog" aria-live="polite"></div>
  <form id="ai-form" class="aif"><textarea id="ai-in" rows="2" placeholder="Ask how to do something, or paste a note for feedback…" aria-label="Message to Claude"></textarea><div class="row"><span class="note" style="margin:0;flex:1">Claude sees the job list, notes and messages with patient names shortened to initials. No health numbers, birth dates or contact details.</span><button class="btn p" type="submit">Send</button></div></form>`;document.body.appendChild(p);
    $('ai-form').addEventListener('submit',e=>{e.preventDefault();const q=$('ai-in').value.trim();if(!q)return;$('ai-in').value='';aiAsk(q,null)});
    $('ai-in').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('ai-form').requestSubmit()}})}
  p.hidden=!open;document.body.classList.toggle('ai-open',!!open);if(open){aiQuick();aiDraw();setTimeout(()=>$('ai-in').focus(),50)}}
function aiQuick(){const v=route();const order={today:['shift','handover','notes'],todo:['shift','notes','handover'],ops:['handover','incidents','notes'],workflow:['shift'],patients:['counsel','review'],care:['review','counsel'],services:['review','counsel'],employees:['shift'],drugdb:['counsel']}[v]||['shift','notes','review'];
  const all=[...new Set([...order,'shift','handover','notes','incidents','review','counsel'])];$('ai-quick').innerHTML=all.map(k=>`<button type="button" class="btn sm${order.includes(k)?' p':''}" data-a="aiact" data-id="${k}">${esc(AI_ACTIONS[k][0])}</button>`).join('')}
function aiDraw(){const L=$('ai-log');if(!L)return;L.innerHTML=AIP.hist.length?AIP.hist.map(m=>`<div class="aim ${m.role}">${m.role==='user'?`<b>You</b>`:'<b>Claude</b>'}<div class="aitext"></div></div>`).join(''):`<div class="mute" style="padding:12px">Ask anything about using the app, or tap a button above: summarize the shift, draft the handover note, get feedback on incident reports or on a note you wrote, or counselling points for a drug.${ai?'':'<br><br><b>Claude is not connected in this copy.</b> Open the app on claude.ai, or in the full product the server connects it for every pharmacy.'}</div>`;
  [...L.querySelectorAll('.aitext')].forEach((el,i)=>{el.textContent=AIP.hist[i].text});L.scrollTop=L.scrollHeight}
async function aiAsk(q,kind){if(AIP.busy)return;if(!ai){AIP.hist.push({role:'user',text:q},{role:'assistant',text:'Claude is not connected in this copy of the app. On claude.ai it works right away; in the full product your server connects it for every customer.'});return aiDraw()}
  AIP.busy=true;AIP.hist.push({role:'user',text:q});const ans={role:'assistant',text:'Thinking…'};AIP.hist.push(ans);aiDraw();
  const convo=AIP.hist.slice(0,-2).slice(-8).map(m=>`${m.role==='user'?'Staff':'Assistant'}: ${m.text}`).join('\n\n');
  const prompt=aiPrompt(kind,`${convo?`Conversation so far:\n${deid(convo)}\n\n`:''}Staff member's request: ${deid(q)}`);
  const txt=()=>$('ai-log')&&$('ai-log').querySelectorAll('.aitext');
  try{await ai(prompt,{onText:({text})=>{ans.text=text;const t=txt();if(t&&t.length)t[t.length-1].textContent=text;$('ai-log').scrollTop=1e9},modelTier:'default'});audit('Asked Claude',AI_ACTIONS[kind]?AI_ACTIONS[kind][0]:'Question')}
  catch(e){ans.text=e&&e.code==='rate_limited'?'Too many requests just now; try again in a minute.':'Claude is unavailable right now: '+(e&&(e.message||e.code))}
  AIP.busy=false;aiDraw()}
ACT.ai=()=>aiPanel($('ai-panel')?$('ai-panel').hidden:true);
ACT.aiclose=()=>aiPanel(false);ACT.aiclear=()=>{AIP.hist=[];aiDraw()};
ACT.aiact=k=>{if(k==='review'){const q=$('ai-in').value.trim();if(!q){$('ai-in').placeholder='Paste or type the note to review, then tap "Give feedback on my note" again';$('ai-in').focus();return toast('Paste the note in the box first')}$('ai-in').value='';return aiAsk(`${AI_ACTIONS.review[0]}:\n\n${q}`,'review')}
  if(k==='counsel'){const q=$('ai-in').value.trim();if(!q){$('ai-in').placeholder='Type the drug name and strength, then tap "Counselling points for a drug" again';$('ai-in').focus();return toast('Type the drug name in the box first')}$('ai-in').value='';return aiAsk(`Counselling points for: ${q}`,'counsel')}
  aiAsk(AI_ACTIONS[k][0],k)};
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='j'){e.preventDefault();ACT.ai()}});
if(typeof KEYS==='object')KEYS.push(['Ctrl + J','Ask Claude']);
if(typeof HELP==='object')HELP.assistant=['Ask Claude (button in the header, or Ctrl + J) helps on every screen: how to use the app, a shift plan from the to-do list, a draft handover note, summaries of notes and messages, feedback on incident reports and on notes you write, and counselling points for a drug.','Patient names are shortened to initials before anything is sent. Health numbers, birth dates and contact details are never sent.','Claude supports your professional judgement; check clinical answers against the monograph.'];
document.addEventListener('DOMContentLoaded',()=>{const b=$('hd-ai');if(b)b.addEventListener('click',()=>ACT.ai())});
/* Hosted product: when the page sets window.RX_AI_URL (your server, see server/assistant.ts), Ask Claude and the other AI features call it.
   The browser never holds an API key; the server checks the signed-in pharmacy, removes identifiers again and calls Claude. */
if(!ai&&window.RX_AI_URL){const call=async(prompt,o={})=>{const r=await fetch(window.RX_AI_URL,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,json:!!o.json})});
    if(r.status===429)throw{code:'rate_limited'};if(!r.ok)throw new Error('Assistant server error '+r.status);
    const rd=r.body.getReader(),dec=new TextDecoder();let text='';for(;;){const{done,value}=await rd.read();if(done)break;text+=dec.decode(value,{stream:true});o.onText&&o.onText({text})}return text};
  ai=(p,o)=>call(p,o);ai.json=async(p)=>{const t=await call(p+'\n\nReply with JSON only.',{json:true});const m=t.match(/[\[{][\s\S]*[\]}]/);return JSON.parse(m?m[0]:t)}}
