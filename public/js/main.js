
document.addEventListener('DOMContentLoaded', function() {




const MONTH_NAMES = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];


const MONTH_GEN = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];


const COLORS = ['#6c7cff','#ff6b9d','#43e8a0','#ffb347','#f87171','#34d399','#a78bfa','#38bdf8'];


const TL_START = 6 * 60;
const TL_SPAN  = 18 * 60;


const today       = new Date();
let currentDate = new Date();
let selY = today.getFullYear();
let selM = today.getMonth();
let selD = today.getDate();


let pickedColorAdd  = COLORS[0];
let pickedColorEdit = COLORS[0];


let editingTask  = null;
let editingEvent = null;


const calendarCache = {};



function makeKey(year, month, day) {
  return year + '-' + pad(month + 1) + '-' + pad(day);
}


function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}


function toMin(timeStr) {
  let parts = timeStr.split(':');
  return parseInt(parts[0]) * 60 + parseInt(parts[1]);
}


function getCsrf() {
  let meta = document.querySelector('meta[name="csrf-token"]');
  return meta ? meta.getAttribute('content') : '';
}



async function apiFetch(method, url, body) {
  let options = {
    method: method,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': getCsrf(),
      'Accept': 'application/json',
    },
  };


  if (body) {
    options.body = JSON.stringify(body);
  }

  let response = await fetch('/api' + url, options);


  if (!response.ok) {
    let errorData = await response.json().catch(function() { return {}; });
    throw new Error(errorData.message || 'Ошибка запроса ' + response.status);
  }


  if (response.status === 204) return null;

  return response.json();
}


async function loadMonth(year, month) {
  let monthStr = year + '-' + pad(month + 1);

  if (calendarCache[monthStr]) {
    return calendarCache[monthStr];
  }

  try {

    let tasks  = await apiFetch('GET', '/tasks?month='  + monthStr);
    let events = await apiFetch('GET', '/events?month=' + monthStr);


    let data = {};

    for (var i = 0; i < tasks.length; i++) {
      let dayKey = tasks[i].date.slice(0, 10);
      if (!data[dayKey]) {
        data[dayKey] = { tasks: [], events: [] };
      }
      data[dayKey].tasks.push(tasks[i]);
    }

    for (var j = 0; j < events.length; j++) {
      let dayKey = events[j].date.slice(0, 10);
      if (!data[dayKey]) {
        data[dayKey] = { tasks: [], events: [] };
      }
      data[dayKey].events.push(events[j]);
    }

    calendarCache[monthStr] = data;
    return data;

  } catch (err) {
    console.error('Ошибка загрузки данных:', err);
    calendarCache[monthStr] = {};
    return {};
  }
}

function getCachedDay(year, month, day) {
  let monthKey = year + '-' + pad(month + 1);
  let dayKey   = makeKey(year, month, day);
  let monthData = calendarCache[monthKey];

  if (monthData && monthData[dayKey]) {
    return monthData[dayKey];
  }

  return { tasks: [], events: [] };
}

function invalidateCache() {
  let monthKey = currentDate.getFullYear() + '-' + pad(currentDate.getMonth() + 1);
  delete calendarCache[monthKey];
}

function setLoading(btn, isLoading) {
  btn.disabled = isLoading;
  btn.style.opacity = isLoading ? '0.6' : '1';
  btn.style.cursor  = isLoading ? 'not-allowed' : '';

  if (isLoading) {
    btn._origText   = btn.textContent;
    btn.textContent = 'Сохранение...';
  } else {
    btn.textContent = btn._origText || btn.textContent;
  }
}

function showModalError(modalId, message) {
  let modal = document.getElementById(modalId);


  let existing = modal.querySelector('.modal-error');
  if (existing) existing.remove();


  let errBlock = document.createElement('div');
  errBlock.className = 'modal-error';
  errBlock.textContent = message;
  errBlock.style.cssText = 'background:rgba(248,113,113,0.12);border:1px solid rgba(248,113,113,0.4);color:#f87171;border-radius:10px;padding:10px 14px;font-size:13px;margin-top:4px';


  let btns = modal.querySelector('.modal-btns');
  modal.querySelector('.modal').insertBefore(errBlock, btns);


  setTimeout(function() {
    if (errBlock.parentNode) errBlock.remove();
  }, 4000);
}


