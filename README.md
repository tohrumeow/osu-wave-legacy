# Beatloop

Локальный плеер для osu!stable и osu!lazer на Windows x64. Работает без запуска игры и входа в аккаунт.

**[Скачать для Windows](https://github.com/tohrumeow/beatloop/releases/latest)** · [English](#english)

Распакуйте весь ZIP в отдельную папку и запустите `Beatloop.exe`. Сборка не подписана. Музыка и карты в архив не входят.

## Библиотека

- При первом запуске плеер проверяет `%APPDATA%\osu` и `%LOCALAPPDATA%\osu!\Songs`. Кнопка папки добавляет другие расположения. Для stable выберите Songs или корневую папку игры, для lazer — каталог с client.realm и files. После установки карт нажмите ↻.
- Начните вводить название, исполнителя или имя маппера. Нажмите на трек, чтобы играть по текущему списку. Сердечко добавляет в любимые. Пробел переключает паузу.
- Кнопка с двумя прямоугольниками открывает мини-плеер поверх окон. Перетаскивайте его за обложку. Кнопка списка возвращает библиотеку.
- Стрелка вниз скрывает окно в трей. Наведите мышь на розовый значок у часов для названия песни. Левый щелчок открывает мини-плеер, правый — меню. Windows может поместить значок в скрытые. Крестик основного окна завершает работу.
- «Превью» принимает номер набора или ссылку вида https://osu.ppy.sh/beatmapsets/41823. Воспроизводится только доступный публичный фрагмент. Для полной версии нужна локальная карта. Список превью действует до обновления библиотеки.

## Данные

Плеер читает файлы .osu или временную копию [базы lazer](https://github.com/ppy/osu/wiki/User-file-storage). Если импорт не удался, закройте игру и повторите обновление. Сложности с общим аудиофайлом объединяются. Папки, любимые и громкость сохраняются локально. Удаление папки из списка сохраняет файлы на диске. Запрос превью передаёт номер набора на серверы osu! и может использовать браузерный кеш.

## English

Download and extract the [Windows x64 release](https://github.com/tohrumeow/beatloop/releases/latest), then run Beatloop.exe. Use the folder button to add stable's Songs directory or the lazer directory containing client.realm and files. Click a song to play. Left-click the tray icon for the floating player, right-click for controls. Russian interface. Online playback is limited to official previews.

## Сборка

Windows x64, Node.js 24 и npm. Для Realm нужен нативный модуль realm.node. При отключённых установочных скриптах разрешите установку Realm и Electron.

```sh
npm ci
npm test
npm start
npm run pack
```

Готовая папка — dist/Beatloop. Неофициальный проект, не связан с командой osu!. MIT распространяется на код Beatloop. Права на музыку, изображения и зависимости принадлежат их владельцам.
