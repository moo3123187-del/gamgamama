/* The Cluckery: a fried chicken sandwich shop shift in the Papa style.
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

  function ellipse(c, x, y, rx, ry, rot) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
    c.closePath();
  }

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  /* a craggy breaded fillet */
  function fillet(c, cx, cy, rx, ry, base, dark, crumb) {
    var bumps = [
      [-0.94, 0.02, 0.44], [-0.7, -0.5, 0.4], [-0.3, -0.78, 0.42],
      [0.2, -0.82, 0.4], [0.66, -0.5, 0.42], [0.94, 0.0, 0.4],
      [0.72, 0.5, 0.42], [0.3, 0.8, 0.4], [-0.24, 0.82, 0.42],
      [-0.68, 0.52, 0.4]
    ];
    var i;
    c.fillStyle = dark;
    ellipse(c, cx, cy, rx, ry, 0);
    c.fill();
    for (i = 0; i < bumps.length; i++) {
      circle(c, cx + bumps[i][0] * rx * 0.96, cy + bumps[i][1] * ry * 0.96, bumps[i][2] * ry);
      c.fill();
    }
    c.fillStyle = base;
    ellipse(c, cx, cy - ry * 0.06, rx * 0.94, ry * 0.9, 0);
    c.fill();
    for (i = 0; i < bumps.length; i++) {
      circle(c, cx + bumps[i][0] * rx * 0.9, cy + bumps[i][1] * ry * 0.88 - ry * 0.06, bumps[i][2] * ry * 0.88);
      c.fill();
    }
    c.fillStyle = crumb;
    for (i = 0; i < 26; i++) {
      var a = i * 2.399, d = ((i * 13) % 100) / 100;
      circle(c, cx + Math.cos(a) * rx * d * 0.8, cy + Math.sin(a) * ry * d * 0.8, ry * 0.055 + 0.8);
      c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.2)';
    ellipse(c, cx - rx * 0.28, cy - ry * 0.42, rx * 0.34, ry * 0.2, -0.2);
    c.fill();
  }

  function drizzle(c, x, y, s, col) {
    var r = 15 * s;
    c.strokeStyle = col;
    c.lineWidth = Math.max(2, r * 0.24);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - r * 0.8, y - r * 0.2);
    for (var i = 0; i < 4; i++) {
      c.quadraticCurveTo(x - r * 0.5 + i * r * 0.45, y + (i % 2 ? r * 0.3 : -r * 0.36),
        x - r * 0.35 + i * r * 0.45, y - r * 0.04);
    }
    c.stroke();
  }

  window.PapaKitchen.create({
    slug: 'cluckery',
    title: 'The Cluckery',
    tagline: 'Fry the chicken, build the sandwich the ticket asks for, add the sauces and salad, and serve it hot before the queue gives up.',
    controls: [
      'Click a fillet and the toppings to build the sandwich',
      'Lift the basket out of the fryer in the green zone',
      'Add the sauces and salad, then serve'
    ],
    howto: [
      'Read the ticket. It lists the fillets, the fillings and the sauces.',
      'Click the bun, the fillet and each filling to stack the sandwich.',
      'Press Fry, then lift the basket while the bar is in the green zone.',
      'Add the sauces, lettuce, tomato and onion from the ticket.',
      'Serve the sandwich. Exact orders earn more stars and bigger tips.'
    ],
    tips: [
      'Stack every filling the ticket asks for. A clean fry and a full stack give five stars. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#fdf0d5', bar: '#3a2412', card: '#fffdf7', ink: '#33200f',
      muted: '#97775a', accent: '#e07a24', accent2: '#3f8f45',
      wood: '#c98d4f', woodDark: '#8a5526'
    },
    baseWord: 'sandwich',
    spread: 0.5,
    radius: 112,
    machine: 'fryer',
    finishKind: 'top',
    cookTime: 6.5,
    cookLabel: 'Fry →',
    stopLabel: 'Lift the basket',
    serveLabel: 'Serve →',
    cols: 5,
    fills: ['bun', 'fillet'],
    items: [
      { id: 'bun', label: 'Brioche bun' },
      { id: 'fillet', label: 'Chicken fillet' },
      { id: 'spicy', label: 'Spicy fillet' },
      { id: 'grilled', label: 'Grilled fillet' },
      { id: 'cheese', label: 'Cheese' },
      { id: 'bacon', label: 'Bacon' },
      { id: 'pickles', label: 'Pickles' },
      { id: 'slaw', label: 'Slaw' },
      { id: 'egg', label: 'Fried egg' }
    ],
    finishingItems: [
      { id: 'mayo', label: 'Mayo' },
      { id: 'hotsauce', label: 'Hot sauce' },
      { id: 'lettuce', label: 'Lettuce' },
      { id: 'tomato', label: 'Tomato' },
      { id: 'onion', label: 'Onion' },
      { id: 'ranch', label: 'Ranch' }
    ],

    name: function (id) {
      var map = {
        bun: 'Brioche bun', fillet: 'Chicken fillet', spicy: 'Spicy fillet',
        grilled: 'Grilled fillet', cheese: 'Cheese', bacon: 'Bacon',
        pickles: 'Pickles', slaw: 'Slaw', egg: 'Fried egg',
        mayo: 'Mayo', hotsauce: 'Hot sauce', lettuce: 'Lettuce',
        tomato: 'Tomato', onion: 'Onion', ranch: 'Ranch'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'bun', n: 1 }, { id: 'fillet', n: 1 }];
      var extras = shuffle(['spicy', 'grilled', 'cheese', 'bacon', 'pickles', 'slaw', 'egg'])
        .slice(0, Math.min(3, 1 + Math.floor(day / 2)));
      for (var i = 0; i < extras.length; i++) items.push({ id: extras[i], n: 1 });
      var sauces = shuffle(['mayo', 'hotsauce', 'lettuce', 'tomato', 'onion', 'ranch'])
        .slice(0, Math.min(3, 1 + Math.floor(day / 3)));
      for (var j = 0; j < sauces.length; j++) items.push({ id: sauces[j], n: 1 });
      return items;
    },

    demo: [
      ['cheese', -30, -34, 1], ['pickles', 26, -30, 1],
      ['bacon', -34, 18, 1.05], ['slaw', 30, 22, 1],
      ['lettuce', 0, 40, 1.1], ['tomato', -52, 34, 1]
    ],

    demoHero: function (c, cx, cy) {
      c.fillStyle = 'rgba(0,0,0,.12)';
      ellipse(c, cx, cy + 92, 120, 20, 0); c.fill();
      rr(c, cx - 118, cy + 26, 236, 44, 16); c.fillStyle = '#c98d4f'; c.fill();
      c.fillStyle = '#b4762f';
      rr(c, cx - 100, cy - 4, 200, 34, 14); c.fill();
      c.fillStyle = '#dda85c';
      rr(c, cx - 96, cy - 10, 192, 22, 11); c.fill();
      fillet(c, cx, cy - 26, 82, 30, '#dda85c', '#a86c2a', '#f2cf94');
      c.fillStyle = '#6aa84f';
      for (var i = 0; i < 5; i++) {
        circle(c, cx - 54 + i * 26, cy - 52 + (i % 2) * 6, 15); c.fill();
      }
      c.fillStyle = '#d9534f';
      circle(c, cx + 30, cy - 56, 15); c.fill();
      c.fillStyle = '#f2d98a';
      ellipse(c, cx - 46, cy - 54, 26, 9, -0.2); c.fill();
      c.fillStyle = '#b4762f';
      c.beginPath();
      c.ellipse(cx, cy - 76, 100, 30, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e0a85a';
      c.beginPath();
      c.ellipse(cx, cy - 78, 96, 26, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.7)';
      for (var s = 0; s < 9; s++) {
        ellipse(c, cx - 60 + s * 15, cy - 96 + Math.sin(s * 2) * 5, 3, 2, 0.3);
        c.fill();
      }
    },

    drawBase: function (c, cx, cy, R, n) {
      /* board */
      c.fillStyle = 'rgba(0,0,0,.12)';
      ellipse(c, cx, cy + R * 0.72, R * 0.92, R * 0.16, 0); c.fill();
      rr(c, cx - R * 0.9, cy + R * 0.16, R * 1.8, R * 0.5, 16);
      c.fillStyle = '#c98d4f'; c.fill();
      rr(c, cx - R * 0.86, cy + R * 0.2, R * 1.72, R * 0.4, 12);
      c.fillStyle = '#dba969'; c.fill();
      c.strokeStyle = 'rgba(120,70,30,.22)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - R * 0.78, cy + R * 0.3);
      c.lineTo(cx + R * 0.78, cy + R * 0.3);
      c.stroke();

      /* bottom bun */
      c.fillStyle = '#b4762f';
      rr(c, cx - R * 0.76, cy + R * 0.1, R * 1.52, R * 0.26, 12); c.fill();
      c.fillStyle = '#dda85c';
      rr(c, cx - R * 0.72, cy + R * 0.08, R * 1.44, R * 0.17, 9); c.fill();

      /* the breaded fillet */
      if (n.fillet) {
        fillet(c, cx, cy - R * 0.06, R * 0.68, R * 0.3, '#dda85c', '#a86c2a', '#f2cf94');
        /* crumbs on the board */
        c.fillStyle = 'rgba(168,108,42,.6)';
        for (var i = 0; i < 9; i++) {
          var a = i * 1.8;
          circle(c, cx + Math.cos(a) * R * 0.7, cy + R * 0.2 + Math.sin(a) * R * 0.06, 2.2);
          c.fill();
        }
      } else {
        c.fillStyle = 'rgba(120,70,30,.12)';
        ellipse(c, cx, cy - R * 0.02, R * 0.56, R * 0.2, 0); c.fill();
      }
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s;
      var i;
      if (id === 'bun') {
        c.fillStyle = '#b4762f';
        c.beginPath();
        c.ellipse(x, y, r * 1.5, r * 0.72, 0, Math.PI, Math.PI * 2);
        c.fill();
        c.fillStyle = '#e0a85a';
        c.beginPath();
        c.ellipse(x, y - r * 0.06, r * 1.42, r * 0.62, 0, Math.PI, Math.PI * 2);
        c.fill();
        return;
      }
      if (id === 'fillet' || id === 'spicy' || id === 'grilled') {
        var base = id === 'spicy' ? '#cf5330' : id === 'grilled' ? '#c98d4f' : '#dda85c';
        var dark = id === 'spicy' ? '#94301a' : id === 'grilled' ? '#8a5526' : '#a86c2a';
        fillet(c, x, y, 30 * s, 15 * s, base, dark,
          id === 'spicy' ? '#f0a273' : id === 'grilled' ? '#e6bb7d' : '#f2cf94');
        if (id === 'grilled') {
          c.strokeStyle = 'rgba(90,50,20,.5)';
          c.lineWidth = Math.max(1.4, r * 0.14);
          for (i = 0; i < 3; i++) {
            c.beginPath();
            c.moveTo(x - r * 1.1, y - r * 0.5 + i * r * 0.5);
            c.lineTo(x + r * 1.1, y - r * 0.7 + i * r * 0.5);
            c.stroke();
          }
        }
        return;
      }
      if (id === 'cheese') {
        c.fillStyle = '#f2b322';
        c.beginPath();
        c.moveTo(x - r * 1.3, y - r * 0.5);
        c.lineTo(x + r * 1.2, y - r * 0.55);
        c.lineTo(x + r * 1.0, y + r * 0.45);
        c.lineTo(x + r * 0.55, y + r * 0.2);
        c.lineTo(x + r * 0.2, y + r * 0.62);
        c.lineTo(x - r * 0.3, y + r * 0.25);
        c.lineTo(x - r * 0.75, y + r * 0.6);
        c.lineTo(x - r * 1.25, y + r * 0.3);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(255,246,190,.5)';
        c.fillRect(x - r * 1.0, y - r * 0.38, r * 1.6, r * 0.22);
        return;
      }
      if (id === 'bacon') {
        for (i = 0; i < 2; i++) {
          c.strokeStyle = i ? '#a33c32' : '#c0564a';
          c.lineWidth = Math.max(2.4, r * 0.42);
          c.beginPath();
          c.moveTo(x - r * 1.2, y - r * 0.3 + i * r * 0.5);
          c.quadraticCurveTo(x - r * 0.4, y - r * 0.8 + i * r * 0.5, x + r * 0.2, y - r * 0.2 + i * r * 0.5);
          c.quadraticCurveTo(x + r * 0.8, y + r * 0.3 + i * r * 0.5, x + r * 1.2, y - r * 0.2 + i * r * 0.5);
          c.stroke();
        }
        c.strokeStyle = 'rgba(255,220,200,.45)';
        c.lineWidth = 1.4;
        for (i = 0; i < 2; i++) {
          c.beginPath();
          c.moveTo(x - r * 1.15, y - r * 0.38 + i * r * 0.5);
          c.quadraticCurveTo(x - r * 0.4, y - r * 0.88 + i * r * 0.5, x + r * 0.2, y - r * 0.28 + i * r * 0.5);
          c.stroke();
        }
        return;
      }
      if (id === 'pickles') {
        c.fillStyle = '#4e7a33';
        for (i = 0; i < 3; i++) {
          circle(c, x + (i - 1) * r * 0.62, y + (i % 2 ? -r * 0.2 : r * 0.18), r * 0.46); c.fill();
          c.fillStyle = '#8bbb62';
          circle(c, x + (i - 1) * r * 0.62, y + (i % 2 ? -r * 0.22 : r * 0.16), r * 0.32); c.fill();
          c.fillStyle = '#4e7a33';
        }
        return;
      }
      if (id === 'slaw') {
        var sc = ['#e8e2b8', '#cfe0a0', '#f2ecd0', '#e6a86a'];
        for (i = 0; i < 9; i++) {
          c.strokeStyle = sc[i % sc.length];
          c.lineWidth = Math.max(1.6, r * 0.14);
          c.beginPath();
          c.moveTo(x - r * 0.9 + i * r * 0.2, y + r * 0.35);
          c.quadraticCurveTo(x - r * 0.4 + i * r * 0.18, y - r * 0.1, x - r * 0.7 + i * r * 0.22, y - r * 0.4);
          c.stroke();
        }
        return;
      }
      if (id === 'egg') {
        c.fillStyle = '#fbf8ee';
        c.beginPath();
        c.ellipse(x, y, r * 1.15, r * 0.82, 0.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f2b322';
        circle(c, x + r * 0.1, y - r * 0.1, r * 0.5); c.fill();
        c.fillStyle = 'rgba(230,140,30,.5)';
        circle(c, x + r * 0.22, y - r * 0.18, r * 0.2); c.fill();
        return;
      }
      if (id === 'mayo' || id === 'hotsauce' || id === 'ranch') {
        drizzle(c, x, y, s, id === 'mayo' ? '#f8f2dc' : id === 'hotsauce' ? '#c9432a' : '#f2e6c8');
        return;
      }
      if (id === 'lettuce') {
        c.fillStyle = '#5d9b3a';
        for (i = 0; i < 5; i++) {
          var a = i * 1.5;
          circle(c, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.36, r * 0.62);
          c.fill();
        }
        c.strokeStyle = '#8cc063';
        c.lineWidth = Math.max(1.4, r * 0.12);
        for (i = 0; i < 4; i++) {
          c.beginPath();
          c.moveTo(x - r * 0.8, y);
          c.quadraticCurveTo(x, y - r * 0.5 + i * r * 0.24, x + r * 0.85, y + r * 0.1);
          c.stroke();
        }
        return;
      }
      if (id === 'tomato') {
        c.fillStyle = '#c0392b';
        for (i = 0; i < 2; i++) {
          circle(c, x + (i - 0.5) * r * 0.9, y + (i ? r * 0.1 : -r * 0.08), r * 0.55); c.fill();
          c.fillStyle = '#e46b5c';
          circle(c, x + (i - 0.5) * r * 0.9, y + (i ? r * 0.06 : -r * 0.12), r * 0.38); c.fill();
          c.fillStyle = '#c0392b';
        }
        return;
      }
      if (id === 'onion') {
        c.strokeStyle = '#e8dff0';
        c.lineWidth = Math.max(2, r * 0.26);
        for (i = 0; i < 2; i++) {
          c.beginPath();
          c.arc(x + i * r * 0.4 - r * 0.4, y + i * r * 0.2, r * 0.5, 0.3, 2.7);
          c.stroke();
        }
      }
    }
  });
})();
