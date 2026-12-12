/* Mocha Bar: pull a shot, add the milk and flavours, then finish the cup.
   Original art and code. */
(function () {
  'use strict';

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function circle(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    c.closePath();
  }

  window.PapaKitchen.create({
    slug: 'mocha-bar',
    title: 'Mocha Bar',
    tagline: 'Pull the espresso, steam the milk, stir in a flavour and finish the cup with foam and dust before the morning rush is over.',
    controls: [
      'Click the shot, milk and flavour to add them',
      'Stop the brew in the green zone',
      'Add the finishing touches, then serve'
    ],
    howto: [
      'Read the ticket on the left. It lists the shot, the milk and the flavour.',
      'Click Espresso first, then the milk and the flavour syrup.',
      'Press Brew, then stop the machine while the bar is in the green zone.',
      'Add the milk foam, whipped cream, cocoa or drizzle from the ticket.',
      'Serve the drink. A full, exact order gives five stars.'
    ],
    tips: [
      'Never skip the shot. A clean brew and every finishing touch make the biggest tip.'
    ],
    palette: {
      bg: '#efe2d3', bar: '#2c1c14', card: '#fffaf3', ink: '#30211a',
      muted: '#8a7768', accent: '#a2653a', accent2: '#3f7f6a',
      wood: '#c9a989', woodDark: '#a5825f'
    },
    baseWord: 'cup',
    spread: 0.42,
    radius: 112,
    machine: 'brew',
    finishKind: 'top',
    cookTime: 6,
    cookLabel: 'Brew →',
    stopLabel: 'Stop the shot',
    serveLabel: 'Serve →',
    cols: 5,
    fills: ['espresso', 'milk', 'oat'],
    items: [
      { id: 'espresso', label: 'Espresso' },
      { id: 'milk', label: 'Milk' },
      { id: 'oat', label: 'Oat milk' },
      { id: 'caramel', label: 'Caramel' },
      { id: 'vanilla', label: 'Vanilla' },
      { id: 'hazelnut', label: 'Hazelnut' },
      { id: 'mocha', label: 'Mocha' },
      { id: 'chai', label: 'Chai' }
    ],
    finishingItems: [
      { id: 'foam', label: 'Foam' },
      { id: 'cream', label: 'Cream' },
      { id: 'cocoa', label: 'Cocoa' },
      { id: 'drizzle', label: 'Drizzle' },
      { id: 'cinnamon', label: 'Cinnamon' }
    ],

    name: function (id) {
      var map = {
        espresso: 'Espresso shot', milk: 'Steamed milk', oat: 'Oat milk',
        caramel: 'Caramel syrup', vanilla: 'Vanilla syrup', hazelnut: 'Hazelnut syrup',
        mocha: 'Mocha sauce', chai: 'Chai spice',
        foam: 'Milk foam', cream: 'Whipped cream', cocoa: 'Cocoa dust',
        drizzle: 'Caramel drizzle', cinnamon: 'Cinnamon stick'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'espresso', n: 1 }];
      var milks = ['milk', 'oat'];
      var flavours = ['caramel', 'vanilla', 'hazelnut', 'mocha', 'chai'];
      items.push({ id: day >= 4 ? milks[Math.floor(Math.random() * 2)] : 'milk', n: 1 });
      var chosen = shuffle(flavours).slice(0, day >= 3 ? 2 : 1);
      for (var i = 0; i < chosen.length; i++) items.push({ id: chosen[i], n: 1 });
      var tops = shuffle(['foam', 'cream', 'cocoa', 'drizzle', 'cinnamon'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      for (var j = 0; j < tops.length; j++) items.push({ id: tops[j], n: 1 });
      /* merge duplicate espresso rows */
      var out = [], seen = {}, k;
      for (k = 0; k < items.length; k++) {
        if (seen[items[k].id]) seen[items[k].id].n = Math.max(seen[items[k].id].n, items[k].n);
        else {
          seen[items[k].id] = items[k];
          out.push(items[k]);
        }
      }
      return out.slice(0, 7);
    },

    demo: [
      ['caramel', -20, -16, 1.15], ['foam', 20, -40, 1.35],
      ['cocoa', -26, 22, 1.25], ['cream', 30, 6, 1.2]
    ],

    drawBase: function (c, cx, cy, R, n) {
      var glassW = R * 0.62;
      var glassTop = cy - R * 0.88;
      var glassBottom = cy + R * 0.78;

      /* saucer */
      c.fillStyle = 'rgba(0,0,0,.10)';
      c.beginPath();
      c.ellipse(cx + 3, glassBottom + R * 0.2, R * 0.86, R * 0.16, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f2ece4';
      c.beginPath();
      c.ellipse(cx, glassBottom + R * 0.14, R * 0.82, R * 0.14, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(140,120,100,.35)';
      c.lineWidth = 2;
      c.stroke();

      /* handle */
      c.strokeStyle = 'rgba(190,205,208,.9)';
      c.lineWidth = Math.max(6, R * 0.1);
      c.beginPath();
      c.arc(cx + glassW + R * 0.02, cy - R * 0.06, R * 0.26, -1.25, 1.25);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.65)';
      c.lineWidth = Math.max(2, R * 0.035);
      c.beginPath();
      c.arc(cx + glassW + R * 0.02, cy - R * 0.06, R * 0.26, -1.1, 1.1);
      c.stroke();

      /* glass */
      c.fillStyle = 'rgba(225,238,240,.62)';
      c.beginPath();
      c.moveTo(cx - glassW, glassTop);
      c.lineTo(cx + glassW, glassTop);
      c.lineTo(cx + glassW * 0.86, glassBottom - R * 0.06);
      c.quadraticCurveTo(cx + glassW * 0.8, glassBottom, cx + glassW * 0.58, glassBottom);
      c.lineTo(cx - glassW * 0.58, glassBottom);
      c.quadraticCurveTo(cx - glassW * 0.8, glassBottom, cx - glassW * 0.86, glassBottom - R * 0.06);
      c.closePath();
      c.fill();

      /* the drink, only once something is in the cup */
      if (n.espresso || n.milk || n.oat) {
        var level = cy - R * 0.52;
        if (level < glassTop + 6) level = glassTop + 6;
        var col = '#3a2117';
        if (!n.espresso && n.milk) col = '#d9b48f';
        else if (!n.espresso && n.oat) col = '#e6d3b5';
        else if (n.oat && !n.milk) col = '#6b4a33';

        c.fillStyle = col;
        c.beginPath();
        c.moveTo(cx - glassW * 0.9, level);
        c.lineTo(cx + glassW * 0.9, level);
        c.lineTo(cx + glassW * 0.84, glassBottom - R * 0.08);
        c.quadraticCurveTo(cx + glassW * 0.78, glassBottom - R * 0.01, cx + glassW * 0.55, glassBottom - R * 0.01);
        c.lineTo(cx - glassW * 0.55, glassBottom - R * 0.01);
        c.quadraticCurveTo(cx - glassW * 0.78, glassBottom - R * 0.01, cx - glassW * 0.84, glassBottom - R * 0.08);
        c.closePath();
        c.fill();

        /* crema and a latte swirl */
        c.fillStyle = 'rgba(214,178,134,.85)';
        c.beginPath();
        c.ellipse(cx, level, glassW * 0.9, R * 0.08, 0, 0, Math.PI * 2);
        c.fill();
        if (n.milk || n.oat) {
          c.fillStyle = 'rgba(255,248,236,.55)';
          c.beginPath();
          c.ellipse(cx - glassW * 0.2, level + R * 0.01, glassW * 0.44, R * 0.03, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(255,248,236,.35)';
          c.beginPath();
          c.ellipse(cx + glassW * 0.34, level + R * 0.02, glassW * 0.2, R * 0.02, 0, 0, Math.PI * 2);
          c.fill();
        }
        if (n.mocha) {
          c.fillStyle = 'rgba(58,33,23,.4)';
          c.beginPath();
          c.ellipse(cx + glassW * 0.1, level - R * 0.005, glassW * 0.5, R * 0.025, 0, 0, Math.PI * 2);
          c.fill();
        }
      }

      /* glass shine and rim */
      c.fillStyle = 'rgba(255,255,255,.5)';
      c.fillRect(cx - glassW * 0.7, glassTop + R * 0.1, R * 0.06, R * 1.3);
      c.fillStyle = 'rgba(255,255,255,.28)';
      c.fillRect(cx + glassW * 0.52, glassTop + R * 0.2, R * 0.03, R * 1.1);
      c.strokeStyle = 'rgba(160,185,190,.7)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - glassW, glassTop);
      c.lineTo(cx + glassW, glassTop);
      c.stroke();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      var syrups = {
        caramel: ['#c48432', '#dda45f'],
        vanilla: ['#e8d3a8', '#f6e8c8'],
        hazelnut: ['#9a6234', '#b98048'],
        mocha: ['#4a2a1a', '#6b3f26'],
        chai: ['#c8763a', '#e09a5e']
      };
      c.save();
      if (rot) {
        c.translate(x, y);
        c.rotate(rot * 0.3);
        x = 0; y = 0;
      }
      if (id === 'espresso') {
        c.fillStyle = '#2e1a12';
        circle(c, x, y, r * 0.82);
        c.fill();
        c.fillStyle = '#c79a62';
        circle(c, x, y, r * 0.52);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.2)';
        circle(c, x - r * 0.3, y - r * 0.3, r * 0.16);
        c.fill();
      } else if (id === 'milk' || id === 'oat') {
        c.fillStyle = '#f4ead9';
        circle(c, x, y, r * 0.9);
        c.fill();
        c.fillStyle = 'rgba(220,196,166,.55)';
        circle(c, x + r * 0.2, y + r * 0.2, r * 0.55);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.7)';
        circle(c, x - r * 0.3, y - r * 0.32, r * 0.28);
        c.fill();
      } else if (syrups[id]) {
        var pair = syrups[id];
        c.fillStyle = pair[0];
        circle(c, x - r * 0.2, y + r * 0.12, r * 0.6);
        c.fill();
        c.fillStyle = pair[1];
        circle(c, x + r * 0.3, y - r * 0.16, r * 0.42);
        c.fill();
        c.strokeStyle = pair[0];
        c.lineWidth = Math.max(2, r * 0.18);
        c.beginPath();
        c.arc(x, y, r * 0.85, 0.4, 2.4);
        c.stroke();
      } else if (id === 'foam') {
        c.fillStyle = '#fffdf7';
        for (i = 0; i < 5; i++) {
          circle(c, x + Math.cos(i * 1.5) * r * 0.45, y + Math.sin(i * 1.5) * r * 0.3, r * 0.34);
          c.fill();
        }
        c.fillStyle = 'rgba(220,200,170,.4)';
        circle(c, x + r * 0.2, y + r * 0.4, r * 0.3);
        c.fill();
      } else if (id === 'cream') {
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.moveTo(x - r * 0.6, y + r * 0.5);
        c.quadraticCurveTo(x - r * 0.9, y - r * 0.4, x, y - r * 0.95);
        c.quadraticCurveTo(x + r * 0.9, y - r * 0.4, x + r * 0.6, y + r * 0.5);
        c.quadraticCurveTo(x, y + r * 0.15, x - r * 0.6, y + r * 0.5);
        c.fill();
        c.strokeStyle = 'rgba(220,200,170,.4)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x, y + r * 0.05, r * 0.4, 0.2, 2.9);
        c.stroke();
      } else if (id === 'cocoa') {
        c.fillStyle = '#4a2a18';
        for (i = 0; i < 9; i++) {
          circle(c, x + Math.cos(i * 2.2) * r * 0.62, y + Math.sin(i * 1.7) * r * 0.46, r * 0.07);
          c.fill();
        }
        c.fillStyle = 'rgba(74,42,24,.35)';
        circle(c, x, y, r * 0.7);
        c.fill();
      } else if (id === 'drizzle') {
        c.strokeStyle = '#c48432';
        c.lineWidth = Math.max(1.8, r * 0.16);
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(x - r * 0.9, y - r * 0.4 + i * r * 0.4);
          c.bezierCurveTo(x - r * 0.3, y - r * 0.7 + i * r * 0.4,
            x + r * 0.3, y - r * 0.1 + i * r * 0.4,
            x + r * 0.9, y - r * 0.35 + i * r * 0.4);
          c.stroke();
        }
      } else if (id === 'cinnamon') {
        c.strokeStyle = '#8b5a2b';
        c.lineWidth = Math.max(3, r * 0.34);
        c.beginPath();
        c.moveTo(x - r * 0.6, y + r * 0.7);
        c.lineTo(x + r * 0.6, y - r * 0.7);
        c.stroke();
        c.strokeStyle = '#b07a42';
        c.lineWidth = Math.max(1.4, r * 0.14);
        c.beginPath();
        c.moveTo(x - r * 0.35, y + r * 0.42);
        c.lineTo(x + r * 0.5, y - r * 0.55);
        c.stroke();
      }
      c.restore();
    }
  });
})();
