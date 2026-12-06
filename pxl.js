/*
 * pxl.js — браузерный Meta Pixel для success-страницы.
 *
 * Что делает:
 *   1. инициализирует Pixel с Advanced Matching (em/ph/fn/ln/ct/st/zp/country/external_id);
 *   2. отправляет событие Lead с eventID = {clickid}_lead;
 *   3. досылает _fbc / _fbp в collect.php (страховка, если лендинг не успел).
 *
 * eventID обязан совпадать с event_id серверного postback.php
 * (clickid + '_' + action), иначе Meta не склеит браузерное и серверное
 * события и лид задвоится.
 *
 * Pixel ID и адрес collect.php НЕ задаются вручную: их кладёт в sessionStorage
 * indexPxl.js на лендинге (pixel — из URL ?pixel=…, collect — из кода скрипта).
 * Ручная настройка нужна только если лендинг и success-страница в разных
 * браузерных сессиях — тогда можно переопределить через data-атрибуты.
 *
 * Установка на success-страницу (после закрывающего </body> или в </head>):
 *
 *   <script src="/pxl.js"></script>
 *
 * Переопределение (опционально):
 *   <script src="/pxl.js" data-pixel-id="1234567890"
 *           data-collect-url="https://ВАШ-ДОМЕН/capi/collect.php"
 *           data-key="СЕКРЕТ"></script>
 *
 * clickid берётся из URL: ?subid=… (или ?clickid=…), а если его нет —
 * из sessionStorage (его пишет indexPxl.js на лендинге).
 */
