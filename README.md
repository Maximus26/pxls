# pxls

Браузерные скрипты для сбора идентификаторов клика и отправки Meta Pixel-событий
в связке с серверным CAPI (`collect.php` + `postback.php`).

- `indexPxl.js` — ставится на **лендинг**. Один раз за визит отправляет `_fbc`/`_fbp`,
  IP и User-Agent в `collect.php`, сохраняет Pixel ID и clickid в `sessionStorage`.
  Событий в Meta **не** отправляет.
- `pxl.js` — ставится на **success-страницу**. Инициализирует Pixel с Advanced Matching,
  шлёт `Lead` с `eventID = {clickid}_lead` (дедуп с серверным CAPI) и досылает
  `_fbc`/`_fbp` в `collect.php`.

## Подключение через jsDelivr

На лендингах и success-страницах указывается **ветка `prod`** — один раз, больше
менять не придётся:

```html
<!-- лендинг -->
<script src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@prod/indexPxl.js"></script>

<!-- success-страница -->
<script src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@prod/pxl.js"></script>
```

Теги `v1.0.0`, `v1.0.1`, … — архив версий, на лендингах их прописывать не нужно.

## Как выкатить обновление на все лендинги

Работа идёт в `main`, на прод уезжает переносом в `prod`:

```
git add -A
git commit -m "fix: ..."
git push origin main          # правка в main, на лендингах пока ничего не изменилось
git push origin main:prod     # публикация на все лендинги
```

Откат на предыдущую версию:

```
git push -f origin <старый-коммит>:prod
```

Сбросить кеш jsDelivr для `prod` (кеш до 12 часов):

```
https://purge.jsdelivr.net/gh/Maximus26/pxls@prod/indexPxl.js
https://purge.jsdelivr.net/gh/Maximus26/pxls@prod/pxl.js
```

## Настройка

### indexPxl.js

Адрес `collect.php` один на все лендинги и прописан **в коде** — константа
`CAPI_COLLECT_URL` в начале файла:

```js
var CAPI_COLLECT_URL = "https://ВАШ-ДОМЕН/capi/collect.php";
```

При смене домена правится файл в репозитории, лендинги трогать не нужно — они
получат новый адрес после `git push origin main:prod`.

Pixel ID приходит на лендинг из Keitaro параметром `?pixel=…` (макрос `{pxl}`).
Если задан `POSTBACK_KEY`, ключ передаётся атрибутом на теге:

```html
<script src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@prod/indexPxl.js"
        data-key="СЕКРЕТ"></script>
```

Одноразовое переопределение адреса сбора (если лендинг должен писать в другой
`collect.php`) — `data-collect-url`, он имеет приоритет над константой:

```html
<script src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@prod/indexPxl.js"
        data-collect-url="https://ДРУГОЙ-ДОМЕН/capi/collect.php"></script>
```

### pxl.js

Настройка не требуется: Pixel ID, адрес `collect.php` и clickid берутся из
`sessionStorage` (`capi.pixel_id`, `capi.collect_url`, `capi.clickid`), куда их
положил `indexPxl.js`.

Переопределение — только если лендинг и success-страница в разных браузерных сессиях:

```html
<script src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@prod/pxl.js"
        data-pixel-id="1234567890"
        data-collect-url="https://ВАШ-ДОМЕН/capi/collect.php"
        data-key="СЕКРЕТ"></script>
```

## Ключи sessionStorage / localStorage

| Ключ | Где | Назначение |
| --- | --- | --- |
| `capi.pixel_id` | sessionStorage | Pixel ID для `pxl.js` |
| `capi.collect_url` | sessionStorage | адрес `collect.php` для досыла fbc/fbp |
| `capi.clickid` | sessionStorage | clickid, если на success-странице нет `?subid=` |
| `capi.fbc` | localStorage | `_fbc`, если Pixel появился позже клика |
| `capi.lead.<pixelId>` | localStorage | защита от повторного `Lead` при перезагрузке (2 часа) |

## Ветки

| Ветка | Назначение |
| --- | --- |
| `main` | разработка, правки проверяются здесь |
| `prod` | то, что подключено на лендингах |

## Лицензия

MIT — см. [LICENSE](LICENSE).
