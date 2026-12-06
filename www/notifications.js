import {Capacitor} from '@capacitor/core';
import {LocalNotifications as N} from '@capacitor/local-notifications';
import {load,request} from './storage.js';
import {plan,localParts,dateNum} from './schedule.mjs';
const native=()=>Capacitor.isNativePlatform();
export function zonedDate(date,minute,zone){let stamp=Date.parse(date+'T00:00Z')+minute*60000;for(let i=0;i<4;i++){const p=localParts(new Date(stamp),zone);const delta=(dateNum(date)-dateNum(p.date))*86400000+(minute-p.minute)*60000;if(!delta)return new Date(stamp);stamp+=delta;}return null;}
export async function setupNotifications(onReminderAction) {
  if (!native()) return;
  await N.addListener('localNotificationActionPerformed', ({actionId, notification}) => {
    const id = notification?.extra?.reminderId;
    if (typeof id === 'string' && id && ['done', 'skipped'].includes(actionId)) {
      onReminderAction(id, actionId);
    }
  });
  await N.registerActionTypes({
    types: [{id: 'PROMPT', actions: [{id: 'done', title: 'Done'}, {id: 'skipped', title: 'Skip'}]}],
  });
  await refreshNotifications();
}

let refreshQueue = Promise.resolve();
let queuedRefresh;

export function refreshNotifications() {
  if (!native()) return Promise.resolve();
  if (!queuedRefresh) {
    queuedRefresh = refreshQueue.then(async () => {
      queuedRefresh = null;
      await reschedule(await load());
    });
    refreshQueue = queuedRefresh.catch(() => {});
  }
  return queuedRefresh;
}

async function reschedule(db){const pending=await N.getPending();if(!db.notifications){if(pending.notifications.length)await N.cancel({notifications:pending.notifications});return;}if((await N.checkPermissions()).display!=='granted')return;const now=Date.now(),today=localParts(new Date(),db.zone).date;let list=[];for(let i=0;i<60;i++){const date=new Date(Date.parse(today+'T12:00Z')+i*86400000).toISOString().slice(0,10);const day=new Date(date+'T12:00Z').getUTCDay();for(const e of db.experiments)for(const p of plan(e,date,day)){const at=zonedDate(date,p.minute,db.zone);if(at&&at.getTime()>now&&!db.history.some(h=>h.id===p.id&&['done','skipped'].includes(h.status)))list.push({p,at});}}list.sort((a,b)=>a.at-b.at);list=list.slice(0,450);if(pending.notifications.length)await N.cancel({notifications:pending.notifications});if(list.length)await N.schedule({notifications:list.map(({p,at},i)=>({id:i+1,title:p.title,body:p.body,schedule:{at,allowWhileIdle:true},actionTypeId:'PROMPT',extra:{reminderId:p.id}}))});}
export async function enableNotifications(){if(!native())throw Error('Install the Android app to enable background reminders.');if((await N.requestPermissions()).display!=='granted')throw Error('Allow notifications in Android settings.');await request('notifications','POST',{enabled:true});await N.changeExactNotificationSetting();}
export async function disableNotifications(){await request('notifications','POST',{enabled:false});}
export async function testNotification(){if(!native())throw Error('Native notifications are unavailable in the browser preview.');if((await N.checkPermissions()).display!=='granted')throw Error('Enable notifications first.');await N.schedule({notifications:[{id:999999,title:'LifeLab test',body:'Your local notification arrived. No backend involved.',schedule:{at:new Date(Date.now()+10000),allowWhileIdle:true}}]});}
export async function notificationStatus(){if(!native())return 'Browser preview — background reminders are available only in the Android app.';const db=await load(),permission=await N.checkPermissions(),exact=await N.checkExactNotificationSetting(),pending=await N.getPending();return `${db.notifications?'Enabled':'Disabled'} · permission: ${permission.display} · exact alarms: ${exact.exact_alarm} · ${pending.notifications.length} reminders scheduled.`;}
