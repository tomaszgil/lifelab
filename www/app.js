import {request as api} from './storage.js';
import {setupNotifications,enableNotifications,testNotification,disableNotifications,notificationStatus} from './notifications.js';
const $=id=>document.getElementById(id);let state=null, installEvent=null, currentTab='today';
const elem=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
const btn=(text,fn,cls='ghost')=>{let b=elem('button',text,cls);b.type='button';b.onclick=()=>Promise.resolve().then(fn).catch(e=>notice(e.message));return b;};
function notice(t){$('status').textContent=t;clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('status').textContent='',7000);}
function tab(t){currentTab=t;document.querySelectorAll('.tab').forEach(x=>x.hidden=x.id!==t);document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('selected',x.dataset.tab===t));if(t==='settings')pushStatus().catch(e=>notice(e.message));}
document.querySelectorAll('nav button').forEach(x=>x.onclick=()=>tab(x.dataset.tab));
async function sync(){state=await api('state');render();}
function empty(text){return elem('div',text,'panel muted');}
function render(){if(!state)return;$('date').textContent=state.date;$('activeCount').textContent=state.experiments.filter(e=>e.enabled).length;$('plannedCount').textContent=state.plan.length;$('doneCount').textContent=state.history.filter(h=>h.date===state.date&&h.status==='done').length;$('zone').value=state.zone;
const today=$('todayList');today.replaceChildren();for(const p of state.plan){const row=elem('div',undefined,'item'),info=elem('div'),h=state.history.find(x=>x.id===p.id);info.append(elem('span',p.time,'time'),elem('h3',p.title));if(p.body)info.append(elem('p',p.body,'description'));if(h)info.append(elem('span',h.status,'pill'));row.append(info);if(!h||!['done','skipped'].includes(h.status)){const a=elem('div',undefined,'buttons');a.append(btn('Done',()=>mark(p.id,'done'),'secondary'),btn('Skip',()=>mark(p.id,'skipped')));row.append(a);}today.append(row);}if(!state.plan.length)today.append(empty('No reminders planned today. Create an experiment to begin.'));
const lib=$('experimentList');lib.replaceChildren();for(const e of state.experiments){const row=elem('div',undefined,'item'),info=elem('div');const header=elem('div',undefined,'experiment-header'),toggle=elem('label',undefined,'switch-row experiment-switch'),input=elem('input');input.type='checkbox';input.setAttribute('role','switch');input.setAttribute('aria-label',`Enable ${e.title}`);input.checked=e.enabled;input.onchange=async()=>{const enabled=input.checked;input.disabled=true;try{await api('experiments','POST',{...e,enabled});await sync();}catch(error){input.checked=e.enabled;notice(error.message);}finally{input.disabled=false;}};const track=elem('span',undefined,'switch-track');track.setAttribute('aria-hidden','true');toggle.append(input,track);header.append(elem('h3',e.title),toggle);info.append(header);if(e.description?.trim())info.append(elem('p',e.description,'description'));info.append(elem('p',e.mode==='fixed'?e.times.join(' · '):`${e.count} random reminders · ${e.from}–${e.to}`),elem('p',`Weeks ${e.weeks.join(', ')} of ${e.cycle} · starts ${e.start}`,'muted'),elem('span',e.enabled?'Enabled':'Paused',e.enabled?'pill status-enabled':'pill status-paused'));const a=elem('div',undefined,'buttons');a.append(btn('Edit',()=>edit(e)),btn('Delete',async()=>{if(confirm(`Delete ${e.title}?`)){await api('experiments/'+e.id,'DELETE');await sync();}}));row.append(info,a);lib.append(row);}if(!state.experiments.length)lib.append(empty('Your experiment library is empty.'));
}
async function mark(id,status){await api('history','POST',{id,status});await sync();notice(status==='done'?'Experiment logged.':'Reminder skipped.');}
async function consumeAction(){const q=new URLSearchParams(location.search),id=q.get('reminder'),action=q.get('action');if(id&&['done','skipped'].includes(action)){try{await mark(id,action);}catch(e){notice(e.message);}history.replaceState({},'','/');}}
const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];function chips(id,values,selected,names){const box=$(id);box.replaceChildren();for(const v of values){let label=elem('label'),input=elem('input');input.type='checkbox';input.value=v;input.checked=selected.includes(v);label.append(input,document.createTextNode(names?names[v]:String(v)));box.append(label);}}
function selected(id){return [...$(id).querySelectorAll('input:checked')].map(x=>Number(x.value));}
function timeValues(){return [...$('times').querySelectorAll('input')].map(input=>input.value);}
function renderTimes(values){
 $('times').replaceChildren();
 values.forEach((value,index)=>{
  const row=elem('div',undefined,'time-row'),label=elem('label',`Time ${index+1}`),input=elem('input');
  input.type='time';input.value=value;input.required=$('mode').value==='fixed';
  label.append(input);
  const remove=btn('Remove',()=>{const next=timeValues();next.splice(index,1);renderTimes(next);const inputs=$('times').querySelectorAll('input');(inputs[Math.min(index,inputs.length-1)]||$('addTime')).focus();});
  remove.setAttribute('aria-label',`Remove time ${index+1}`);row.append(label,remove);$('times').append(row);
 });
 $('addTime').disabled=values.length>=24;
}
$('addTime').onclick=()=>{renderTimes([...timeValues(),'']);$('times').querySelector('div:last-child input').focus();};
function mode(){const random=$('mode').value==='random';$('fixedFields').hidden=random;$('randomFields').hidden=!random;$('times').querySelectorAll('input').forEach(input=>input.required=!random);}
$('mode').onchange=mode;$('cycle').oninput=()=>{const n=Math.min(12,Math.max(1,Number($('cycle').value)||1));const old=selected('weeks').filter(x=>x<=n);chips('weeks',Array.from({length:n},(_,i)=>i+1),old.length?old:[1]);};
let editorReturnFocus=null,editorScroll=0;
function showEditorPage(open){$('app').hidden=open;$('editor').hidden=!open;document.querySelector('main > header').hidden=open;document.querySelector('footer').hidden=open;window.scrollTo(0,open?0:editorScroll);if(open)$('editHeading').focus({preventScroll:true});else editorReturnFocus?.focus({preventScroll:true});}
function closeEditor(){if(!$('editor').hidden)history.back();}
window.addEventListener('popstate',()=>showEditorPage(Boolean(history.state?.experimentEditor)));
function edit(e,restore=false){$('editHeading').textContent=e?'Edit experiment':'New experiment';$('eid').value=e?.id||'';$('title').value=e?.title||'';$('description').value=e?.description||'';$('mode').value=e?.mode||'fixed';renderTimes(e?.times?.length?e.times:['08:00']);$('from').value=e?.from||'09:00';$('to').value=e?.to||'19:00';$('count').value=e?.count||3;$('gap').value=e?.gap||60;$('start').value=e?.start||state.date;$('end').value=e?.end||'';$('cycle').value=e?.cycle||1;$('enabled').checked=e?.enabled??true;chips('days',[1,2,3,4,5,6,0],e?.days||[0,1,2,3,4,5,6],dayNames);chips('weeks',Array.from({length:e?.cycle||1},(_,i)=>i+1),e?.weeks||[1]);$('editError').textContent='';mode();editorReturnFocus=document.activeElement;editorScroll=window.scrollY;history[restore?'replaceState':'pushState']({experimentEditor:true,experimentId:e?.id,returnTab:currentTab},'', '#experiment-editor');showEditorPage(true);}
$('newExperiment').onclick=$('newToday').onclick=()=>edit();$('closeEditor').onclick=$('cancelEditor').onclick=closeEditor;
$('editorForm').onsubmit=async ev=>{ev.preventDefault();const data={id:$('eid').value||undefined,title:$('title').value.trim(),description:$('description').value.trim(),mode:$('mode').value,times:timeValues(),from:$('from').value,to:$('to').value,count:Number($('count').value),gap:Number($('gap').value),start:$('start').value,end:$('end').value,cycle:Number($('cycle').value),weeks:selected('weeks'),days:selected('days'),enabled:$('enabled').checked};try{await api('experiments','POST',data);closeEditor();await sync();notice('Experiment saved.');}catch(e){$('editError').textContent=e.message;}};
async function pushStatus(){$('pushStatus').textContent=await notificationStatus();}
$('enablePush').onclick=()=>enableNotifications().then(pushStatus).catch(e=>notice(e.message));
$('disablePush').onclick=()=>disableNotifications().then(pushStatus).catch(e=>notice(e.message));
$('testPush').onclick=()=>testNotification().then(()=>notice('Test scheduled in 10 seconds. Lock your phone now.')).catch(e=>notice(e.message));
$('zoneForm').onsubmit=async e=>{e.preventDefault();try{await api('settings','POST',{zone:$('zone').value.trim()});await sync();notice('Time zone saved.');}catch(e){notice(e.message);}};
$('refresh').onclick=()=>sync().catch(e=>notice(e.message));$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({zone:state.zone,experiments:state.experiments,history:state.history},null,2)],{type:'application/json'}));const a=elem('a');a.href=url;a.download='lifelab-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').hidden=false;});$('install').onclick=async()=>{if(installEvent){await installEvent.prompt();installEvent=null;$('install').hidden=true;}};window.addEventListener('appinstalled',()=>$('install').hidden=true);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync().catch(e=>notice(e.message));});
window.addEventListener('storage',()=>sync().catch(e=>notice(e.message)));
$('import').onchange=async ev=>{try{const file=ev.target.files[0];if(!file)return;if(file.size>2000000)throw Error('Backup is too large.');const data=JSON.parse(await file.text());if(!confirm('Replace local experiments and history with this backup?'))return;await api('import','POST',data);await sync();notice('Backup restored.');}catch(e){notice(e.message);}finally{ev.target.value='';}};
setupNotifications().then(async()=>{await sync();await consumeAction();if(history.state?.experimentEditor){tab(history.state.returnTab||'today');edit(state.experiments.find(e=>e.id===history.state.experimentId),true);}}).catch(e=>notice(e.message));
$('app').hidden=false;
