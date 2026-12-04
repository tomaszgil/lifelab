import {Capacitor} from '@capacitor/core';
import {Preferences} from '@capacitor/preferences';
import {validate,plan,localParts} from './schedule.mjs';
import {reschedule} from './notifications.js';
const KEY='lifelab-local-v2';
function normalizeExperiment({prompts, ...experiment}) {
  if (experiment.description === undefined) {
    experiment.description = (Array.isArray(prompts) ? prompts[0] : undefined) ?? '';
  }
  return experiment;
}
export async function load(){const raw=Capacitor.isNativePlatform()?(await Preferences.get({key:KEY})).value:localStorage.getItem(KEY);if(!raw)return {zone:'Europe/Warsaw',experiments:[],history:[],notifications:false};const db=JSON.parse(raw);return {...db,experiments:db.experiments.map(normalizeExperiment)};}
async function save(db){const value=JSON.stringify(db);if(Capacitor.isNativePlatform())await Preferences.set({key:KEY,value});else localStorage.setItem(KEY,value);}
let queue=Promise.resolve();
export function request(path,method='GET',data){const task=queue.then(()=>handle(path,method,data));queue=task.catch(()=>{});return task;}
async function handle(path,method,data){let db=await load();if(path==='state'){const now=localParts(new Date(),db.zone);return {...db,date:now.date,plan:db.experiments.flatMap(e=>plan(e,now.date,now.day)).sort((a,b)=>a.minute-b.minute)};}
if(path==='settings'){localParts(new Date(),data.zone);db.zone=data.zone;}
else if(path==='experiments'){const e=validate(normalizeExperiment({...data,id:data.id||crypto.randomUUID()}));const idx=db.experiments.findIndex(x=>x.id===e.id);if(idx<0)db.experiments.push(e);else db.experiments[idx]=e;}
else if(path.startsWith('experiments/')&&method==='DELETE')db.experiments=db.experiments.filter(e=>e.id!==path.split('/')[1]);
else if(path==='history'){if(!['done','skipped'].includes(data.status))throw Error('Invalid status');const date=data.id.split(':')[1];const now=localParts(new Date(date+'T12:00Z'),db.zone);const item=db.experiments.flatMap(e=>plan(e,date,now.day)).find(p=>p.id===data.id)||db.history.find(p=>p.id===data.id);if(!item)throw Error('Reminder not found');db.history=db.history.filter(h=>h.id!==data.id);db.history.unshift({...item,status:data.status,at:new Date().toISOString()});}
else if(path==='notifications')db.notifications=data.enabled;
else if(path==='import'){if(!Array.isArray(data.experiments)||!Array.isArray(data.history))throw Error('Invalid backup');localParts(new Date(),data.zone);const experiments=data.experiments.map(e=>{if(typeof e.id!=='string'||!e.id||e.id.includes(':'))throw Error('Invalid experiment ID');return validate(normalizeExperiment(e));});const history=data.history.map(h=>{if(typeof h.id!=='string'||typeof h.title!=='string'||typeof h.body!=='string'||typeof h.date!=='string'||typeof h.time!=='string'||!['done','skipped','sent','failed'].includes(h.status))throw Error('Invalid history');return h;});db={...db,zone:data.zone,experiments,history};}
else throw Error('Unknown local operation');
await save(db);await reschedule(db);return {ok:true};}
