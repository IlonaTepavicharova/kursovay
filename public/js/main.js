// Ждём пока страница полностью загрузится
document.addEventListener('DOMContentLoaded', function() {


// ─────────────────────────────────────────────
//  Переменные
// ─────────────────────────────────────────────

// Названия месяцев для заголовка календаря
const MONTH_NAMES = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

// Названия месяцев в родительном падеже (для подписей вида "5 марта")
const MONTH_GEN = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];

// Доступные цвета для событий
const COLORS = ['#6c7cff','#ff6b9d','#43e8a0','#ffb347','#f87171','#34d399','#a78bfa','#38bdf8'];

// Начало и продолжительность временной шкалы в ячейке (6:00 — 24:00, итого 18 часов)
const TL_START = 6 * 60;
const TL_SPAN  = 18 * 60;

// Текущая дата и выбранный день
const today       = new Date();
let currentDate = new Date();
let selY = today.getFullYear();
let selM = today.getMonth();
let selD = today.getDate();

// Выбранный цвет при добавлении и редактировании событий
let pickedColorAdd  = COLORS[0];
let pickedColorEdit = COLORS[0];

// Задача/событие которое сейчас редактируется
let editingTask  = null;
let editingEvent = null;

// Кэш — хранит загруженные данные по месяцам чтобы не делать лишние запросы к серверу
const calendarCache = {};


// ─────────────────────────────────────────────
//  Вспомогательные функции
// ─────────────────────────────────────────────

// Формирует строку-ключ для даты, например 2026-03-05
function makeKey(year, month, day) {
  return year + '-' + pad(month + 1) + '-' + pad(day);
}

// Добавляет ноль перед однозначным числом: 5 → "05", 12 → "12"
function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}

// Переводит строку времени "09:30" в минуты: 9*60 + 30 = 570
function toMin(timeStr) {
  let parts = timeStr.split(':');
  return parseInt(parts[0]) * 60 + parseInt(parts[1]);
}

// Читает CSRF-токен из мета-тега страницы (нужен для POST/PATCH/DELETE запросов в Laravel)
function getCsrf() {
  let meta = document.querySelector('meta[name="csrf-token"]');
  return meta ? meta.getAttribute('content') : '';
}


// ─────────────────────────────────────────────
//  Запросы к серверу
// ─────────────────────────────────────────────

// Универсальная функция для отправки запросов к API.
// method — тип запроса (GET, POST, PATCH, DELETE)
// url    — адрес, например /tasks или /events/5
// body   — данные которые отправляем (для POST/PATCH)
async function apiFetch(method, url, body) {
  let options = {
    method: method,
    credentials: 'same-origin', // отправляем куки сессии вместе с запросом
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': getCsrf(),
      'Accept': 'application/json',
    },
  };

  // Если есть тело запроса — сериализуем его в JSON строку
  if (body) {
    options.body = JSON.stringify(body);
  }

  let response = await fetch('/api' + url, options);

  // Если сервер ответил ошибкой — читаем сообщение и бросаем исключение
  if (!response.ok) {
    let errorData = await response.json().catch(function() { return {}; });
    throw new Error(errorData.message || 'Ошибка запроса ' + response.status);
  }

  // 204 No Content — сервер ответил успешно, но без тела (например при удалении)
  if (response.status === 204) return null;

  return response.json();
}


// ─────────────────────────────────────────────
//  Кэш данных
// ─────────────────────────────────────────────

