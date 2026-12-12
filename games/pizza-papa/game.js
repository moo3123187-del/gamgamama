/* Pizza Papa: a full pizzeria shift, in the style of the classic order games.
   Spread the sauce, place every topping, bake it, cut eight slices, serve.
   Original art and code. */
(function () {
  'use strict';

  var GRID = 22;
  var tops = ['pepperoni', 'sausage', 'mushroom', 'olive', 'onion', 'capsicum', 'bacon', 'pineapple'];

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

  function sauceCoverage(paint) {
    var g = paint && paint.sauce, n = 0, i;
    if (!g) return 0;
    for (i = 0; i < g.length; i++) if (g[i] > 0.35) n++;
    return n / g.length;
  }

  var cheeseSpots = [
    [-58, -42, 30], [-12, -64, 26], [40, -48, 30], [64, 2, 28],
    [26, 44, 30], [-28, 52, 28], [-70, 8, 26], [2, -6, 34], [8, -18, 22]
  ];

  window.PapaKitchen.create({
    slug: 'pizza-papa',
    title: 'Pizza Papa',
    tagline: 'Take the order, spread the sauce, place every topping, bake it, cut eight even slices and serve before the customer walks out.',
    controls: [
      'Click an ingredient, then click or drag on the pizza',
      'Take it out of the oven in the green zone',
      'Drag the knife across the pizza to cut a slice'
    ],
    howto: [
      'Read the ticket on the left. It lists the sauce, cheese and toppings you need.',
      'Click Sauce, then drag across the dough until the ticket shows 100%.',
      'Click Cheese and the toppings. Each click drops one piece where you point.',
      'Press To oven, then press Take it out while the bar is in the green zone.',
      'Drag the knife across the pizza eight times, following the dashed guides. Then serve.'
    ],
    tips: [
      'Full sauce, even toppings and a clean bake give five stars. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#f6e6cb', bar: '#2b1a12', card: '#fffaf0', ink: '#33241a',
      muted: '#8a7563', accent: '#d9532b', accent2: '#2f8f4e',
      wood: '#c58a4a', woodDark: '#8a5526'
    },
    baseWord: 'dough',
    stationNames: null,
    machine: 'oven',
    finishKind: 'cut',
    cutSlices: 8,
    cookTime: 8,
    cookLabel: 'To oven →',
    stopLabel: 'Take it out',
    cutLabel: 'Cut here',
    cols: 5,
    radius: 112,
    fills: ['sauce', 'cheese'],
    paintItems: ['sauce'],
    items: [
      { id: 'sauce', label: 'Sauce', paint: true },
      { id: 'cheese', label: 'Cheese' },
      { id: 'pepperoni', label: 'Pepperoni' },
      { id: 'sausage', label: 'Sausage' },
      { id: 'mushroom', label: 'Mushroom' },
      { id: 'olive', label: 'Olive' },
      { id: 'onion', label: 'Onion' },
      { id: 'capsicum', label: 'Capsicum' },
      { id: 'bacon', label: 'Bacon' },
      { id: 'pineapple', label: 'Pineapple' }
    ],

    name: function (id) {
      var map = {
        sauce: 'Tomato sauce', cheese: 'Cheese', pepperoni: 'Pepperoni',
        sausage: 'Sausage', mushroom: 'Mushroom', olive: 'Olive',
        onion: 'Onion', capsicum: 'Capsicum', bacon: 'Bacon', pineapple: 'Pineapple'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'sauce', n: 1 }, { id: 'cheese', n: 1 }];
      var many = Math.min(5, 2 + Math.floor(day / 2));
      var chosen = shuffle(tops).slice(0, many);
      for (var i = 0; i < chosen.length; i++) {
        items.push({ id: chosen[i], n: 2 + Math.floor(Math.random() * 4) });
      }
      return items;
    },

    demo: [
      ['pepperoni', -44, -34, 1.15], ['pepperoni', 38, -46, 1.1],
      ['pepperoni', 12, 36, 1.12], ['pepperoni', -56, 32, 1.05],
      ['olive', 56, 16, 1.05], ['olive', -16, -2, 1],
      ['mushroom', 42, -8, 1.08], ['mushroom', -46, 4, 1],
      ['capsicum', 4, -66, 1], ['onion', 62, -30, 1]
    ],

    drawBase: function (c, cx, cy, R, n, paint) {
      /* pan: a thin dark rim with a metal shine */
      c.fillStyle = '#4a382a';
      circle(c, cx, cy + 1, R + 15); c.fill();
      c.fillStyle = '#b3946f';
      circle(c, cx, cy, R + 11); c.fill();
      c.fillStyle = '#c8ab86';
      circle(c, cx, cy, R + 6); c.fill();
      c.strokeStyle = 'rgba(255,240,210,.4)';
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(cx, cy, R + 13, Math.PI * 1.06, Math.PI * 1.62);
      c.stroke();

      /* dough edge with small bumps */
      c.fillStyle = '#c98d4f';
      circle(c, cx, cy, R + 2); c.fill();
      c.fillStyle = '#d9a662';
      circle(c, cx, cy, R); c.fill();
      for (var b = 0; b < 26; b++) {
        var a = b / 26 * Math.PI * 2;
        c.fillStyle = b % 2 ? '#d9a662' : '#ce975a';
        circle(c, cx + Math.cos(a) * R, cy + Math.sin(a) * R, R * 0.05 + 1); c.fill();
      }
      c.fillStyle = '#eec78d';
      circle(c, cx, cy, R * 0.9); c.fill();

      /* flour speckles */
      c.save();
      c.globalAlpha = 0.35;
      c.fillStyle = '#fff6dd';
      for (var s = 0; s < 40; s++) {
        var sa = s * 2.399, sr = ((s * 7) % 100) / 100;
        circle(c, cx + Math.cos(sa) * R * sr * 0.88, cy + Math.sin(sa) * R * sr * 0.88, R * 0.012 + 1);
        c.fill();
      }
      c.restore();

      /* sauce, painted by the player */
      var cov = sauceCoverage(paint);
      if (cov > 0.005) {
        var cell = (R * 2) / GRID, g = paint.sauce;
        for (var gy = 0; gy < GRID; gy++) {
          for (var gx = 0; gx < GRID; gx++) {
            var v = g ? g[gy * GRID + gx] : 0;
            if (v <= 0.02) continue;
            var px = cx + (gx + 0.5) / GRID * R * 2 - R;
            var py = cy + (gy + 0.5) / GRID * R * 2 - R;
            c.fillStyle = v > 0.42 ? '#b8402c' : 'rgba(184,64,44,.55)';
            circle(c, px, py, cell * (0.55 + v * 0.5));
            c.fill();
          }
        }
        c.save();
        c.globalAlpha = 0.13;
        c.fillStyle = '#ffe1c9';
        for (var h = 0; h < 9; h++) {
          var ha = h * 2.1;
          circle(c, cx + Math.cos(ha) * R * 0.42, cy + Math.sin(ha) * R * 0.42, R * 0.1);
          c.fill();
        }
        c.restore();
      } else if (n.sauce) {
        c.fillStyle = '#b8402c';
        circle(c, cx, cy, R * 0.84); c.fill();
        c.fillStyle = 'rgba(255,255,255,.09)';
        circle(c, cx - R * 0.2, cy - R * 0.24, R * 0.42); c.fill();
      }

      if (n.cheese) {
        c.save();
        c.globalAlpha = 0.92;
        c.fillStyle = '#f7d98a';
        circle(c, cx, cy, R * 0.84); c.fill();
        c.restore();
        c.fillStyle = 'rgba(255,248,214,.6)';
        for (var i = 0; i < cheeseSpots.length; i++) {
          var sp = cheeseSpots[i];
          circle(c, cx + sp[0] * R / 118 * 0.86, cy + sp[1] * R / 118 * 0.86, sp[2] * R / 118 * 0.55);
          c.fill();
        }
        /* cheese drips over the crust */
        c.fillStyle = 'rgba(247,217,138,.9)';
        for (var d = 0; d < 7; d++) {
          var da = d * 0.9 + 0.3;
          circle(c, cx + Math.cos(da) * R * 0.9, cy + Math.sin(da) * R * 0.9, R * 0.055);
          c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,.2)';
        circle(c, cx - R * 0.22, cy - R * 0.3, R * 0.2); c.fill();
      }

      c.strokeStyle = 'rgba(120,70,20,.22)';
      c.lineWidth = Math.max(1, R * 0.018);
      circle(c, cx, cy, R * 0.87); c.stroke();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s;
      var i;
      c.save();
      if (rot) {
        c.translate(x, y);
        c.rotate(rot * 0.35);
        x = 0; y = 0;
      }
      if (id === 'sauce') {
        c.fillStyle = '#b8402c';
        circle(c, x, y, r); c.fill();
        c.fillStyle = 'rgba(255,255,255,.2)';
        circle(c, x - r * 0.3, y - r * 0.3, r * 0.35); c.fill();
      } else if (id === 'cheese') {
        c.fillStyle = '#f6d67f';
        circle(c, x, y, r); c.fill();
        c.fillStyle = 'rgba(255,255,255,.45)';
        circle(c, x - r * 0.3, y - r * 0.32, r * 0.32); c.fill();
      } else if (id === 'pepperoni') {
        c.fillStyle = '#8d221a';
        circle(c, x, y, r); c.fill();
        c.fillStyle = '#c0402c';
        circle(c, x, y, r * 0.86); c.fill();
        c.fillStyle = '#9d2a1d';
        for (i = 0; i < 5; i++) {
          circle(c, x + Math.cos(i * 1.7) * r * 0.45, y + Math.sin(i * 1.7) * r * 0.45, r * 0.1);
          c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,.16)';
        circle(c, x - r * 0.3, y - r * 0.3, r * 0.2); c.fill();
      } else if (id === 'sausage') {
        var pts = [[-0.42, -0.22, 0.52], [0.34, -0.34, 0.46], [0.06, 0.38, 0.54]];
        c.fillStyle = '#8b5a33';
        for (i = 0; i < pts.length; i++) {
          circle(c, x + pts[i][0] * r, y + pts[i][1] * r, pts[i][2] * r); c.fill();
        }
        c.fillStyle = '#a9764a';
        circle(c, x - r * 0.1, y - r * 0.1, r * 0.3); c.fill();
        c.fillStyle = 'rgba(255,255,255,.18)';
        circle(c, x - r * 0.5, y - r * 0.3, r * 0.14); c.fill();
      } else if (id === 'mushroom') {
        c.fillStyle = '#e9d6b4';
        c.beginPath();
        c.ellipse(x, y - r * 0.1, r * 0.95, r * 0.66, 0, Math.PI, 0);
        c.fill();
        c.fillStyle = '#d3bb95';
        c.fillRect(x - r * 0.2, y - r * 0.12, r * 0.42, r * 0.78);
        c.fillStyle = '#f7ead0';
        c.beginPath();
        c.ellipse(x - r * 0.2, y - r * 0.24, r * 0.3, r * 0.16, -0.3, Math.PI, 0);
        c.fill();
      } else if (id === 'olive') {
        c.fillStyle = '#3b2f2a';
        circle(c, x, y, r * 0.76); c.fill();
        c.fillStyle = '#c9a35a';
        circle(c, x, y, r * 0.5); c.fill();
        c.fillStyle = '#2b211d';
        circle(c, x, y, r * 0.3); c.fill();
      } else if (id === 'onion') {
        c.strokeStyle = '#d4b2de';
        c.lineWidth = Math.max(1.6, r * 0.24);
        c.beginPath();
        c.arc(x, y, r * 0.68, 0.2, 2.2); c.stroke();
        c.strokeStyle = '#b98fc9';
        c.beginPath();
        c.arc(x + r * 0.18, y + r * 0.1, r * 0.42, 2.4, 4.6); c.stroke();
      } else if (id === 'capsicum') {
        c.strokeStyle = '#3f7f2f';
        c.lineWidth = Math.max(2.4, r * 0.34);
        c.beginPath();
        c.arc(x, y, r * 0.6, 0.35, 3.0); c.stroke();
        c.strokeStyle = '#63a94c';
        c.lineWidth = Math.max(1.4, r * 0.16);
        c.beginPath();
        c.arc(x - 1, y - 1, r * 0.56, 0.45, 2.9); c.stroke();
      } else if (id === 'bacon') {
        c.fillStyle = '#a33c32';
        c.beginPath();
        c.moveTo(x - r, y - r * 0.25);
        c.quadraticCurveTo(x, y - r * 0.6, x + r, y - r * 0.1);
        c.lineTo(x + r * 0.9, y + r * 0.2);
        c.quadraticCurveTo(x, y - 2, x - r * 0.9, y + r * 0.2);
        c.closePath();
        c.fill();
        c.strokeStyle = '#d98b73';
        c.lineWidth = Math.max(1.2, r * 0.16);
        c.beginPath();
        c.moveTo(x - r * 0.85, y - r * 0.08);
        c.quadraticCurveTo(x, y - r * 0.38, x + r * 0.85, y - r * 0.02);
        c.stroke();
      } else if (id === 'pineapple') {
        c.fillStyle = '#f2c14e';
        c.beginPath();
        c.moveTo(x, y - r * 0.85);
        c.lineTo(x + r * 0.8, y);
        c.lineTo(x, y + r * 0.85);
        c.lineTo(x - r * 0.8, y);
        c.closePath();
        c.fill();
        c.fillStyle = '#f7d878';
        c.beginPath();
        c.moveTo(x, y - r * 0.45);
        c.lineTo(x + r * 0.42, y);
        c.lineTo(x, y + r * 0.45);
        c.lineTo(x - r * 0.42, y);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
  });
})();
