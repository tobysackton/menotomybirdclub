/* Menotomy Bird Club — draws the birding spot cards from window.MBC_SPOTS (data/spots.js). */
(function () {
  'use strict';
  var box = document.getElementById('spots');
  var spots = window.MBC_SPOTS || [];
  if (!box) return;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function link(href, text) {
    if (!/^https?:\/\//i.test(href || '')) return null;
    var a = el('a', null, text);
    a.href = href;
    return a;
  }

  box.textContent = '';
  spots.forEach(function (s) {
    if (!s || !s.name) return;
    var card = el('article', 'spot');
    if (s.photo && /^assets\/img\/[\w.\-]+$/.test(s.photo)) {
      var img = el('img');
      img.src = s.photo;
      img.alt = s.name;
      img.loading = 'lazy';
      card.appendChild(img);
    }
    var body = el('div', 'spot-body');
    var head = el('div');
    head.appendChild(el('h2', null, s.name));
    if (s.town) head.appendChild(el('div', 'spot-town', s.town));
    body.appendChild(head);
    if (s.text) body.appendChild(el('p', null, s.text));
    if (s.photo && s.credit) body.appendChild(el('div', 'spot-credit', s.credit));
    var links = el('div', 'spot-links-row');
    var g = link(s.guide, 'Directions and parking');
    var e = link(s.ebird, 'Recent sightings on eBird');
    if (g) links.appendChild(g);
    if (e) links.appendChild(e);
    if (links.childNodes.length) body.appendChild(links);
    card.appendChild(body);
    box.appendChild(card);
  });
})();
