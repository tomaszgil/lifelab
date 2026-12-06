import {Capacitor} from '@capacitor/core';
import {request as api, validateExperiment, withPlan} from './storage.js';
import {categoryColors} from './categories.js';
import {setupNotifications,enableNotifications,testNotification,disableNotifications,notificationStatus,refreshNotifications} from './notifications.js';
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

let storedState;
const pendingEdits = new Map();
const failedEdits = new Map();
const pendingReminderActions = new Map();
const failedReminderActions = new Map();

function updateView() {
  state = pendingEdits.size ? withPlan({...storedState, experiments: storedState.experiments.map(
    experiment => pendingEdits.get(experiment.id) ?? experiment
  )}) : storedState;
  if (pendingReminderActions.size) {
    const entries = [...pendingReminderActions.values()].map(action => action.entry).filter(Boolean);
    state = {...state, history: [
      ...entries, ...state.history.filter(entry => !pendingReminderActions.get(entry.id)?.entry)
    ]};
  }
}

async function sync() {
  storedState = await api('state');
  updateView();
  render();
}

function renderExperimentEdit() {
  updateView();
  const focusedId = document.activeElement?.id;
  renderReminders();
  renderExperiments();
  if (focusedId) $(focusedId)?.focus({preventScroll: true});
}

function queueExperimentEdit(data) {
  const {id} = data;
  pendingEdits.set(id, data);
  failedEdits.delete(id);
  api('experiments', 'PATCH', data).then(({experiment, reminders}) => {
    storedState = withPlan({...storedState, experiments: storedState.experiments.map(
      item => item.id === id ? experiment : item
    )});
    if (pendingEdits.get(id) === data) {
      pendingEdits.delete(id);
      updateView();
    }
    if (reminders) watchReminderRefresh(reminders);
  }, error => {
    if (pendingEdits.get(id) !== data) return;
    pendingEdits.delete(id);
    failedEdits.set(id, {data, error});
    renderExperimentEdit();
    showBackgroundSaveError();
  });
  renderExperimentEdit();
}

const backgroundSaveError = $('backgroundSaveError');
let latestReminderRefresh, reminderFailure, activeSaveFailure;

function watchReminderRefresh(refresh) {
  if (latestReminderRefresh === refresh) return;
  latestReminderRefresh = refresh;
  refresh.then(() => {
    if (latestReminderRefresh === refresh) reminderFailure = null;
  }, error => {
    if (latestReminderRefresh !== refresh) return;
    reminderFailure = {error};
    showBackgroundSaveError();
  });
}

function showBackgroundSaveError() {
  if (document.querySelector('dialog[open]')) return;
  const failure = [...failedEdits.values(), ...failedReminderActions.values()].find(item => !item.shown) ||
    (reminderFailure?.shown ? null : reminderFailure);
  if (!failure) return;
  activeSaveFailure = failure;
  failure.shown = true;
  const {data, action, error} = failure;
  $('backgroundSaveTitle').textContent = data ? 'Experiment changes could not be saved' :
    action ? 'Reminder status could not be saved' : 'Reminders could not be updated';
  $('backgroundSaveMessage').textContent = data ? data.title + ': ' + error.message :
    action ? error.message : 'Your changes were saved. ' + error.message;
  $('reviewExperimentEdit').hidden = !data;
  backgroundSaveError.showModal();
}

$('dismissBackgroundSave').onclick = () => backgroundSaveError.close();
$('retryBackgroundSave').onclick = () => {
  const {data, action} = activeSaveFailure;
  backgroundSaveError.close();
  if (data) queueExperimentEdit(data);
  else if (action) markReminder(action.id, action.status);
  else watchReminderRefresh(refreshNotifications());
};
$('reviewExperimentEdit').onclick = () => {
  const {data} = activeSaveFailure;
  backgroundSaveError.close();
  edit(data);
};
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('close', showBackgroundSaveError);
});

function icon(name) {
  const symbol = elem('span', undefined, 'icon icon-' + name);
  symbol.setAttribute('aria-hidden', 'true');
  return symbol;
}

