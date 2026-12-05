import {Capacitor} from '@capacitor/core';
import {request as api} from './storage.js';
import {setupNotifications,enableNotifications,testNotification,disableNotifications,notificationStatus} from './notifications.js';
const $=id=>document.getElementById(id);let state=null, installEvent=null, currentTab='today';
const elem=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
const btn=(text,fn,cls='ghost')=>{let b=elem('button',text,cls);b.type='button';b.onclick=()=>Promise.resolve().then(fn).catch(e=>notice(e.message));return b;};
function notice(t){$('status').textContent=t;clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('status').textContent='',7000);}
function tab(name) {
  currentTab = name;
  document.querySelectorAll('.tab').forEach(section => section.hidden = section.id !== name);
  document.querySelectorAll('nav button').forEach(button => {
    if (button.dataset.tab === name) {
      button.setAttribute('aria-current', 'page');
    } else button.removeAttribute('aria-current');
  });
  $('compose').hidden = name === 'settings';
  if (name === 'settings') pushStatus().catch(error => notice(error.message));
  window.scrollTo(0, 0);
}

document.querySelectorAll('nav button').forEach(button => {
  button.onclick = () => tab(button.dataset.tab);
});

async function sync() {
  state = await api('state');
  render();
}

function icon(name) {
  const symbol = elem('span', undefined, 'icon icon-' + name);
  symbol.setAttribute('aria-hidden', 'true');
  return symbol;
}

function empty(symbol, title, description) {
  const panel = elem('div', undefined, 'empty-state');
  const mark = elem('div', undefined, 'empty-mark');
  mark.append(icon(symbol));
  panel.append(mark, elem('h3', title), elem('p', description));
  return panel;
}

const openReminders = new Set();

function selectedFilter(section) {
  return $(section).querySelector('[data-filter][aria-pressed="true"]').dataset.filter;
}

function bindFilters(section, renderList) {
  const buttons = $(section).querySelectorAll('[data-filter]');
  buttons.forEach(button => {
    button.onclick = () => {
      buttons.forEach(control => control.setAttribute('aria-pressed', String(control === button)));
      renderList();
    };
  });
}

function renderReminders() {
  const list = $('todayList');
  list.replaceChildren();
  const filter = selectedFilter('today');
  const logged = new Map(state.history
    .filter(entry => entry.date === state.date && ['done', 'skipped'].includes(entry.status))
    .map(entry => [entry.id, entry]));
  const scheduled = state.plan.filter(reminder => !logged.has(reminder.id));
  const reminders = filter === 'scheduled' ? scheduled : [...logged.values()];
  if (filter === 'all') reminders.push(...scheduled);
  reminders.sort((a, b) => a.time.localeCompare(b.time));

  const currentIds = new Set([...state.plan.map(reminder => reminder.id), ...logged.keys()]);
  for (const id of openReminders) {
    if (!currentIds.has(id)) openReminders.delete(id);
  }

  if (!reminders.length) {
    if (filter === 'logged') {
      list.append(empty('check', 'Nothing logged yet', 'Completed and skipped reminders will appear here.'));
    } else if (filter === 'scheduled' && logged.size) {
      list.append(empty('clock', 'You’re caught up', 'All of today’s reminders have been logged.'));
    } else {
      list.append(empty('calendar', 'No reminders today', state.experiments.length
        ? 'Check your experiments to see when they’re scheduled.'
        : 'Create an experiment to schedule your first reminder.'));
    }
    return;
  }

  list.append(...reminders.map(reminder => reminderRow(reminder, logged.get(reminder.id)?.status)));
}