// Загружает все задачи и события за месяц с сервера и сохраняет в кэш.
// Если данные уже были загружены — просто возвращает их из кэша.
async function loadMonth(year, month) {
  let monthStr = year + '-' + pad(month + 1); // например "2026-03"
  
  if (calendarCache[monthStr]) {
    return calendarCache[monthStr]; // уже есть в кэше — не идём на сервер
  }

  try {
    // Запрашиваем задачи и события одновременно
    let tasks  = await apiFetch('GET', '/tasks?month='  + monthStr);
    let events = await apiFetch('GET', '/events?month=' + monthStr);

    // Раскладываем задачи и события по дням в одном объекте
    // Ключ — строка даты "2026-03-05", значение — { tasks: [], events: [] }
    let data = {};

    for (var i = 0; i < tasks.length; i++) {
      let dayKey = tasks[i].date.slice(0, 10); // берём только "YYYY-MM-DD" без времени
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

// Возвращает задачи и события для конкретного дня из кэша
function getCachedDay(year, month, day) {
  let monthKey = year + '-' + pad(month + 1);
  let dayKey   = makeKey(year, month, day);
  let monthData = calendarCache[monthKey];

  if (monthData && monthData[dayKey]) {
    return monthData[dayKey];
  }

  return { tasks: [], events: [] };
}

// Удаляет кэш текущего месяца — вызывается после добавления/изменения/удаления данных
function invalidateCache() {
  let monthKey = currentDate.getFullYear() + '-' + pad(currentDate.getMonth() + 1);
  delete calendarCache[monthKey];
}


// ─────────────────────────────────────────────
//  Блокировка кнопки во время запроса
// ─────────────────────────────────────────────

// Пока идёт запрос — блокируем кнопку чтобы нельзя было нажать дважды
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


// ─────────────────────────────────────────────
//  Ошибка внутри модалки
// ─────────────────────────────────────────────

// Показывает красное сообщение об ошибке внутри указанной модалки
function showModalError(modalId, message) {
  let modal = document.getElementById(modalId);

  // Удаляем предыдущую ошибку если была
  let existing = modal.querySelector('.modal-error');
  if (existing) existing.remove();

  // Создаём блок с ошибкой
  let errBlock = document.createElement('div');
  errBlock.className = 'modal-error';
  errBlock.textContent = message;
  errBlock.style.cssText = 'background:rgba(248,113,113,0.12);border:1px solid rgba(248,113,113,0.4);color:#f87171;border-radius:10px;padding:10px 14px;font-size:13px;margin-top:4px';

  // Вставляем перед кнопками
  let btns = modal.querySelector('.modal-btns');
  modal.querySelector('.modal').insertBefore(errBlock, btns);

  // Убираем через 4 секунды
  setTimeout(function() {
    if (errBlock.parentNode) errBlock.remove();
  }, 4000);
}


// ─────────────────────────────────────────────
//  Проверка пересечения событий
// ─────────────────────────────────────────────

// Проверяет, пересекается ли новое событие по времени с уже существующими в этот день.
// excludeId нужен при редактировании — чтобы не сравнивать событие с самим собой.
function hasOverlap(start, end, excludeId) {
  let dayData  = getCachedDay(selY, selM, selD);
  let newStart = toMin(start.slice(0, 5));
  let newEnd   = toMin(end.slice(0, 5));

  for (var i = 0; i < dayData.events.length; i++) {
    let ev = dayData.events[i];

    // Пропускаем само редактируемое событие
    if (excludeId && ev.id === excludeId) continue;

    let evStart = toMin(ev.start.slice(0, 5));
    let evEnd   = toMin(ev.end.slice(0, 5));

    // Пересечение: новое начинается раньше чем заканчивается существующее
    // И новое заканчивается позже чем начинается существующее
    if (newStart < evEnd && newEnd > evStart) {
      return true;
    }
  }

  return false;
}


// ─────────────────────────────────────────────
//  Прогресс задач
// ─────────────────────────────────────────────

// Считает сколько задач выполнено в текущем месяце и обновляет полоску прогресса
function updateProgress() {
  let monthKey  = currentDate.getFullYear() + '-' + pad(currentDate.getMonth() + 1);
  let monthData = calendarCache[monthKey];

  let total = 0;
  let done  = 0;

  // Проходим по всем дням месяца и считаем задачи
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

  // Процент выполненных задач (0 если задач нет)
  let pct = total > 0 ? Math.round((done / total) * 100) : 0;

  let numEl  = document.getElementById('progressNum');
  let fillEl = document.getElementById('progressFill');

  // Плавно анимируем цифру от текущего значения к новому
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

  // Полоска двигается плавно через CSS transition
  if (fillEl) fillEl.style.width = pct + '%';
}


// ─────────────────────────────────────────────
//  Тема (светлая / тёмная)
// ─────────────────────────────────────────────

const themeBtn = document.getElementById('themeBtn');

function setTheme(isLight) {
  document.body.classList.toggle('light', isLight);
  themeBtn.textContent = isLight ? '☀️' : '🌙';
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
}

// При загрузке — применяем сохранённую тему
setTheme(localStorage.getItem('theme') === 'light');

themeBtn.addEventListener('click', function() {
  let isCurrentlyLight = document.body.classList.contains('light');
  setTheme(!isCurrentlyLight);
});


// ─────────────────────────────────────────────
//  Дропдаун профиля
// ─────────────────────────────────────────────

const dropdown   = document.getElementById('dropdown');
const profileBtn = document.getElementById('profileBtn');

// Открываем/закрываем дропдаун по клику на аватарку
profileBtn.addEventListener('click', function(e) {
  e.stopPropagation(); // чтобы клик не дошёл до document и не закрыл сразу
  dropdown.classList.toggle('open');
});

// Клик в любом месте страницы — закрываем дропдаун
document.addEventListener('click', function(e) {
  if (!dropdown.contains(e.target)) {
    dropdown.classList.remove('open');
  }
});

// Кнопка выхода — отправляет форму на /logout
document.getElementById('logoutBtn').addEventListener('click', function() {
  document.getElementById('logoutForm').submit();
});


// ─────────────────────────────────────────────
//  Модалки
// ─────────────────────────────────────────────

function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// Клик на фон модалки — закрываем её
const modalBackgrounds = document.querySelectorAll('.modal-bg');
for (var i = 0; i < modalBackgrounds.length; i++) {
  modalBackgrounds[i].addEventListener('click', function(e) {
    if (e.target === e.currentTarget) {
      e.target.classList.remove('open');
    }
  });
}

// Нажатие Escape — закрываем все открытые модалки и дропдаун
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    let openModals = document.querySelectorAll('.modal-bg.open');
    for (var i = 0; i < openModals.length; i++) {
      openModals[i].classList.remove('open');
    }
    dropdown.classList.remove('open');
  }
});


