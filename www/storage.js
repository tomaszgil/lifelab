import {Capacitor} from '@capacitor/core';
import {Preferences} from '@capacitor/preferences';
import {validate,plan,localParts} from './schedule.mjs';
import {refreshNotifications} from './notifications.js';
import {categoryColors} from './categories.js';
const KEY='lifelab-local-v2';
function normalizeExperiment({prompts, ...experiment}) {
  if (experiment.description === undefined) {
    experiment.description = (Array.isArray(prompts) ? prompts[0] : undefined) ?? '';
  }
  return experiment;
}
function validateCategory(data, categories) {
  const {id, color} = data;
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!name || name.length > 40) throw Error('Enter a category name (up to 40 characters).');
  if (typeof color !== 'string' || !Object.hasOwn(categoryColors, color)) throw Error('Choose a category color from the palette.');
  if (categories.some(category => category.id !== id && category.name.toLowerCase() === name.toLowerCase())) {
    throw Error('A category with this name already exists.');
  }
  return {id, name, color};
}

export function validateExperiment(data, categories) {
  const experiment = validate(normalizeExperiment(data));
  if (experiment.categoryId === undefined) return experiment;
  if (!categories.some(category => category.id === experiment.categoryId)) throw Error('This category no longer exists.');
  return experiment;
}

function importCategories(data) {
  if (data === undefined) return [];
  if (!Array.isArray(data)) throw Error('Invalid categories in backup.');
  const categories = [];
  for (const category of data) {
    if (typeof category?.id !== 'string' || !category.id.trim() || category.id.includes(':') ||
        categories.some(item => item.id === category.id)) {
      throw Error('Invalid category ID in backup.');
    }
    categories.push(validateCategory(category, categories));
  }
  return categories;
}

export async function load(){const raw=Capacitor.isNativePlatform()?(await Preferences.get({key:KEY})).value:localStorage.getItem(KEY);if(!raw)return {zone:'Europe/Warsaw',categories:[],experiments:[],history:[],notifications:false};const db=JSON.parse(raw);return {categories:[],...db,experiments:db.experiments.map(normalizeExperiment)};}
async function save(db){const value=JSON.stringify(db);if(Capacitor.isNativePlatform())await Preferences.set({key:KEY,value});else localStorage.setItem(KEY,value);}
let queue=Promise.resolve();
export function request(path,method='GET',data){const task=queue.then(()=>handle(path,method,data));queue=task.catch(()=>{});return task;}
export function withPlan(db) {
  const {date, day} = localParts(new Date(), db.zone);
  return {...db, date, plan: db.experiments.flatMap(experiment => plan(experiment, date, day))
    .sort((a, b) => a.minute - b.minute)};
}

async function handle(path,method,data){let db=await load();if(path==='state')return withPlan(db);
if (path === 'experiments' && method === 'PATCH') {
  const index = db.experiments.findIndex(experiment => experiment.id === data.id);
  if (index < 0) throw Error('This experiment no longer exists.');
  const experiment = validateExperiment(data, db.categories);
  const previous = db.experiments[index];
  const onlyCategoryChanged = experiment.categoryId !== previous.categoryId &&
    Object.keys({...previous, ...experiment}).every(key =>
      key === 'categoryId' || JSON.stringify(previous[key]) === JSON.stringify(experiment[key])
    );
  db.experiments[index] = experiment;
  await save(db);
  return {experiment, reminders: onlyCategoryChanged ? undefined : refreshNotifications()};
}
if (path === 'categories' && method === 'POST') {
  const index = db.categories.findIndex(category => category.id === data.id);
  if (data.id !== undefined && index < 0) throw Error('This category no longer exists.');
  const category = validateCategory({...data, id: data.id ?? crypto.randomUUID()}, db.categories);
  if (index < 0) db.categories.push(category);
  else db.categories[index] = category;
  await save(db);
  return category;
}
if(path==='settings'){localParts(new Date(),data.zone);db.zone=data.zone;}
else if(path==='experiments'){const e=validateExperiment({...data,id:data.id||crypto.randomUUID()},db.categories);const idx=db.experiments.findIndex(x=>x.id===e.id);if(idx<0)db.experiments.push(e);else db.experiments[idx]=e;}
else if(path.startsWith('experiments/')&&method==='DELETE')db.experiments=db.experiments.filter(e=>e.id!==path.split('/')[1]);
else if (path === 'history') {
  const {id, status} = data;
  if (!['done', 'skipped'].includes(status)) throw Error('Invalid status');
  const [experimentId, date] = id.split(':');
  const experiment = db.experiments.find(item => item.id === experimentId);
  const day = new Date(date + 'T12:00:00Z').getUTCDay();
  const item = (experiment && plan(experiment, date, day).find(reminder => reminder.id === id)) ||
    db.history.find(entry => entry.id === id);
  if (!item) throw Error('Reminder not found');
  const entry = {...item, status, at: new Date().toISOString()};
  db.history = [entry, ...db.history.filter(item => item.id !== id)];
  await save(db);
  return {entry, reminders: refreshNotifications()};
}
else if(path==='notifications')db.notifications=data.enabled;
else if(path==='import'){if(!Array.isArray(data.experiments)||!Array.isArray(data.history))throw Error('Invalid backup');localParts(new Date(),data.zone);const categories=importCategories(data.categories);const experiments=data.experiments.map(e=>{if(typeof e.id!=='string'||!e.id||e.id.includes(':'))throw Error('Invalid experiment ID');return validateExperiment(e,categories);});const history=data.history.map(h=>{if(typeof h.id!=='string'||typeof h.title!=='string'||typeof h.body!=='string'||typeof h.date!=='string'||typeof h.time!=='string'||!['done','skipped','sent','failed'].includes(h.status))throw Error('Invalid history');return h;});db={...db,zone:data.zone,categories,experiments,history};}
else throw Error('Unknown local operation');
await save(db);await refreshNotifications();return {ok:true};}
