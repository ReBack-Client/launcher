'use strict';
const Lang=(()=>{
  let language='ru';
  const lines=String.raw`
Онлайн|Online
Нет связи|Offline
Проверяем связь…|Connecting…
Повторить подключение|Reconnect
Настройки лаунчера|Launcher settings
Настройки|Settings
Скин|Skin
Сворачивать в трей|Minimize to tray
При закрытии окна лаунчера|When closing the launcher window
Уведомления Windows|Windows notifications
О подарках и обновлениях в фоне|Gifts and updates in the background
После каждой игры|After each game
Адвент-календарь|Advent calendar
Сегодня получено|Claimed today
Подарок дня|Daily gift
Отправлять диагностику|Share diagnostics
Выключить диагностику|Disable diagnostics
Включить диагностику|Enable diagnostics
Если включить, после игры отправим версии, длительность, результат запуска, FPS, время кадра и пинг. В сводке за 30 дней нет ника и адреса сервера.|If enabled, Reback receives versions, session length, exit status, FPS, frame time and ping after play. The 30-day summary excludes your name and server address.
Если игра не запускается, сохрани логи и передай их поддержке.|If the game won't start, save the logs and share them with support.
Логи для поддержки|Support logs
Запуск…|Starting…
Обновление лаунчера|Updating launcher
Обновление игры|Updating game
Доступно обновление|Update available
Обновить сейчас|Update now
Обновить|Update
Позже|Later
Лаунчер|Launcher
Игра|Game
МБ|MB
После установки лаунчер откроется сам.|The launcher will reopen automatically.
Лаунчер останется открытым.|The launcher will stay open.
Проверяем версию…|Checking version…
Подключаемся к резервному серверу…|Connecting to the backup server…
Проверяем файлы…|Verifying files…
Устанавливаем обновление…|Installing update…
Перезапускаем лаунчер…|Restarting launcher…
Не удалось обновить|Update failed
Текущая версия доступна. Попробуй ещё раз.|You can keep using this version. Try again.
Повторить|Try again
Игра обновлена|Game updated
Можно играть на новой версии.|The new version is ready to play.
Не удалось обновить файлы|Unable to update files
Запусти игру через лаунчер Reback. Если он уже открыт, проверь файлы.|Start the game from Reback. If the launcher is open, check the game files.
Обрати внимание|Heads up
Нет связи с Reback|Cannot reach Reback
Windows не распознала лаунчер. Перезапусти Reback.|Windows could not identify the launcher. Restart Reback.
Игра не получила данные запуска. Проверь файлы.|Game launch data was missing or invalid. Check the game files.
Игра не дождалась ответа лаунчера. Нажми «Играть» ещё раз.|The launcher took too long to respond. Click Play again.
Резерв тоже недоступен. Проверь подключение и снова нажми «Играть».|The backup connection also failed. Check your connection and click Play again.
Сервер отклонил разовый вход. Нажми «Играть» ещё раз.|The server rejected the launch ticket. Click Play again.
Не удалось прочитать ответ Reback. Попробуй позже.|Could not read the response from Reback. Try again later.
Сервис входа временно недоступен. Попробуй позже.|Sign-in is temporarily unavailable. Try again later.
Вход через Microsoft пока недоступен|Microsoft sign-in is unavailable
Не удалось войти через Microsoft|Microsoft sign-in failed
У аккаунта Microsoft нет игрового профиля|No game profile found for this Microsoft account
Неверный ник или пароль|Incorrect username or password
Этот ник уже занят|Username already taken
Проверь ник и длину пароля|Check username and password length
Много попыток. Попробуй позже.|Too many attempts. Try again later.
Сервер занят. Попробуй ещё раз.|Server busy. Try again.
Нет связи с сервером Reback|Cannot reach the Reback server
Не удалось сохранить вход на этом ПК|Could not save your session
Сессия истекла. Войди снова.|Session expired. Sign in again.
Нет client\Reback-Client.exe|Missing client\Reback-Client.exe
Загрузка ресурсов 1.8.9|Downloading 1.8.9 assets
Не удалось загрузить ресурсы 1.8.9. Нажми «Проверить файлы».|Couldn't download 1.8.9 assets. Click “Check files”.
Недостаточно места для ресурсов Minecraft.|Not enough space for Minecraft assets.
Файл клиента не прошёл проверку|Client verification failed
Не удалось запустить игру|Could not start the game
Клиент проверен|Client verified
Файлы игры в порядке. Нет звуков 1.8.|Game verified. 1.8 sounds missing.
Клиент запущен|Game running
Игра закрыта|Game closed
Локальный выход. Сервер недоступен.|Signed out locally. Server offline.
Настройки действуют до закрытия|Settings are temporary
Ник · 3–16 символов, A–Z, 0–9 и _|Username · 3–16 characters, A–Z, 0–9 and _
Пароль · от 8 до 128 символов|Password · 8 to 128 characters
Пароли не совпадают|Passwords do not match
Попробуй ещё раз|Try again
Вход выполнен ·|Signed in ·
Заверши вход в браузере|Finish signing in in your browser
Ошибка приложения. Попробуй ещё раз.|Something went wrong. Try again.
PNG не больше 512 КБ|PNG files up to 512 KB
Выбери скин в формате PNG|Choose a PNG skin
Нужен PNG 64 × 64 или 64 × 32|Expected a 64 × 64 or 64 × 32 PNG
Неверные размеры скина|Incorrect skin dimensions
3–16 символов · A–Z, 0–9 и _|3–16 characters · A–Z, 0–9 and _
Не удалось открыть скин|Could not open skin
Не удалось открыть ресурсы. Перезапусти Reback.|Could not load resources. Restart Reback.
Отключить сохранение входа|Forget this device
Включить сохранение входа|Remember this device
Запомнить вход|Remember me
Новости|News
Магазин|Store
Гардероб|Wardrobe
Войти|Sign in
Профиль|Profile
Читать ·|Read ·
Новое|New
Следующая новость|Next story
Предыдущая новость|Previous story
Вход в аккаунт|Sign in
Войди с ником и паролем Reback или создай новый аккаунт.|Sign in with your Reback username and password or create an account.
Войти через Reback|Sign in with Reback
Создать аккаунт|Create account
Войти через Microsoft|Sign in with Microsoft
Привязать Microsoft|Link Microsoft
Игровые профили|Game profiles
Сохранённые аккаунты|Saved accounts
Отключи сохранение входа на чужом ПК.|Leave this unchecked on shared computers.
Регистрация|Create account
Вход через Reback|Sign in with Reback
Никнейм|Username
Пароль|Password
От 8 до 128 символов|8 to 128 characters
Введи пароль|Enter your password
Повтори пароль|Confirm password
Введи пароль ещё раз|Re-enter your password
Используй отдельный пароль для Reback.|Use a unique password for Reback.
Подождите…|Please wait…
Уже есть аккаунт? Войти|Already registered? Sign in
Мой аккаунт|My account
Ник в игре ·|In-game name ·
Вход выполнен|Signed in
Сессия на этом ПК действует до 14 дней.|Stay signed in for up to 14 days.
До закрытия лаунчера|Until you close the launcher
Выйти из аккаунта|Sign out
Выйти из аккаунта?|Sign out?
Чтобы снова играть, понадобится ник и пароль Reback.|You will need to sign in again to play.
Выйти|Sign out
Отмена|Cancel
Отметить всё прочитанным|Mark all as read
Все новости прочитаны|All caught up
Без плаща|No cape
Ледник|Glacier
Затмение|Eclipse
Повернуть персонажа|Rotate character
Свернуть|Minimize
Закрыть|Close
Назад|Back
Посмотреть скин|View skin
Выбрать версию игры|Choose game version
Версия игры|Game version
Проверяем…|Checking…
Играть|Play
Проверить файлы|Check files
Персонаж|Character
Примерка PNG|PNG preview
Скин из клиента|In-game skin
Смени скин в гардеробе игры.|Change your skin in the game wardrobe.
Лаунчер обновит его автоматически.|The launcher will refresh it automatically.
Примерить PNG|Preview PNG
Готово|Done
Вернуть скин из игры|Restore in-game skin
Тестовая сборка|Test build
Основная сборка|Stable build
Плащи|Capes
Примерить ·|Try on ·
Примерка|Preview
Применить|Apply
Завершить примерку|Finish preview
Предпросмотр в лаунчере|Launcher preview
`;
  const dict=new Map(lines.trim().split('\n').map(line=>line.split('|')));
  const authErrors={};
  for(const [code,ru,en] of [
    ['authDenied','Сервер отклонил запрос (403). Открой «Логи для поддержки».','Request denied (403). Open Support logs.'],
    ['authNetwork','Сеть недоступна. Проверь подключение к интернету.','Network unreachable. Check your internet connection.'],
    ['authConnection','Не удалось подключиться к Reback. Проверь связь в «Логах для поддержки».','Could not connect to Reback. Run the connection test in Support logs.'],
    ['authService','Сервис входа временно недоступен. Попробуй позже.','Sign-in is temporarily unavailable. Try again later.'],
    ['authRejected','Сервер не принял запрос. Проверь данные и попробуй снова.','Request rejected. Check your details and try again.'],
    ['clock','Не удалось получить время Reback. Повтори попытку.','Could not get Reback server time. Try again.'],
    ['certDate','Проверь дату и время Windows. Сертификат вне срока действия.','Check the Windows date and time. The certificate is outside its validity period.'],
    ['authTLS','Не удалось проверить защищённое соединение с Reback.','Could not verify the secure connection to Reback.'],
    ['authDNS','Не удалось найти адрес Reback. Проверь DNS.','Could not find the Reback server address. Check DNS.'],
    ['authRefused','Сервер отказал в подключении. Попробуй позже.','Connection refused. Try again later.'],
    ['authReset','Соединение с Reback прервалось. Проверь сеть.','Connection to Reback was interrupted. Check your network.'],
    ['timeout','Reback не ответил вовремя. Проверь сеть и попробуй снова.','Reback timed out. Check your connection and try again.'],
    ['authResponse','Не удалось прочитать ответ Reback. Попробуй позже.','Could not read the Reback response. Try again later.']
  ]){authErrors[code]=ru;dict.set(ru,en)}
  const select=id=>document.getElementById(id);
  const names={ru:'Язык',en:'Language'};
  function t(s){
    if(language==='ru'||typeof s!=='string')return s;
    if(dict.has(s))return dict.get(s);
    for(const prefix of ['Вход выполнен · ','Ник в игре · ','Профиль ','Читать · ','Примерить · ']){
      if(s.startsWith(prefix))return t(prefix.trim())+' '+t(s.slice(prefix.length));
    }
    if(s.endsWith('  ·  Новое'))return s.slice(0,-10)+'  ·  '+t('Новое');
    return s;
  }
  function set(code){
    language=Object.hasOwn(names,code)?code:'ru';
    document.documentElement.lang=language;
    select('code').textContent=language.toUpperCase();
    select('lang').setAttribute('aria-label',names[language]);
    for(const btn of select('options').children)btn.setAttribute('aria-pressed',String(btn.lang===language));
  }
  function bind(onChange){
    const button=select('lang'),options=select('options');
    const toggle=show=>{
      button.setAttribute('aria-expanded',String(show));options.hidden=!show;
      if(show)options.querySelector('[aria-pressed=true]').focus();
    };
    button.onclick=()=>toggle(options.hidden);
    for(const btn of options.children)btn.onclick=()=>{onChange(btn.lang);toggle(false);button.focus()};
    document.addEventListener('pointerdown',e=>{if(!select('languages').contains(e.target))toggle(false)});
    document.addEventListener('keydown',e=>{
      if(options.hidden)return;
      if(e.key==='Escape'){e.preventDefault();toggle(false);button.focus()}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();const items=[...options.children];
        items[(items.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
      }
    });
  }
  return {get current(){return language},t,set,bind,authErrors};
})();