function reminderRow(reminder, status) {
  const row = elem('article', undefined, 'reminder-row');
  row.id = 'reminder-' + reminder.id;
  const control = btn('', () => {
    const open = control.getAttribute('aria-expanded') === 'false';
    control.setAttribute('aria-expanded', String(open));
    detail.hidden = !open;
    if (open) openReminders.add(reminder.id);
    else openReminders.delete(reminder.id);
  }, 'item reminder-open');
  control.id = 'expand-' + reminder.id;
  control.setAttribute('aria-label', reminder.title + ' at ' + reminder.time);
  const mark = icon(status === 'done' ? 'check' : status === 'skipped' ? 'minus' : 'clock');
  mark.classList.add('row-mark');
  if (status === 'done') mark.classList.add('mark-done');
  const info = elem('span', undefined, 'item-info');
  info.append(elem('span', reminder.title, 'item-title'));
  if (status) {
    const label = status === 'done' ? 'Completed' : 'Skipped';
    info.append(elem('span', label, 'row-preview'));
    control.setAttribute('aria-label', reminder.title + ' at ' + reminder.time + ', ' + label);
  }
  const time = elem('time', reminder.time, 'time');
  time.dateTime = reminder.time;
  control.append(mark, info, time, icon('chevron'));

  const detail = elem('div', undefined, 'reminder-detail');
  detail.id = 'detail-' + reminder.id;
  detail.hidden = !openReminders.has(reminder.id);
  control.setAttribute('aria-controls', detail.id);
  control.setAttribute('aria-expanded', String(!detail.hidden));
  if (reminder.body) detail.append(elem('p', reminder.body, 'description'));

  if (!status) {
    const actions = elem('div', undefined, 'reminder-actions');
    const done = btn('Done', () => markReminder(reminder.id, 'done'), 'reminder-done');
    const skip = btn('Skip', () => markReminder(reminder.id, 'skipped'), 'reminder-skip');
    done.prepend(icon('check'));
    skip.prepend(icon('minus'));
    actions.append(done, skip);
    detail.append(actions);
  }

  if (status && !reminder.body) {
    control.removeAttribute('aria-expanded');
    control.removeAttribute('aria-controls');
    const summary = elem('div', undefined, 'item reminder-open');
    summary.append(mark, info, time);
    row.append(summary);
  } else {
    row.append(control, detail);
  }
  return row;
}

bindFilters('today', renderReminders);
bindFilters('experiments', renderExperiments);

function experimentSwitch(experiment) {
  const toggle = elem('label', undefined, 'switch-row experiment-switch');
  const input = elem('input');
  input.type = 'checkbox';
  input.setAttribute('role', 'switch');
  input.setAttribute('aria-label', 'Enable ' + experiment.title);
  input.checked = experiment.enabled;
  input.onchange = async () => {
    input.disabled = true;
    try {
      await api('experiments', 'POST', {...experiment, enabled: input.checked});
      await sync();
      const target = $(input.id) || $('experiments').querySelector('[data-filter][aria-pressed="true"]');
      target.focus({preventScroll: true});
    } catch (error) {
      input.checked = experiment.enabled;
      notice(error.message);
    } finally {
      input.disabled = false;
    }
  };
  input.id = 'enabled-' + experiment.id;
  const track = elem('span', undefined, 'switch-track');
  track.setAttribute('aria-hidden', 'true');
  toggle.append(input, track);
  return toggle;
}

function renderExperiments() {
  const list = $('experimentList');
  list.replaceChildren();
  if (!state.experiments.length) {
    list.append(empty('flask', 'No experiments yet', 'Create an experiment to schedule reminders for something you want to try.'));
    return;
  }

  const filter = selectedFilter('experiments');
  const experiments = filter === 'all'
    ? state.experiments
    : state.experiments.filter(experiment => experiment.enabled === (filter === 'active'));
  if (!experiments.length) {
    const title = filter === 'active' ? 'No active experiments' : 'No paused experiments';
    list.append(empty('flask', title, 'Choose All to see your full list.'));
    return;
  }

  list.append(...experiments.map(experimentRow));
}

