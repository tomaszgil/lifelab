import {test} from 'node:test';
import assert from 'node:assert/strict';
import {request,load} from './www/storage.js';
import {zonedDate} from './www/notifications.js';
const items=new Map();Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>items.get(k)||null,setItem:(k,v)=>items.set(k,v)}});
test('local CRUD, completion, and export-import preserve records',async()=>{const {date}=await request('state');const e={id:'one',title:'Test',enabled:true,start:date,end:'',days:[0,1,2,3,4,5,6],cycle:1,weeks:[1],mode:'fixed',times:['08:00'],description:'Breathe'};await request('experiments','POST',e);let state=await request('state');assert.equal(state.plan.length,1);await request('history','POST',{id:state.plan[0].id,status:'done'});assert.equal((await load()).history[0].status,'done');const backup=await load();await assert.rejects(request('import','POST',{zone:'Europe/Warsaw',experiments:[{}],history:[]}));assert.equal((await load()).experiments.length,1);await request('experiments/one','DELETE');assert.equal((await load()).experiments.length,0);await request('import','POST',backup);assert.equal((await load()).experiments[0].title,'Test');});
test('Warsaw native schedule accounts for daylight savings',()=>{assert.equal(zonedDate('2026-07-01',480,'Europe/Warsaw').toISOString(),'2026-07-01T06:00:00.000Z');assert.equal(zonedDate('2026-12-01',480,'Europe/Warsaw').toISOString(),'2026-12-01T07:00:00.000Z');});

test('existing experiments and old backups use the first saved prompt as their description', async () => {
  const {date} = await request('state');
  const backup = {
    zone: 'Europe/Warsaw',
    experiments: [{
      id: 'legacy', title: 'Test', enabled: true, start: date, end: '',
      days: [0, 1, 2, 3, 4, 5, 6], cycle: 1, weeks: [1], mode: 'fixed',
      times: ['08:00', '20:00'], prompts: ['Breathe', 'Look around']
    }],
    history: []
  };

  localStorage.setItem('lifelab-local-v2', JSON.stringify(backup));
  assert.equal((await request('state')).experiments[0].description, 'Breathe');

  await request('import', 'POST', backup);
  const restored = await request('state');
  assert.equal(restored.experiments[0].description, 'Breathe');
  assert.equal(restored.experiments[0].prompts, undefined);
  assert.deepEqual(restored.plan.map(reminder => reminder.body), ['Breathe', 'Breathe']);
});
