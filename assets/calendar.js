/* Menotomy Bird Club — calendar
   Reads window.MBC_EVENTS (data/events.js) and draws:
     - the "Coming up" list on the home page   (#coming-up)
     - the List and Month views on the calendar page (#calendar)
   Event times are Eastern wall-clock times and are shown as written,
   whatever time zone the visitor is in. */
(function () {
  'use strict';

  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var KIND = { trip: 'MBC trip', meeting: 'MBC meeting', shared: 'Shared event' };

  function parse(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || '');
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
  }
  function clock(d) {
    var h = d.getHours(), min = d.getMinutes();
    var ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + (min < 10 ? '0' : '') + min + ' ' + ap;
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function safeUrl(u) {
    return /^(https?:\/\/|mailto:)/i.test(u || '') ? u : null;
  }
  function link(href, text) {
    var u = safeUrl(href);
    if (!u) return null;
    var a = el('a', null, text);
    a.href = u;
    return a;
  }

  // ---- data ----
  var raw = (window.MBC_EVENTS && window.MBC_EVENTS.events) || [];
  var events = [];
  raw.forEach(function (e, i) {
    var start = parse(e.start);
    if (!start || !e.title) return;
    var end = parse(e.end) || start;
    events.push({
      i: i, title: String(e.title), start: start, end: end, allDay: !!e.allDay,
      kind: KIND[e.kind] ? e.kind : 'trip',
      timeText: e.timeText || '', place: e.place || '', leader: e.leader || '',
      leaderEmail: e.leaderEmail || '', sharedBy: e.sharedBy || '', note: e.note || '',
      details: e.details || '', link: e.link || ''
    });
  });
  events.sort(function (a, b) { return a.start - b.start; });

  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  function isUpcoming(e) {
    var lastDay = new Date(e.end.getFullYear(), e.end.getMonth(), e.end.getDate());
    return lastDay >= today;
  }
  var upcoming = events.filter(isUpcoming);

  function timeLine(e) {
    if (e.timeText) return e.timeText;
    if (e.allDay) return 'All day';
    var t = clock(e.start);
    if (e.end > e.start) t += ' – ' + clock(e.end);
    return t;
  }
  function subLine(e) {
    var parts = [timeLine(e)];
    if (e.place) parts.push(e.place);
    if (e.leader) parts.push('Leader: ' + e.leader);
    if (e.sharedBy) parts.push('Shared by ' + e.sharedBy);
    return parts.join(' · ');
  }
  function pill(e) { return el('span', 'pill pill--' + e.kind, KIND[e.kind]); }

  function detailNode(e) {
    var box = el('div', 'detail');
    var any = false;
    String(e.details).split(/\n\s*\n/).forEach(function (para) {
      para = para.trim();
      if (para) { box.appendChild(el('p', null, para)); any = true; }
    });
    if (e.leader && e.leaderEmail) {
      var a = link('mailto:' + e.leaderEmail, 'Email the leader, ' + e.leader);
      if (a) { box.appendChild(a); any = true; }
    }
    var more = link(e.link, 'More information');
    if (more) { box.appendChild(more); any = true; }
    return any ? box : null;
  }

  function eventItem(e, withDetails) {
    var li = el('li', 'event');
    var date = el('div', 'date-block');
    date.appendChild(el('span', 'dow', DOW[e.start.getDay()]));
    date.appendChild(el('span', 'day', String(e.start.getDate())));
    date.appendChild(el('span', 'mon', MON[e.start.getMonth()]));
    li.appendChild(date);
    var main = el('div', 'event-main');
    main.appendChild(el('h3', 'event-title', e.title));
    main.appendChild(el('p', 'event-sub', subLine(e)));
    li.appendChild(main);
    li.appendChild(pill(e));
    var extra = el('div', 'event-extra');
    if (e.note) extra.appendChild(el('span', 'flag', e.note));
    if (withDetails) {
      var d = detailNode(e);
      if (d) {
        var det = el('details');
        det.appendChild(el('summary', null, 'Details'));
        det.appendChild(d);
        extra.appendChild(det);
      }
    }
    if (extra.childNodes.length) li.appendChild(extra);
    return li;
  }

  var EMPTY = 'No upcoming trips or events are listed right now. New trips are announced on the Arlington Birds email list.';

  // ---- home page: Coming up ----
  var home = document.getElementById('coming-up');
  if (home) {
    home.textContent = '';
    if (!upcoming.length) {
      home.appendChild(el('p', null, EMPTY));
    } else {
      var ul = el('ul', 'event-list');
      upcoming.slice(0, 4).forEach(function (e) { ul.appendChild(eventItem(e, false)); });
      home.appendChild(ul);
    }
  }

  // ---- calendar page ----
  var cal = document.getElementById('calendar');
  if (!cal) return;

  var listView = document.getElementById('list-view');
  var monthView = document.getElementById('month-view');
  var btnList = document.getElementById('view-list');
  var btnMonth = document.getElementById('view-month');

  // "Add to ... Calendar" buttons, shown only when configured in data/config.js
  var cfg = window.MBC_CONFIG || {};
  [['subscribe-google', cfg.subscribeGoogle, /^https:\/\/calendar\.google\.com\//i],
   ['subscribe-ical', cfg.subscribeIcal, /^webcal:\/\/calendar\.google\.com\//i]].forEach(function (s) {
    var a = document.getElementById(s[0]);
    if (a && typeof s[1] === 'string' && s[2].test(s[1])) { a.href = s[1]; a.hidden = false; }
  });

  // List view
  function drawList() {
    listView.textContent = '';
    if (!upcoming.length) { listView.appendChild(el('p', null, EMPTY)); return; }
    var group = null, key = '';
    upcoming.forEach(function (e) {
      var k = e.start.getFullYear() + '-' + e.start.getMonth();
      if (k !== key) {
        key = k;
        group = el('section', 'month-group');
        group.appendChild(el('h2', null, MON_LONG[e.start.getMonth()] + ' ' + e.start.getFullYear()));
        group.appendChild(el('ul', 'event-list'));
        listView.appendChild(group);
      }
      group.lastChild.appendChild(eventItem(e, true));
    });
  }

  // Month view
  var first = upcoming[0] ? upcoming[0].start : today;
  var viewY = first.getFullYear(), viewM = first.getMonth();
  var picked = upcoming[0] ? upcoming[0].i : null;

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function drawPanel() {
    var panel = document.getElementById('month-panel');
    panel.textContent = '';
    var e = null;
    events.forEach(function (x) { if (x.i === picked) e = x; });
    if (!e) { panel.hidden = true; return; }
    panel.hidden = false;
    panel.appendChild(el('div', 'when', DOW_LONG[e.start.getDay()] + ', ' + MON_LONG[e.start.getMonth()] + ' ' + e.start.getDate()));
    panel.appendChild(el('h3', null, e.title));
    panel.appendChild(el('p', null, subLine(e)));
    panel.appendChild(pill(e));
    if (e.note) panel.appendChild(el('span', 'flag', e.note));
    var d = detailNode(e);
    if (d) panel.appendChild(d);
  }
  function drawMonth() {
    document.getElementById('month-title').textContent = MON_LONG[viewM] + ' ' + viewY;
    var body = document.getElementById('grid-body');
    body.textContent = '';
    var start = new Date(viewY, viewM, 1);
    start.setDate(1 - start.getDay());
    var last = new Date(viewY, viewM + 1, 0);
    var days = Math.round((last - start) / 86400000) + 1; // rounded: a clock change shifts this by an hour
    var cells = Math.ceil(days / 7) * 7;
    for (var c = 0; c < cells; c++) {
      var day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + c);
      var other = day.getMonth() !== viewM;
      var cell = el('div', 'cell' + (other ? ' other' : '') + (sameDay(day, today) ? ' today' : ''));
      cell.appendChild(el('div', 'num', (other && day.getDate() === 1 ? MON[day.getMonth()] + ' ' : '') + day.getDate()));
      events.forEach(function (e) {
        if (!sameDay(e.start, day)) return;
        var b = el('button', 'chip chip--' + e.kind, e.title);
        b.type = 'button';
        b.setAttribute('aria-pressed', e.i === picked ? 'true' : 'false');
        b.setAttribute('aria-label', DOW_LONG[day.getDay()] + ' ' + MON_LONG[day.getMonth()] + ' ' + day.getDate() + ': ' + e.title + ' (' + KIND[e.kind] + ')');
        b.addEventListener('click', function () { picked = e.i; drawMonth(); drawPanel(); });
        cell.appendChild(b);
      });
      body.appendChild(cell);
    }
  }
  document.getElementById('prev-month').addEventListener('click', function () {
    viewM--; if (viewM < 0) { viewM = 11; viewY--; } drawMonth();
  });
  document.getElementById('next-month').addEventListener('click', function () {
    viewM++; if (viewM > 11) { viewM = 0; viewY++; } drawMonth();
  });

  // View switch (remembered on this device; also #list / #month in the address)
  function remember(v) { try { window.localStorage.setItem('mbc-view', v); } catch (err) { /* private mode */ } }
  function recall() { try { return window.localStorage.getItem('mbc-view'); } catch (err) { return null; } }
  function show(view, save) {
    var month = view === 'month';
    listView.hidden = month;
    monthView.hidden = !month;
    btnList.setAttribute('aria-pressed', month ? 'false' : 'true');
    btnMonth.setAttribute('aria-pressed', month ? 'true' : 'false');
    if (save) remember(month ? 'month' : 'list');
  }
  btnList.addEventListener('click', function () { show('list', true); });
  btnMonth.addEventListener('click', function () { show('month', true); });

  drawList();
  drawMonth();
  drawPanel();
  var hash = (window.location.hash || '').replace('#', '');
  show(hash === 'month' || hash === 'list' ? hash : (recall() || 'list'), false);
})();
