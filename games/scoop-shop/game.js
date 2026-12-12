/* Scoop Shop: press cookies around scoops of ice cream, then finish with
   toppings. Original art and code. */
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

  var chips = [
    [-0.62, -0.4], [-0.24, -0.68], [0.3, -0.6], [0.64, -0.24],
    [0.6, 0.36], [0.2, 0.66], [-0.3, 0.6], [-0.68, 0.24],
    [0.02, -0.14], [0.4, 0.02], [-0.42, 0.06]
  ];

  function cookie(c, x, y, r) {
    c.fillStyle = '#c98a44';
    circle(c, x, y, r * 1.03);
    c.fill();
    c.fillStyle = '#dda45f';
    circle(c, x, y, r);
    c.fill();
    c.fillStyle = '#f0c78c';
    circle(c, x - r * 0.05, y - r * 0.06, r * 0.86);
    c.fill();

    var i, p;
    c.fillStyle = '#6b3a1e';
    for (i = 0; i < chips.length; i++) {
      p = chips[i];
      circle(c, x + p[0] * r * 0.78, y + p[1] * r * 0.78, r * 0.1);
      c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.28)';
    circle(c, x - r * 0.36, y - r * 0.4, r * 0.18);
    c.fill();

    c.strokeStyle = 'rgba(150,95,45,.35)';
    c.lineWidth = Math.max(1.4, r * 0.035);
    circle(c, x, y, r * 0.97);
    c.stroke();
  }

  window.PapaKitchen.create({
    slug: 'scoop-shop',
    title: 'Scoop Shop',
    tagline: 'Press a warm cookie around cold scoops, squash it in the press, then pile on the toppings and serve the whole thing before the queue melts away.',
    controls: [
      'Click a scoop to drop it on the cookie',
      'Lift the press in the green zone',
      'Add the toppings, then serve'
    ],
    howto: [
      'Read the ticket on the left. It lists the cookie, the scoops and the toppings.',
      'Click the cookie first, then click each scoop to build the middle.',
      'Press Press it, then lift the press while the bar is in the green zone.',
      'Now add the whipped cream, cherry, sprinkles and sauce from the ticket.',
      'Serve it. Exact orders give more stars and a bigger tip.'
    ],
    tips: [
      'The cookie ring should stay clear all the way around. A tidy press and all the toppings make five stars.'
    ],
    palette: {
      bg: '#f8e8dc', bar: '#3a2430', card: '#fffaf5', ink: '#33202a',
      muted: '#8a7078', accent: '#c2417a', accent2: '#2f9e8f',
      wood: '#e6bdca', woodDark: '#c78fa3'
    },
    baseWord: 'cookie',
    spread: 0.48,
    radius: 112,
    machine: 'freezer',
    finishKind: 'top',
    cookTime: 5.5,
    cookLabel: 'Press →',
    stopLabel: 'Lift the press',
    serveLabel: 'Serve →',
    cols: 4,
    fills: ['dough'],
    items: [
      { id: 'dough', label: 'Cookie' },
      { id: 'vanilla', label: 'Vanilla' },
      { id: 'chocolate', label: 'Chocolate' },
      { id: 'strawberry', label: 'Strawberry' },
      { id: 'mint', label: 'Mint' },
      { id: 'caramel', label: 'Caramel' },
      { id: 'peanut', label: 'Peanut' },
      { id: 'brownie', label: 'Brownie' }
    ],
    finishingItems: [
      { id: 'sprinkles', label: 'Sprinkles' },
      { id: 'fudge', label: 'Fudge' },
      { id: 'cherry', label: 'Cherry' },
      { id: 'cream', label: 'Cream' },
      { id: 'crumb', label: 'Crumb' }
    ],

    name: function (id) {
      var map = {
        dough: 'Pressed cookie', vanilla: 'Vanilla scoop', chocolate: 'Chocolate scoop',
        strawberry: 'Strawberry scoop', mint: 'Mint scoop', caramel: 'Caramel',
        peanut: 'Peanuts', brownie: 'Brownie',
        sprinkles: 'Sprinkles', fudge: 'Fudge sauce', cherry: 'Cherry',
        cream: 'Whipped cream', crumb: 'Cookie crumb'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'dough', n: 1 }];
      var flavors = shuffle(['vanilla', 'chocolate', 'strawberry', 'mint'])
        .slice(0, day >= 3 ? 2 : 1);
      var mixes = shuffle(['caramel', 'peanut', 'brownie'])
        .slice(0, day >= 2 ? 1 : 0);
      var tops = shuffle(['sprinkles', 'fudge', 'cherry', 'cream', 'crumb'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      var i;
      for (i = 0; i < flavors.length; i++) items.push({ id: flavors[i], n: 1 + (Math.random() < 0.45 ? 1 : 0) });
      for (i = 0; i < mixes.length; i++) items.push({ id: mixes[i], n: 1 });
      for (i = 0; i < tops.length; i++) items.push({ id: tops[i], n: 1 });
      return items;
    },

    demo: [
      ['vanilla', -18, -12, 1.15], ['chocolate', 24, 4, 1.05],
      ['strawberry', -4, 30, 1.1], ['sprinkles', -34, -34, 1.2],
      ['cherry', 34, -30, 1.2], ['cream', 2, -46, 1.15]
    ],

    drawBase: function (c, cx, cy, R, n) {
      /* shadow */
      c.fillStyle = 'rgba(0,0,0,.10)';
      c.beginPath();
      c.ellipse(cx, cy + R * 0.98, R * 1.04, R * 0.18, 0, 0, Math.PI * 2);
      c.fill();

      /* back cookie, tilted up behind the filling */
      c.save();
      c.translate(cx - R * 0.1, cy - R * 0.56);
      c.rotate(-0.3);
      cookie(c, 0, 0, R * 0.84);
      c.restore();

      /* bottom cookie */
      cookie(c, cx, cy, R);

      /* the soft cream base the scoops sit on */
      var i, a;
      c.fillStyle = 'rgba(120,70,40,.16)';
      circle(c, cx, cy + R * 0.04, R * 0.78);
      c.fill();
      c.fillStyle = '#f6ead2';
      circle(c, cx, cy, R * 0.74);
      c.fill();

      c.strokeStyle = '#fdf8ec';
      c.lineWidth = Math.max(3, R * 0.06);
      c.lineCap = 'round';
      for (i = 0; i < 5; i++) {
        a = i * 1.35;
        c.beginPath();
        c.arc(cx + Math.cos(a) * R * 0.12, cy + Math.sin(a) * R * 0.12,
          R * 0.4, a, a + 1.3);
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,.45)';
      circle(c, cx - R * 0.26, cy - R * 0.3, R * 0.18);
      c.fill();

      c.strokeStyle = 'rgba(120,70,40,.2)';
      c.lineWidth = Math.max(1.4, R * 0.02);
      circle(c, cx, cy, R * 0.74);
      c.stroke();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      var scoops = { vanilla: 1, chocolate: 1, strawberry: 1, mint: 1 };
      c.save();
      if (rot) {
        c.translate(x, y);
        c.rotate(rot * 0.3);
        x = 0; y = 0;
      }
      if (scoops[id]) {
        r = 30 * s;
        var base = id === 'vanilla' ? '#f6ead2' : id === 'chocolate' ? '#6d4528'
          : id === 'strawberry' ? '#f2a3b8' : '#a8e0c0';
        var light = id === 'vanilla' ? '#fdf8ec' : id === 'chocolate' ? '#8b5c38'
          : id === 'strawberry' ? '#f9c2d0' : '#cbf0d8';
        c.fillStyle = 'rgba(0,0,0,.12)';
        circle(c, x + r * 0.08, y + r * 0.1, r);
        c.fill();
        c.fillStyle = base;
        circle(c, x, y, r);
        c.fill();
        c.fillStyle = light;
        circle(c, x - r * 0.28, y - r * 0.3, r * 0.56);
        c.fill();
        c.fillStyle = 'rgba(0,0,0,.07)';
        circle(c, x + r * 0.3, y + r * 0.32, r * 0.4);
        c.fill();
        if (id === 'chocolate' || id === 'strawberry') {
          c.fillStyle = 'rgba(50,25,10,.2)';
          for (i = 0; i < 7; i++) {
            circle(c, x + Math.cos(i * 2.2) * r * 0.56, y + Math.sin(i * 2.2) * r * 0.56, r * 0.075);
            c.fill();
          }
        }
        if (id === 'mint') {
          c.fillStyle = '#3f2b1e';
          for (i = 0; i < 6; i++) {
            circle(c, x + Math.cos(i * 2.5) * r * 0.5, y + Math.sin(i * 2.5) * r * 0.5, r * 0.085);
            c.fill();
          }
        }
      } else if (id === 'dough') {
        cookie(c, x, y, r * 1.2);
      } else if (id === 'caramel') {
        c.fillStyle = 'rgba(196,132,50,.92)';
        circle(c, x - r * 0.2, y + r * 0.12, r * 0.62);
        c.fill();
        circle(c, x + r * 0.34, y - r * 0.14, r * 0.44);
        c.fill();
        c.strokeStyle = 'rgba(196,132,50,.85)';
        c.lineWidth = Math.max(2, r * 0.2);
        c.beginPath();
        c.arc(x, y, r * 0.82, 0.5, 2.2);
        c.stroke();
      } else if (id === 'peanut') {
        c.fillStyle = '#c99a5c';
        for (i = 0; i < 5; i++) {
          c.save();
          c.translate(x + (i - 2) * r * 0.38, y + Math.sin(i * 2.1) * r * 0.3);
          c.rotate(i * 1.1);
          c.beginPath();
          c.ellipse(0, 0, r * 0.28, r * 0.17, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      } else if (id === 'brownie') {
        c.save();
        c.rotate(rot || 0.25);
        c.fillStyle = '#4a2c1e';
        c.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
        c.fillStyle = '#6b4230';
        c.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 0.3);
        c.fillStyle = '#3a2014';
        circle(c, -r * 0.16, r * 0.18, r * 0.16);
        c.fill();
        c.restore();
      } else if (id === 'sprinkles') {
        var sc = ['#c2417a', '#f2b322', '#38bdf8', '#4ade80', '#a855f7'];
        for (i = 0; i < 5; i++) {
          c.save();
          c.translate(x + (i - 2) * r * 0.42, y + Math.sin(i * 2.1) * r * 0.32);
          c.rotate(i * 0.9);
          c.fillStyle = sc[i];
          c.fillRect(-r * 0.22, -r * 0.07, r * 0.44, r * 0.14);
          c.restore();
        }
      } else if (id === 'fudge') {
        c.fillStyle = '#4a2a18';
        circle(c, x - r * 0.22, y + r * 0.1, r * 0.6);
        c.fill();
        circle(c, x + r * 0.36, y - r * 0.12, r * 0.44);
        c.fill();
        c.strokeStyle = '#4a2a18';
        c.lineWidth = Math.max(1.6, r * 0.18);
        c.beginPath();
        c.arc(x, y, r * 0.8, 0.6, 2.1);
        c.stroke();
      } else if (id === 'cherry') {
        c.strokeStyle = '#3f6b2a';
        c.lineWidth = Math.max(1.5, r * 0.16);
        c.beginPath();
        c.moveTo(x, y - r * 0.5);
        c.quadraticCurveTo(x + r * 0.6, y - r * 1.35, x + r * 0.24, y - r * 1.48);
        c.stroke();
        c.fillStyle = '#c92a3d';
        circle(c, x, y + r * 0.05, r * 0.64);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.5)';
        circle(c, x - r * 0.2, y - r * 0.16, r * 0.16);
        c.fill();
      } else if (id === 'cream') {
        c.fillStyle = '#ffffff';
        for (i = 0; i < 4; i++) {
          circle(c, x + Math.cos(i * 1.7) * r * 0.35, y + Math.sin(i * 1.7) * r * 0.2 - r * 0.1, r * 0.44);
          c.fill();
        }
        circle(c, x, y - r * 0.42, r * 0.46);
        c.fill();
        c.fillStyle = 'rgba(0,0,0,.06)';
        circle(c, x, y + r * 0.42, r * 0.42);
        c.fill();
      } else if (id === 'crumb') {
        c.fillStyle = '#b9783a';
        for (i = 0; i < 7; i++) {
          circle(c, x + ((i % 3) - 1) * r * 0.55, y + (Math.floor(i / 3) - 0.7) * r * 0.5, r * 0.18);
          c.fill();
        }
        c.fillStyle = '#dda45f';
        circle(c, x, y, r * 0.16);
        c.fill();
      }
      c.restore();
    }
  });
})();
