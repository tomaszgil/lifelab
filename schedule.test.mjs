import {test} from 'node:test';import assert from 'node:assert/strict';import {plan,validate,localParts} from './www/schedule.mjs';
const e={id:'one',title:'Test',enabled:true,start:'2026-11-30',end:'',days:[0,1,2,3,4,5,6],cycle:2,weeks:[1],mode:'fixed',times:['08:00','20:00'],description:'Take a breath.'};
test('alternating weeks and date boundaries',()=>{validate(e);assert.equal(plan(e,'2026-11-29',0).length,0);assert.equal(plan(e,'2026-11-30',1).length,2);assert.equal(plan(e,'2026-12-07',1).length,0);assert.equal(plan(e,'2026-12-14',1).length,2);assert.equal(plan({...e,end:'2026-12-01'},'2026-12-14',1).length,0);});
test('random times remain stable with spacing and bounds',()=>{const r={...e,mode:'random',from:'09:00',to:'17:00',count:5,gap:60};validate(r);for(const d of ['2026-11-30','2026-12-01','2026-12-02']){const p=plan(r,d,1);assert.equal(p.length,5);assert.deepEqual(p,plan(r,d,1));assert.ok(p[0].minute>=540&&p.at(-1).minute<=1020);p.slice(1).forEach((x,i)=>assert.ok(x.minute-p[i].minute>=60));}});
test('invalid window rejected',()=>assert.throws(()=>validate({...e,mode:'random',from:'09:00',to:'10:00',count:3,gap:60})));
test('Warsaw timezone summer and winter',()=>{assert.equal(localParts(new Date('2026-07-01T06:00Z'),'Europe/Warsaw').minute,480);assert.equal(localParts(new Date('2026-12-01T07:00Z'),'Europe/Warsaw').minute,480);});
test('disabled and excluded weekday',()=>{assert.equal(plan({...e,enabled:false},'2026-11-30',1).length,0);assert.equal(plan({...e,days:[2]},'2026-11-30',1).length,0);});

test('one optional description is used for every reminder', () => {
  const {description, ...experiment} = e;
  const described = validate(e);
  const titleOnly = validate(experiment);

  assert.deepEqual(plan(described, '2026-11-30', 1).map(reminder => reminder.body), [
    'Take a breath.', 'Take a breath.'
  ]);
  assert.deepEqual(plan(titleOnly, '2026-11-30', 1).map(reminder => reminder.body), ['', '']);
});
