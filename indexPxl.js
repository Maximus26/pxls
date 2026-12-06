/*
 * indexPxl.js — лендинг-скрипт сбора идентификаторов для серверного CAPI.
 *
 * Что делает: один раз за визит отправляет в collect.php значения _fbc / _fbp,
 * IP и User-Agent клиента, чтобы postback.php при конверте мог отправить в Meta
 * полноценный user_data (без fbc/fbp потолок Event Match Quality ≈ 7).
 * Дополнительно сохраняет Pixel ID в sessionStorage, чтобы pxl.js
 * на success-странице взял его без ручной настройки.
 *
 * СКРИПТ НЕ ОТПРАВЛЯЕТ СОБЫТИЯ В META. Только сохраняет профиль клика.
 * Клик по объявлению (fbclid) и subid приходят на лендинг из Keitaro.
 * Pixel ID приходит из Keitaro параметром ?pixel=N => подставляется в {pxl}.
 *
 * Установка на лендинг (перед закрывающим </head> или </body>):
 *
 *   <script src="/indexPxl.js"></script>
 *
 * Адрес collect.php прописан прямо в коде ниже (CAPI_COLLECT_URL).
 * Pixel ID берётся из URL с ключом pixel (?pixel=1234567890).
 *
 * Переопределение адреса (необязательно):
 *
 *   <script src="/indexPxl.js"
 *           data-collect-url="https://ДРУГОЙ-ДОМЕН/capi/collect.php"></script>
 */

// TODO: заменить на реальный домен перед публикацией.
var CAPI_COLLECT_URL = "https://ВАШ-ДОМЕН/capi/collect.php";

(function () {
    "use strict";

    var script = document.currentScript;
    var cfg = window.CAPI_CONFIG || {};

    // Приоритет: data-collect-url на теге → константа CAPI_COLLECT_URL выше.
    var collectUrl =
        (script && script.getAttribute("data-collect-url")) ||
        (typeof CAPI_COLLECT_URL === "string" && CAPI_COLLECT_URL) ||
        "";
    var key =
        (script && script.getAttribute("data-key")) ||
        cfg.KEY ||
        window.CAPI_KEY ||
        "";
    if (!collectUrl) return;

    // ---------- sessionStorage: pixel id и адрес сбора ----------
    // Ключи общие для indexPxl.js и pxl.js (pxl.js читает их на success-странице).
    var SS_PIXEL = "capi.pixel_id";
    var SS_COLLECT = "capi.collect_url";
    var SS_CLICKID = "capi.clickid";

    function ssSet(name, value) {
        try {
            if (value) sessionStorage.setItem(name, String(value));
        } catch (e) {}
    }

    function ssGet(name) {
        try {
            return String(sessionStorage.getItem(name) || "").trim();
        } catch (e) {
            return "";
        }
    }

    // ---------- helpers ----------
    function getCookie(name) {
        try {
            var m = document.cookie.match(
                new RegExp(
                    "(?:^|; )" +
                        name.replace(/([$?*|{}()[\]\\/+^])/g, "\\$1") +
                        "=([^;]*)",
                ),
            );
            return m ? decodeURIComponent(m[1]) : "";
        } catch (e) {
            return "";
        }
    }

    function safeTrim(v) {
        return v === undefined || v === null ? "" : String(v).trim();
    }

    function getParam(name) {
        try {
            return new URLSearchParams(window.location.search).get(name) || "";
        } catch (e) {
            return "";
        }
    }

    // ---------- clickid: только из URL лендинга (приходит от Keitaro) ----------
    // subid — каноническое имя макроса Keitaro; clickid поддерживаем для совместимости.
    var clickid = safeTrim(getParam("subid") || getParam("clickid"));
    if (!clickid || clickid === "{subid}") return;
    ssSet(SS_CLICKID, clickid);

    // ---------- Pixel ID из URL (?pixel=…, макрос Keitaro {pxl}) ----------
    var pixelId = safeTrim(getParam("pixel"));
    if (!pixelId || pixelId === "{pxl}" || !/^\d+$/.test(pixelId)) {
        // Если в URL нет валидного pixel — используем сохранённый в сессии.
        pixelId = ssGet(SS_PIXEL);
    }
    ssSet(SS_PIXEL, pixelId);
    ssSet(SS_COLLECT, collectUrl);

    // ---------- _fbc ----------
    // Приоритет: кука _fbc (ставит Pixel) → fbclid из URL → сохранённое значение.
    var LS_FBC = "capi.fbc";
    var fbc = safeTrim(getCookie("_fbc"));
    if (!fbc) {
        var fbclid = safeTrim(getParam("fbclid"));
        if (fbclid) {
            fbc = /^fb\.\d+\.\d+\./.test(fbclid)
                ? fbclid
                : "fb.1." + Date.now() + "." + fbclid;
        }
    }
    if (!fbc) {
        try {
            fbc = safeTrim(localStorage.getItem(LS_FBC));
        } catch (e) {}
    }

    // ---------- _fbp ----------
    var fbp = safeTrim(getCookie("_fbp"));

    // Сохраняем fbc: Pixel может появиться позже, а fbclid из URL после перехода пропадёт.
    if (fbc) {
        try {
            localStorage.setItem(LS_FBC, fbc);
        } catch (e) {}
    }

    if (!fbc && !fbp) return;

    // ---------- отправка в collect.php ----------
    var qs =
        "clickid=" +
        encodeURIComponent(clickid) +
        "&ts=" +
        Math.floor(Date.now() / 1000) +
        (pixelId ? "&pixel=" + encodeURIComponent(pixelId) : "") +
        (fbc ? "&fbc=" + encodeURIComponent(fbc) : "") +
        (fbp ? "&fbp=" + encodeURIComponent(fbp) : "") +
        "&user_agent=" +
        encodeURIComponent(navigator.userAgent || "") +
        (key ? "&key=" + encodeURIComponent(key) : "");

    var sep = collectUrl.indexOf("?") === -1 ? "?" : "&";
    var url = collectUrl + sep + qs;

    try {
        if (window.fetch) {
            fetch(url, {
                method: "GET",
                mode: "no-cors",
                keepalive: true,
                credentials: "omit",
            }).catch(function () {});
        } else {
            var img = new Image();
            img.referrerPolicy = "no-referrer-when-downgrade";
            img.src = url;
        }
    } catch (e) {}
})();
