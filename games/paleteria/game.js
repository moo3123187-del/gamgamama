/* Paleteria: a popsicle cart shift in the style of the classic order games.
   Pick the fruit, freeze the batch, then dip and top the popsicle.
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

  var fruits = ['strawberry', 'mango', 'lime', 'coconut', 'watermelon', 'pineapple', 'blueberry', 'chili'];

  var BODY = {
    strawberry: '#ef5f7a', mango: '#f9b03c', lime: '#a8d94f', coconut: '#f5efe2',
    watermelon: '#f0605f', pineapple: '#f7c948', blueberry: '#6b73c9', chili: '#e0573c'
  };

  window.PapaKitchen.create({
    slug: 'paleteria',
    title: 'Paleteria',
    tagline: 'Freeze fruity popsicles to order: pick the fruit, freeze the batch, dip it and add the toppings before the sun melts your tips.',
    controls: [
      'Click a fruit to mix it into the pop',
      'Take it out of the freezer in the green zone',
      'Add the dip and toppings, then serve'
    ],
    howto: [
      'Read the ticket. It lists the fruit base and each fruit chunk you need.',
      'Click the fruits to mix them in. Click Undo to take one back.',
      'Press Freeze, then press Take it out while the bar is in the green zone.',
      'Now add the dip, sprinkles or chili dust from the ticket.',
      'Serve the popsicle. Exact orders and a good freeze earn five stars.'
    ],
    tips: [
      'Match every line of the ticket for a big tip. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#fdf1e3', bar: '#4a1f3d', card: '#fffdfa', ink: '#3a1f31',
      muted: '#9a7a8c', accent: '#e8457a', accent2: '#2aa39a',
      wood: '#f4c6d6', woodDark: '#e2a7bd'
    },
    baseWord: 'popsicle',
    spread: 0.4,
    radius: 110,
    machine: 'freezer',
    finishKind: 'top',
    cookTime: 6,
    cookLabel: 'Freeze →',
    stopLabel: 'Take it out',
    serveLabel: 'Serve →',
    cols: 5,
    items: [
      { id: 'base', label: 'Base' },
      { id: 'strawberry', label: 'Strawberry' },
      { id: 'mango', label: 'Mango' },
      { id: 'lime', label: 'Lime' },
      { id: 'coconut', label: 'Coconut' },
      { id: 'watermelon', label: 'Watermelon' },
      { id: 'pineapple', label: 'Pineapple' },
      { id: 'blueberry', label: 'Blueberry' },
      { id: 'chili', label: 'Chili' }
    ],
    finishingItems: [
      { id: 'sugar-dip', label: 'Sugar dip' },
      { id: 'choc-dip', label: 'Chocolate dip' },
      { id: 'sprinkles', label: 'Sprinkles' },
      { id: 'coconut-flakes', label: 'Coconut flakes' },
      { id: 'chili-dust', label: 'Chili dust' }
    ],

    name: function (id) {
      var map = {
        base: 'Fruit base', strawberry: 'Strawberry', mango: 'Mango', lime: 'Lime',
        coconut: 'Coconut', watermelon: 'Watermelon', pineapple: 'Pineapple',
        blueberry: 'Blueberry', chili: 'Chili',
        'sugar-dip': 'Sugar dip', 'choc-dip': 'Chocolate dip', sprinkles: 'Sprinkles',
        'coconut-flakes': 'Coconut flakes', 'chili-dust': 'Chili dust'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var order = [{ id: 'base', n: 1 }];
      var chosen = shuffle(fruits).slice(0, Math.min(3, 1 + Math.floor(day / 2)));
      for (var i = 0; i < chosen.length; i++) {
        order.push({ id: chosen[i], n: 1 + Math.floor(Math.random() * 3) });
      }
      var dips = shuffle(['sugar-dip', 'choc-dip', 'sprinkles', 'coconut-flakes', 'chili-dust'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      for (var j = 0; j < dips.length; j++) order.push({ id: dips[j], n: 1 });
      return order;
    },

    demo: [
      ['strawberry', -24, -34, 1.1], ['mango', 26, -16, 1.05],
      ['watermelon', -18, 24, 1.05], ['sprinkles', 24, 40, 1.2],
      ['choc-dip', 0, -4, 1.1]
    ],

    drawBase: function (c, cx, cy, R, n) {
      var bw = R * 1.52, bh = R * 1.92;
      var bx = cx - bw / 2, by = cy - bh / 2;
      var body = '#f8efe0';
      for (var f in BODY) {
        if (n[f]) { body = BODY[f]; break; }
      }

      /* shadow */
      c.fillStyle = 'rgba(0,0,0,.10)';
      c.beginPath();
      c.ellipse(cx, cy + bh * 0.62, bw * 0.52, R * 0.1, 0, 0, Math.PI * 2);
      c.fill();

      /* wooden stick */
      c.fillStyle = '#d8b27a';
      rr(c, cx - bw * 0.075, cy + bh * 0.42, bw * 0.15, R * 0.78, bw * 0.07);
      c.fill();
      c.fillStyle = 'rgba(120,80,40,.22)';
      rr(c, cx - bw * 0.075, cy + bh * 0.42, bw * 0.15, R * 0.78, bw * 0.07);
      c.fill();
      c.fillStyle = '#e6c691';
      rr(c, cx - bw * 0.045, cy + bh * 0.44, bw * 0.06, R * 0.72, bw * 0.03);
      c.fill();

      /* frozen body */
      c.fillStyle = body;
      rr(c, bx, by, bw, bh, R * 0.42);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,.09)';
      c.lineWidth = 2;
      c.stroke();

      /* frost sheen down the left side */
      c.save();
      c.globalAlpha = 0.35;
      c.fillStyle = '#ffffff';
      rr(c, bx + bw * 0.12, by + bh * 0.1, bw * 0.16, bh * 0.72, bw * 0.08);
      c.fill();
      c.restore();

      /* icy speckles */
      c.save();
      c.globalAlpha = 0.5;
      c.fillStyle = '#ffffff';
      for (var s = 0; s < 26; s++) {
        var a = s * 2.399, rad = ((s * 17) % 100) / 100;
        circle(c, cx + Math.cos(a) * bw * 0.36 * rad, cy + Math.sin(a) * bh * 0.42 * rad, R * 0.012 + 1);
        c.fill();
      }
      c.restore();

      /* a soft frozen rim */
      c.strokeStyle = 'rgba(255,255,255,.55)';
      c.lineWidth = Math.max(2, R * 0.03);
      rr(c, bx + 3, by + 3, bw - 6, bh - 6, R * 0.4);
      c.stroke();

      /* bite-friendly rounded top highlight */
      c.fillStyle = 'rgba(255,255,255,.4)';
      c.beginPath();
      c.ellipse(cx - bw * 0.18, by + bh * 0.16, bw * 0.2, bh * 0.07, -0.25, 0, Math.PI * 2);
      c.fill();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      c.save();
      c.translate(x, y);
      if (rot) c.rotate((rot - 3.14) * 0.25);

      if (id === 'base') {
        c.fillStyle = '#f7ecd6';
        circle(c, 0, 0, r); c.fill();
        c.strokeStyle = 'rgba(200,170,120,.5)';
        c.lineWidth = 1.4;
        c.stroke();
      } else if (id === 'strawberry') {
        c.fillStyle = '#e04050';
        c.beginPath();
        c.moveTo(0, r * 0.95);
        c.bezierCurveTo(-r, r * 0.1, -r * 0.8, -r * 0.85, 0, -r * 0.72);
        c.bezierCurveTo(r * 0.8, -r * 0.85, r, r * 0.1, 0, r * 0.95);
        c.fill();
        c.fillStyle = '#f27a86';
        c.beginPath();
        c.ellipse(-r * 0.25, -r * 0.1, r * 0.26, r * 0.4, 0.3, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#3f8f3a';
        for (i = 0; i < 4; i++) {
          c.beginPath();
          c.ellipse(Math.cos(i * 1.6) * r * 0.34, -r * 0.72, r * 0.3, r * 0.13, i * 1.2, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = '#7a2a20';
        for (i = 0; i < 3; i++) {
          circle(c, Math.cos(i * 2.3) * r * 0.35, Math.sin(i * 2.3) * r * 0.4, r * 0.06);
          c.fill();
        }
      } else if (id === 'mango') {
        rr(c, -r * 0.78, -r * 0.68, r * 1.56, r * 1.36, r * 0.24);
        c.fillStyle = '#f7a93a'; c.fill();
        c.fillStyle = '#ffcf72';
        rr(c, -r * 0.58, -r * 0.5, r * 0.7, r * 0.5, r * 0.14); c.fill();
        c.strokeStyle = 'rgba(200,120,20,.35)';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(-r * 0.6, r * 0.1);
        c.lineTo(r * 0.6, r * 0.1);
        c.stroke();
      } else if (id === 'lime') {
        c.fillStyle = '#4e8f32';
        circle(c, 0, 0, r * 0.86); c.fill();
        c.fillStyle = '#bfe07a';
        circle(c, 0, 0, r * 0.68); c.fill();
        c.strokeStyle = '#eaf7c8';
        c.lineWidth = Math.max(1.4, r * 0.12);
        for (i = 0; i < 6; i++) {
          var la = i * Math.PI / 3;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(la) * r * 0.66, Math.sin(la) * r * 0.66);
          c.stroke();
        }
      } else if (id === 'coconut') {
        c.fillStyle = '#fdfaf2';
        c.beginPath();
        c.moveTo(-r * 0.8, -r * 0.3);
        c.lineTo(-r * 0.1, -r * 0.62);
        c.lineTo(r * 0.82, -r * 0.06);
        c.lineTo(r * 0.2, r * 0.5);
        c.lineTo(-r * 0.6, r * 0.34);
        c.closePath();
        c.fill();
        c.fillStyle = '#e6ddc8';
        c.fillRect(-r * 0.2, -r * 0.2, r * 0.55, r * 0.22);
      } else if (id === 'watermelon') {
        c.fillStyle = '#f0605f';
        c.beginPath();
        c.moveTo(0, -r * 0.5);
        c.lineTo(r * 0.72, r * 0.52);
        c.lineTo(-r * 0.72, r * 0.52);
        c.closePath();
        c.fill();
        c.fillStyle = '#f7d7d7';
        c.fillRect(-r * 0.72, r * 0.4, r * 1.44, r * 0.12);
        c.fillStyle = '#4f8f3a';
        c.fillRect(-r * 0.74, r * 0.5, r * 1.48, r * 0.16);
        c.fillStyle = '#2f2b22';
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.ellipse(-r * 0.28 + i * r * 0.28, r * 0.16 + (i % 2) * r * 0.12, r * 0.07, r * 0.11, 0.3, 0, Math.PI * 2);
          c.fill();
        }
      } else if (id === 'pineapple') {
        c.fillStyle = '#f2c33f';
        rr(c, -r * 0.7, -r * 0.6, r * 1.4, r * 1.2, r * 0.16);
        c.fill();
        c.strokeStyle = 'rgba(190,130,20,.45)';
        c.lineWidth = 1.3;
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(-r * 0.7, -r * 0.4 + i * r * 0.36);
          c.lineTo(r * 0.7, -r * 0.4 + i * r * 0.36);
          c.stroke();
        }
        c.fillStyle = '#4f8f3a';
        c.beginPath();
        c.moveTo(0, -r * 0.6);
        c.lineTo(r * 0.3, -r * 1.1);
        c.lineTo(r * 0.05, -r * 0.66);
        c.closePath();
        c.fill();
      } else if (id === 'blueberry') {
        c.fillStyle = '#4f57a8';
        circle(c, 0, 0, r * 0.66); c.fill();
        c.fillStyle = '#6f79c9';
        circle(c, -r * 0.16, -r * 0.16, r * 0.46); c.fill();
        c.strokeStyle = '#2e356e';
        c.lineWidth = Math.max(1.2, r * 0.1);
        c.beginPath();
        c.arc(0, r * 0.28, r * 0.24, 0.2, 2.5);
        c.stroke();
      } else if (id === 'chili') {
        c.fillStyle = '#d63a2f';
        c.beginPath();
        c.moveTo(-r * 0.55, -r * 0.2);
        c.quadraticCurveTo(r * 0.1, -r * 0.5, r * 0.6, r * 0.4);
        c.quadraticCurveTo(r * 0.05, r * 0.1, -r * 0.55, -r * 0.2);
        c.fill();
        c.strokeStyle = '#f28a72';
        c.lineWidth = Math.max(1.2, r * 0.12);
        c.beginPath();
        c.moveTo(-r * 0.35, -r * 0.18);
        c.quadraticCurveTo(r * 0.1, -r * 0.32, r * 0.4, r * 0.18);
        c.stroke();
        c.fillStyle = '#3f7f3a';
        c.beginPath();
        c.moveTo(-r * 0.55, -r * 0.2);
        c.lineTo(-r * 0.85, -r * 0.5);
        c.lineTo(-r * 0.45, -r * 0.36);
        c.closePath();
        c.fill();
      } else if (id === 'sugar-dip') {
        c.fillStyle = 'rgba(255,255,255,.92)';
        circle(c, 0, 0, r * 0.8); c.fill();
        c.fillStyle = '#ffffff';
        for (i = 0; i < 6; i++) {
          var sa = i * 1.05;
          circle(c, Math.cos(sa) * r * 0.55, Math.sin(sa) * r * 0.55, r * 0.12);
          c.fill();
        }
        c.strokeStyle = 'rgba(190,170,140,.55)';
        c.lineWidth = 1.2;
        circle(c, 0, 0, r * 0.8); c.stroke();
      } else if (id === 'choc-dip') {
        c.fillStyle = '#5a3322';
        circle(c, 0, 0, r * 0.82); c.fill();
        c.fillStyle = '#74452f';
        circle(c, -r * 0.14, -r * 0.14, r * 0.6); c.fill();
        c.fillStyle = 'rgba(255,255,255,.22)';
        circle(c, -r * 0.3, -r * 0.3, r * 0.18); c.fill();
      } else if (id === 'sprinkles') {
        var sc = ['#e8457a', '#f2b322', '#38bdf8', '#4ade80', '#a855f7'];
        for (i = 0; i < 6; i++) {
          c.save();
          c.translate((i - 2.5) * r * 0.34, Math.sin(i * 2.1) * r * 0.34);
          c.rotate(i * 0.8);
          c.fillStyle = sc[i % sc.length];
          c.fillRect(-r * 0.2, -r * 0.06, r * 0.4, r * 0.12);
          c.restore();
        }
      } else if (id === 'coconut-flakes') {
        c.fillStyle = '#fffdf6';
        for (i = 0; i < 5; i++) {
          c.save();
          c.translate((i - 2) * r * 0.32, Math.sin(i * 1.9) * r * 0.36);
          c.rotate(i * 0.7);
          c.fillRect(-r * 0.22, -r * 0.08, r * 0.44, r * 0.16);
          c.restore();
        }
        c.strokeStyle = 'rgba(200,180,150,.4)';
        c.lineWidth = 1;
        for (i = 0; i < 5; i++) {
          c.beginPath();
          c.moveTo((i - 2) * r * 0.3, -r * 0.2);
          c.lineTo((i - 2) * r * 0.3 + r * 0.12, r * 0.24);
          c.stroke();
        }
      } else if (id === 'chili-dust') {
        c.fillStyle = 'rgba(200,60,40,.25)';
        circle(c, 0, 0, r * 0.7); c.fill();
        c.fillStyle = '#c83a2b';
        for (i = 0; i < 12; i++) {
          var a = i * 1.7, d = ((i * 7) % 10) / 10 * r * 0.7;
          circle(c, Math.cos(a) * d, Math.sin(a) * d, r * 0.055 + 0.6);
          c.fill();
        }
      }

      c.restore();
    }
  });
})();