function hasOverlap(start, end, excludeId) {
  let dayData  = getCachedDay(selY, selM, selD);
  let newStart = toMin(start.slice(0, 5));
  let newEnd   = toMin(end.slice(0, 5));

  for (var i = 0; i < dayData.events.length; i++) {
    let ev = dayData.events[i];


    if (excludeId && ev.id === excludeId) continue;

    let evStart = toMin(ev.start.slice(0, 5));
    let evEnd   = toMin(ev.end.slice(0, 5));

    if (newStart < evEnd && newEnd > evStart) {
      return true;
    }
  }

  return false;
}

function updateProgress() {
  let monthKey  = currentDate.getFullYear() + '-' + pad(currentDate.getMonth() + 1);
  let monthData = calendarCache[monthKey];

  let total = 0;
  let done  = 0;

  if (monthData) {
    let days = Object.values(monthData);
    for (var i = 0; i < days.length; i++) {
      let dayTasks = days[i].tasks;
      for (var j = 0; j < dayTasks.length; j++) {
        total++;
        if (dayTasks[j].done) done++;
      }
    }
  }

  let pct = total > 0 ? Math.round((done / total) * 100) : 0;

  let numEl  = document.getElementById('progressNum');
  let fillEl = document.getElementById('progressFill');

  if (numEl) {
    let current = parseInt(numEl.textContent) || 0;
    let steps   = 20;
    let step    = 0;
    let diff    = pct - current;

    clearInterval(numEl._anim);
    numEl._anim = setInterval(function() {
      step++;
      numEl.textContent = Math.round(current + (diff * step / steps)) + '%';
      if (step >= steps) {
        numEl.textContent = pct + '%';
        clearInterval(numEl._anim);
      }
    }, 600 / steps);
  }

  if (fillEl) fillEl.style.width = pct + '%';
}



const themeBtn = document.getElementById('themeBtn');

function setTheme(isLight) {
  document.body.classList.toggle('light', isLight);
  themeBtn.textContent = isLight ? '☀️' : '🌙';
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
}


setTheme(localStorage.getItem('theme') === 'light');

themeBtn.addEventListener('click', function() {
  let isCurrentlyLight = document.body.classList.contains('light');
  setTheme(!isCurrentlyLight);
});



const dropdown   = document.getElementById('dropdown');
const profileBtn = document.getElementById('profileBtn');


profileBtn.addEventListener('click', function(e) {
  e.stopPropagation();
  dropdown.classList.toggle('open');
});


document.addEventListener('click', function(e) {
  if (!dropdown.contains(e.target)) {
    dropdown.classList.remove('open');
  }
});


document.getElementById('logoutBtn').addEventListener('click', function() {
  document.getElementById('logoutForm').submit();
});



function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

const modalBackgrounds = document.querySelectorAll('.modal-bg');
for (var i = 0; i < modalBackgrounds.length; i++) {
  modalBackgrounds[i].addEventListener('click', function(e) {
    if (e.target === e.currentTarget) {
      e.target.classList.remove('open');
    }
  });
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    let openModals = document.querySelectorAll('.modal-bg.open');
    for (var i = 0; i < openModals.length; i++) {
      openModals[i].classList.remove('open');
    }
    dropdown.classList.remove('open');
  }
});


function buildPicker(containerId, getColor, setColor) {
  let container = document.getElementById(containerId);

  for (var i = 0; i < COLORS.length; i++) {
    (function(color) {
      let dot = document.createElement('div');
      dot.className = 'color-dot' + (color === getColor() ? ' selected' : '');
      dot.style.background = color;

      dot.addEventListener('click', function() {
        setColor(color);
        let allDots = container.querySelectorAll('.color-dot');
        for (var j = 0; j < allDots.length; j++) {
          allDots[j].classList.remove('selected');
        }
        dot.classList.add('selected');
      });

      container.appendChild(dot);
    })(COLORS[i]);
  }
}

