/* Sushi Sprint: a sushi counter shift in the style of the classic order games.
   Warm the rice, wrap it in nori, fill the roll and cut eight even pieces.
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

  var fillings = ['salmon', 'tuna', 'prawn', 'avocado', 'cucumber', 'crab', 'mango', 'cream-cheese'];

  window.PapaKitchen.create({
    slug: 'sushi-sprint',
    title: 'Sushi Sprint',
    tagline: 'Roll sushi to order: warm the rice, wrap it in nori, fill it, roll it tight and cut eight even pieces before the customer gives up.',
    controls: [
      'Click a filling to add it to the roll',
      'Take the roll out of the steamer in the green zone',
      'Drag the knife across the roll to cut'
    ],
    howto: [
      'Read the ticket. It lists the rice, the nori and the fillings you need.',
      'Click Rice and Nori, then click each filling the ticket asks for.',
      'Press Steam, then press Take it out while the bar is in the green zone.',
      'Drag the knife across the roll eight times, following the dashed guides.',
      'Serve it up. Clean cuts and an exact roll earn five stars.'
    ],
    tips: [
      'Match every line of the ticket for a big tip. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#f2efe6', bar: '#1d2b2a', card: '#fffdf7', ink: '#22302c',
      muted: '#73847e', accent: '#d9543a', accent2: '#2f8f4e',
      wood: '#b98a55', woodDark: '#8a5f36'
    },
    baseWord: 'roll',
    spread: 0.5,
    radius: 112,
    machine: 'oven',
    finishKind: 'cut',
    cutSlices: 8,
    cookTime: 6,
    cookLabel: 'Steam →',
    stopLabel: 'Take it out',
    cutLabel: 'Cut here',
    cols: 5,
    fills: ['rice', 'nori'],
    items: [
      { id: 'rice', label: 'Rice' },
      { id: 'nori', label: 'Nori' },
      { id: 'salmon', label: 'Salmon' },
      { id: 'tuna', label: 'Tuna' },
      { id: 'prawn', label: 'Prawn' },
      { id: 'avocado', label: 'Avocado' },
      { id: 'cucumber', label: 'Cucumber' },
      { id: 'crab', label: 'Crab' },
      { id: 'mango', label: 'Mango' },
      { id: 'cream-cheese', label: 'Cream cheese' }
    ],

    name: function (id) {
      var map = {
        rice: 'Sushi rice', nori: 'Nori wrap', salmon: 'Salmon', tuna: 'Tuna',
        prawn: 'Prawn', avocado: 'Avocado', cucumber: 'Cucumber', crab: 'Crab',
        mango: 'Mango', 'cream-cheese': 'Cream cheese'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var order = [{ id: 'rice', n: 1 }, { id: 'nori', n: 1 }];
      var many = Math.min(4, 1 + Math.floor(day / 2));
      var chosen = shuffle(fillings).slice(0, many);
      for (var i = 0; i < chosen.length; i++) {
        order.push({ id: chosen[i], n: 1 + Math.floor(Math.random() * 3) });
      }
      return order;
    },

    demo: [
      ['salmon', -30, -26, 1.15], ['salmon', 26, 22, 1.05],
      ['avocado', 30, -30, 1.1], ['cucumber', -32, 26, 1.05],
      ['prawn', 0, 52, 1], ['mango', -58, 0, 1]
    ],

    drawBase: function (c, cx, cy, R, n) {
      /* shadow under the roll */
      c.fillStyle = 'rgba(0,0,0,.10)';
      circle(c, cx, cy + R * 0.05, R + 13);
      c.fill();

      /* nori wrap: a thick band, so the roll reads from above */
      if (n.nori) {
        c.fillStyle = '#1b2a25';
        circle(c, cx, cy, R + 9);
        c.fill();
        c.fillStyle = '#2d4239';
        circle(c, cx, cy, R + 3);
        c.fill();
      } else {
        c.fillStyle = '#e8dcc6';
        circle(c, cx, cy, R + 6);
        c.fill();
      }

      /* rice ring */
      c.fillStyle = '#efe5d1';
      circle(c, cx, cy, R * (n.nori ? 0.93 : 1));
      c.fill();
      c.fillStyle = '#fbf7ec';
      circle(c, cx - R * 0.05, cy - R * 0.05, R * 0.86);
      c.fill();

      /* rice grains: shadow and light, so the ring is not a flat disc */
      for (var g = 0; g < 96; g++) {
        var a = g * 2.399, rad = R * (0.3 + ((g * 13) % 100) / 100 * 0.6);
        c.save();
        c.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        c.rotate(a * 1.7);
        c.fillStyle = g % 3 ? 'rgba(206,192,164,.6)' : 'rgba(255,255,255,.9)';
        c.beginPath();
        c.ellipse(0, 0, R * 0.042, R * 0.019, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.strokeStyle = 'rgba(150,135,105,.16)';
      c.lineWidth = R * 0.07;
      circle(c, cx, cy, R * 0.87);
      c.stroke();

      /* dark seam where the nori overlaps */
      if (n.nori) {
        c.strokeStyle = 'rgba(20,32,28,.55)';
        c.lineWidth = Math.max(2, R * 0.05);
        c.beginPath();
        c.arc(cx, cy, R * 0.955, 0.4, 1.5);
        c.stroke();
      }

      /* pale centre so the fillings read clearly */
      c.fillStyle = n.rice ? '#f4eee0' : '#efe6d4';
      circle(c, cx, cy, R * 0.36);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)';
      circle(c, cx - R * 0.1, cy - R * 0.12, R * 0.18);
      c.fill();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 21 * s, i;
      c.save();
      c.translate(x, y);
      if (rot) c.rotate((rot - 3.14) * 0.22);

      if (id === 'rice') {
        c.fillStyle = '#faf6ec';
        circle(c, 0, 0, r); c.fill();
        c.strokeStyle = 'rgba(150,140,115,.35)';
        c.lineWidth = 1.4;
        for (i = 0; i < 7; i++) {
          var ra = i * 0.9;
          c.beginPath();
          c.ellipse(Math.cos(ra) * r * 0.42, Math.sin(ra) * r * 0.42, r * 0.24, r * 0.12, ra, 0, Math.PI * 2);
          c.stroke();
        }
      } else if (id === 'nori') {
        c.fillStyle = '#1f2f29';
        circle(c, 0, 0, r); c.fill();
        c.strokeStyle = 'rgba(90,130,110,.5)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(0, 0, r * 0.6, 0.3, 2.6);
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.10)';
        circle(c, -r * 0.3, -r * 0.3, r * 0.3); c.fill();
      } else if (id === 'salmon') {
        rr(c, -r * 0.95, -r * 0.62, r * 1.9, r * 1.24, r * 0.34);
        c.fillStyle = '#f08a5a'; c.fill();
        c.strokeStyle = '#fff0e2';
        c.lineWidth = Math.max(1.4, r * 0.13);
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(-r * 0.75, -r * 0.3 + i * r * 0.32);
          c.quadraticCurveTo(0, -r * 0.48 + i * r * 0.34, r * 0.75, -r * 0.28 + i * r * 0.32);
          c.stroke();
        }
        c.fillStyle = 'rgba(255,255,255,.22)';
        circle(c, -r * 0.38, -r * 0.3, r * 0.18); c.fill();
      } else if (id === 'tuna') {
        rr(c, -r * 0.9, -r * 0.6, r * 1.8, r * 1.2, r * 0.3);
        c.fillStyle = '#b8343f'; c.fill();
        c.fillStyle = '#d64956';
        rr(c, -r * 0.72, -r * 0.44, r * 1.44, r * 0.84, r * 0.24); c.fill();
        c.fillStyle = 'rgba(255,255,255,.2)';
        circle(c, -r * 0.34, -r * 0.24, r * 0.16); c.fill();
      } else if (id === 'prawn') {
        c.strokeStyle = '#f2a3a0';
        c.lineWidth = Math.max(3, r * 0.42);
        c.beginPath();
        c.arc(0, 0, r * 0.55, 0.5, 5.2);
        c.stroke();
        c.strokeStyle = '#fde2d8';
        c.lineWidth = Math.max(1.4, r * 0.16);
        c.beginPath();
        c.arc(0, 0, r * 0.55, 0.8, 4.9);
        c.stroke();
        c.fillStyle = '#e87f78';
        c.beginPath();
        c.moveTo(r * 0.42, r * 0.42);
        c.lineTo(r * 0.92, r * 0.62);
        c.lineTo(r * 0.5, r * 0.78);
        c.closePath();
        c.fill();
      } else if (id === 'avocado') {
        c.fillStyle = '#3f7f3a';
        c.beginPath();
        c.ellipse(0, 0, r * 0.95, r * 0.62, -0.35, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#8fc46a';
        c.beginPath();
        c.ellipse(0, 0, r * 0.78, r * 0.46, -0.35, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f2e7b8';
        c.beginPath();
        c.ellipse(0, 0, r * 0.55, r * 0.28, -0.35, 0, Math.PI * 2);
        c.fill();
      } else if (id === 'cucumber') {
        c.fillStyle = '#2f7a3a';
        circle(c, 0, 0, r * 0.85); c.fill();
        c.fillStyle = '#cfe6a2';
        circle(c, 0, 0, r * 0.62); c.fill();
        c.fillStyle = '#f2f7dd';
        for (i = 0; i < 3; i++) {
          var ca = i * 2.1;
          circle(c, Math.cos(ca) * r * 0.3, Math.sin(ca) * r * 0.3, r * 0.08);
          c.fill();
        }
      } else if (id === 'crab') {
        c.strokeStyle = '#f6d9c4';
        c.lineWidth = Math.max(2.4, r * 0.3);
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.arc(0, 0, r * 0.62, 0.4 + i * 0.5, 2.4 + i * 0.5);
          c.stroke();
        }
        c.fillStyle = '#e8685f';
        circle(c, r * 0.4, -r * 0.4, r * 0.2); c.fill();
      } else if (id === 'mango') {
        rr(c, -r * 0.72, -r * 0.72, r * 1.44, r * 1.44, r * 0.22);
        c.fillStyle = '#f6b73c'; c.fill();
        c.fillStyle = '#ffd47a';
        rr(c, -r * 0.52, -r * 0.52, r * 0.7, r * 0.46, r * 0.14); c.fill();
      } else if (id === 'cream-cheese') {
        rr(c, -r * 0.8, -r * 0.65, r * 1.6, r * 1.3, r * 0.24);
        c.fillStyle = '#fbf7ec'; c.fill();
        c.strokeStyle = 'rgba(180,165,130,.5)';
        c.lineWidth = 1.4;
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.8)';
        rr(c, -r * 0.6, -r * 0.46, r * 0.8, r * 0.3, r * 0.1); c.fill();
      }

      c.restore();
    }
  });
})();
