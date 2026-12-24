/* Demo mode for hosting outside claude.ai: records live in this browser (localStorage), files download normally. Not for real business records. */
/* In Lynk Desktop the same on-computer storage is used for real records: no sample data, no demo banner. */
const DESKTOP=!!window.LYNK_DESKTOP&&!(window.claude&&window.claude.use);
const DEMO=!(window.claude&&window.claude.use)&&!DESKTOP;
function demoDb(){const K='signdemo:',mem={},load=c=>mem[c]||(mem[c]=(()=>{try{return JSON.parse(localStorage.getItem(K+c)||'{}')}catch(e){return{}}})());const tm={};
  const flush=c=>{clearTimeout(tm[c]);tm[c]=setTimeout(()=>{try{localStorage.setItem(K+c,JSON.stringify(mem[c]))}catch(e){toast('This browser is out of space for demo records. Use Setup → Data to clear them.')}},300)};
  const snap=c=>({docs:Object.entries(load(c)).map(([id,v])=>({id,data:()=>v})),metadata:{}});
  const q=c=>({orderBy:()=>q(c),limit:()=>q(c),onSnapshot:cb=>{setTimeout(()=>cb(snap(c)),0);return()=>{}}});
  return{collection:q,doc:path=>{const[c,id]=path.split('/');return{set:async o=>{load(c)[id]=o;flush(c)},delete:async()=>{delete load(c)[id];flush(c)},onSnapshot:cb=>{setTimeout(()=>{const v=load(c)[id];cb({exists:!!v,data:()=>v})},0);return()=>{}}}}}}
const demoDl={save:async({filename,data})=>{const b=data instanceof Blob?data:new Blob([data],{type:/\.csv$/i.test(filename)?'text/csv':'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);return{status:'saved'}}};
if(DEMO||DESKTOP)window.claude={use:async n=>n==='db'?demoDb():n==='downloads'?demoDl:null,__demo:DEMO,__desktop:DESKTOP};
ACT.demoreset=async()=>{if(!await ask('Clear demo records?','Every record in this browser is deleted and the sample documents are loaded again.',{yes:'Clear and reload'}))return;for(const k of Object.keys(localStorage))if(k.startsWith('signdemo:'))localStorage.removeItem(k);localStorage.removeItem('sign.demoSeeded');location.reload()};