buildPicker('colorPickerAdd',
  function() { return pickedColorAdd; },
  function(c) { pickedColorAdd = c; }
);

buildPicker('colorPickerEdit',
  function() { return pickedColorEdit; },
  function(c) { pickedColorEdit = c; }
);




document.getElementById('cancelAddTask').addEventListener('click', function() {
  closeModal('bgAddTask');
});

document.getElementById('saveAddTask').addEventListener('click', async function() {
  let name = document.getElementById('inputTaskName').value.trim();

  if (!name) {
    document.getElementById('inputTaskName').focus();
    return;
  }

  let btn = document.getElementById('saveAddTask');
  if (btn.disabled) return;
  setLoading(btn, true);

  try {
    await apiFetch('POST', '/tasks', {
      text: name,
      done: false,
      date: makeKey(selY, selM, selD),
    });
    closeModal('bgAddTask');
    invalidateCache();
    await renderCalendar();
    await renderSidebar();
    updateProgress();
  } catch (err) {
    console.error('Ошибка при добавлении задачи:', err);
  } finally {
    setLoading(btn, false);
  }
});



document.getElementById('cancelEditTask').addEventListener('click', function() {
  closeModal('bgEditTask');
});

document.getElementById('saveEditTask').addEventListener('click', async function() {
  let name = document.getElementById('inputEditTaskName').value.trim();

  if (!name) {
    document.getElementById('inputEditTaskName').focus();
    return;
  }

  let btn = document.getElementById('saveEditTask');
  if (btn.disabled) return;
  setLoading(btn, true);

  try {
    await apiFetch('PATCH', '/tasks/' + editingTask.id, { text: name });
    closeModal('bgEditTask');
    invalidateCache();
    await renderCalendar();
    await renderSidebar();
    updateProgress();
  } catch (err) {
    console.error('Ошибка при редактировании задачи:', err);
  } finally {
    setLoading(btn, false);
  }
});


document.getElementById('cancelAddEvent').addEventListener('click', function() {
  closeModal('bgAddEvent');
});

document.getElementById('saveAddEvent').addEventListener('click', async function() {
  let name  = document.getElementById('inputEventName').value.trim();
  let start = document.getElementById('inputEventStart').value;
  let end   = document.getElementById('inputEventEnd').value;

  if (!name) {
    document.getElementById('inputEventName').focus();
    return;
  }

  if (start >= end) {
    document.getElementById('inputEventEnd').focus();
    return;
  }


  if (hasOverlap(start, end, null)) {
    showModalError('bgAddEvent', '⚠️ Это время пересекается с другим событием в этот день');
    return;
  }

  let btn = document.getElementById('saveAddEvent');
  if (btn.disabled) return;
  setLoading(btn, true);

  try {
    await apiFetch('POST', '/events', {
      name:  name,
      start: start,
      end:   end,
      color: pickedColorAdd,
      date:  makeKey(selY, selM, selD),
    });
    closeModal('bgAddEvent');
    invalidateCache();
    await renderCalendar();
    await renderSidebar();
    updateProgress();
  } catch (err) {
    console.error('Ошибка при добавлении события:', err);
  } finally {
    setLoading(btn, false);
  }
});

document.getElementById('cancelEditEvent').addEventListener('click', function() {
  closeModal('bgEditEvent');
});

document.getElementById('saveEditEvent').addEventListener('click', async function() {
  let name  = document.getElementById('inputEditEventName').value.trim();
  let start = document.getElementById('inputEditEventStart').value;
  let end   = document.getElementById('inputEditEventEnd').value;

  if (!name) {
    document.getElementById('inputEditEventName').focus();
    return;
  }

  if (start >= end) {
    document.getElementById('inputEditEventEnd').focus();
    return;
  }

  if (hasOverlap(start, end, editingEvent.id)) {
    showModalError('bgEditEvent', '⚠️ Это время пересекается с другим событием в этот день');
    return;
  }

  let btn = document.getElementById('saveEditEvent');
  if (btn.disabled) return;
  setLoading(btn, true);

  try {
    await apiFetch('PATCH', '/events/' + editingEvent.id, {
      name:  name,
      start: start,
      end:   end,
      color: pickedColorEdit,
    });
    closeModal('bgEditEvent');
    invalidateCache();
    await renderCalendar();
    await renderSidebar();
    updateProgress();
  } catch (err) {
    console.error('Ошибка при редактировании события:', err);
  } finally {
    setLoading(btn, false);
  }
});