function categoryMark(category) {
  const mark = elem('span', undefined, category ? 'category-dot' : 'category-none');
  if (category) mark.style.setProperty('--category-color', categoryColors[category.color]);
  mark.setAttribute('aria-hidden', 'true');
  return mark;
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

  const categoryById = new Map(state.categories.map(category => [category.id, category]));
  const experimentCategories = new Map(state.experiments.map(experiment => [
    experiment.id, categoryById.get(experiment.categoryId)
  ]));
  list.append(...reminders.map(reminder => reminderRow(
    reminder, logged.get(reminder.id)?.status,
    experimentCategories.get(reminder.experimentId ?? reminder.id.split(':')[0])
  )));
}

function reminderRow(reminder, status, category) {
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
  const mark = icon(status === 'done' ? 'check' : status === 'skipped' ? 'minus' : 'clock');
  mark.classList.add('row-mark');
  if (status === 'done') mark.classList.add('mark-done');
  const info = elem('span', undefined, 'item-info');
  const title = elem('span', reminder.title, 'item-title');
  const accessibleName = [reminder.title + ' at ' + reminder.time];
  if (category) {
    const indicator = elem('span', undefined, 'reminder-category');
    indicator.append(categoryMark(category), elem('span', ', ' + category.name, 'sr-only'));
    title.append(indicator);
    accessibleName.push(category.name);
  }
  info.append(title);
  if (status) {
    const label = status === 'done' ? 'Completed' : 'Skipped';
    info.append(elem('span', label, 'row-preview'));
    accessibleName.push(label);
  }
  control.setAttribute('aria-label', accessibleName.join(', '));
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
$('categoryFilter').onchange = renderExperiments;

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
  const categoryId = $('categoryFilter').value;
  const experiments = state.experiments.filter(experiment =>
    (filter === 'all' || experiment.enabled === (filter === 'active')) &&
    (!categoryId || experiment.categoryId === categoryId)
  );
  if (!experiments.length) {
    const title = filter === 'active' ? 'No active experiments' :
      filter === 'paused' ? 'No paused experiments' : 'No experiments';
    list.append(categoryId
      ? empty('flask', title + ' in this category', 'Change the filters to see more experiments.')
      : empty('flask', title, 'Choose All to see your full list.'));
    return;
  }

  const categories = new Map(state.categories.map(category => [category.id, category]));
  list.append(...experiments.map(experiment => experimentRow(experiment, categories.get(experiment.categoryId))));
}

function experimentRow(experiment, category) {
  const row = elem('article', undefined, 'item experiment-row');
  const lead = categoryMark(category);
  lead.classList.add('row-mark');
  const info = btn('', () => edit(experiment), 'item-info experiment-open');
  info.id = 'edit-' + experiment.id;
  const count = experiment.mode === 'fixed' ? new Set(experiment.times).size : experiment.count;
  const starts = experiment.start > state.date ? 'Starts ' + shortDate(experiment.start) : '';
  info.setAttribute('aria-label', ['Edit ' + experiment.title, category?.name,
    count + (count === 1 ? ' reminder' : ' reminders'), starts].filter(Boolean).join(', '));
  const heading = elem('span', undefined, 'experiment-heading');
  heading.append(elem('span', experiment.title, 'experiment-title'));
  const metadata = [category?.name, starts].filter(Boolean).join(' · ');
  if (metadata) heading.append(elem('span', metadata, 'row-preview'));
  info.append(heading);
  const reminders = elem('span', String(count), 'experiment-reminder-count');
  reminders.append(icon('bell'));
  info.append(reminders);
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
  renderCategories();
  renderReminders();
  renderExperiments();
  if (focusedId) $(focusedId)?.focus({preventScroll: true});
}
function markReminder(id, status) {
  const returnFocus = $('reminder-' + id)?.contains(document.activeElement);
  const item = state.plan.find(reminder => reminder.id === id) || state.history.find(entry => entry.id === id);
  const action = {id, status, entry: item && {...item, status, at: new Date().toISOString()}};

  pendingReminderActions.set(id, action);
  failedReminderActions.delete(id);
  api('history', 'POST', {id, status}).then(({entry, reminders}) => {
    storedState = {...storedState, history: [entry, ...storedState.history.filter(item => item.id !== id)]};
    if (pendingReminderActions.get(id) === action) {
      pendingReminderActions.delete(id);
      updateView();
      if (action.entry?.title !== entry.title || action.entry?.body !== entry.body) renderReminders();
    }
    watchReminderRefresh(reminders);
  }, error => {
    if (pendingReminderActions.get(id) !== action) return;
    pendingReminderActions.delete(id);
    failedReminderActions.set(id, {action, error});
    updateView();
    renderReminders();
    showBackgroundSaveError();
  });

  openReminders.delete(id);
  updateView();
  renderReminders();
  if (returnFocus) {
    const target = $('expand-' + id) || $('today').querySelector('[data-filter][aria-pressed="true"]');
    target.focus({preventScroll: true});
  }
}

