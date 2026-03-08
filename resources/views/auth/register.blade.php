<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Регистрация — Планировщик</title>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      --bg:       #0f1117;
      --surface:  #1a1d27;
      --surface2: #222535;
      --surface3: #2a2e42;
      --accent:   #6c7cff;
      --text:     #e8eaf6;
      --text2:    #9095b8;
      --text3:    #5a5f80;
      --border:   rgba(108,124,255,0.15);
      --shadow:   0 8px 32px rgba(0,0,0,0.4);
      --red:      #f87171;
    }

    html, body {
      height: 100%;
      font-family: 'Outfit', sans-serif;
      background: var(--bg);
      color: var(--text);
    }

    body {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      position: relative;
      overflow: hidden;
    }

    .bg-orb {
      position: fixed;
      border-radius: 50%;
      filter: blur(80px);
      pointer-events: none;
      z-index: 0;
    }
    .bg-orb-1 {
      width: 400px; height: 400px;
      background: rgba(108,124,255,0.12);
      top: -100px; right: -100px;
    }
    .bg-orb-2 {
      width: 300px; height: 300px;
      background: rgba(67,232,160,0.08);
      bottom: -80px; left: -80px;
    }
    .bg-orb-3 {
      width: 200px; height: 200px;
      background: rgba(255,107,157,0.06);
      top: 40%; left: 10%;
    }

    body::before {
      content: '';
      position: fixed;
      inset: 0;
      background-image:
        linear-gradient(rgba(108,124,255,0.03) 1px, transparent 1px),
        linear-gradient(90deg, rgba(108,124,255,0.03) 1px, transparent 1px);
      background-size: 40px 40px;
      z-index: 0;
    }

    .card {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 420px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 24px;
      padding: 40px;
      box-shadow: var(--shadow), 0 0 0 1px rgba(108,124,255,0.05);
      animation: slideUp 0.4s cubic-bezier(0.34,1.56,0.64,1);
    }

    @keyframes slideUp {
      from { opacity: 0; transform: translateY(24px) scale(0.97); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    .logo {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 32px;
    }
    .logo-dot {
      width: 10px; height: 10px;
      border-radius: 50%;
      background: var(--accent);
      box-shadow: 0 0 12px var(--accent);
    }
    .logo-text {
      font-size: 15px;
      font-weight: 600;
      color: var(--text2);
      letter-spacing: 0.02em;
    }

    .title {
      font-size: 26px;
      font-weight: 700;
      color: var(--text);
      margin-bottom: 6px;
    }
    .subtitle {
      font-size: 13px;
      color: var(--text3);
      margin-bottom: 28px;
    }

    .errors {
      background: rgba(248,113,113,0.1);
      border: 1px solid rgba(248,113,113,0.3);
      border-radius: 10px;
      padding: 10px 14px;
      margin-bottom: 18px;
    }
    .errors p {
      font-size: 12px;
      color: var(--red);
      line-height: 1.6;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 14px;
    }
    .field label {
      font-size: 11px;
      font-weight: 700;
      color: var(--text3);
      text-transform: uppercase;
      letter-spacing: 0.07em;
    }
    .field input {
      background: var(--surface2);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 11px 14px;
      color: var(--text);
      font-family: 'Outfit', sans-serif;
      font-size: 14px;
      outline: none;
      width: 100%;
      transition: border-color 0.18s, box-shadow 0.18s;
    }
    .field input:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(108,124,255,0.15);
    }
    .field input::placeholder { color: var(--text3); }

    .btn-submit {
      width: 100%;
      padding: 12px;
      background: var(--accent);
      color: #fff;
      border: none;
      border-radius: 10px;
      font-family: 'Outfit', sans-serif;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 18px rgba(108,124,255,0.4);
      transition: opacity 0.18s, transform 0.18s;
      margin-top: 6px;
      margin-bottom: 20px;
    }
    .btn-submit:hover { opacity: 0.88; transform: translateY(-1px); }
    .btn-submit:active { transform: translateY(0); }

    .divider {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 20px;
    }
    .divider-line {
      flex: 1;
      height: 1px;
      background: var(--border);
    }
    .divider-text {
      font-size: 11px;
      color: var(--text3);
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .link-row {
      text-align: center;
      font-size: 13px;
      color: var(--text3);
    }
    .link-row a {
      color: var(--accent);
      text-decoration: none;
      font-weight: 600;
      transition: opacity 0.15s;
    }
    .link-row a:hover { opacity: 0.8; }
  </style>
</head>
<body>

  <div class="bg-orb bg-orb-1"></div>
  <div class="bg-orb bg-orb-2"></div>
  <div class="bg-orb bg-orb-3"></div>

  <div class="card">

    <div class="logo">
      <div class="logo-dot"></div>
      <span class="logo-text">Планировщик</span>
    </div>

    <div class="title">Создать аккаунт</div>
    <div class="subtitle">Зарегистрируйтесь чтобы начать</div>

    @if ($errors->any())
      <div class="errors">
        @foreach ($errors->all() as $error)
          <p>{{ $error }}</p>
        @endforeach
      </div>
    @endif

    <form method="POST" action="{{ route('register') }}">
      @csrf

      <div class="field">
        <label>Имя</label>
        <input type="text" name="name" value="{{ old('name') }}" placeholder="Ваше имя" required autofocus>
      </div>

      <div class="field">
        <label>Email</label>
        <input type="email" name="email" value="{{ old('email') }}" placeholder="you@example.com" required>
      </div>

      <div class="field">
        <label>Пароль</label>
        <input type="password" name="password" placeholder="Минимум 8 символов" required>
      </div>

      <div class="field">
        <label>Подтверждение пароля</label>
        <input type="password" name="password_confirmation" placeholder="Повторите пароль" required>
      </div>

      <button type="submit" class="btn-submit">Зарегистрироваться</button>
    </form>

    <div class="divider">
      <div class="divider-line"></div>
      <span class="divider-text">или</span>
      <div class="divider-line"></div>
    </div>

    <div class="link-row">
      Уже есть аккаунт? <a href="{{ route('login') }}">Войти</a>
    </div>

  </div>

</body>
</html>