document.getElementById('btnOpenProfile').addEventListener('click', function() {
  dropdown.classList.remove('open');
  openModal('bgProfile');
  setTimeout(function() { document.getElementById('pInputName').focus(); }, 50);
});

document.getElementById('closeProfile').addEventListener('click',  function() { closeModal('bgProfile'); });
document.getElementById('cancelProfile').addEventListener('click', function() { closeModal('bgProfile'); });

document.getElementById('saveProfile').addEventListener('click', async function() {
  let name  = document.getElementById('pInputName').value.trim();
  let emailInput = document.getElementById('pInputEmail');
  let email = emailInput ? emailInput.value.trim() : '';

  if (!name) {
    document.getElementById('pInputName').focus();
    return;
  }

  let btn = document.getElementById('saveProfile');
  if (btn.disabled) return;
  setLoading(btn, true);

  try {
    let requestBody = { name: name };
    if (email) requestBody.email = email;

    let response = await fetch('/profile', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': getCsrf(),
        'Accept': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      let errorData = await response.json().catch(function() { return {}; });
      let msg = errorData.message || 'Ошибка при сохранении';
      if (errorData.errors) {
        let firstError = Object.values(errorData.errors)[0];
        msg = Array.isArray(firstError) ? firstError[0] : firstError;
      }
      showModalError('bgProfile', '⚠️ ' + msg);
      return;
    }

    let data = await response.json();
    let initial = data.name[0].toUpperCase();

    document.getElementById('headerName').textContent      = data.name;
    document.getElementById('dropName').textContent        = data.name;
    document.getElementById('dropAvatar').textContent      = initial;
    document.getElementById('profileBtn').textContent      = initial;
    document.getElementById('profileFullName').textContent = data.name;
    document.getElementById('profileAvatarBig').childNodes[0].textContent = initial;

    closeModal('bgProfile');

  } catch (err) {
    showModalError('bgProfile', '⚠️ Не удалось сохранить изменения');
    console.error('Ошибка при обновлении профиля:', err);
  } finally {
    setLoading(btn, false);
  }
});


const popup = document.getElementById('popup');
const popupTimeout = null;

const hasMouse = window.matchMedia('(pointer: fine)').matches;


function showPopup(cell, year, month, day) {
  let data   = getCachedDay(year, month, day);
  let events = data.events;
  let tasks  = data.tasks;

  let html = '<div class="popup-date">' + day + ' ' + MONTH_GEN[month] + ' ' + year + '</div>';

  if (events.length > 0) {
    html += '<div class="popup-title">События</div>';
    for (var i = 0; i < events.length; i++) {
      html += '<div class="popup-event">'
            + '<div class="popup-dot" style="background:' + events[i].color + '"></div>'
            + '<span>' + events[i].name + '</span>'
            + '<span class="popup-time">' + events[i].start + '–' + events[i].end + '</span>'
            + '</div>';
    }
  }

  if (tasks.length > 0) {
    html += '<div class="popup-title">Задачи</div>';
    for (var j = 0; j < tasks.length; j++) {
      let strikeStyle = tasks[j].done ? 'text-decoration:line-through;color:var(--text3)' : '';
      html += '<div class="popup-task">'
            + '<div class="popup-check ' + (tasks[j].done ? 'done' : '') + '"></div>'
            + '<span style="' + strikeStyle + '">' + tasks[j].text + '</span>'
            + '</div>';
    }
  }

  if (!events.length && !tasks.length) {
    html += '<div class="popup-empty">Нет событий и задач</div>';
  }

  popup.innerHTML = html;

  let rect = cell.getBoundingClientRect();
  let left = rect.right + 10;
  let top  = rect.top;

  if (left + 230 > window.innerWidth  - 8) left = rect.left - 240;
  if (top  + 280 > window.innerHeight - 8) top  = window.innerHeight - 288;
  if (top < 8) top = 8;

  popup.style.left = left + 'px';
  popup.style.top  = top  + 'px';
  popup.classList.add('show');
}