function consumeAction(){const q=new URLSearchParams(location.search),id=q.get('reminder'),action=q.get('action');if(id&&['done','skipped'].includes(action)){markReminder(id,action);history.replaceState({},'','/');}}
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
    editorChanged();
  });
  remove.classList.add('icon-button');
  remove.setAttribute('aria-label',`Remove time ${index+1}`);
  remove.title = `Remove time ${index+1}`;
  remove.append(icon('minus'));
  row.append(label,remove);$('times').append(row);
 });
 $('addTime').disabled=values.length>=24;
}
$('addTime').onclick=()=>{renderTimes([...timeValues(),'']);$('times').querySelector('div:last-child input').focus();editorChanged();};
function mode() {
  const random = $('mode').value === 'random';
  $('fixedFields').hidden = random;
  $('randomFields').hidden = !random;
  $('times').querySelectorAll('input').forEach(input => input.disabled = random);
  $('randomFields').querySelectorAll('input').forEach(input => input.disabled = !random);
}

$('mode').oninput = $('mode').onchange = mode;
$('cycle').oninput = () => {
  const count = Math.min(12, Math.max(1, Number($('cycle').value) || 1));
  const weeks = selected('weeks').filter(week => week <= count);
  chips('weeks', Array.from({length: count}, (_, index) => index + 1), weeks.length ? weeks : [1]);
};

const editorForm = $('editorForm');
const editorOptions = editorForm.querySelectorAll('.option-chip');
const categoryDialog = $('categoryDialog');
const editorCategoryList = $('editorCategoryList');
let editorCategoryId = '';
let categoryBeingEdited;
let categoryEditorEntry;

for (const [color, value] of Object.entries(categoryColors)) {
  const label = elem('label', undefined, 'category-swatch');
  const input = elem('input');
  input.type = 'radio';
  input.name = 'categoryColor';
  input.value = color;
  input.required = true;
  input.setAttribute('aria-label', color[0].toUpperCase() + color.slice(1));
  input.title = input.getAttribute('aria-label');
  input.style.setProperty('--category-color', value);
  label.append(input);
  $('categoryPalette').append(label);
}

function categoryOption(name, value) {
  const option = elem('option', name);
  option.value = value;
  return option;
}

function categoryRow(category, action, trailingIcon) {
  const row = btn('', action, 'ghost category-row');
  row.append(categoryMark(category), elem('span', category?.name ?? 'No category', 'category-name'), icon(trailingIcon));
  return row;
}

function setEditorCategory(id) {
  const category = state.categories.find(item => item.id === id);
  editorCategoryId = category?.id ?? '';
  const mark = categoryMark(category);
  mark.id = 'editorCategoryMark';
  $('editorCategoryMark').replaceWith(mark);
  $('toggleCategory').setAttribute('aria-label', 'Category: ' + (category?.name ?? 'No category'));
  for (const row of editorCategoryList.children) {
    const selected = row.dataset.categoryId === editorCategoryId;
    row.setAttribute('aria-pressed', String(selected));
    row.lastElementChild.hidden = !selected;
  }
}

