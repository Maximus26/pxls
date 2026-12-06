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

После публикации репозитория на GitHub (аккаунт `Maximus26`, репозиторий `pxls`,
ветка `main`) скрипты доступны с CDN:

```html
<!-- лендинг -->
<script src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@main/indexPxl.js"></script>

<!-- success-страница -->
<script src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@main/pxl.js"></script>
```

Рекомендуется фиксировать версию тегом вместо `@main` — так правки в репозитории
не изменят поведение работающих лендингов:

```html
<script src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@v1.0.0/indexPxl.js"></script>
```

## Настройка

### indexPxl.js

Адрес `collect.php` прописан **в коде** — константа `CAPI_COLLECT_URL` в первой строке
файла. При публикации через CDN правится не тег, а сам файл (или форк):

```js
var CAPI_COLLECT_URL = "https://ВАШ-ДОМЕН/capi/collect.php";
```

Pixel ID приходит на лендинг из Keitaro параметром `?pixel=…` (макрос `{pxl}`).
Если задан `POSTBACK_KEY`, ключ передаётся атрибутом на теге:

```html
<script
  src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@main/indexPxl.js"
  data-key="СЕКРЕТ"
></script>
```

### pxl.js

Настройка не требуется: Pixel ID, адрес `collect.php` и clickid берутся из
`sessionStorage` (`capi.pixel_id`, `capi.collect_url`, `capi.clickid`), куда их
положил `indexPxl.js`.

Переопределение — только если лендинг и success-страница в разных браузерных сессиях:

```html
<script
  src="https://cdn.jsdelivr.net/gh/Maximus26/pxls@main/pxl.js"
  data-pixel-id="1234567890"
  data-collect-url="https://ВАШ-ДОМЕН/capi/collect.php"
  data-key="СЕКРЕТ"
></script>
```

## Ключи sessionStorage / localStorage

| Ключ                  | Где            | Назначение                                            |
| --------------------- | -------------- | ----------------------------------------------------- |
| `capi.pixel_id`       | sessionStorage | Pixel ID для `pxl.js`                                 |
| `capi.collect_url`    | sessionStorage | адрес `collect.php` для досыла fbc/fbp                |
| `capi.clickid`        | sessionStorage | clickid, если на success-странице нет `?subid=`       |
| `capi.fbc`            | localStorage   | `_fbc`, если Pixel появился позже клика               |
| `capi.lead.<pixelId>` | localStorage   | защита от повторного `Lead` при перезагрузке (2 часа) |

## Обновление на jsDelivr

jsDelivr кеширует файлы с `@main` до 12 часов. Сброс кеша:

```
https://cdn.jsdelivr.net/gh/Maximus26/pxls@main/indexPxl.js  →  /purge
```

или `https://purge.jsdelivr.net/gh/Maximus26/pxls@main/indexPxl.js`.

## Лицензия

MIT — см. [LICENSE](LICENSE).