function experimentRow(experiment) {
  const row = elem('article', undefined, 'item experiment-row');
  const lead = icon('flask');
  lead.classList.add('row-mark', 'mark-experiment');
  const info = btn('', () => edit(experiment), 'item-info experiment-open');
  info.id = 'edit-' + experiment.id;
  info.setAttribute('aria-label', 'Edit ' + experiment.title);
  info.append(elem('span', experiment.title, 'experiment-title'));
  let timing;
  if (experiment.start > state.date) {
    timing = 'Starts ' + shortDate(experiment.start);
  } else if (experiment.mode === 'fixed' && experiment.times.length === 1) {
    timing = experiment.times[0];
  } else {
    const count = experiment.mode === 'fixed' ? experiment.times.length : experiment.count;
    timing = count + (count === 1 ? ' reminder' : ' reminders');
  }

  info.append(elem('span', timing, 'experiment-timing'));
  row.append(lead, info, experimentSwitch(experiment));
  return row;
}

function shortDate(date) {
  return new Intl.DateTimeFormat(document.documentElement.lang, {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  }).format(new Date(date + 'T12:00Z'));
}

function render() {
  const date = $('date');
  date.dateTime = state.date;
  date.textContent = new Intl.DateTimeFormat(document.documentElement.lang, {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'
  }).format(new Date(state.date + 'T12:00Z'));
  if (document.activeElement !== $('zone')) $('zone').value = state.zone;

  const focusedId = document.activeElement?.id;
  renderReminders();
  renderExperiments();
  if (focusedId) $(focusedId)?.focus({preventScroll: true});
}
async function markReminder(id, status) {
  const returnFocus = $('reminder-' + id)?.contains(document.activeElement);
  await api('history', 'POST', {id, status});
  openReminders.delete(id);
  await sync();
  if (returnFocus) {
    const target = $('expand-' + id) || $('today').querySelector('[data-filter][aria-pressed="true"]');
    target.focus({preventScroll: true});
  }
  notice(status === 'done' ? 'Reminder completed.' : 'Reminder skipped.');
}

async function consumeAction(){const q=new URLSearchParams(location.search),id=q.get('reminder'),action=q.get('action');if(id&&['done','skipped'].includes(action)){try{await markReminder(id,action);}catch(e){notice(e.message);}history.replaceState({},'','/');}}
const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];function chips(id,values,selected,names){const box=$(id);box.replaceChildren();for(const v of values){let label=elem('label'),input=elem('input');input.type='checkbox';input.value=v;input.checked=selected.includes(v);label.append(input,document.createTextNode(names?names[v]:String(v)));box.append(label);}}
function selected(id){return [...$(id).querySelectorAll('input:checked')].map(x=>Number(x.value));}
function timeValues(){return [...$('times').querySelectorAll('input')].map(input=>input.value);}
function renderTimes(values){
 $('times').replaceChildren();
 values.forEach((value,index)=>{
  const row=elem('div',undefined,'time-row'),label=elem('label'),input=elem('input');
  input.type='time';input.value=value;input.required=true;
  label.append(elem('span', `Time ${index+1}`, 'sr-only'), input);
  const remove = btn('', () => {
    const next = timeValues();
    next.splice(index, 1);
    renderTimes(next);
    const inputs = $('times').querySelectorAll('input');
    (inputs[Math.min(index, inputs.length - 1)] || $('addTime')).focus();
    scheduleEditorSave();
  });
  remove.classList.add('icon-button');
  remove.setAttribute('aria-label',`Remove time ${index+1}`);
  remove.title = `Remove time ${index+1}`;
  remove.append(icon('minus'));
  row.append(label,remove);$('times').append(row);
 });
 $('addTime').disabled=values.length>=24;
}
$('addTime').onclick=()=>{renderTimes([...timeValues(),'']);$('times').querySelector('div:last-child input').focus();scheduleEditorSave();};
function mode() {
  const random = $('mode').value === 'random';
  $('fixedFields').hidden = random;
  $('randomFields').hidden = !random;
  $('times').querySelectorAll('input').forEach(input => input.disabled = random);
  $('randomFields').querySelectorAll('input').forEach(input => input.disabled = !random);
}

