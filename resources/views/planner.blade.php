<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Планировщик</title>
    <link rel="stylesheet" href="{{asset('css/style.css')}}">
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
</head>
<body>

<div class="header">
    <div class="header-dot"></div>
    Добро пожаловать, <strong id="headerName">{{ auth()->user()->name }}</strong>
    <button class="theme-btn" id="themeBtn">🌙</button>
    <div class="profile-wrap">
        <div class="profile-btn" id="profileBtn">{{ strtoupper(mb_substr(auth()->user()->name, 0, 1)) }}</div>
        <div class="dropdown" id="dropdown">
            <div class="dropdown-top">
                <div class="dropdown-avatar" id="dropAvatar">{{ strtoupper(mb_substr(auth()->user()->name, 0, 1)) }}</div>
                <div>
                    <div class="dropdown-name"  id="dropName">{{ auth()->user()->name }}</div>
                </div>
            </div>
            <div class="dropdown-group">
                <button class="dropdown-item" id="btnOpenProfile"><div class="item-icon">👤</div> Мой профиль</button>
            </div>
            <div class="dropdown-group">
                <form id="logoutForm" action="/logout" method="POST" style="display:none">
                    @csrf
                </form>
                <button class="dropdown-item red" id="logoutBtn"><div class="item-icon">🚪</div> Выйти</button>
            </div>
        </div>
    </div>
</div>

<div class="container">
    <div class="calendar-section">
        <div class="cal-top">
            <div class="cal-nav">
                <button class="nav-btn" id="prevBtn">←</button>
                <button class="nav-btn" id="nextBtn">→</button>
            </div>
            <span class="month-title" id="monthTitle"></span>
            <button class="today-btn" id="todayBtn">Сегодня</button>
        </div>
        <div class="weekdays">
            <div>Пн</div><div>Вт</div><div>Ср</div>
            <div>Чт</div><div>Пт</div><div>Сб</div><div>Вс</div>
        </div>
        <div class="cal-grid" id="calGrid"></div>
    </div>

    <div class="sidebar">
        <div class="sidebar-inner">
            <div class="card">
                <div class="progress-top">
                    <span class="progress-label">Выполнено задач<br>в этом месяце</span>
                    <span class="progress-num" id="progressNum">0%</span>
                </div>
                <div class="progress-bar"><div class="progress-fill" id="progressFill"></div></div>
            </div>
            <div class="card" id="dayCard"></div>
        </div>
    </div>
</div>

<div class="popup" id="popup"></div>

<div class="modal-bg" id="bgAddTask">
    <div class="modal">
        <div class="modal-title">Новая задача</div>
        <div class="field"><label>Название</label><input type="text" id="inputTaskName" placeholder="Введите задачу..."></div>
        <div class="modal-btns">
            <button class="btn-cancel" id="cancelAddTask">Отмена</button>
            <button class="btn-save"   id="saveAddTask">Добавить</button>
        </div>
    </div>
</div>

<div class="modal-bg" id="bgEditTask">
    <div class="modal">
        <div class="modal-title">Изменить задачу</div>
        <div class="field"><label>Название</label><input type="text" id="inputEditTaskName"></div>
        <div class="modal-btns">
            <button class="btn-cancel" id="cancelEditTask">Отмена</button>
            <button class="btn-save"   id="saveEditTask">Сохранить</button>
        </div>
    </div>
</div>

<div class="modal-bg" id="bgAddEvent">
    <div class="modal">
        <div class="modal-title">Новое событие</div>
        <div class="field"><label>Название</label><input type="text" id="inputEventName" placeholder="Название события..."></div>
        <div class="two-col">
            <div class="field"><label>Начало</label><input type="time" id="inputEventStart" value="09:00"></div>
            <div class="field"><label>Конец</label><input type="time" id="inputEventEnd" value="10:00"></div>
        </div>
        <div class="field"><label>Цвет</label><div class="color-row" id="colorPickerAdd"></div></div>
        <div class="modal-btns">
            <button class="btn-cancel" id="cancelAddEvent">Отмена</button>
            <button class="btn-save"   id="saveAddEvent">Добавить</button>
        </div>
    </div>
</div>

<div class="modal-bg" id="bgEditEvent">
    <div class="modal">
        <div class="modal-title">Изменить событие</div>
        <div class="field"><label>Название</label><input type="text" id="inputEditEventName"></div>
        <div class="two-col">
            <div class="field"><label>Начало</label><input type="time" id="inputEditEventStart"></div>
            <div class="field"><label>Конец</label><input type="time" id="inputEditEventEnd"></div>
        </div>
        <div class="field"><label>Цвет</label><div class="color-row" id="colorPickerEdit"></div></div>
        <div class="modal-btns">
            <button class="btn-cancel" id="cancelEditEvent">Отмена</button>
            <button class="btn-save"   id="saveEditEvent">Сохранить</button>
        </div>
    </div>
</div>

<div class="modal-bg" id="bgProfile">
    <div class="modal wide">
        <div class="modal-head">
            <div class="modal-title">Мой профиль</div>
            <button class="close-btn" id="closeProfile">✕</button>
        </div>
        <div class="profile-center">
            <div class="profile-avatar-big" id="profileAvatarBig">{{ strtoupper(mb_substr(auth()->user()->name, 0, 1)) }}</div>
            <div>
                <div class="profile-full-name" id="profileFullName">{{ auth()->user()->name }}</div>
            </div>
        </div>

        <div class="two-col">
            <div class="field"><label>Имя</label><input type="text" id="pInputName" value="{{ auth()->user()->name }}"></div>
        </div>
        <div class="field"><label>Email</label><input type="email" id="pInputEmail" value="{{ auth()->user()->email }}"></div>

        <div class="modal-btns">
            <button class="btn-cancel" id="cancelProfile">Отмена</button>
            <button class="btn-save"   id="saveProfile">Сохранить</button>
        </div>
    </div>
</div>

<script src="{{ asset('js/main.js') }}"></script>
</body>
</html>