// ─────────────────────────────────────────────
//  Цветовые пикеры
// ─────────────────────────────────────────────

// Создаёт цветовой пикер в указанном контейнере.
// getColor — функция которая возвращает текущий цвет
// setColor — функция которая устанавливает новый цвет
function buildPicker(containerId, getColor, setColor) {
  let container = document.getElementById(containerId);

  for (var i = 0; i < COLORS.length; i++) {
    // Используем замыкание чтобы каждая точка запомнила свой цвет
    (function(color) {
      let dot = document.createElement('div');
      dot.className = 'color-dot' + (color === getColor() ? ' selected' : '');
      dot.style.background = color;

      dot.addEventListener('click', function() {
        setColor(color);
        // Снимаем выделение со всех точек и ставим на выбранную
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


// ─────────────────────────────────────────────
//  Задачи — добавление
// ─────────────────────────────────────────────

document.getElementById('cancelAddTask').addEventListener('click', function() {
  closeModal('bgAddTask');
});

document.getElementById('saveAddTask').addEventListener('click', async function() {
  let name = document.getElementById('inputTaskName').value.trim();

  // Если поле пустое — фокусируемся на нём и выходим
  if (!name) {
    document.getElementById('inputTaskName').focus();
    return;
  }

  let btn = document.getElementById('saveAddTask');
  if (btn.disabled) return; // защита от двойного клика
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
    setLoading(btn, false); // разблокируем кнопку в любом случае
  }
});


// ─────────────────────────────────────────────
//  Задачи — редактирование
// ─────────────────────────────────────────────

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


// ─────────────────────────────────────────────
//  События — добавление
// ─────────────────────────────────────────────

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

  // Время окончания должно быть позже времени начала
  if (start >= end) {
    document.getElementById('inputEventEnd').focus();
    return;
  }

  // Проверяем что новое событие не пересекается с уже существующими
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


// ─────────────────────────────────────────────
//  События — редактирование
// ─────────────────────────────────────────────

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

  // При редактировании передаём id события чтобы не сравнивать его с самим собой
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


// ─────────────────────────────────────────────
//  Профиль
// ─────────────────────────────────────────────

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
    // Формируем тело запроса — email добавляем только если поле есть на странице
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

    // Если сервер вернул ошибку — показываем её в модалке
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

    // Обновляем имя и аватарку везде на странице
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


// ─────────────────────────────────────────────
//  Попап при наведении на ячейку календаря
// ─────────────────────────────────────────────

const popup = document.getElementById('popup');
const popupTimeout = null;

// Проверяем что устройство с мышкой (а не сенсорный экран)
const hasMouse = window.matchMedia('(pointer: fine)').matches;

// Строит HTML содержимого попапа и показывает его рядом с ячейкой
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

  // Позиционируем попап справа от ячейки, при необходимости — слева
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


// ─────────────────────────────────────────────
//  Выбор дня
// ─────────────────────────────────────────────

async function selectDay(year, month, day) {
  selY = year;
  selM = month;
  selD = day;

  let key = makeKey(year, month, day);

  // Снимаем выделение со всех ячеек и ставим на выбранную
  let allCells = document.querySelectorAll('.day');
  for (var i = 0; i < allCells.length; i++) {
    allCells[i].classList.toggle('selected', allCells[i].dataset.key === key);
  }

  await renderSidebar();
}


// ─────────────────────────────────────────────
//  Временная шкала в ячейке календаря
// ─────────────────────────────────────────────

// Рисует цветные полоски событий внутри ячейки пропорционально их времени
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


// ─────────────────────────────────────────────
//  Сайдбар — список задач и событий выбранного дня
// ─────────────────────────────────────────────

async function renderSidebar() {
  let data   = getCachedDay(selY, selM, selD);
  let tasks  = data.tasks;
  let events = data.events;

  let isToday = (selD === today.getDate() && selM === today.getMonth() && selY === today.getFullYear());

  let card = document.getElementById('dayCard');
  card.innerHTML = '';

  // Заголовок с датой
  let header = document.createElement('div');
  header.className = 'day-card-top';
  header.innerHTML = '<span class="day-card-date">'
    + selD + ' ' + MONTH_GEN[selM] + (isToday ? ' · Сегодня' : '')
    + '</span>'
    + '<span class="day-card-year">' + selY + '</span>';
  card.appendChild(header);

  // ── Блок задач ──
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

  // Рендерим каждую задачу
  for (var i = 0; i < tasks.length; i++) {
    // Замыкание нужно чтобы каждая задача в цикле помнила свои данные
    (function(task) {
      let row      = document.createElement('div');   row.className = 'task-row';
      let checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = task.done;
      let label    = document.createElement('span');
      label.className   = 'task-text' + (task.done ? ' done' : '');
      label.textContent = task.text;

      // Чекбокс — отмечаем задачу выполненной
      checkbox.addEventListener('change', async function() {
        label.classList.toggle('done', checkbox.checked);
        try {
          await apiFetch('PATCH', '/tasks/' + task.id, { done: checkbox.checked });
          task.done = checkbox.checked;
          updateProgress();
        } catch (err) {
          // Если запрос не прошёл — откатываем чекбокс обратно
          checkbox.checked = task.done;
          label.classList.toggle('done', task.done);
          console.error('Ошибка при обновлении задачи:', err);
        }
      });

      let actions = document.createElement('div'); actions.className = 'row-actions';

      // Кнопка редактирования
      let editBtn = document.createElement('button'); editBtn.className = 'action-btn edit'; editBtn.textContent = '✏️';
      editBtn.addEventListener('click', function() {
        editingTask = task;
        document.getElementById('inputEditTaskName').value = task.text;
        openModal('bgEditTask');
        setTimeout(function() { document.getElementById('inputEditTaskName').focus(); }, 50);
      });

      // Кнопка удаления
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

  // Кнопка добавления задачи
  let addTaskBtn = document.createElement('button');
  addTaskBtn.className   = 'add-btn';
  addTaskBtn.textContent = '+ Добавить задачу';
  addTaskBtn.addEventListener('click', function() {
    document.getElementById('inputTaskName').value = '';
    openModal('bgAddTask');
    setTimeout(function() { document.getElementById('inputTaskName').focus(); }, 50);
  });
  card.appendChild(addTaskBtn);

  // ── Блок событий ──
  let divider = document.createElement('div'); divider.className = 'divider'; card.appendChild(divider);
  let eventsTitle = document.createElement('div'); eventsTitle.className = 'section-title'; eventsTitle.textContent = 'События';
  card.appendChild(eventsTitle);

  if (events.length === 0) {
    let emptyEvents = document.createElement('div');
    emptyEvents.className   = 'empty-text';
    emptyEvents.textContent = 'Нет событий';
    card.appendChild(emptyEvents);
  }

  // Рендерим каждое событие
  for (var k = 0; k < events.length; k++) {
    (function(ev) {
      let row  = document.createElement('div'); row.className = 'event-row';
      let bar  = document.createElement('div'); bar.className = 'event-bar'; bar.style.background = ev.color;
      let info = document.createElement('div'); info.className = 'event-info';
      info.innerHTML = '<div class="event-name">' + ev.name + '</div>'
                     + '<div class="event-time">' + ev.start + ' — ' + ev.end + '</div>';

      let actions = document.createElement('div'); actions.className = 'row-actions';

      // Кнопка редактирования события
      let editBtn = document.createElement('button'); editBtn.className = 'action-btn edit'; editBtn.textContent = '✏️';
      editBtn.addEventListener('click', function() {
        editingEvent    = ev;
        pickedColorEdit = ev.color;
        document.getElementById('inputEditEventName').value  = ev.name;
        document.getElementById('inputEditEventStart').value = ev.start;
        document.getElementById('inputEditEventEnd').value   = ev.end;

        // Обновляем выделение в цветовом пикере
        let colorDots = document.querySelectorAll('#colorPickerEdit .color-dot');
        for (var j = 0; j < colorDots.length; j++) {
          colorDots[j].classList.toggle('selected', COLORS[j] === ev.color);
        }

        openModal('bgEditEvent');
        setTimeout(function() { document.getElementById('inputEditEventName').focus(); }, 50);
      });

      // Кнопка удаления события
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

  // Кнопка добавления события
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


// ─────────────────────────────────────────────
//  Календарь
// ─────────────────────────────────────────────

async function renderCalendar() {
  let grid  = document.getElementById('calGrid');
  let year  = currentDate.getFullYear();
  let month = currentDate.getMonth();

  grid.innerHTML = '';
  document.getElementById('monthTitle').textContent = MONTH_NAMES[month] + ' ' + year;

  // Загружаем данные за месяц (из кэша или с сервера)
  await loadMonth(year, month);

  // Определяем с какого дня недели начинается месяц
  let firstDayOfWeek = new Date(year, month, 1).getDay();
  let startOffset    = (firstDayOfWeek + 6) % 7; // сдвиг чтобы неделя начиналась с понедельника
  let daysInMonth    = new Date(year, month + 1, 0).getDate();
  let daysInPrevMonth = new Date(year, month, 0).getDate();

  // Рендерим 42 ячейки (6 строк × 7 дней)
  for (var i = 0; i < 42; i++) {
    let cellYear  = year;
    let cellMonth = month;
    let cellDay;
    let isOtherMonth = false;

    if (i < startOffset) {
      // Дни предыдущего месяца
      cellDay   = daysInPrevMonth - startOffset + i + 1;
      cellMonth = month - 1;
      isOtherMonth = true;
      if (cellMonth < 0) { cellMonth = 11; cellYear = year - 1; }

    } else if (i >= startOffset + daysInMonth) {
      // Дни следующего месяца
      cellDay   = i - startOffset - daysInMonth + 1;
      cellMonth = month + 1;
      isOtherMonth = true;
      if (cellMonth > 11) { cellMonth = 0; cellYear = year + 1; }

    } else {
      // Дни текущего месяца
      cellDay = i - startOffset + 1;
    }

    let key     = makeKey(cellYear, cellMonth, cellDay);
    let isToday = (cellDay === today.getDate() && cellMonth === today.getMonth() && cellYear === today.getFullYear());
    let isSel   = (cellDay === selD && cellMonth === selM && cellYear === selY);
    let dayData = getCachedDay(cellYear, cellMonth, cellDay);
    let taskCount = dayData.tasks.length;

    // Создаём ячейку дня
    let cell = document.createElement('div');
    cell.className   = 'day';
    cell.dataset.key = key;
    if (isOtherMonth) cell.classList.add('other');
    if (isToday)      cell.classList.add('today');
    if (isSel)        cell.classList.add('selected');

    // Номер дня
    let dayNum = document.createElement('div');
    dayNum.className   = 'day-num';
    dayNum.textContent = cellDay;
    cell.appendChild(dayNum);

    // Нижняя часть ячейки — точки задач и временная шкала событий
    let bottom  = document.createElement('div'); bottom.className = 'day-bottom';
    let dotsWrap = document.createElement('div'); dotsWrap.className = 'day-dots';

    if (taskCount > 0) {
      let dotColors = ['dot-blue', 'dot-pink', 'dot-green'];
      for (var j = 0; j < Math.min(taskCount, 3); j++) {
        let dot = document.createElement('div');
        dot.className = 'dot ' + dotColors[j];
        dotsWrap.appendChild(dot);
      }
      // Счётчик лишних задач на большом экране
      if (taskCount > 3) {
        let countDesktop = document.createElement('span');
        countDesktop.className   = 'dot-count count-desktop';
        countDesktop.textContent = '+' + (taskCount - 3);
        dotsWrap.appendChild(countDesktop);
      }
      // Счётчик на мобильном
      if (taskCount > 1) {
        let countMobile = document.createElement('span');
        countMobile.className   = 'dot-count count-mobile';
        countMobile.textContent = '+' + (taskCount - 1);
        dotsWrap.appendChild(countMobile);
      }
    }

    // Временная шкала событий
    let timeline = document.createElement('div'); timeline.className = 'day-timeline';
    buildTimeline(timeline, dayData.events);

    bottom.appendChild(dotsWrap);
    bottom.appendChild(timeline);
    cell.appendChild(bottom);

    // Навешиваем обработчики в замыкании чтобы сохранить правильные координаты ячейки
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


// ─────────────────────────────────────────────
//  Навигация по месяцам
// ─────────────────────────────────────────────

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


// ─────────────────────────────────────────────
//  Инициализация — запускается при загрузке страницы
// ─────────────────────────────────────────────

async function init() {
  await renderCalendar();
  await renderSidebar();
  updateProgress();
}

init();


}); // конец DOMContentLoaded