$('mode').onchange = mode;
$('cycle').oninput = () => {
  const count = Math.min(12, Math.max(1, Number($('cycle').value) || 1));
  const weeks = selected('weeks').filter(week => week <= count);
  chips('weeks', Array.from({length: count}, (_, index) => index + 1), weeks.length ? weeks : [1]);
};

const editorForm = $('editorForm');
const editorOptions = editorForm.querySelectorAll('.option-chip');

function showEditorOption(activeButton) {
  editorOptions.forEach(button => {
    const open = button === activeButton;
    button.setAttribute('aria-expanded', String(open));
    $(button.getAttribute('aria-controls')).hidden = !open;
  });
}

editorOptions.forEach(button => {
  button.onclick = () => {
    const open = button.getAttribute('aria-expanded') === 'false';
    showEditorOption(open ? button : null);
    const panel = $(button.getAttribute('aria-controls'));
    const footer = editorForm.querySelector('.editor-actions');
    if (open && panel.getBoundingClientRect().top >= footer.getBoundingClientRect().top) {
      panel.scrollIntoView({block: 'start'});
    }
  };
});

let editorErrorField;
function clearEditorError() {
  $('editError').textContent = '';
  $('fieldError')?.remove();
  editorErrorField?.removeAttribute('aria-invalid');
  editorErrorField?.removeAttribute('aria-describedby');
  editorErrorField = null;
}

function showEditorError(message, field, focus = true) {
  if (!field) {
    $('editError').textContent = message;
    return;
  }
  const panel = field.closest('.form-group');
  if (focus && panel?.hidden) showEditorOption($(panel.getAttribute('aria-labelledby')));

  const error = elem('span', message, 'field-error');
  error.id = 'fieldError';
  error.setAttribute('role', 'alert');
  const group = field.closest('#days, #weeks');
  const row = field.closest('.time-row, .field-heading');
  const anchor = group?.closest('fieldset') || row || field;
  anchor.after(error);

  editorErrorField = field;
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', error.id);
  if (focus) field.focus();
}

let editorSaveTimer, editorSave, savedEditorDraft, editorEntry;
let closingEditor = false;
let deletingExperiment = false;

function scheduleEditorSave() {
  clearEditorError();
  if (!$('eid').value || closingEditor || deletingExperiment) return;
  clearTimeout(editorSaveTimer);
  $('editorSaveStatus').textContent = 'Unsaved changes';
  editorSaveTimer = setTimeout(() => autosaveEditor(), 500);
}

editorForm.addEventListener('input', scheduleEditorSave);
editorForm.addEventListener('change', scheduleEditorSave);

let editorReturnFocus = null;
function showEditorPage(open) {
  const editor = $('editor');
  if (open && !editor.open) {
    editor.showModal();
    editorForm.scrollTop = 0;
    $('editHeading').focus({preventScroll: true});
  } else if (!open && editor.open) {
    editor.close();
    const target = editorReturnFocus?.isConnected ? editorReturnFocus :
      $(editorReturnFocus?.id) || $('compose');
    target?.focus({preventScroll: true});
  }
}

function closeEditor() {
  if (!$('editor').open || closingEditor || deletingExperiment) return;
  if (history.state?.experimentEditor) history.back();
  else showEditorPage(false);
}

window.addEventListener('popstate', async () => {
  if (history.state?.experimentEditor) {
    if (!$('editor').open) {
      const {experimentId} = history.state;
      const experiment = state.experiments.find(item => item.id === experimentId);
      if (experimentId && !experiment) {
        history.replaceState(null, '', location.pathname + location.search);
      } else {
        edit(experiment, true);
      }
    }
    return;
  }
  if (!$('editor').open || closingEditor || deletingExperiment) return;
  closingEditor = true;
  clearTimeout(editorSaveTimer);
  try {
    if ($('eid').value) {
      while (editorSave || JSON.stringify(readEditor()) !== savedEditorDraft) {
        if (!await autosaveEditor(true)) {
          history.pushState(editorEntry, '', '#experiment-editor');
          return;
        }
      }
    }
    showEditorPage(false);
  } finally {
    closingEditor = false;
  }
});