(function () {
    "use strict";

    var script = document.currentScript;
    var cfg = window.CAPI_CONFIG || {};

    // Общие ключи sessionStorage с indexPxl.js.
    var SS_PIXEL = "capi.pixel_id";
    var SS_COLLECT = "capi.collect_url";
    var SS_CLICKID = "capi.clickid";

    function ssGet(name) {
        try {
            return String(sessionStorage.getItem(name) || "").trim();
        } catch (e) {
            return "";
        }
    }

    function cfgValue(attr, key) {
        if (script && script.getAttribute(attr))
            return script.getAttribute(attr);
        if (cfg[key]) return cfg[key];
        if (window["CAPI_" + key]) return window["CAPI_" + key];
        return "";
    }

    // Pixel ID: data-атрибут → sessionStorage (от indexPxl.js) → window.CAPI_PIXEL_ID.
    var pixelId = String(
        cfgValue("data-pixel-id", "PIXEL_ID") || ssGet(SS_PIXEL) || "",
    ).trim();
    // collect URL: data-атрибут → sessionStorage (от indexPxl.js) → window.CAPI_COLLECT_URL.
    var collectUrl =
        cfgValue("data-collect-url", "COLLECT_URL") || ssGet(SS_COLLECT);
    var key = cfgValue("data-key", "KEY");
    if (!pixelId) return;

    var LS_EVENT = "capi.lead." + pixelId;
    var TWO_HOURS = 2 * 60 * 60 * 1000;
    var now = Date.now();

    // Защита от повторной отправки при перезагрузке success-страницы.
    try {
        var stored = localStorage.getItem(LS_EVENT);
        if (stored) {
            var parsed = JSON.parse(stored);
            if (
                parsed &&
                parsed.timestamp &&
                now - parsed.timestamp < TWO_HOURS
            )
                return;
        }
    } catch (e) {}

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

    function getParam(name) {
        try {
            return new URLSearchParams(window.location.search).get(name) || "";
        } catch (e) {
            return "";
        }
    }

    function safeTrim(v) {
        return v === undefined || v === null ? "" : String(v).trim();
    }

    // ---------- нормализация (совпадает с postback.php) ----------
    function asciiFold(s) {
        if (!s) return "";
        try {
            return String(s)
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "");
        } catch (e) {
            return String(s);
        }
    }
    function normName(s) {
        if (!s) return "";
        s = String(s).trim().toLowerCase();
        try {
            return s.replace(/[^\p{L}\p{M}]+/gu, "");
        } catch (e) {
            return s.replace(/[\s\d\W_]+/g, "");
        }
    }
    function normCity(s) {
        if (!s) return "";
        return asciiFold(String(s).toLowerCase()).replace(/[^a-z]+/g, "");
    }
    function normEmail(s) {
        return s ? String(s).trim().toLowerCase() : "";
    }
    function normZip(s) {
        return s ? String(s).trim().toLowerCase().replace(/\s+/g, "") : "";
    }
    function normCountry(s) {
        return s ? String(s).trim().toLowerCase() : "";
    }

    // Country -> phone code (digits, без '+'). Синхронизировано с postback.php.
    var COUNTRY_PHONE_CODES = {ad: "376", ae: "971", af: "93", ag: "1", ai: "1", al: "355", am: "374", ao: "244", ar: "54", as: "1", at: "43", au: "61", aw: "297", ax: "358", az: "994", ba: "387", bb: "1", bd: "880", be: "32", bf: "226", bg: "359", bh: "973", bi: "257", bj: "229", bl: "590", bm: "1", bn: "673", bo: "591", bq: "599", br: "55", bs: "1", bt: "975", bw: "267", by: "375", bz: "501", ca: "1", cc: "61", cd: "243", cf: "236", cg: "242", ch: "41", ci: "225", ck: "682", cl: "56", cm: "237", cn: "86", co: "57", cr: "506", cu: "53", cv: "238", cw: "599", cx: "61", cy: "357", cz: "420", de: "49", dj: "253", dk: "45", dm: "1", do: "1", dz: "213", ec: "593", ee: "372", eg: "20", eh: "212", er: "291", es: "34", et: "251", fi: "358", fj: "679", fk: "500", fm: "691", fo: "298", fr: "33", ga: "241", gb: "44", gd: "1", ge: "995", gf: "594", gg: "44", gh: "233", gi: "350", gl: "299", gm: "220", gn: "224", gp: "590", gq: "240", gr: "30", gs: "500", gt: "502", gu: "1", gw: "245", gy: "592", hk: "852", hn: "504", hr: "385", ht: "509", hu: "36", id: "62", ie: "353", il: "972", im: "44", in: "91", io: "246", iq: "964", ir: "98", is: "354", it: "39", je: "44", jm: "1", jo: "962", jp: "81", ke: "254", kg: "996", kh: "855", ki: "686", km: "269", kn: "1", kp: "850", kr: "82", kw: "965", ky: "1", kz: "7", la: "856", lb: "961", lc: "1", li: "423", lk: "94", lr: "231", ls: "266", lt: "370", lu: "352", lv: "371", ly: "218", ma: "212", mc: "377", md: "373", me: "382", mf: "590", mg: "261", mh: "692", mk: "389", ml: "223", mm: "95", mn: "976", mo: "853", mp: "1", mq: "596", mr: "222", ms: "1", mt: "356", mu: "230", mv: "960", mw: "265", mx: "52", my: "60", mz: "258", na: "264", nc: "687", ne: "227", nf: "672", ng: "234", ni: "505", nl: "31", no: "47", np: "977", nr: "674", nu: "683", nz: "64", om: "968", pa: "507", pe: "51", pf: "689", pg: "675", ph: "63", pk: "92", pl: "48", pm: "508", pn: "64", pr: "1", ps: "970", pt: "351", pw: "680", py: "595", qa: "974", re: "262", ro: "40", rs: "381", ru: "7", rw: "250", sa: "966", sb: "677", sc: "248", sd: "249", se: "46", sg: "65", sh: "290", si: "386", sj: "47", sk: "421", sl: "232", sm: "378", sn: "221", so: "252", sr: "597", ss: "211", st: "239", sv: "503", sx: "1", sy: "963", sz: "268", tc: "1", td: "235", tg: "228", th: "66", tj: "992", tk: "690", tl: "670", tm: "993", tn: "216", to: "676", tr: "90", tt: "1", tv: "688", tw: "886", tz: "255", ua: "380", ug: "256", uk: "44", us: "1", uy: "598", uz: "998", va: "39", vc: "1", ve: "58", vg: "1", vi: "1", vn: "84", vu: "678", wf: "681", ws: "685", xk: "383", ye: "967", yt: "262", za: "27", zm: "260", zw: "263"};

    function normPhoneE164(phone, country) {
        if (!phone) return "";
        var digits = String(phone).replace(/\D+/g, "");
        if (!digits) return "";
        if (digits.length > 4 && digits.indexOf("00") === 0)
            digits = digits.slice(2);
        var cc = COUNTRY_PHONE_CODES[(country || "").toLowerCase()] || "";
        if (cc) {
            if (!(digits.indexOf(cc) === 0 && digits.length >= cc.length + 7)) {
                digits = cc + digits.replace(/^0+/, "");
            }
        }
        return digits;
    }

    // ---------- clickid ----------
    // Приоритет: URL success-страницы → sessionStorage (записал indexPxl.js на лендинге).
    var clickid = safeTrim(
        getParam("subid") || getParam("clickid") || ssGet(SS_CLICKID),
    );
    if (clickid === "{subid}" || clickid === "{clickid}") clickid = "";

    // ---------- Advanced Matching: значения БЕЗ хеша (Pixel хеширует сам) ----------
    function pick(name) {
        return safeTrim(getParam(name));
    }

    var rawName = pick("name");
    var rawPhone = pick("phone");
    var rawEmail = pick("email");
    var country = normCountry(pick("country") || pick("country_code"));
    var rawCity = pick("city");
    var rawState = pick("state") || pick("region");
    var rawZip = pick("zip") || pick("postal_code");

    var fn = "";
    var ln = "";
    if (rawName) {
        var parts = rawName.replace(/\s+/g, " ").trim().split(" ");
        fn = parts[0] || "";
        if (parts.length >= 2) ln = parts[parts.length - 1] || "";
    }

    var advancedMatching = {};
    if (clickid) advancedMatching.external_id = clickid;
    if (rawEmail) advancedMatching.em = normEmail(rawEmail);
    var phoneE164 = normPhoneE164(rawPhone, country);
    if (phoneE164) advancedMatching.ph = phoneE164;
    if (fn) advancedMatching.fn = normName(fn);
    if (ln) advancedMatching.ln = normName(ln);
    if (country) advancedMatching.country = country;
    if (rawCity) advancedMatching.ct = normCity(rawCity);
    if (rawState) advancedMatching.st = normCity(rawState);
    if (rawZip) advancedMatching.zp = normZip(rawZip);

    // ---------- init Pixel ----------
    !(function (f, b, e, v, n, t, s) {
        if (f.fbq) return;
        n = f.fbq = function () {
            n.callMethod
                ? n.callMethod.apply(n, arguments)
                : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = true;
        n.version = "2.0";
        n.queue = [];
        t = b.createElement(e);
        t.async = true;
        t.src = v;
        s = b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t, s);
    })(
        window,
        document,
        "script",
        "https://connect.facebook.net/en_US/fbevents.js",
    );

    if (Object.keys(advancedMatching).length > 0) {
        fbq("init", pixelId, advancedMatching);
    } else {
        fbq("init", pixelId);
    }

    // ---------- Lead с eventID = {clickid}_lead ----------
    // postback.php шлёт event_id = clickid + '_' + action (lead → '_lead').
    var eventId = clickid ? clickid + "_lead" : "";
    if (eventId) {
        fbq("track", "Lead", {}, { eventID: eventId });
    } else {
        fbq("track", "Lead", {});
    }

    try {
        localStorage.setItem(LS_EVENT, JSON.stringify({ timestamp: now }));
    } catch (e) {}

    // ---------- досыл _fbc / _fbp в collect.php ----------
    if (!collectUrl || !clickid) return;
    setTimeout(function () {
        try {
            var fbp = safeTrim(getCookie("_fbp"));
            var fbc = safeTrim(getCookie("_fbc"));
            if (!fbc) {
                var fbclid = pick("fbclid");
                if (fbclid) fbc = "fb.1." + Date.now() + "." + fbclid;
            }
            if (!fbp && !fbc) return;

            var qs =
                "clickid=" +
                encodeURIComponent(clickid) +
                "&ts=" +
                Math.floor(Date.now() / 1000) +
                (fbc ? "&fbc=" + encodeURIComponent(fbc) : "") +
                (fbp ? "&fbp=" + encodeURIComponent(fbp) : "") +
                "&user_agent=" +
                encodeURIComponent(navigator.userAgent || "") +
                (key ? "&key=" + encodeURIComponent(key) : "");
            var sep = collectUrl.indexOf("?") === -1 ? "?" : "&";
            var url = collectUrl + sep + qs;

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
    }, 1500);
})();