function hidePopup() {
  popup.classList.remove('show');
}



async function selectDay(year, month, day) {
  selY = year;
  selM = month;
  selD = day;

  let key = makeKey(year, month, day);

  let allCells = document.querySelectorAll('.day');
  for (var i = 0; i < allCells.length; i++) {
    allCells[i].classList.toggle('selected', allCells[i].dataset.key === key);
  }

  await renderSidebar();
}


function buildTimeline(container, events) {
  container.innerHTML = '';
  if (!events || !events.length) return;

  for (var i = 0; i < events.length; i++) {
    let startMin = Math.max(toMin(events[i].start) - TL_START, 0);
    let endMin   = Math.min(toMin(events[i].end)   - TL_START, TL_SPAN);

    if (endMin <= startMin) continue;

    let segment = document.createElement('div');
    segment.className        = 'tl-seg';
    segment.style.top        = (startMin / TL_SPAN * 100) + '%';
    segment.style.height     = Math.max((endMin - startMin) / TL_SPAN * 100, 4) + '%';
    segment.style.background = events[i].color;
    segment.style.opacity    = '0.82';
    container.appendChild(segment);
  }
}


async function renderSidebar() {
  let data   = getCachedDay(selY, selM, selD);
  let tasks  = data.tasks;
  let events = data.events;

  let isToday = (selD === today.getDate() && selM === today.getMonth() && selY === today.getFullYear());

  let card = document.getElementById('dayCard');
  card.innerHTML = '';

  let header = document.createElement('div');
  header.className = 'day-card-top';
  header.innerHTML = '<span class="day-card-date">'
    + selD + ' ' + MONTH_GEN[selM] + (isToday ? ' · Сегодня' : '')
    + '</span>'
    + '<span class="day-card-year">' + selY + '</span>';
  card.appendChild(header);

  let tasksTitle = document.createElement('div');
  tasksTitle.className   = 'section-title';
  tasksTitle.textContent = 'Задачи';
  card.appendChild(tasksTitle);

  if (tasks.length === 0) {
    let emptyTasks = document.createElement('div');
    emptyTasks.className   = 'empty-text';
    emptyTasks.textContent = 'Нет задач';
    card.appendChild(emptyTasks);
  }

  for (var i = 0; i < tasks.length; i++) {

    (function(task) {
      let row      = document.createElement('div');   row.className = 'task-row';
      let checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = task.done;
      let label    = document.createElement('span');
      label.className   = 'task-text' + (task.done ? ' done' : '');
      label.textContent = task.text;


      checkbox.addEventListener('change', async function() {
        label.classList.toggle('done', checkbox.checked);
        try {
          await apiFetch('PATCH', '/tasks/' + task.id, { done: checkbox.checked });
          task.done = checkbox.checked;
          updateProgress();
        } catch (err) {

          checkbox.checked = task.done;
          label.classList.toggle('done', task.done);
          console.error('Ошибка при обновлении задачи:', err);
        }
      });

      let actions = document.createElement('div'); actions.className = 'row-actions';


      let editBtn = document.createElement('button'); editBtn.className = 'action-btn edit'; editBtn.textContent = '✏️';
      editBtn.addEventListener('click', function() {
        editingTask = task;
        document.getElementById('inputEditTaskName').value = task.text;
        openModal('bgEditTask');
        setTimeout(function() { document.getElementById('inputEditTaskName').focus(); }, 50);
      });


      let delBtn = document.createElement('button'); delBtn.className = 'action-btn delete'; delBtn.textContent = '🗑';
      delBtn.addEventListener('click', async function() {
        if (delBtn.disabled) return;
        delBtn.disabled     = true;
        delBtn.style.opacity = '0.4';
        try {
          await apiFetch('DELETE', '/tasks/' + task.id);
          invalidateCache();
          await renderCalendar();
          await renderSidebar();
          updateProgress();
        } catch (err) {
          delBtn.disabled      = false;
          delBtn.style.opacity = '1';
          console.error('Ошибка при удалении задачи:', err);
        }
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      row.appendChild(checkbox);
      row.appendChild(label);
      row.appendChild(actions);
      card.appendChild(row);
    })(tasks[i]);
  }


  let addTaskBtn = document.createElement('button');
  addTaskBtn.className   = 'add-btn';
  addTaskBtn.textContent = '+ Добавить задачу';
  addTaskBtn.addEventListener('click', function() {
    document.getElementById('inputTaskName').value = '';
    openModal('bgAddTask');
    setTimeout(function() { document.getElementById('inputTaskName').focus(); }, 50);
  });
  card.appendChild(addTaskBtn);


  let divider = document.createElement('div'); divider.className = 'divider'; card.appendChild(divider);
  let eventsTitle = document.createElement('div'); eventsTitle.className = 'section-title'; eventsTitle.textContent = 'События';
  card.appendChild(eventsTitle);

  if (events.length === 0) {
    let emptyEvents = document.createElement('div');
    emptyEvents.className   = 'empty-text';
    emptyEvents.textContent = 'Нет событий';
    card.appendChild(emptyEvents);
  }


  for (var k = 0; k < events.length; k++) {
    (function(ev) {
      let row  = document.createElement('div'); row.className = 'event-row';
      let bar  = document.createElement('div'); bar.className = 'event-bar'; bar.style.background = ev.color;
      let info = document.createElement('div'); info.className = 'event-info';
      info.innerHTML = '<div class="event-name">' + ev.name + '</div>'
                     + '<div class="event-time">' + ev.start + ' — ' + ev.end + '</div>';

      let actions = document.createElement('div'); actions.className = 'row-actions';

      let editBtn = document.createElement('button'); editBtn.className = 'action-btn edit'; editBtn.textContent = '✏️';
      editBtn.addEventListener('click', function() {
        editingEvent    = ev;
        pickedColorEdit = ev.color;
        document.getElementById('inputEditEventName').value  = ev.name;
        document.getElementById('inputEditEventStart').value = ev.start;
        document.getElementById('inputEditEventEnd').value   = ev.end;


        let colorDots = document.querySelectorAll('#colorPickerEdit .color-dot');
        for (var j = 0; j < colorDots.length; j++) {
          colorDots[j].classList.toggle('selected', COLORS[j] === ev.color);
        }

        openModal('bgEditEvent');
        setTimeout(function() { document.getElementById('inputEditEventName').focus(); }, 50);
      });

      let delBtn = document.createElement('button'); delBtn.className = 'action-btn delete'; delBtn.textContent = '🗑';
      delBtn.addEventListener('click', async function() {
        if (delBtn.disabled) return;
        delBtn.disabled      = true;
        delBtn.style.opacity = '0.4';
        try {
          await apiFetch('DELETE', '/events/' + ev.id);
          invalidateCache();
          await renderCalendar();
          await renderSidebar();
          updateProgress();
        } catch (err) {
          delBtn.disabled      = false;
          delBtn.style.opacity = '1';
          console.error('Ошибка при удалении события:', err);
        }
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      row.appendChild(bar);
      row.appendChild(info);
      row.appendChild(actions);
      card.appendChild(row);
    })(events[k]);
  }


  let addEventBtn = document.createElement('button');
  addEventBtn.className   = 'add-btn';
  addEventBtn.textContent = '+ Добавить событие';
  addEventBtn.addEventListener('click', function() {
    document.getElementById('inputEventName').value  = '';
    document.getElementById('inputEventStart').value = '09:00';
    document.getElementById('inputEventEnd').value   = '10:00';
    openModal('bgAddEvent');
    setTimeout(function() { document.getElementById('inputEventName').focus(); }, 50);
  });
  card.appendChild(addEventBtn);
}

async function renderCalendar() {
  let grid  = document.getElementById('calGrid');
  let year  = currentDate.getFullYear();
  let month = currentDate.getMonth();

  grid.innerHTML = '';
  document.getElementById('monthTitle').textContent = MONTH_NAMES[month] + ' ' + year;


  await loadMonth(year, month);

  let firstDayOfWeek = new Date(year, month, 1).getDay();
  let startOffset    = (firstDayOfWeek + 6) % 7;
  let daysInMonth    = new Date(year, month + 1, 0).getDate();
  let daysInPrevMonth = new Date(year, month, 0).getDate();

  for (var i = 0; i < 42; i++) {
    let cellYear  = year;
    let cellMonth = month;
    let cellDay;
    let isOtherMonth = false;

    if (i < startOffset) {
      cellDay   = daysInPrevMonth - startOffset + i + 1;
      cellMonth = month - 1;
      isOtherMonth = true;
      if (cellMonth < 0) { cellMonth = 11; cellYear = year - 1; }

    } else if (i >= startOffset + daysInMonth) {
      cellDay   = i - startOffset - daysInMonth + 1;
      cellMonth = month + 1;
      isOtherMonth = true;
      if (cellMonth > 11) { cellMonth = 0; cellYear = year + 1; }

    } else {
      cellDay = i - startOffset + 1;
    }

    let key     = makeKey(cellYear, cellMonth, cellDay);
    let isToday = (cellDay === today.getDate() && cellMonth === today.getMonth() && cellYear === today.getFullYear());
    let isSel   = (cellDay === selD && cellMonth === selM && cellYear === selY);
    let dayData = getCachedDay(cellYear, cellMonth, cellDay);
    let taskCount = dayData.tasks.length;


    let cell = document.createElement('div');
    cell.className   = 'day';
    cell.dataset.key = key;
    if (isOtherMonth) cell.classList.add('other');
    if (isToday)      cell.classList.add('today');
    if (isSel)        cell.classList.add('selected');


    let dayNum = document.createElement('div');
    dayNum.className   = 'day-num';
    dayNum.textContent = cellDay;
    cell.appendChild(dayNum);


    let bottom  = document.createElement('div'); bottom.className = 'day-bottom';
    let dotsWrap = document.createElement('div'); dotsWrap.className = 'day-dots';

    if (taskCount > 0) {
      let dotColors = ['dot-blue', 'dot-pink', 'dot-green'];
      for (var j = 0; j < Math.min(taskCount, 3); j++) {
        let dot = document.createElement('div');
        dot.className = 'dot ' + dotColors[j];
        dotsWrap.appendChild(dot);
      }
      if (taskCount > 3) {
        let countDesktop = document.createElement('span');
        countDesktop.className   = 'dot-count count-desktop';
        countDesktop.textContent = '+' + (taskCount - 3);
        dotsWrap.appendChild(countDesktop);
      }
      if (taskCount > 1) {
        let countMobile = document.createElement('span');
        countMobile.className   = 'dot-count count-mobile';
        countMobile.textContent = '+' + (taskCount - 1);
        dotsWrap.appendChild(countMobile);
      }
    }

    let timeline = document.createElement('div'); timeline.className = 'day-timeline';
    buildTimeline(timeline, dayData.events);

    bottom.appendChild(dotsWrap);
    bottom.appendChild(timeline);
    cell.appendChild(bottom);

    (function(cell, cY, cM, cD) {
      if (hasMouse) {
        cell.addEventListener('mouseenter', function() {
          clearTimeout(popupTimeout);
          showPopup(cell, cY, cM, cD);
        });
        cell.addEventListener('mouseleave', function() {
          popupTimeout = setTimeout(hidePopup, 180);
        });
      }
      cell.addEventListener('click', function() {
        selectDay(cY, cM, cD);
      });
    })(cell, cellYear, cellMonth, cellDay);

    grid.appendChild(cell);
  }
}



document.getElementById('prevBtn').addEventListener('click', async function() {
  currentDate.setMonth(currentDate.getMonth() - 1);
  await renderCalendar();
  updateProgress();
});

document.getElementById('nextBtn').addEventListener('click', async function() {
  currentDate.setMonth(currentDate.getMonth() + 1);
  await renderCalendar();
  updateProgress();
});

document.getElementById('todayBtn').addEventListener('click', async function() {
  currentDate = new Date();
  await selectDay(today.getFullYear(), today.getMonth(), today.getDate());
  await renderCalendar();
});



async function init() {
  await renderCalendar();
  await renderSidebar();
  updateProgress();
}

init();


});