function edit(experiment, restore = false) {
  clearTimeout(editorSaveTimer);
  showEditorOption(null);
  $('deleteExperiment').hidden = !experiment;
  $('editHeading').textContent = experiment ? 'Edit experiment' : 'New experiment';
  $('saveExperiment').hidden = Boolean(experiment);
  $('editorSaveStatus').hidden = !experiment;
  $('editorSaveStatus').textContent = '';
  $('eid').value = experiment?.id || '';
  $('title').value = experiment?.title || '';
  $('description').value = experiment?.description || '';
  $('mode').value = experiment?.mode || 'fixed';
  renderTimes(experiment?.times?.length ? experiment.times : ['08:00']);
  $('from').value = experiment?.from || '09:00';
  $('to').value = experiment?.to || '19:00';
  $('count').value = experiment?.count || 3;
  $('gap').value = experiment?.gap || 60;
  $('start').value = experiment?.start || state.date;
  $('end').value = experiment?.end || '';
  $('cycle').value = experiment?.cycle || 1;
  $('enabled').checked = experiment?.enabled ?? true;
  chips('days', [1, 2, 3, 4, 5, 6, 0], experiment?.days || [0, 1, 2, 3, 4, 5, 6], dayNames);
  chips('weeks', Array.from({length: experiment?.cycle || 1}, (_, index) => index + 1), experiment?.weeks || [1]);
  clearEditorError();
  mode();
  savedEditorDraft = JSON.stringify(readEditor());

  editorReturnFocus = document.activeElement;
  editorEntry = {
    experimentEditor: true,
    experimentId: experiment?.id,
    returnTab: currentTab,
  };
  history[restore ? 'replaceState' : 'pushState'](editorEntry, '', '#experiment-editor');
  showEditorPage(true);
}
$('compose').onclick = () => edit();
$('closeEditor').onclick = closeEditor;
$('deleteExperiment').onclick = async () => {
  const experiment = state.experiments.find(item => item.id === $('eid').value);
  if (closingEditor || deletingExperiment || !experiment || !confirm('Delete ' + experiment.title + '?')) return;
  deletingExperiment = true;
  clearTimeout(editorSaveTimer);
  try {
    await editorSave;
    await api('experiments/' + experiment.id, 'DELETE');
    $('eid').value = '';
    await sync();
    notice('Experiment deleted.');
  } catch (error) {
    $('editError').textContent = error.message;
    return;
  } finally {
    deletingExperiment = false;
  }
  closeEditor();
};
$('editor').addEventListener('cancel', event => {
  event.preventDefault();
  closeEditor();
});
function readEditor() {
  return {
    id: $('eid').value || undefined,
    title: $('title').value.trim(),
    description: $('description').value.trim(),
    mode: $('mode').value,
    times: timeValues(),
    from: $('from').value,
    to: $('to').value,
    count: Number($('count').value),
    gap: Number($('gap').value),
    start: $('start').value,
    end: $('end').value,
    cycle: Number($('cycle').value),
    weeks: selected('weeks'),
    days: selected('days'),
    enabled: $('enabled').checked,
  };
}

async function saveEditorData(data, focusErrors) {
  clearEditorError();
  const invalid = [...editorForm.elements].find(field => field.willValidate && !field.validity.valid);
  if (invalid) {
    const message = invalid.id === 'title' ? 'Enter an experiment name.' : invalid.validationMessage;
    showEditorError(message, invalid, focusErrors);
    return false;
  }

  let invalidField;
  if (!data.title) invalidField = $('title');
  else if (data.end && data.end < data.start) invalidField = $('end');
  else if (!data.days.length) invalidField = $('days').querySelector('input');
  else if (!data.weeks.length) invalidField = $('weeks').querySelector('input');
  else if (data.mode === 'fixed' && !data.times.length) invalidField = $('addTime');
  else if (data.mode === 'random' &&
    $('to').valueAsNumber - $('from').valueAsNumber < (data.count - 1) * data.gap * 60_000) {
    invalidField = $('to');
  }

  try {
    await api('experiments', 'POST', data);
    await sync();
    return true;
  } catch (error) {
    showEditorError(error.message, invalidField, focusErrors);
    return false;
  }
}

