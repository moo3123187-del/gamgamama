/* Taco Truck: a taco stand shift in the style of the classic order games.
   Warm the shell, load the filling, cook it and finish with fresh toppings.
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

  function shellPath(c, cx, cy, R) {
    c.beginPath();
    c.moveTo(cx - R, cy - R * 0.3);
    c.quadraticCurveTo(cx - R * 0.98, cy + R * 0.9, cx, cy + R * 0.95);
    c.quadraticCurveTo(cx + R * 0.98, cy + R * 0.9, cx + R, cy - R * 0.3);
    c.lineTo(cx + R * 0.78, cy - R * 0.26);
    c.quadraticCurveTo(cx + R * 0.74, cy + R * 0.52, cx, cy + R * 0.62);
    c.quadraticCurveTo(cx - R * 0.74, cy + R * 0.52, cx - R * 0.78, cy - R * 0.26);
    c.closePath();
  }

  window.PapaKitchen.create({
    slug: 'taco-truck',
    title: 'Taco Truck',
    tagline: 'Warm the tortilla, load the filling, cook it on the griddle and finish with fresh toppings before the queue gives up.',
    controls: [
      'Click an ingredient to add it',
      'Take it off the griddle in the green zone',
      'Add the fresh toppings, then serve'
    ],
    howto: [
      'Read the ticket on the left: the shell, the filling and the toppings.',
      'Click Shell and Taco meat first, then add the fillings from the bins.',
      'Press Cook, then press Take it off while the bar is in the green zone.',
      'Now add the lettuce, tomato, salsa and the rest of the toppings.',
      'Serve the taco. Exact counts and a clean cook earn five stars.'
    ],
    tips: [
      'Do not pile on extra pieces: every unmatched piece costs points. If the patience bar empties, the customer walks away.'
    ],
    palette: {
      bg: '#fff0d6', bar: '#2d1f16', card: '#fffaf0', ink: '#3a2a1c',
      muted: '#8a7563', accent: '#e04a2f', accent2: '#4e9a45',
      wood: '#d9a76a', woodDark: '#a3743c'
    },
    baseWord: 'taco',
    machine: 'griddle',
    finishKind: 'top',
    cookTime: 6,
    cookLabel: 'Cook →',
    stopLabel: 'Take it off',
    serveLabel: 'Serve →',
    cols: 5,
    radius: 108,
    spread: 0.33,
    fills: ['shell', 'meat'],
    items: [
      { id: 'shell', label: 'Shell' },
      { id: 'meat', label: 'Taco meat' },
      { id: 'chicken', label: 'Chicken' },
      { id: 'beef', label: 'Beef strips' },
      { id: 'beans', label: 'Beans' },
      { id: 'rice', label: 'Rice' },
      { id: 'cheese', label: 'Cheese' },
      { id: 'corn', label: 'Corn' },
      { id: 'jalapeno', label: 'Jalapeño' },
      { id: 'potato', label: 'Potato' }
    ],
    finishingItems: [
      { id: 'lettuce', label: 'Lettuce' },
      { id: 'tomato', label: 'Tomato' },
      { id: 'salsa', label: 'Salsa' },
      { id: 'sourcream', label: 'Sour cream' },
      { id: 'guacamole', label: 'Guacamole' },
      { id: 'lime', label: 'Lime' }
    ],

    name: function (id) {
      var map = {
        shell: 'Tortilla shell', meat: 'Taco meat', chicken: 'Chicken strips',
        beef: 'Beef strips', beans: 'Beans', rice: 'Rice', cheese: 'Cheese',
        corn: 'Corn', jalapeno: 'Jalapeño', potato: 'Potato',
        lettuce: 'Lettuce', tomato: 'Tomato', salsa: 'Salsa',
        sourcream: 'Sour cream', guacamole: 'Guacamole', lime: 'Lime'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'shell', n: 1 }, { id: 'meat', n: 1 }];
      var extras = ['chicken', 'beef', 'beans', 'rice', 'cheese', 'corn', 'jalapeno', 'potato'];
      var many = Math.min(3, 1 + Math.floor(day / 2));
      var chosen = shuffle(extras).slice(0, many);
      for (var i = 0; i < chosen.length; i++) {
        items.push({ id: chosen[i], n: 1 + Math.floor(Math.random() * 4) });
      }
      var tops = shuffle(['lettuce', 'tomato', 'salsa', 'sourcream', 'guacamole', 'lime'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      for (var j = 0; j < tops.length; j++) {
        items.push({ id: tops[j], n: 1 + Math.floor(Math.random() * 2) });
      }
      return items;
    },

    demo: [
      ['cheese', -38, -18, 1.05], ['corn', 30, 14, 1],
      ['chicken', 4, -34, 1], ['beef', 44, -14, 1],
      ['jalapeno', -22, 24, 1], ['rice', 18, 34, 1]
    ],

    drawBase: function (c, cx, cy, R, n) {
      c.fillStyle = 'rgba(0,0,0,.14)';
      c.beginPath();
      c.ellipse(cx, cy + R * 0.92, R * 0.86, R * 0.13, 0, 0, Math.PI * 2);
      c.fill();

      /* the folded shell */
      shellPath(c, cx, cy, R);
      c.fillStyle = n.shell ? '#e5a83f' : '#e9cd9b';
      c.fill();

      /* inner fold is darker */
      c.beginPath();
      c.moveTo(cx - R * 0.74, cy - R * 0.2);
      c.quadraticCurveTo(cx - R * 0.7, cy + R * 0.44, cx, cy + R * 0.54);
      c.quadraticCurveTo(cx + R * 0.7, cy + R * 0.44, cx + R * 0.74, cy - R * 0.2);
      c.closePath();
      c.fillStyle = n.shell ? '#c98a2c' : '#d6b981';
      c.fill();

      /* toasted speckles */
      if (n.shell) {
        c.save();
        c.globalAlpha = 0.45;
        c.fillStyle = '#a96f22';
        for (var s = 0; s < 26; s++) {
          var a = s * 2.399, rr2 = ((s * 13) % 100) / 100;
          var px = cx + Math.cos(a) * R * rr2 * 0.9;
          var py = cy + Math.sin(a) * R * rr2 * 0.62 + R * 0.12;
          if (Math.abs(px - cx) < R * 0.72 && py < cy + R * 0.55) continue;
          circle(c, px, py, R * 0.018 + 1);
          c.fill();
        }
        c.restore();
      }

      /* rim highlight */
      c.strokeStyle = 'rgba(255,255,255,.35)';
      c.lineWidth = Math.max(2, R * 0.028);
      c.beginPath();
      c.moveTo(cx - R * 0.98, cy - R * 0.3);
      c.quadraticCurveTo(cx - R * 0.96, cy + R * 0.88, cx, cy + R * 0.93);
      c.quadraticCurveTo(cx + R * 0.96, cy + R * 0.88, cx + R * 0.98, cy - R * 0.3);
      c.stroke();

      /* the meat filling sits in the fold */
      if (n.meat) {
        var pts = [[-0.44, 0.2, 0.2], [-0.16, 0.34, 0.22], [0.14, 0.3, 0.23],
          [0.42, 0.16, 0.19], [-0.3, 0.02, 0.17], [0.26, 0.0, 0.18], [0, 0.12, 0.2]];
        c.fillStyle = '#7a4726';
        c.beginPath();
        c.ellipse(cx, cy + R * 0.24, R * 0.62, R * 0.24, 0, 0, Math.PI * 2);
        c.fill();
        for (var p = 0; p < pts.length; p++) {
          circle(c, cx + pts[p][0] * R, cy + pts[p][1] * R, pts[p][2] * R);
          c.fill();
        }
        c.fillStyle = '#95603a';
        for (var q = 0; q < 7; q++) {
          circle(c, cx + Math.cos(q * 1.9) * R * 0.32, cy + R * 0.2 + Math.sin(q * 2.3) * R * 0.1, R * 0.07);
          c.fill();
        }
      }

      c.strokeStyle = 'rgba(120,70,20,.18)';
      c.lineWidth = 1.5;
      shellPath(c, cx, cy, R);
      c.stroke();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      if (id === 'shell') {
        c.fillStyle = '#e5a83f';
        c.beginPath();
        c.arc(x, y + r * 0.2, r * 0.85, Math.PI, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f6d08a';
        c.beginPath();
        c.arc(x, y + r * 0.2, r * 0.56, Math.PI, Math.PI * 2);
        c.fill();
      } else if (id === 'meat') {
        c.fillStyle = '#7a4726';
        circle(c, x - r * 0.3, y + r * 0.1, r * 0.42); c.fill();
        circle(c, x + r * 0.24, y - r * 0.06, r * 0.4); c.fill();
        circle(c, x + r * 0.02, y + r * 0.34, r * 0.34); c.fill();
        c.fillStyle = '#95603a';
        circle(c, x - r * 0.2, y - r * 0.1, r * 0.14); c.fill();
      } else if (id === 'chicken') {
        c.fillStyle = '#d9a45c';
        for (i = 0; i < 3; i++) {
          c.save();
          c.translate(x + (i - 1) * r * 0.46, y + Math.sin(i * 2) * r * 0.24);
          c.rotate(i * 0.7 - 0.4);
          c.beginPath();
          c.ellipse(0, 0, r * 0.4, r * 0.2, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        c.fillStyle = '#b57e3c';
        c.fillRect(x - r * 0.5, y + r * 0.1, r * 0.3, r * 0.08);
      } else if (id === 'beef') {
        c.fillStyle = '#8a4a34';
        for (i = 0; i < 3; i++) {
          c.save();
          c.translate(x + (i - 1) * r * 0.44, y + Math.cos(i * 2.1) * r * 0.26);
          c.rotate(i * 0.9 + 0.3);
          c.beginPath();
          c.ellipse(0, 0, r * 0.42, r * 0.16, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      } else if (id === 'beans') {
        c.fillStyle = '#8a5a3a';
        var bp = [[-0.4, 0.1], [-0.1, -0.2], [0.28, 0.16], [0.02, 0.3], [0.42, -0.14]];
        for (i = 0; i < bp.length; i++) {
          c.beginPath();
          c.ellipse(x + bp[i][0] * r, y + bp[i][1] * r, r * 0.2, r * 0.14, i * 0.6, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = '#a97a52';
        circle(c, x - r * 0.1, y - r * 0.2, r * 0.08); c.fill();
      } else if (id === 'rice') {
        c.fillStyle = '#f7f0dc';
        for (i = 0; i < 7; i++) {
          c.save();
          c.translate(x + Math.cos(i * 2.4) * r * 0.42, y + Math.sin(i * 2.4) * r * 0.34);
          c.rotate(i * 1.2);
          c.beginPath();
          c.ellipse(0, 0, r * 0.18, r * 0.08, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      } else if (id === 'cheese') {
        c.strokeStyle = '#f2bf45';
        c.lineWidth = Math.max(1.6, r * 0.16);
        for (i = 0; i < 4; i++) {
          c.beginPath();
          c.moveTo(x - r * 0.6 + i * r * 0.34, y - r * 0.34);
          c.lineTo(x - r * 0.76 + i * r * 0.34, y + r * 0.34);
          c.stroke();
        }
        c.strokeStyle = '#ffdd75';
        c.lineWidth = Math.max(1, r * 0.08);
        for (i = 0; i < 4; i++) {
          c.beginPath();
          c.moveTo(x - r * 0.6 + i * r * 0.34, y - r * 0.32);
          c.lineTo(x - r * 0.74 + i * r * 0.34, y + r * 0.3);
          c.stroke();
        }
      } else if (id === 'corn') {
        var cols = ['#f6c93f', '#e8b52c', '#ffdf7a'];
        for (i = 0; i < 5; i++) {
          c.fillStyle = cols[i % 3];
          circle(c, x + Math.cos(i * 2.2) * r * 0.42, y + Math.sin(i * 2.2) * r * 0.36, r * 0.17);
          c.fill();
        }
      } else if (id === 'jalapeno') {
        c.strokeStyle = '#3d7a33';
        c.lineWidth = Math.max(2, r * 0.26);
        c.beginPath();
        c.arc(x, y, r * 0.58, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = '#cfe6a0';
        circle(c, x, y, r * 0.3); c.fill();
        c.fillStyle = '#7d9c45';
        for (i = 0; i < 3; i++) {
          circle(c, x + Math.cos(i * 2.1) * r * 0.15, y + Math.sin(i * 2.1) * r * 0.15, r * 0.055);
          c.fill();
        }
      } else if (id === 'potato') {
        c.fillStyle = '#e0a93f';
        for (i = 0; i < 3; i++) {
          c.save();
          c.translate(x + (i - 1) * r * 0.4, y + Math.sin(i * 2.3) * r * 0.24);
          c.rotate(i * 0.5);
          c.fillRect(-r * 0.22, -r * 0.22, r * 0.44, r * 0.44);
          c.restore();
        }
        c.fillStyle = '#f6cf7a';
        c.fillRect(x - r * 0.3, y - r * 0.28, r * 0.2, r * 0.12);
      } else if (id === 'lettuce') {
        c.fillStyle = '#5aa844';
        for (i = 0; i < 4; i++) {
          var a = i * 1.6;
          c.beginPath();
          c.ellipse(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.3, r * 0.36, r * 0.2, a, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = '#7cc45c';
        circle(c, x, y, r * 0.2); c.fill();
      } else if (id === 'tomato') {
        c.fillStyle = '#d63a30';
        for (i = 0; i < 5; i++) {
          c.save();
          c.translate(x + Math.cos(i * 2.2) * r * 0.36, y + Math.sin(i * 2.2) * r * 0.3);
          c.rotate(i);
          c.fillRect(-r * 0.18, -r * 0.13, r * 0.36, r * 0.26);
          c.restore();
        }
        c.fillStyle = '#f59a8c';
        circle(c, x + r * 0.1, y - r * 0.1, r * 0.12); c.fill();
      } else if (id === 'salsa') {
        c.fillStyle = '#c8322b';
        circle(c, x - r * 0.2, y + r * 0.08, r * 0.52); c.fill();
        circle(c, x + r * 0.3, y - r * 0.1, r * 0.34); c.fill();
        c.fillStyle = '#e86a52';
        circle(c, x - r * 0.28, y - r * 0.06, r * 0.16); c.fill();
        c.fillStyle = '#8a2018';
        circle(c, x + r * 0.2, y + r * 0.2, r * 0.08); c.fill();
      } else if (id === 'sourcream') {
        c.fillStyle = '#fbf8ee';
        circle(c, x - r * 0.18, y + r * 0.1, r * 0.48); c.fill();
        circle(c, x + r * 0.26, y - r * 0.18, r * 0.3); c.fill();
        c.strokeStyle = '#fff';
        c.lineWidth = Math.max(2, r * 0.14);
        c.beginPath();
        c.arc(x, y, r * 0.56, 0.4, 2.4);
        c.stroke();
      } else if (id === 'guacamole') {
        c.fillStyle = '#6f9a35';
        circle(c, x - r * 0.22, y + r * 0.1, r * 0.5); c.fill();
        circle(c, x + r * 0.28, y - r * 0.12, r * 0.36); c.fill();
        c.fillStyle = '#8fb84a';
        circle(c, x - r * 0.26, y - r * 0.06, r * 0.17); c.fill();
        c.fillStyle = '#3f5f24';
        circle(c, x + r * 0.18, y + r * 0.2, r * 0.07); c.fill();
      } else if (id === 'lime') {
        c.fillStyle = '#4e9a45';
        c.beginPath();
        c.moveTo(x - r * 0.7, y + r * 0.4);
        c.arc(x, y, r * 0.8, Math.PI * 0.85, Math.PI * 0.15);
        c.closePath();
        c.fill();
        c.fillStyle = '#cfe89a';
        c.beginPath();
        c.moveTo(x - r * 0.52, y + r * 0.3);
        c.arc(x, y, r * 0.6, Math.PI * 0.86, Math.PI * 0.14);
        c.closePath();
        c.fill();
        c.strokeStyle = '#8fb84a';
        c.lineWidth = Math.max(1, r * 0.1);
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(x, y + r * 0.1);
          c.lineTo(x - r * 0.4 + i * r * 0.4, y + r * 0.62);
          c.stroke();
        }
      }
    }
  });
})();
