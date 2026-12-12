/* Pizza Papa: a Papa-style pizzeria shift. Original art and code. */
(function () {
  'use strict';

  var tops = ['pepperoni', 'sausage', 'mushroom', 'olive', 'onion', 'capsicum'];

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

  var cheeseSpots = [
    [-58, -42, 30], [-12, -64, 26], [40, -48, 30], [64, 2, 28],
    [26, 44, 30], [-28, 52, 28], [-70, 8, 26], [2, -6, 34], [8, -18, 22]
  ];

  window.PapaKitchen.create({
    slug: 'pizza-papa',
    title: 'Pizza Papa',
    tagline: 'Run the pizza counter: take the order, build the pie, bake it, cut six slices and serve before the customer walks out.',
    controls: [
      'Click ingredients to add them to the pizza',
      'Take it out of the oven in the green zone',
      'Click as the knife crosses each dashed guide'
    ],
    howto: [
      'Read the ticket on the left. It lists the sauce, cheese and toppings you need.',
      'Click an ingredient to add it. Click Undo to take one back.',
      'Press To oven, then take the pizza out while the bar is in the green zone.',
      'Click six times as the knife crosses a dashed guide, then serve.'
    ],
    tips: [
      'Match the ticket, bake well and cut evenly to earn five stars. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#f3e3c9',
      bar: '#2b1a12',
      card: '#fffaf0',
      ink: '#33241a',
      muted: '#8a7563',
      accent: '#d9532b',
      accent2: '#2f8f4e',
      wood: '#b97a3f',
      woodDark: '#8a5526'
    },
    baseWord: 'pizza',
    steps: ['Build', 'Bake', 'Cut', 'Serve'],
    hasCut: true,
    labels: { build: 'Toppings', cook: 'Bake', cut: 'Cut', speed: 'Speed' },
    bakeLabel: 'To oven →',
    takeOutLabel: 'Take it out',
    cols: 4,
    fills: ['sauce', 'cheese'],
    items: [
      { id: 'sauce', label: 'Sauce' },
      { id: 'cheese', label: 'Cheese' },
      { id: 'pepperoni', label: 'Pepperoni' },
      { id: 'sausage', label: 'Sausage' },
      { id: 'mushroom', label: 'Mushroom' },
      { id: 'olive', label: 'Olive' },
      { id: 'onion', label: 'Onion' },
      { id: 'capsicum', label: 'Capsicum' }
    ],

    name: function (id) {
      var map = {
        sauce: 'Tomato sauce', cheese: 'Cheese', pepperoni: 'Pepperoni',
        sausage: 'Sausage', mushroom: 'Mushroom', olive: 'Olive',
        onion: 'Onion', capsicum: 'Capsicum'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'sauce', n: 1 }, { id: 'cheese', n: 1 }];
      var many = Math.min(4, 1 + Math.floor(day / 2));
      var chosen = shuffle(tops).slice(0, many);
      for (var i = 0; i < chosen.length; i++) {
        items.push({ id: chosen[i], n: 2 + Math.floor(Math.random() * 3) });
      }
      return items;
    },

    demo: [
      ['pepperoni', -42, -34, 1.35], ['pepperoni', 38, -48, 1.2],
      ['pepperoni', 10, 34, 1.3], ['pepperoni', -58, 34, 1.1],
      ['olive', 58, 18, 1.2], ['olive', -18, -4, 1.1],
      ['mushroom', 44, -8, 1.2], ['mushroom', -46, 2, 1.1]
    ],

    drawBase: function (c, cx, cy, R, n) {
      c.fillStyle = '#2a1d15';
      circle(c, cx, cy, R + 16); c.fill();
      c.fillStyle = '#433022';
      circle(c, cx, cy, R + 11); c.fill();

      c.fillStyle = '#d9a662';
      circle(c, cx, cy, R); c.fill();
      c.fillStyle = '#eec78d';
      circle(c, cx, cy, R * 0.9); c.fill();

      if (n.sauce) {
        c.fillStyle = '#b8402c';
        circle(c, cx, cy, R * 0.84); c.fill();
        c.fillStyle = 'rgba(255,255,255,.09)';
        circle(c, cx - R * 0.2, cy - R * 0.24, R * 0.42); c.fill();
      }

      if (n.cheese) {
        c.save();
        c.globalAlpha = 0.93;
        c.fillStyle = '#f7d98a';
        circle(c, cx, cy, R * 0.83); c.fill();
        c.restore();
        c.fillStyle = 'rgba(255,248,214,.55)';
        for (var i = 0; i < cheeseSpots.length; i++) {
          var s = cheeseSpots[i];
          circle(c, cx + s[0] * R / 118 * 0.86, cy + s[1] * R / 118 * 0.86, s[2] * R / 118 * 0.55);
          c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,.18)';
        circle(c, cx - R * 0.22, cy - R * 0.3, R * 0.2); c.fill();
      }

      c.strokeStyle = 'rgba(120,70,20,.25)';
      c.lineWidth = Math.max(1, R * 0.02);
      circle(c, cx, cy, R * 0.86); c.stroke();
    },

    drawItem: function (c, id, x, y, s) {
      var r = 15 * s;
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
        c.fillStyle = '#a32c22';
        circle(c, x, y, r); c.fill();
        c.fillStyle = '#cf4a36';
        circle(c, x, y, r * 0.82); c.fill();
        c.fillStyle = '#8d221a';
        circle(c, x - r * 0.32, y - r * 0.2, r * 0.13); c.fill();
        circle(c, x + r * 0.28, y + r * 0.24, r * 0.12); c.fill();
      } else if (id === 'sausage') {
        var pts = [[-0.45, -0.2, 0.55], [0.35, -0.35, 0.5], [0.1, 0.4, 0.6]];
        c.fillStyle = '#8b5a33';
        for (var i = 0; i < pts.length; i++) {
          circle(c, x + pts[i][0] * r, y + pts[i][1] * r, pts[i][2] * r); c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,.16)';
        circle(c, x - r * 0.5, y - r * 0.3, r * 0.16); c.fill();
      } else if (id === 'mushroom') {
        c.fillStyle = '#e9d6b4';
        c.beginPath();
        c.ellipse(x, y - r * 0.15, r * 0.95, r * 0.62, 0, Math.PI, 0);
        c.fill();
        c.fillStyle = '#d3bb95';
        c.fillRect(x - r * 0.22, y - r * 0.15, r * 0.44, r * 0.8);
      } else if (id === 'olive') {
        c.strokeStyle = '#3b2f2a';
        c.lineWidth = Math.max(1.5, r * 0.42);
        circle(c, x, y, r * 0.6); c.stroke();
        c.fillStyle = '#4d3f39';
        circle(c, x - r * 0.12, y - r * 0.15, r * 0.16); c.fill();
      } else if (id === 'onion') {
        c.strokeStyle = '#c9a7d6';
        c.lineWidth = Math.max(1.5, r * 0.24);
        c.beginPath();
        c.arc(x, y, r * 0.7, 0.2, 2.2); c.stroke();
        c.beginPath();
        c.arc(x + r * 0.2, y + r * 0.1, r * 0.45, 2.4, 4.6); c.stroke();
      } else if (id === 'capsicum') {
        c.strokeStyle = '#4f8f3a';
        c.lineWidth = Math.max(2, r * 0.3);
        c.beginPath();
        c.arc(x, y, r * 0.62, 0.4, 2.9); c.stroke();
      }
    }
  });
})();