function renderCategories() {
  const categories = [...state.categories].sort((a, b) => a.name.localeCompare(b.name));
  const filter = $('categoryFilter');
  const filterId = filter.value;
  filter.replaceChildren(categoryOption('All categories', ''),
    ...categories.map(category => categoryOption(category.name, category.id)));
  filter.value = categories.some(category => category.id === filterId) ? filterId : '';
  filter.hidden = !categories.length;

  editorCategoryList.replaceChildren(...[null, ...categories].map(category => {
    const id = category?.id ?? '';
    const row = categoryRow(category, () => {
      setEditorCategory(id);
      editorChanged();
    }, 'check');
    row.id = 'choose-category-' + id;
    row.dataset.categoryId = id;
    return row;
  }));
  setEditorCategory(editorCategoryId);

  const settings = $('categoryList');
  settings.replaceChildren(...categories.map(category => {
    const edit = categoryRow(category, () => openCategoryDialog(category), 'chevron');
    edit.id = 'edit-category-' + category.id;
    edit.setAttribute('aria-label', 'Edit category ' + category.name);
    return edit;
  }));
}

$('addSettingsCategory').onclick = () => openCategoryDialog();
$('addEditorCategory').onclick = () => openCategoryDialog(undefined, editorEntry);

function openCategoryDialog(category, entry = null) {
  categoryBeingEdited = category;
  categoryEditorEntry = entry;
  $('categoryDialogTitle').textContent = category ? 'Edit category' : 'New category';
  $('categoryName').value = category?.name ?? '';
  $('categoryError').hidden = true;
  categoryDialog.querySelectorAll('[name="categoryColor"]').forEach(input => {
    input.checked = input.value === category?.color;
  });
  categoryDialog.showModal();
  $('categoryName').focus();
}

$('cancelCategory').onclick = () => categoryDialog.close();
categoryDialog.addEventListener('cancel', event => {
  if ($('saveCategory').disabled) event.preventDefault();
});
$('categoryForm').onsubmit = async event => {
  event.preventDefault();
  const save = $('saveCategory');
  if (save.disabled) return;
  const cancel = $('cancelCategory');
  const error = $('categoryError');
  const edited = categoryBeingEdited;
  const entry = categoryEditorEntry;
  save.disabled = cancel.disabled = true;
  error.hidden = true;
  try {
    const category = await api('categories', 'POST', {
      id: edited?.id,
      name: $('categoryName').value,
      color: new FormData(event.currentTarget).get('categoryColor'),
    });
    await sync();
    if (entry === categoryEditorEntry && edited === categoryBeingEdited && categoryDialog.open) {
      categoryDialog.close();
      if (entry && $('editor').open && entry === editorEntry) {
        setEditorCategory(category.id);
        $('choose-category-' + category.id)?.focus();
        editorChanged();
      } else if (!entry) {
        $('edit-category-' + category.id)?.focus();
      }
    }
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  } finally {
    save.disabled = cancel.disabled = false;
  }
};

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

let submittedEditorDraft, editorEntry;
let deletingExperiment = false;

function editorChanged() {
  if ($('eid').value && !deletingExperiment) submitEditorEdit(false);
  else clearEditorError();
}

editorForm.addEventListener('input', editorChanged);
editorForm.addEventListener('change', editorChanged);

let editorReturnFocus = null;
function showEditorPage(open) {
  const editor = $('editor');
  if (open && !editor.open) {
    editor.showModal();
    editorForm.scrollTop = 0;
    $('editHeading').focus({preventScroll: true});
  } else if (!open && editor.open) {
    if (categoryDialog.open) categoryDialog.close();
    editor.close();
    const target = editorReturnFocus?.isConnected ? editorReturnFocus :
      $(editorReturnFocus?.id) || $('compose');
    target?.focus({preventScroll: true});
  }
}

function closeEditor() {
  if (!$('editor').open || deletingExperiment || !finishEditor()) return;
  if (history.state?.experimentEditor) history.back();
}

function finishEditor() {
  if ($('eid').value && !submitEditorEdit(true)) return false;
  showEditorPage(false);
  return true;
}

window.addEventListener('popstate', () => {
  if (!history.state?.experimentEditor && categoryDialog.open && categoryEditorEntry === editorEntry && $('editor').open) {
    categoryDialog.close();
    history.pushState(editorEntry, '', '#experiment-editor');
    $('addEditorCategory').focus();
    return;
  }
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
  if ($('editor').open && (deletingExperiment || !finishEditor())) {
    history.pushState(editorEntry, '', '#experiment-editor');
  }
});