async function autosaveEditor(focusErrors = false) {
  while (editorSave) await editorSave;
  if (!$('eid').value || deletingExperiment || !$('editor').open) return false;
  const data = readEditor();
  const draft = JSON.stringify(data);
  const status = $('editorSaveStatus');
  if (draft === savedEditorDraft) {
    clearEditorError();
    status.textContent = 'Saved';
    return true;
  }

  status.textContent = 'Saving…';
  editorSave = saveEditorData(data, focusErrors).then(saved => {
    if (saved) savedEditorDraft = draft;
    if (draft === JSON.stringify(readEditor())) status.textContent = saved ? 'Saved' : 'Changes not saved';
    return saved;
  }).finally(() => { editorSave = null; });
  return editorSave;
}

editorForm.onsubmit = async event => {
  event.preventDefault();
  if ($('eid').value) {
    clearTimeout(editorSaveTimer);
    await autosaveEditor(true);
    return;
  }
  const save = $('saveExperiment');
  if (save.disabled) return;
  save.disabled = true;
  try {
    if (await saveEditorData(readEditor(), true)) {
      closeEditor();
      notice('Experiment saved.');
    }
  } finally {
    save.disabled = false;
  }
};
async function pushStatus() {
  const native = Capacitor.isNativePlatform();
  $('pushControls').hidden = $('pushHelp').hidden = !native;
  $('pushStatus').textContent = native ? await notificationStatus() :
    'Background notifications are available in the Android app.';
}
$('enablePush').onclick=()=>enableNotifications().then(pushStatus).catch(e=>notice(e.message));
$('disablePush').onclick=()=>disableNotifications().then(pushStatus).catch(e=>notice(e.message));
$('testPush').onclick=()=>testNotification().then(()=>notice('Test scheduled in 10 seconds. Lock your phone now.')).catch(e=>notice(e.message));
$('zoneForm').onsubmit=async e=>{e.preventDefault();try{await api('settings','POST',{zone:$('zone').value.trim()});await sync();notice('Time zone saved.');}catch(e){notice(e.message);}};
$('refresh').onclick=()=>sync().catch(e=>notice(e.message));$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({zone:state.zone,experiments:state.experiments,history:state.history},null,2)],{type:'application/json'}));const a=elem('a');a.href=url;a.download='lifelab-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').hidden=false;});$('install').onclick=async()=>{if(installEvent){await installEvent.prompt();installEvent=null;$('install').hidden=true;}};window.addEventListener('appinstalled',()=>$('install').hidden=true);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync().catch(e=>notice(e.message));});
window.addEventListener('storage',()=>sync().catch(e=>notice(e.message)));
$('restore').onclick = () => $('import').click();
$('import').onchange=async ev=>{try{const file=ev.target.files[0];if(!file)return;if(file.size>2000000)throw Error('Backup is too large.');const data=JSON.parse(await file.text());if(!confirm('Replace local experiments and history with this backup?'))return;await api('import','POST',data);await sync();notice('Backup restored.');}catch(e){notice(e.message);}finally{ev.target.value='';}};
async function start() {
  await sync();
  $('app').hidden = false;
  if (history.state?.experimentEditor) {
    tab(history.state.returnTab || 'today');
    edit(state.experiments.find(experiment => experiment.id === history.state.experimentId), true);
  }
  await setupNotifications();
  await consumeAction();
}
start().catch(error => notice(error.message));
