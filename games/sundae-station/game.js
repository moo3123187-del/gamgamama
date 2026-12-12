/* Sundae Station: a Papa-style ice cream shop shift. Original art and code. */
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
    slug: 'sundae-station',
    title: 'Sundae Station',
    tagline: 'Build sundaes to order: pick the scoops, add the mix-ins and toppings, blend it and serve before the queue gives up.',
    controls: [
      'Click an item to put it in the cup',
      'Stop the blender in the green zone',
      'Match every line of the order for a big tip'
    ],
    howto: [
      'Read the ticket on the left: it lists the scoops, mix-ins and toppings.',
      'Click an item to put it in the cup. Click Undo to remove one.',
      'Press Blend, then stop the blender while the bar is in the green zone.',
      'Serve the order. Exact orders earn more stars and bigger tips.'
    ],
    tips: [
      'Match every line of the ticket for a five star tip. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#eaf6f1',
      bar: '#133c3b',
      card: '#fffdfa',
      ink: '#173a3a',
      muted: '#6f8b88',
      accent: '#e0559a',
      accent2: '#2aa39a',
      wood: '#bfe0d8',
      woodDark: '#8dbdb2'
    },
    baseWord: 'cup',
    spread: 0.4,
    steps: ['Build', 'Blend', 'Serve'],
    hasCut: false,
    cookTime: 5.6,
    labels: { build: 'Scoops', cook: 'Blend', speed: 'Speed' },
    bakeLabel: 'Blend →',
    takeOutLabel: 'Stop blender',
    cols: 5,
    items: [
      { id: 'vanilla', label: 'Vanilla' },
      { id: 'chocolate', label: 'Chocolate' },
      { id: 'strawberry', label: 'Strawberry' },
      { id: 'cookie', label: 'Cookie' },
      { id: 'brownie', label: 'Brownie' },
      { id: 'berry', label: 'Berries' },
      { id: 'cream', label: 'Cream' },
      { id: 'cherry', label: 'Cherry' },
      { id: 'sprinkles', label: 'Sprinkles' },
      { id: 'fudge', label: 'Fudge' }
    ],

    name: function (id) {
      var map = {
        vanilla: 'Vanilla scoop', chocolate: 'Chocolate scoop', strawberry: 'Strawberry scoop',
        cookie: 'Cookie bits', brownie: 'Brownie', berry: 'Berries',
        cream: 'Whipped cream', cherry: 'Cherry', sprinkles: 'Sprinkles', fudge: 'Fudge sauce'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var flavors = shuffle(['vanilla', 'chocolate', 'strawberry']).slice(0, day >= 3 ? 2 : 1);
      var mixes = shuffle(['cookie', 'brownie', 'berry']).slice(0, Math.random() < 0.5 ? 1 : 2);
      var toppings = shuffle(['cream', 'cherry', 'sprinkles', 'fudge']).slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      var items = [], i;
      for (i = 0; i < flavors.length; i++) items.push({ id: flavors[i], n: 1 + Math.floor(Math.random() * 2) });
      for (i = 0; i < mixes.length; i++) items.push({ id: mixes[i], n: 1 + Math.floor(Math.random() * 2) });
      for (i = 0; i < toppings.length; i++) items.push({ id: toppings[i], n: 1 });
      return items;
    },

    demo: [
      ['vanilla', -22, -24, 1.2],
      ['chocolate', 32, -6, 1.1],
      ['strawberry', 2, 34, 1.15],
      ['cream', -8, -58, 1.4],
      ['cherry', 40, -50, 1.35],
      ['sprinkles', -46, 20, 1.35]
    ],

    drawBase: function (c, cx, cy, R) {
      c.fillStyle = 'rgba(0,0,0,.10)';
      circle(c, cx, cy + R * 0.06, R + 16); c.fill();
      c.fillStyle = '#ffffff';
      circle(c, cx, cy, R + 10); c.fill();
      c.fillStyle = '#f6ece2';
      circle(c, cx, cy, R); c.fill();
      c.fillStyle = '#fbf3ea';
      circle(c, cx, cy, R * 0.88); c.fill();
      c.strokeStyle = 'rgba(120,90,70,.10)';
      c.lineWidth = Math.max(2, R * 0.05);
      circle(c, cx, cy, R * 0.88); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.9)';
      c.lineWidth = Math.max(2, R * 0.05);
      circle(c, cx, cy, R * 0.94); c.stroke();
      c.strokeStyle = 'rgba(120,90,70,.16)';
      c.lineWidth = 1.5;
      circle(c, cx, cy, R + 10); c.stroke();
    },

    drawItem: function (c, id, x, y, s) {
      var r = 15 * s, i;
      if (id === 'vanilla' || id === 'chocolate' || id === 'strawberry') {
        r = 36 * s;
        var base = id === 'vanilla' ? '#f6ead2' : id === 'chocolate' ? '#6d4528' : '#f2a3b8';
        var light = id === 'vanilla' ? '#fdf8ec' : id === 'chocolate' ? '#8b5c38' : '#f9c2d0';
        c.fillStyle = base;
        circle(c, x, y, r); c.fill();
        c.fillStyle = light;
        circle(c, x - r * 0.24, y - r * 0.26, r * 0.6); c.fill();
        c.fillStyle = 'rgba(0,0,0,.08)';
        circle(c, x + r * 0.28, y + r * 0.3, r * 0.42); c.fill();
        if (id !== 'vanilla') {
          c.fillStyle = 'rgba(50,25,10,.22)';
          for (i = 0; i < 5; i++) {
            circle(c, x + Math.cos(i * 2.2) * r * 0.5, y + Math.sin(i * 2.2) * r * 0.5, r * 0.09);
            c.fill();
          }
        }
      } else if (id === 'cookie') {
        c.fillStyle = '#c68a4a';
        circle(c, x, y, r * 0.9); c.fill();
        c.fillStyle = '#3a2317';
        for (i = 0; i < 4; i++) {
          circle(c, x + Math.cos(i * 1.9) * r * 0.45, y + Math.sin(i * 1.9) * r * 0.45, r * 0.16);
          c.fill();
        }
      } else if (id === 'brownie') {
        c.save();
        c.translate(x, y);
        c.rotate(0.25);
        c.fillStyle = '#4a2c1e';
        c.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
        c.fillStyle = '#6b4230';
        c.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 0.3);
        c.restore();
      } else if (id === 'berry') {
        var cols = ['#d6336c', '#a61e4d', '#e64980'];
        for (i = 0; i < 3; i++) {
          c.fillStyle = cols[i];
          circle(c, x + (i - 1) * r * 0.55, y + (i % 2 ? -r * 0.25 : r * 0.22), r * 0.45);
          c.fill();
        }
      } else if (id === 'cream') {
        c.fillStyle = '#ffffff';
        circle(c, x - r * 0.4, y + r * 0.2, r * 0.55); c.fill();
        circle(c, x + r * 0.4, y + r * 0.2, r * 0.55); c.fill();
        circle(c, x, y - r * 0.3, r * 0.6); c.fill();
        c.fillStyle = 'rgba(0,0,0,.06)';
        circle(c, x, y + r * 0.5, r * 0.5); c.fill();
      } else if (id === 'cherry') {
        c.strokeStyle = '#3f6b2a';
        c.lineWidth = Math.max(1.5, r * 0.16);
        c.beginPath();
        c.moveTo(x, y - r * 0.5);
        c.quadraticCurveTo(x + r * 0.5, y - r * 1.3, x + r * 0.2, y - r * 1.4);
        c.stroke();
        c.fillStyle = '#c92a3d';
        circle(c, x, y + r * 0.05, r * 0.62); c.fill();
        c.fillStyle = 'rgba(255,255,255,.45)';
        circle(c, x - r * 0.2, y - r * 0.15, r * 0.16); c.fill();
      } else if (id === 'sprinkles') {
        var sc = ['#e0559a', '#f2b322', '#38bdf8', '#4ade80'];
        for (i = 0; i < 4; i++) {
          c.save();
          c.translate(x + (i - 1.5) * r * 0.45, y + Math.sin(i * 2) * r * 0.3);
          c.rotate(i * 0.9);
          c.fillStyle = sc[i];
          c.fillRect(-r * 0.22, -r * 0.07, r * 0.44, r * 0.14);
          c.restore();
        }
      } else if (id === 'fudge') {
        c.fillStyle = '#4a2a18';
        circle(c, x - r * 0.25, y + r * 0.1, r * 0.6); c.fill();
        circle(c, x + r * 0.35, y - r * 0.1, r * 0.45); c.fill();
        c.strokeStyle = '#4a2a18';
        c.lineWidth = Math.max(1.5, r * 0.18);
        c.beginPath();
        c.arc(x, y, r * 0.8, 0.6, 2.1);
        c.stroke();
      }
    }
  });
})();
