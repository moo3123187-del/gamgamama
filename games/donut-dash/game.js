/* Donut Dash: a donut shop shift in the style of the classic order games.
   Fill, fry, glaze and decorate. Original art and code. */
(function () {
  'use strict';

  function circle(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    c.closePath();
  }

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  var FILL = {
    cream: '#fdf3e0', jelly: '#c92a4d', custard: '#f2d27a', choco: '#5e3a28',
    apple: '#d9a441', lemon: '#f2e070', jam: '#a81e4d', hazelnut: '#8b5a33'
  };
  var FILL_LIST = ['cream', 'jelly', 'custard', 'choco', 'apple', 'lemon', 'jam', 'hazelnut'];
  var GLAZE = ['sugar', 'chocglaze', 'pinkglaze', 'maple', 'sprinkles', 'coconut', 'nuts'];

  window.PapaKitchen.create({
    slug: 'donut-dash',
    title: 'Donut Dash',
    tagline: 'Fill and fry the donuts, then glaze and decorate them to match the ticket before the queue runs out of patience.',
    controls: [
      'Click an item to add it to the donut',
      'Fry it, then lift the basket in the green zone',
      'Glaze it and add the toppings, then serve'
    ],
    howto: [
      'Read the ticket on the left. It lists the dough, fillings, glazes and toppings.',
      'Click the dough to start a donut, then click the filling you need.',
      'Press Fry, then press Lift the basket while the bar is in the green zone.',
      'Now add the glazes and the toppings from the ticket.',
      'Serve the donut. A full match gives five stars and the best tip.'
    ],
    tips: [
      'Glaze and toppings are added at the second counter, after frying. The ticket must match line by line.'
    ],
    palette: {
      bg: '#fbefdc', bar: '#3a2418', card: '#fffdf7', ink: '#3a2418',
      muted: '#9a7f66', accent: '#e0742c', accent2: '#4d9a56',
      wood: '#dda76a', woodDark: '#a9713f'
    },
    baseWord: 'donut',
    spread: 0.42,
    radius: 112,
    machine: 'fryer',
    finishKind: 'top',
    cookTime: 5.5,
    cookLabel: 'Fry →',
    stopLabel: 'Lift the basket',
    serveLabel: 'Serve →',
    cols: 5,
    fills: ['dough'],
    items: [
      { id: 'dough', label: 'Dough' },
      { id: 'cream', label: 'Cream' },
      { id: 'jelly', label: 'Jelly' },
      { id: 'custard', label: 'Custard' },
      { id: 'choco', label: 'Chocolate' },
      { id: 'apple', label: 'Apple' },
      { id: 'lemon', label: 'Lemon' },
      { id: 'jam', label: 'Strawberry jam' },
      { id: 'hazelnut', label: 'Hazelnut' }
    ],
    finishingItems: [
      { id: 'sugar', label: 'Sugar glaze' },
      { id: 'chocglaze', label: 'Choc glaze' },
      { id: 'pinkglaze', label: 'Pink glaze' },
      { id: 'maple', label: 'Maple glaze' },
      { id: 'sprinkles', label: 'Sprinkles' },
      { id: 'coconut', label: 'Coconut' },
      { id: 'nuts', label: 'Chopped nuts' }
    ],

    name: function (id) {
      var map = {
        dough: 'Yeast dough', cream: 'Cream filling', jelly: 'Jelly filling',
        custard: 'Custard filling', choco: 'Chocolate filling', apple: 'Apple filling',
        lemon: 'Lemon filling', jam: 'Strawberry jam', hazelnut: 'Hazelnut spread',
        sugar: 'Sugar glaze', chocglaze: 'Chocolate glaze', pinkglaze: 'Pink glaze',
        maple: 'Maple glaze', sprinkles: 'Sprinkles', coconut: 'Coconut', nuts: 'Chopped nuts'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'dough', n: 1 }];
      var fill = pick(FILL_LIST);
      items.push({ id: fill, n: 1 });
      var glazes = shuffle(['sugar', 'chocglaze', 'pinkglaze', 'maple'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 4)));
      var i;
      for (i = 0; i < glazes.length; i++) items.push({ id: glazes[i], n: 1 });
      var tops = shuffle(['sprinkles', 'coconut', 'nuts']).slice(0, Math.min(2, Math.floor(day / 2)));
      for (i = 0; i < tops.length; i++) items.push({ id: tops[i], n: 1 });
      return items;
    },

    demo: [
      ['cream', -10, 4, 1.15], ['sugar', -6, -8, 1.25],
      ['chocglaze', 6, -4, 1.1], ['sprinkles', -20, 16, 1.2],
      ['nuts', 22, -22, 1.15], ['coconut', 18, 22, 1.1]
    ],

    drawBase: function (c, cx, cy, R, n) {
      var filled = false, k;
      for (k in FILL) {
        if (n[k]) filled = true;
      }
      /* tray shadow */
      c.fillStyle = 'rgba(0,0,0,.10)';
      c.beginPath();
      c.ellipse(cx, cy + R * 0.82, R * 0.92, R * 0.16, 0, 0, Math.PI * 2);
      c.fill();

      /* fried dough ring, or a solid donut when it has a filling */
      c.beginPath();
      c.arc(cx, cy, R * 0.9, 0, Math.PI * 2);
      if (!filled) c.arc(cx, cy, R * 0.32, 0, Math.PI * 2, true);
      var g = c.createRadialGradient(cx - R * 0.28, cy - R * 0.34, R * 0.15, cx, cy, R);
      g.addColorStop(0, '#f0c078');
      g.addColorStop(0.6, '#dda45a');
      g.addColorStop(1, '#b97a38');
      c.fillStyle = g;
      c.fill();

      /* fried edge and crumb texture */
      c.strokeStyle = 'rgba(120,70,25,.32)';
      c.lineWidth = Math.max(2, R * 0.03);
      c.beginPath();
      c.arc(cx, cy, R * 0.9 - R * 0.015, 0, Math.PI * 2);
      c.stroke();
      if (!filled) {
        c.strokeStyle = 'rgba(120,70,25,.28)';
        c.beginPath();
        c.arc(cx, cy, R * 0.33 + R * 0.015, 0, Math.PI * 2);
        c.stroke();
      }

      c.save();
      c.globalAlpha = 0.2;
      c.fillStyle = '#7a4a1c';
      for (var i = 0; i < 46; i++) {
        var a = i * 2.399, rr2 = 0.36 + ((i * 17) % 100) / 100 * 0.5;
        if (filled) rr2 = ((i * 17) % 100) / 100 * 0.82;
        circle(c, cx + Math.cos(a) * R * rr2, cy + Math.sin(a) * R * rr2, R * 0.012 + 1);
        c.fill();
      }
      c.restore();

      /* soft top light */
      c.save();
      c.globalAlpha = 0.22;
      c.strokeStyle = '#fff6df';
      c.lineWidth = Math.max(2, R * 0.06);
      c.beginPath();
      c.arc(cx, cy, R * 0.72, -2.5, -1.1);
      if (!filled) c.stroke();
      c.restore();

      if (filled) {
        c.fillStyle = 'rgba(255,255,255,.10)';
        circle(c, cx - R * 0.2, cy - R * 0.28, R * 0.3);
        c.fill();
      }
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      if (id === 'dough') {
        c.strokeStyle = '#e0b070';
        c.lineWidth = Math.max(3, r * 0.55);
        c.beginPath();
        c.arc(x, y, r * 0.62, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.35)';
        c.lineWidth = Math.max(1, r * 0.12);
        c.beginPath();
        c.arc(x, y, r * 0.62, -2.2, -0.8);
        c.stroke();
        return;
      }
      if (FILL[id]) {
        var col = FILL[id];
        c.fillStyle = 'rgba(0,0,0,.12)';
        circle(c, x + r * 0.08, y + r * 0.12, r * 0.92); c.fill();
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(x - r, y + r * 0.35);
        c.bezierCurveTo(x - r * 1.05, y - r * 0.85, x + r * 1.05, y - r * 0.85, x + r, y + r * 0.35);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.4)';
        c.beginPath();
        c.ellipse(x - r * 0.28, y - r * 0.3, r * 0.22, r * 0.11, -0.4, 0, Math.PI * 2);
        c.fill();
        if (id === 'apple' || id === 'jam') {
          c.fillStyle = 'rgba(120,40,20,.3)';
          for (i = 0; i < 4; i++) {
            circle(c, x + Math.cos(i * 1.9) * r * 0.4, y + Math.sin(i * 1.9) * r * 0.25, r * 0.09);
            c.fill();
          }
        }
        return;
      }
      if (id === 'sugar' || id === 'chocglaze' || id === 'pinkglaze' || id === 'maple') {
        var gcol = id === 'sugar' ? '#fdf8ec' : id === 'chocglaze' ? '#5a3524'
          : id === 'pinkglaze' ? '#f08bb0' : '#c58a3e';
        c.fillStyle = gcol;
        c.beginPath();
        c.moveTo(x - r * 1.5, y + r * 0.25);
        c.bezierCurveTo(x - r * 1.6, y - r * 1.0, x + r * 1.6, y - r * 1.0, x + r * 1.5, y + r * 0.25);
        c.closePath();
        c.fill();
        /* glossy highlight and a wavy edge */
        c.fillStyle = 'rgba(255,255,255,.42)';
        c.beginPath();
        c.ellipse(x - r * 0.45, y - r * 0.35, r * 0.4, r * 0.16, -0.35, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(90,50,20,.22)';
        c.lineWidth = Math.max(1.4, r * 0.09);
        c.beginPath();
        for (i = 0; i <= 6; i++) {
          var xx = x - r * 1.5 + i * r * 0.5;
          var yy = y + r * 0.25 + (i % 2 ? r * 0.16 : 0);
          if (i === 0) c.moveTo(xx, yy);
          else c.quadraticCurveTo(xx - r * 0.25, yy + r * 0.18, xx, yy);
        }
        c.stroke();
      } else if (id === 'sprinkles') {
        var sc = ['#e0559a', '#f2b322', '#38bdf8', '#4ade80', '#a855f7'];
        for (i = 0; i < 7; i++) {
          c.save();
          c.translate(x + Math.cos(i * 1.6) * r * 0.65, y + Math.sin(i * 1.6) * r * 0.5);
          c.rotate(i * 1.1 + (rot || 0));
          c.fillStyle = sc[i % sc.length];
          c.fillRect(-r * 0.2, -r * 0.07, r * 0.4, r * 0.14);
          c.restore();
        }
      } else if (id === 'coconut') {
        c.strokeStyle = '#fdfbf4';
        c.lineWidth = Math.max(1.2, r * 0.1);
        for (i = 0; i < 8; i++) {
          var ca = i * 0.85;
          c.beginPath();
          c.moveTo(x + Math.cos(ca) * r * 0.2, y + Math.sin(ca) * r * 0.18);
          c.lineTo(x + Math.cos(ca) * r * 0.8, y + Math.sin(ca) * r * 0.6);
          c.stroke();
        }
      } else if (id === 'nuts') {
        c.fillStyle = '#a9764a';
        for (i = 0; i < 6; i++) {
          c.save();
          c.translate(x + Math.cos(i * 1.7) * r * 0.55, y + Math.sin(i * 1.7) * r * 0.45);
          c.rotate(i * 0.8);
          c.beginPath();
          c.ellipse(0, 0, r * 0.2, r * 0.12, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        c.fillStyle = '#c99a5c';
        circle(c, x, y - r * 0.1, r * 0.12); c.fill();
      }
    }
  });
})();
