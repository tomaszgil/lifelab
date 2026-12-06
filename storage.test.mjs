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
  assert.deepEqual(restored.categories, []);
  assert.equal(restored.experiments[0].categoryId, undefined);
});

test('category edits and backup restore preserve experiment assignments', async () => {
  const {zone, date} = await request('state');
  await request('import', 'POST', {zone, experiments: [], history: []});
  const category = await request('categories', 'POST', {name: ' Sleep ', color: 'violet'});
  assert.equal(category.name, 'Sleep');
  const experiment = {
    id: 'evening', title: 'Wind down', categoryId: category.id, enabled: true, start: date,
    days: [0, 1, 2, 3, 4, 5, 6], cycle: 1, weeks: [1], mode: 'fixed', times: ['20:00']
  };
  await request('experiments', 'POST', experiment);
  const {categoryId, ...uncategorized} = experiment;
  const removal = await request('experiments', 'PATCH', uncategorized);
  assert.equal(removal.experiment.categoryId, undefined);
  assert.equal(removal.reminders, undefined);
  const assignment = await request('experiments', 'PATCH', experiment);
  assert.equal(assignment.experiment.categoryId, categoryId);
  assert.equal(assignment.reminders, undefined);
  await request('categories', 'POST', {...category, name: 'Rest', color: 'blue'});
  const backup = await load();
  await request('import', 'POST', {zone, experiments: [], history: []});
  await request('import', 'POST', backup);
  const restored = await request('state');
  assert.deepEqual(restored.categories, [{id: category.id, name: 'Rest', color: 'blue'}]);
  assert.equal(restored.experiments[0].categoryId, category.id);
  assert.equal(restored.plan[0].experimentId, experiment.id);
});

test('category validation rejects duplicates, colors outside the palette, and broken assignments', async () => {
  const {zone, date} = await request('state');
  await request('import', 'POST', {zone, experiments: [], history: []});
  await request('categories', 'POST', {name: 'Focus', color: 'blue'});
  await assert.rejects(request('categories', 'POST', {name: ' focus ', color: 'teal'}), /already exists/);
  await assert.rejects(request('categories', 'POST', {name: 'Sleep', color: '#123456'}), /category color/);
  const experiment = {
    id: 'missing-category', title: 'Try something', categoryId: 'missing', enabled: true, start: date,
    days: [0, 1, 2, 3, 4, 5, 6], cycle: 1, weeks: [1], mode: 'fixed', times: ['20:00']
  };
  await assert.rejects(request('experiments', 'POST', experiment), /category.*exist/);
  await assert.rejects(request('import', 'POST', {zone, experiments: [experiment], history: []}), /category.*exist/);
  assert.equal((await load()).categories.length, 1);
  assert.deepEqual((await load()).experiments, []);
});

test('background edits preserve write order and cannot recreate a deleted experiment', async () => {
  const {zone, date} = await request('state');
  const original = {
    id: 'background-edit', title: 'Original', enabled: true, start: date,
    days: [0, 1, 2, 3, 4, 5, 6], cycle: 1, weeks: [1], mode: 'fixed', times: ['08:00']
  };
  await request('import', 'POST', {zone, experiments: [original], history: []});
  const first = request('experiments', 'PATCH', {...original, title: 'First edit'});
  const second = request('experiments', 'PATCH', {...original, title: 'Latest edit'});
  assert.equal((await first).experiment?.title, 'First edit');
  assert.equal((await second).experiment?.title, 'Latest edit');
  assert.equal((await request('state')).plan[0].title, 'Latest edit');

  await request('experiments/' + original.id, 'DELETE');
  await assert.rejects(request('experiments', 'PATCH', original), /no longer exists/);
  assert.deepEqual((await load()).experiments, []);
});