function edit(experiment, restore = false) {
  const failed = failedEdits.get(experiment?.id);
  if (failed) experiment = failed.data;
  showEditorOption(null);
  $('deleteExperiment').hidden = !experiment;
  $('editHeading').textContent = experiment ? 'Edit experiment' : 'New experiment';
  $('saveExperiment').hidden = Boolean(experiment);
  $('eid').value = experiment?.id || '';
  $('title').value = experiment?.title || '';
  $('description').value = experiment?.description || '';
  setEditorCategory(experiment?.categoryId);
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
  submittedEditorDraft = failed ? null : JSON.stringify(readEditor());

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
  if (deletingExperiment || !experiment || !confirm('Delete ' + experiment.title + '?')) return;
  deletingExperiment = true;
  try {
    await api('experiments/' + experiment.id, 'DELETE');
    failedEdits.delete(experiment.id);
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
    categoryId: editorCategoryId || undefined,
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

function validateEditor(data, focusErrors) {
  const invalid = [...editorForm.elements].find(field => field.willValidate && !field.validity.valid);
  if (invalid) {
    const message = invalid.id === 'title' ? 'Enter an experiment name.' : invalid.validationMessage;
    if (focusErrors) showEditorError(message, invalid);
    return false;
  }

  try {
    validateExperiment(data, state.categories);
    return true;
  } catch (error) {
    if (focusErrors) {
      let field;
      if (!data.title || data.title.length > 100) field = $('title');
      else if (data.end && data.end < data.start) field = $('end');
      else if (!data.days.length) field = $('days').querySelector('input');
      else if (!data.weeks.length) field = $('weeks').querySelector('input');
      else if (data.mode === 'fixed' && !data.times.length) field = $('addTime');
      else if (data.mode === 'random' && $('to').valueAsNumber - $('from').valueAsNumber <
        (data.count - 1) * data.gap * 60_000) field = $('to');
      showEditorError(error.message, field);
    }
    return false;
  }
}

function submitEditorEdit(focusErrors) {
  clearEditorError();
  const data = readEditor();
  if (!validateEditor(data, focusErrors)) return false;
  const draft = JSON.stringify(data);
  if (draft !== submittedEditorDraft) {
    submittedEditorDraft = draft;
    queueExperimentEdit(data);
  }
  return true;
}

editorForm.onsubmit = async event => {
  event.preventDefault();
  if ($('eid').value) {
    if (!deletingExperiment) submitEditorEdit(true);
    return;
  }
  const save = $('saveExperiment');
  if (save.disabled) return;
  clearEditorError();
  const data = readEditor();
  if (!validateEditor(data, true)) return;
  save.disabled = true;
  try {
    await api('experiments', 'POST', data);
    await sync();
    closeEditor();
    notice('Experiment saved.');
  } catch (error) {
    showEditorError(error.message);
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
$('refresh').onclick=()=>sync().catch(e=>notice(e.message));
$('export').onclick = async () => {
  try {
    const {zone, categories, experiments, history} = await api('state');
    const backup = JSON.stringify({zone, categories, experiments, history}, null, 2);
    const url = URL.createObjectURL(new Blob([backup], {type: 'application/json'}));
    const link = elem('a');
    link.href = url;
    link.download = 'lifelab-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    notice(error.message);
  }
};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').hidden=false;});$('install').onclick=async()=>{if(installEvent){await installEvent.prompt();installEvent=null;$('install').hidden=true;}};window.addEventListener('appinstalled',()=>$('install').hidden=true);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync().catch(e=>notice(e.message));});
window.addEventListener('storage',()=>sync().catch(e=>notice(e.message)));
$('restore').onclick = () => $('import').click();
$('import').onchange=async ev=>{try{const file=ev.target.files[0];if(!file)return;if(file.size>2000000)throw Error('Backup is too large.');const data=JSON.parse(await file.text());if(!confirm('Replace local experiments, categories, and history with this backup?'))return;await api('import','POST',data);await sync();notice('Backup restored.');}catch(e){notice(e.message);}finally{ev.target.value='';}};
async function start() {
  await sync();
  $('app').hidden = false;
  if (history.state?.experimentEditor) {
    tab(history.state.returnTab || 'today');
    edit(state.experiments.find(experiment => experiment.id === history.state.experimentId), true);
  }
  consumeAction();
  await setupNotifications(markReminder);
}
start().catch(error => notice(error.message));
