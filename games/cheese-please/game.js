/* Cheese Please: a grilled cheese shop shift in the style of the classic
   order games. Build the sandwich, grill it, cut it in four and serve.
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

  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function breadSlice(c, cx, cy, R, toasted) {
    var s = R * 0.98;
    c.fillStyle = toasted ? '#b9762f' : '#d9b47c';
    rrect(c, cx - s, cy - s, s * 2, s * 2, R * 0.22);
    c.fill();

    c.fillStyle = toasted ? '#e8bd78' : '#f0dcb4';
    rrect(c, cx - s * 0.86, cy - s * 0.86, s * 1.72, s * 1.72, R * 0.18);
    c.fill();

    if (toasted) {
      c.save();
      c.globalAlpha = 0.5;
      c.fillStyle = '#c98d45';
      var spots = [[-0.4, -0.34, 0.1], [0.3, -0.42, 0.08], [0.46, 0.16, 0.1],
        [-0.2, 0.4, 0.09], [-0.55, 0.1, 0.07], [0.08, 0.02, 0.07]];
      for (var i = 0; i < spots.length; i++) {
        circle(c, cx + spots[i][0] * s, cy + spots[i][1] * s, spots[i][2] * s);
        c.fill();
      }
      c.restore();
    }

    c.fillStyle = 'rgba(255,255,255,.35)';
    rrect(c, cx - s * 0.7, cy - s * 0.74, s * 0.5, s * 0.16, s * 0.08);
    c.fill();
  }

  window.PapaKitchen.create({
    slug: 'cheese-please',
    title: 'Cheese Please',
    tagline: 'Butter the bread, load the cheese, grill it golden and cut four even squares before the customer gives up.',
    controls: [
      'Click an ingredient to add it',
      'Take it off the grill in the green zone',
      'Drag the knife across the sandwich to cut'
    ],
    howto: [
      'Read the ticket on the left: bread, cheese and the fillings you need.',
      'Click Bread and Cheese first, then add the fillings from the bins.',
      'Press Grill, then press Take it off while the bar is in the green zone.',
      'Drag the knife across the sandwich four times, following the dashed guides.',
      'Serve the plate. Clean cuts and a golden grill earn five stars.'
    ],
    tips: [
      'Do not overfill: extra pieces you did not click cost points. A burnt sandwich scores nothing, so watch the bar.'
    ],
    palette: {
      bg: '#fdeccd', bar: '#3a2416', card: '#fffaf0', ink: '#33241a',
      muted: '#8a7563', accent: '#e2662f', accent2: '#3f8f4a',
      wood: '#c58a4a', woodDark: '#8a5526'
    },
    baseWord: 'bread',
    machine: 'grill',
    finishKind: 'cut',
    cutSlices: 4,
    cookTime: 6.5,
    cookLabel: 'Grill →',
    stopLabel: 'Take it off',
    cutLabel: 'Cut here',
    cols: 5,
    radius: 112,
    spread: 0.5,
    fills: ['bread', 'cheese'],
    items: [
      { id: 'bread', label: 'Bread' },
      { id: 'cheese', label: 'Cheese' },
      { id: 'cheddar', label: 'Cheddar' },
      { id: 'mozzarella', label: 'Mozzarella' },
      { id: 'swiss', label: 'Swiss' },
      { id: 'bacon', label: 'Bacon' },
      { id: 'tomato', label: 'Tomato' },
      { id: 'ham', label: 'Ham' },
      { id: 'onion', label: 'Onion' },
      { id: 'jalapeno', label: 'Jalapeño' }
    ],

    name: function (id) {
      var map = {
        bread: 'Buttered bread', cheese: 'Cheese blend', cheddar: 'Cheddar',
        mozzarella: 'Mozzarella', swiss: 'Swiss', bacon: 'Bacon',
        tomato: 'Tomato', ham: 'Ham', onion: 'Onion', jalapeno: 'Jalapeño'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'bread', n: 1 }, { id: 'cheese', n: 1 }];
      var extras = ['cheddar', 'mozzarella', 'swiss', 'bacon', 'tomato', 'ham', 'onion', 'jalapeno'];
      var many = Math.min(4, 1 + Math.floor(day / 2));
      var chosen = shuffle(extras).slice(0, many);
      for (var i = 0; i < chosen.length; i++) {
        items.push({ id: chosen[i], n: 1 + Math.floor(Math.random() * 3) });
      }
      return items;
    },

    demo: [
      ['bacon', -34, -28, 1.05], ['bacon', 30, 26, 1],
      ['tomato', 34, -30, 1.05], ['tomato', -28, 30, 1],
      ['cheddar', 0, 4, 1.1], ['onion', 42, -2, 1]
    ],

    drawBase: function (c, cx, cy, R, n) {
      c.fillStyle = 'rgba(0,0,0,.13)';
      c.beginPath();
      c.ellipse(cx, cy + R * 0.78, R * 0.92, R * 0.14, 0, 0, Math.PI * 2);
      c.fill();

      breadSlice(c, cx, cy, R, !!n.bread);

      if (n.cheese) {
        var s = R * 0.64;
        c.fillStyle = '#f6c348';
        rrect(c, cx - s, cy - s, s * 2, s * 2, R * 0.16);
        c.fill();
        c.fillStyle = '#ffdd75';
        rrect(c, cx - s * 0.82, cy - s * 0.82, s * 1.64, s * 1.64, R * 0.12);
        c.fill();

        /* melted drips over the crust */
        c.fillStyle = '#f2bf45';
        for (var d = 0; d < 8; d++) {
          var a = d * 0.8 + 0.2;
          var dx = Math.cos(a) * s * 1.02, dy = Math.sin(a) * s * 1.02;
          c.beginPath();
          c.ellipse(cx + dx, cy + dy, R * 0.055, R * 0.085, 0, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,.4)';
        circle(c, cx - s * 0.3, cy - s * 0.3, R * 0.14);
        c.fill();
      }
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      if (id === 'bread') {
        c.fillStyle = '#c98a45';
        rrect(c, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.35);
        c.fill();
        c.fillStyle = '#f0d5a3';
        rrect(c, x - r * 0.66, y - r * 0.66, r * 1.32, r * 1.32, r * 0.26);
        c.fill();
      } else if (id === 'cheese') {
        c.fillStyle = '#f2bf45';
        rrect(c, x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6, r * 0.22);
        c.fill();
        c.fillStyle = '#ffdd75';
        rrect(c, x - r * 0.56, y - r * 0.56, r * 1.12, r * 1.12, r * 0.16);
        c.fill();
      } else if (id === 'cheddar') {
        c.fillStyle = '#e8892c';
        c.beginPath();
        c.moveTo(x - r, y + r * 0.7);
        c.lineTo(x + r, y + r * 0.7);
        c.lineTo(x + r * 0.2, y - r * 0.8);
        c.closePath();
        c.fill();
        c.fillStyle = '#f6a848';
        c.beginPath();
        c.moveTo(x - r * 0.6, y + r * 0.45);
        c.lineTo(x + r * 0.6, y + r * 0.45);
        c.lineTo(x + r * 0.1, y - r * 0.45);
        c.closePath();
        c.fill();
        c.fillStyle = '#c9721c';
        circle(c, x - r * 0.1, y + r * 0.28, r * 0.12); c.fill();
        circle(c, x + r * 0.32, y + r * 0.4, r * 0.09); c.fill();
      } else if (id === 'mozzarella') {
        c.fillStyle = '#f7f2df';
        circle(c, x - r * 0.3, y + r * 0.1, r * 0.56); c.fill();
        circle(c, x + r * 0.36, y - r * 0.06, r * 0.46); c.fill();
        circle(c, x + r * 0.02, y - r * 0.34, r * 0.4); c.fill();
        c.fillStyle = 'rgba(255,255,255,.8)';
        circle(c, x - r * 0.34, y - r * 0.02, r * 0.18); c.fill();
      } else if (id === 'swiss') {
        c.fillStyle = '#f2dd8e';
        rrect(c, x - r * 0.72, y - r * 0.72, r * 1.44, r * 1.44, r * 0.12);
        c.fill();
        c.fillStyle = '#cbb163';
        circle(c, x - r * 0.26, y - r * 0.2, r * 0.2); c.fill();
        circle(c, x + r * 0.28, y + r * 0.22, r * 0.16); c.fill();
        circle(c, x + r * 0.12, y - r * 0.42, r * 0.1); c.fill();
      } else if (id === 'bacon') {
        c.fillStyle = '#9d3328';
        c.beginPath();
        c.moveTo(x - r, y - r * 0.3);
        c.quadraticCurveTo(x - r * 0.3, y - r * 0.7, x + r * 0.2, y - r * 0.2);
        c.quadraticCurveTo(x + r * 0.6, y + r * 0.2, x + r, y - r * 0.1);
        c.lineTo(x + r * 0.9, y + r * 0.3);
        c.quadraticCurveTo(x + r * 0.4, y + r * 0.1, x + r * 0.05, y + r * 0.15);
        c.quadraticCurveTo(x - r * 0.5, y + r * 0.2, x - r, y + r * 0.2);
        c.closePath();
        c.fill();
        c.strokeStyle = '#d98b73';
        c.lineWidth = Math.max(1.4, r * 0.14);
        c.beginPath();
        c.moveTo(x - r * 0.85, y - r * 0.1);
        c.quadraticCurveTo(x - r * 0.2, y - r * 0.4, x + r * 0.2, y - r * 0.02);
        c.stroke();
      } else if (id === 'tomato') {
        c.fillStyle = '#c8322b';
        circle(c, x, y, r * 0.9); c.fill();
        c.fillStyle = '#e8544a';
        circle(c, x, y, r * 0.74); c.fill();
        c.fillStyle = '#f7a79a';
        for (i = 0; i < 5; i++) {
          c.save();
          c.translate(x, y);
          c.rotate(i * 1.256);
          c.beginPath();
          c.ellipse(0, -r * 0.34, r * 0.1, r * 0.24, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        c.fillStyle = '#fff0e2';
        circle(c, x, y, r * 0.12); c.fill();
      } else if (id === 'ham') {
        c.fillStyle = '#e68a94';
        c.beginPath();
        c.moveTo(x - r * 0.85, y + r * 0.2);
        c.quadraticCurveTo(x - r * 0.9, y - r * 0.7, x, y - r * 0.65);
        c.quadraticCurveTo(x + r * 0.9, y - r * 0.6, x + r * 0.85, y + r * 0.25);
        c.quadraticCurveTo(x + r * 0.7, y + r * 0.7, x, y + r * 0.62);
        c.quadraticCurveTo(x - r * 0.7, y + r * 0.7, x - r * 0.85, y + r * 0.2);
        c.closePath();
        c.fill();
        c.fillStyle = '#f6b6bc';
        c.beginPath();
        c.ellipse(x - r * 0.1, y - r * 0.16, r * 0.5, r * 0.3, -0.3, 0, Math.PI * 2);
        c.fill();
      } else if (id === 'onion') {
        c.strokeStyle = '#b07ac0';
        c.lineWidth = Math.max(1.6, r * 0.22);
        c.beginPath();
        c.arc(x, y, r * 0.66, 0.15, 2.3);
        c.stroke();
        c.strokeStyle = '#d3a8de';
        c.beginPath();
        c.arc(x + r * 0.16, y + r * 0.12, r * 0.4, 2.4, 4.7);
        c.stroke();
      } else if (id === 'jalapeno') {
        c.strokeStyle = '#3d7a33';
        c.lineWidth = Math.max(2, r * 0.28);
        c.beginPath();
        c.arc(x, y, r * 0.6, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = '#cfe6a0';
        circle(c, x, y, r * 0.32); c.fill();
        c.fillStyle = '#7d9c45';
        for (i = 0; i < 3; i++) {
          circle(c, x + Math.cos(i * 2.1) * r * 0.16, y + Math.sin(i * 2.1) * r * 0.16, r * 0.06);
          c.fill();
        }
      }
    }
  });
})();
