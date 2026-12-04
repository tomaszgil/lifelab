export const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export function localParts(now,zone){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',weekday:'short'}).formatToParts(now).map(x=>[x.type,x.value]));
 return {date:`${p.year}-${p.month}-${p.day}`, minute:Number(p.hour)*60+Number(p.minute),day:weekdays.indexOf(p.weekday)};
}
export function minute(s){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Use HH:MM');return Number(s.slice(0,2))*60+Number(s.slice(3));}
export function dateNum(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('Invalid date');let t=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==s)throw Error('Invalid date');return t/86400000;}
export function timeLabel(m){return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;}
function rng(seed){let h=2166136261;for(const c of seed){h=Math.imul(h^c.charCodeAt(0),16777619);}return max=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)%max;};}
export function validate(e){
 if(typeof e.title!=='string'||!e.title.trim()||e.title.length>100)throw Error('Enter a title (up to 100 characters).');
 dateNum(e.start);if(e.end&&dateNum(e.end)<dateNum(e.start))throw Error('End must not precede start.');
 if(!Array.isArray(e.days)||!e.days.length||e.days.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error('Choose at least one weekday.');
 if(!Number.isInteger(e.cycle)||e.cycle<1||e.cycle>12||!Array.isArray(e.weeks)||!e.weeks.length||e.weeks.some(w=>!Number.isInteger(w)||w<1||w>e.cycle))throw Error('Choose valid active weeks (1–12).');
 if(e.mode==='fixed'){if(!Array.isArray(e.times)||!e.times.length||e.times.length>24)throw Error('Choose 1–24 times.');e.times.forEach(minute);}
 else if(e.mode==='random'){const a=minute(e.from),b=minute(e.to);if(b<a||!Number.isInteger(e.count)||e.count<1||e.count>24||!Number.isInteger(e.gap)||e.gap<1||e.gap>720||(e.count-1)*e.gap>b-a)throw Error('Random window cannot fit that many prompts with that gap.');}else throw Error('Choose a timing mode.');
 if(!Array.isArray(e.prompts)||!e.prompts.length||e.prompts.length>100||e.prompts.some(p=>typeof p!=='string'||!p.trim()||p.length>500))throw Error('Enter 1–100 prompts, max 500 characters each.');
 return e;
}
export function plan(e,date,day){
 if(!e.enabled||date<e.start||(e.end&&date>e.end)||!e.days.includes(day))return [];
 const week=Math.floor((dateNum(date)-dateNum(e.start))/7)%e.cycle+1;if(!e.weeks.includes(week))return [];
 const random=rng(e.id+':'+date);let times;
 if(e.mode==='fixed')times=[...new Set(e.times.map(minute))].sort((a,b)=>a-b);
 else {const a=minute(e.from),b=minute(e.to),space=b-a-(e.count-1)*e.gap;const offsets=Array.from({length:e.count},()=>random(space+1)).sort((a,b)=>a-b);times=offsets.map((v,i)=>a+v+i*e.gap);}
 return times.map(m=>({id:`${e.id}:${date}:${m}`,experimentId:e.id,title:e.title,body:e.prompts[random(e.prompts.length)],minute:m,time:timeLabel(m),date}));
}
