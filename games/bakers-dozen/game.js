/* Baker's Dozen: a pie bakery shift in the style of the classic order games.
   Fill the shell, bake it, add the lattice and serve. Original art and code. */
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

  var FLAV = {
    apple: { fill: '#c9863b', dark: '#a86a26', light: '#e5b066' },
    cherry: { fill: '#8e2135', dark: '#6d1425', light: '#b03a4f' },
    berry: { fill: '#5e2b4c', dark: '#45203a', light: '#824570' },
    pumpkin: { fill: '#d1741c', dark: '#ad5a10', light: '#ec9a42' },
    pecan: { fill: '#7c4a24', dark: '#5f3517', light: '#a06a3c' },
    chocolate: { fill: '#4a2a18', dark: '#331b0e', light: '#6b4230' },
    lemon: { fill: '#e6c33f', dark: '#c9a423', light: '#f4da72' },
    custard: { fill: '#f0d387', dark: '#d9b565', light: '#fbe9b4' },
    coconut: { fill: '#efe2c4', dark: '#d6c6a3', light: '#fbf3e2' }
  };
  var FLAV_IDS = ['apple', 'cherry', 'berry', 'pumpkin', 'pecan', 'chocolate', 'lemon', 'custard', 'coconut'];

  function texture(c, flavour, cx, cy, R) {
    var col = FLAV[flavour], i, a, d;
    c.save();
    if (flavour === 'apple') {
      for (i = 0; i < 9; i++) {
        a = i / 9 * Math.PI * 2 + 0.4;
        d = R * (0.16 + (i % 3) * 0.18);
        c.save();
        c.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        c.rotate(a + 0.5);
        c.fillStyle = col.light;
        c.beginPath();
        c.ellipse(0, 0, R * 0.13, R * 0.05, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = col.dark;
        c.beginPath();
        c.ellipse(0, R * 0.02, R * 0.13, R * 0.02, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    } else if (flavour === 'cherry') {
      for (i = 0; i < 8; i++) {
        a = i / 8 * Math.PI * 2 + 0.2;
        d = R * (0.14 + (i % 3) * 0.2);
        c.fillStyle = col.dark;
        circle(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * 0.1);
        c.fill();
        c.fillStyle = col.light;
        circle(c, cx + Math.cos(a) * d - R * 0.02, cy + Math.sin(a) * d - R * 0.03, R * 0.035);
        c.fill();
      }
    } else if (flavour === 'berry') {
      for (i = 0; i < 16; i++) {
        a = i / 16 * Math.PI * 2 + 0.9;
        d = R * (0.1 + ((i * 7) % 100) / 100 * 0.62);
        c.fillStyle = i % 3 ? col.dark : col.light;
        circle(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * 0.055);
        c.fill();
      }
    } else if (flavour === 'pumpkin') {
      c.strokeStyle = 'rgba(255,235,190,.35)';
      c.lineWidth = Math.max(1.4, R * 0.02);
      for (i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(cx, cy, R * (0.2 + i * 0.11), 0.3 + i, 2.6 + i);
        c.stroke();
      }
    } else if (flavour === 'pecan') {
      for (i = 0; i < 9; i++) {
        a = i / 9 * Math.PI * 2 + 0.7;
        d = R * (0.14 + (i % 3) * 0.19);
        c.save();
        c.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        c.rotate(a);
        c.fillStyle = col.light;
        c.beginPath();
        c.ellipse(0, 0, R * 0.1, R * 0.055, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = col.dark;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(-R * 0.09, 0);
        c.lineTo(R * 0.09, 0);
        c.stroke();
        c.restore();
      }
    } else if (flavour === 'chocolate') {
      c.strokeStyle = 'rgba(255,225,190,.24)';
      c.lineWidth = Math.max(2, R * 0.035);
      c.beginPath();
      for (i = 0; i <= 30; i++) {
        a = i / 30 * Math.PI * 4;
        d = R * 0.08 + i / 30 * R * 0.62;
        var px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.stroke();
    } else if (flavour === 'lemon') {
      for (i = 0; i < 10; i++) {
        a = i / 10 * Math.PI * 2;
        d = R * (0.16 + (i % 2) * 0.3);
        c.save();
        c.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        c.rotate(a + 1.3);
        c.fillStyle = i % 2 ? col.dark : '#fff6c8';
        c.fillRect(-R * 0.08, -R * 0.018, R * 0.16, R * 0.036);
        c.restore();
      }
    } else if (flavour === 'custard') {
      c.fillStyle = 'rgba(120,80,30,.18)';
      for (i = 0; i < 12; i++) {
        a = i / 12 * Math.PI * 2;
        d = R * (0.12 + ((i * 5) % 90) / 100 * 0.58);
        circle(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * 0.018);
        c.fill();
      }
    } else if (flavour === 'coconut') {
      for (i = 0; i < 26; i++) {
        a = i / 26 * Math.PI * 2 + 0.3;
        d = R * (0.08 + ((i * 3) % 100) / 100 * 0.66);
        c.save();
        c.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        c.rotate(a * 2.2);
        c.fillStyle = i % 3 ? '#fffdf4' : '#f0e4c8';
        c.fillRect(-R * 0.05, -R * 0.012, R * 0.1, R * 0.024);
        c.restore();
      }
    }
    c.restore();
  }

  window.PapaKitchen.create({
    slug: 'bakers-dozen',
    title: "Baker's Dozen",
    tagline: 'Run the pie counter: fill the shell, bake it golden, lattice the top and serve a warm slice before the customer gives up.',
    controls: [
      'Click a filling to add it to the shell',
      'Bake it and stop in the green zone',
      'Add the lattice and toppings, then serve'
    ],
    howto: [
      'Read the ticket on the left. It lists the crust, the filling and the top.',
      'Click the crust, then a filling. Click Undo to take one back.',
      'Press Bake, then Take it out while the bar is in the green zone.',
      'Now add the lattice, crumble, glaze or cream from the ticket.',
      'Serve the pie. Matching every line earns stars and a bigger tip.'
    ],
    tips: [
      'A full shell and a clean bake give five stars. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#f8ecd6', bar: '#3a2418', card: '#fffbf2', ink: '#3a281c',
      muted: '#8d7660', accent: '#c2410c', accent2: '#4d7c0f',
      wood: '#c99a63', woodDark: '#8a6236'
    },
    baseWord: 'shell',
    spread: 0.52,
    radius: 112,
    machine: 'oven',
    finishKind: 'top',
    cookTime: 7.5,
    cookLabel: 'Bake →',
    stopLabel: 'Take it out',
    serveLabel: 'Serve →',
    cols: 5,
    fills: ['crust'],
    items: [
      { id: 'crust', label: 'Crust' },
      { id: 'apple', label: 'Apple' },
      { id: 'cherry', label: 'Cherry' },
      { id: 'berry', label: 'Berry' },
      { id: 'pumpkin', label: 'Pumpkin' },
      { id: 'pecan', label: 'Pecan' },
      { id: 'chocolate', label: 'Chocolate' },
      { id: 'lemon', label: 'Lemon' },
      { id: 'custard', label: 'Custard' },
      { id: 'coconut', label: 'Coconut' }
    ],
    finishingItems: [
      { id: 'lattice', label: 'Lattice' },
      { id: 'crumble', label: 'Crumble' },
      { id: 'glaze', label: 'Glaze' },
      { id: 'cream', label: 'Cream' },
      { id: 'cocoa', label: 'Cocoa dust' }
    ],

    name: function (id) {
      var map = {
        crust: 'Pastry crust', apple: 'Apple filling', cherry: 'Cherry filling',
        berry: 'Mixed berry', pumpkin: 'Pumpkin', pecan: 'Pecan', chocolate: 'Chocolate',
        lemon: 'Lemon', custard: 'Custard', coconut: 'Coconut',
        lattice: 'Lattice top', crumble: 'Crumble', glaze: 'Glaze',
        cream: 'Whipped cream', cocoa: 'Cocoa dust'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var flavours = shuffle(FLAV_IDS).slice(0, day >= 4 ? 2 : 1);
      var items = [{ id: 'crust', n: 1 }], i;
      for (i = 0; i < flavours.length; i++) items.push({ id: flavours[i], n: day >= 6 ? 2 : 1 });
      var fins = shuffle(['lattice', 'crumble', 'glaze', 'cream', 'cocoa']).slice(0, Math.min(3, 1 + Math.floor(day / 3)));
      for (i = 0; i < fins.length; i++) items.push({ id: fins[i], n: 1 });
      return items;
    },

    demo: [
      ['apple', -38, -30, 1], ['apple', 28, -44, 0.9], ['apple', 8, 34, 0.95],
      ['pecan', 46, 12, 0.85], ['crumble', -18, 12, 0.9], ['glaze', 20, -8, 0.9]
    ],

    drawBase: function (c, cx, cy, R, n) {
      var isTitle = n.sauce !== undefined;
      var flavour = null, i;
      for (i = 0; i < FLAV_IDS.length; i++) if (n[FLAV_IDS[i]]) { flavour = FLAV_IDS[i]; break; }
      if (!flavour && isTitle) flavour = 'apple';
      var amount = 0;
      for (i = 0; i < FLAV_IDS.length; i++) amount += n[FLAV_IDS[i]] || 0;
      if (isTitle && !amount) amount = 2;

      /* plate */
      c.fillStyle = 'rgba(0,0,0,.08)';
      circle(c, cx, cy + R * 0.05, R + 20);
      c.fill();
      c.fillStyle = '#f2ece0';
      circle(c, cx, cy, R + 15);
      c.fill();
      c.strokeStyle = '#d8cdbb';
      c.lineWidth = 2;
      circle(c, cx, cy, R + 15);
      c.stroke();
      c.fillStyle = '#e8dfd0';
      circle(c, cx, cy, R + 8);
      c.fill();

      /* pastry shell */
      c.fillStyle = 'rgba(80,45,10,.18)';
      circle(c, cx, cy + 3, R);
      c.fill();
      c.fillStyle = '#cf9247';
      circle(c, cx, cy, R);
      c.fill();
      for (i = 0; i < 24; i++) {
        var a = i / 24 * Math.PI * 2;
        c.fillStyle = i % 2 ? '#e0ab63' : '#c98d45';
        circle(c, cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95, R * 0.085);
        c.fill();
      }
      c.fillStyle = '#e8bc7e';
      circle(c, cx, cy, R * 0.84);
      c.fill();

      if (!n.crust && !isTitle) {
        /* bare shell with a few fork marks */
        c.strokeStyle = 'rgba(150,95,35,.35)';
        c.lineWidth = 2;
        for (i = 0; i < 10; i++) {
          var fa = i / 10 * Math.PI * 2;
          c.beginPath();
          c.moveTo(cx + Math.cos(fa) * R * 0.3, cy + Math.sin(fa) * R * 0.3);
          c.lineTo(cx + Math.cos(fa) * R * 0.62, cy + Math.sin(fa) * R * 0.62);
          c.stroke();
        }
        return;
      }

      if (flavour) {
        var col = FLAV[flavour];
        var fr = R * (0.6 + Math.min(3, amount) * 0.07);
        var g = c.createRadialGradient(cx - fr * 0.25, cy - fr * 0.3, fr * 0.1, cx, cy, fr);
        g.addColorStop(0, col.light);
        g.addColorStop(0.62, col.fill);
        g.addColorStop(1, col.dark);
        c.fillStyle = g;
        circle(c, cx, cy, fr);
        c.fill();
        c.strokeStyle = 'rgba(60,30,10,.18)';
        c.lineWidth = Math.max(1.5, R * 0.022);
        circle(c, cx, cy, fr);
        c.stroke();
        texture(c, flavour, cx, cy, fr);
      } else {
        /* an extra flavour the player has not clicked yet: pale custard base */
        c.fillStyle = '#f3dfb0';
        circle(c, cx, cy, R * 0.66);
        c.fill();
      }

      /* rim highlight */
      c.strokeStyle = 'rgba(255,240,205,.4)';
      c.lineWidth = Math.max(2, R * 0.03);
      c.beginPath();
      c.arc(cx, cy, R * 0.9, Math.PI * 1.05, Math.PI * 1.5);
      c.stroke();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      if (id === 'crust') {
        c.strokeStyle = '#c98d45';
        c.lineWidth = Math.max(2, r * 0.34);
        circle(c, x, y, r * 0.7);
        c.stroke();
        c.fillStyle = '#e8bc7e';
        circle(c, x, y, r * 0.62);
        c.fill();
        return;
      }
      if (id === 'apple') {
        c.save();
        c.translate(x, y);
        c.rotate(rot || 0);
        c.fillStyle = '#e5b066';
        c.beginPath();
        c.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#c9863b';
        c.beginPath();
        c.ellipse(0, r * 0.06, r * 0.92, r * 0.36, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f2cd8f';
        c.fillRect(-r * 0.1, -r * 0.5, r * 0.2, r * 0.28);
        c.restore();
      } else if (id === 'cherry') {
        c.strokeStyle = '#6d1425';
        c.lineWidth = Math.max(1.5, r * 0.14);
        c.beginPath();
        c.moveTo(x - r * 0.2, y - r * 0.1);
        c.quadraticCurveTo(x + r * 0.1, y - r * 1.1, x + r * 0.5, y - r * 0.9);
        c.stroke();
        c.fillStyle = '#8e2135';
        circle(c, x - r * 0.24, y + r * 0.1, r * 0.42);
        c.fill();
        circle(c, x + r * 0.32, y + r * 0.16, r * 0.38);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.4)';
        circle(c, x - r * 0.36, y - r * 0.02, r * 0.12);
        c.fill();
      } else if (id === 'berry') {
        var bc = ['#6d3357', '#4a2540', '#824570'];
        for (i = 0; i < 3; i++) {
          c.fillStyle = bc[i];
          circle(c, x + (i - 1) * r * 0.48, y + (i % 2 ? -r * 0.18 : r * 0.16), r * 0.36);
          c.fill();
        }
      } else if (id === 'pumpkin') {
        c.fillStyle = '#ec9a42';
        circle(c, x, y, r * 0.72);
        c.fill();
        c.fillStyle = '#d1741c';
        for (i = 0; i < 5; i++) {
          c.beginPath();
          c.ellipse(x, y, r * 0.7, r * 0.16, i * 0.6, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = '#4d7c0f';
        c.fillRect(x - r * 0.08, y - r * 0.9, r * 0.16, r * 0.3);
      } else if (id === 'pecan') {
        c.fillStyle = '#a06a3c';
        for (i = 0; i < 2; i++) {
          c.beginPath();
          c.ellipse(x + (i - 0.5) * r * 0.7, y, r * 0.42, r * 0.24, i ? 0.4 : -0.4, 0, Math.PI * 2);
          c.fill();
        }
        c.strokeStyle = '#5f3517';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x - r * 0.8, y);
        c.lineTo(x + r * 0.8, y);
        c.stroke();
      } else if (id === 'chocolate') {
        c.fillStyle = '#6b4230';
        c.fillRect(x - r * 0.6, y - r * 0.6, r * 1.2, r * 1.2);
        c.fillStyle = '#4a2a18';
        c.fillRect(x - r * 0.6, y - r * 0.6, r * 1.2, r * 0.35);
        c.fillStyle = 'rgba(255,255,255,.25)';
        c.fillRect(x - r * 0.4, y - r * 0.48, r * 0.35, r * 0.1);
      } else if (id === 'lemon') {
        c.fillStyle = '#f4da72';
        c.beginPath();
        c.moveTo(x - r * 0.8, y + r * 0.6);
        c.lineTo(x + r * 0.75, y - r * 0.15);
        c.lineTo(x + r * 0.6, y + r * 0.6);
        c.closePath();
        c.fill();
        c.strokeStyle = '#c9a423';
        c.lineWidth = Math.max(1.2, r * 0.1);
        c.beginPath();
        c.moveTo(x - r * 0.2, y + r * 0.6);
        c.lineTo(x + r * 0.68, y + r * 0.18);
        c.stroke();
      } else if (id === 'custard') {
        c.fillStyle = '#fbe9b4';
        circle(c, x, y, r * 0.7);
        c.fill();
        c.fillStyle = 'rgba(200,150,60,.5)';
        for (i = 0; i < 4; i++) {
          circle(c, x + Math.cos(i * 1.8) * r * 0.36, y + Math.sin(i * 1.8) * r * 0.36, r * 0.08);
          c.fill();
        }
      } else if (id === 'coconut') {
        c.fillStyle = '#fffdf4';
        for (i = 0; i < 6; i++) {
          c.save();
          c.translate(x + (i - 2.5) * r * 0.26, y + Math.sin(i * 1.7) * r * 0.28);
          c.rotate(i * 0.8);
          c.fillRect(-r * 0.16, -r * 0.05, r * 0.32, r * 0.1);
          c.restore();
        }
      } else if (id === 'lattice') {
        c.strokeStyle = '#e0ab63';
        c.lineWidth = Math.max(3, r * 0.36);
        c.beginPath();
        c.moveTo(x - r * 0.8, y - r * 0.55);
        c.lineTo(x + r * 0.8, y + r * 0.55);
        c.stroke();
        c.beginPath();
        c.moveTo(x + r * 0.8, y - r * 0.55);
        c.lineTo(x - r * 0.8, y + r * 0.55);
        c.stroke();
        c.strokeStyle = 'rgba(120,70,20,.3)';
        c.lineWidth = 1.2;
        c.stroke();
      } else if (id === 'crumble') {
        c.fillStyle = '#c99455';
        for (i = 0; i < 7; i++) {
          circle(c, x + Math.cos(i * 2.1) * r * 0.5, y + Math.sin(i * 1.6) * r * 0.42, r * 0.17);
          c.fill();
        }
        c.fillStyle = '#e6bc7c';
        circle(c, x, y, r * 0.16);
        c.fill();
      } else if (id === 'glaze') {
        c.save();
        c.globalAlpha = 0.85;
        c.fillStyle = '#fff6e0';
        c.beginPath();
        c.ellipse(x, y, r * 0.8, r * 0.4, (rot || 0) * 0.3, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#fffaf0';
        c.lineWidth = Math.max(2, r * 0.18);
        c.beginPath();
        c.arc(x - r * 0.2, y + r * 0.1, r * 0.5, 0.2, 2.4);
        c.stroke();
        c.restore();
      } else if (id === 'cream') {
        c.fillStyle = '#ffffff';
        for (i = 0; i < 3; i++) {
          circle(c, x + Math.cos(i * 2.1) * r * 0.34, y + Math.sin(i * 2.1) * r * 0.16, r * 0.4);
          c.fill();
        }
        circle(c, x, y - r * 0.34, r * 0.36);
        c.fill();
        c.fillStyle = 'rgba(0,0,0,.05)';
        circle(c, x, y + r * 0.3, r * 0.32);
        c.fill();
      } else if (id === 'cocoa') {
        c.fillStyle = 'rgba(90,55,25,.6)';
        for (i = 0; i < 10; i++) {
          circle(c, x + Math.cos(i * 2.4) * r * 0.55, y + Math.sin(i * 1.9) * r * 0.5, r * 0.06);
          c.fill();
        }
      }
    }
  });
})();
