/* Wing King: a chicken wing shop shift in the Papa style.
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

  /* one crispy wing: two lobes, a bone nub and a gloss line */
  function wing(c, x, y, s, rot, base, dark, gloss) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    var w = 27 * s, h = 13 * s;
    c.fillStyle = dark;
    ellipse(c, 0, 0, w, h, 0); c.fill();
    c.fillStyle = base;
    ellipse(c, -1 * s, -1.5 * s, w * 0.93, h * 0.84, 0); c.fill();
    c.fillStyle = dark;
    ellipse(c, w * 0.62, h * 0.05, w * 0.36, h * 0.72, 0.2); c.fill();
    c.fillStyle = base;
    ellipse(c, w * 0.6, -0.5 * s, w * 0.32, h * 0.62, 0.2); c.fill();
    c.fillStyle = '#f2e2c6';
    circle(c, w * 1.02, 0, 4.4 * s); c.fill();
    c.fillStyle = gloss || 'rgba(255,255,255,.3)';
    ellipse(c, -w * 0.3, -h * 0.34, w * 0.42, h * 0.26, -0.22); c.fill();
    c.fillStyle = 'rgba(90,40,10,.22)';
    for (var i = 0; i < 4; i++) {
      circle(c, -w * 0.4 + i * w * 0.24, h * 0.18 + (i % 2) * 2 * s, 1.4 * s);
      c.fill();
    }
    c.restore();
  }

  function dipCup(c, x, y, s, colA, colB) {
    var r = 13 * s;
    c.fillStyle = 'rgba(0,0,0,.12)';
    ellipse(c, x + r * 0.1, y + r * 0.55, r, r * 0.32, 0); c.fill();
    c.fillStyle = '#f4f0e6';
    c.beginPath();
    c.moveTo(x - r, y - r * 0.5);
    c.lineTo(x + r, y - r * 0.5);
    c.lineTo(x + r * 0.72, y + r * 0.6);
    c.lineTo(x - r * 0.72, y + r * 0.6);
    c.closePath();
    c.fill();
    c.fillStyle = colA;
    ellipse(c, x, y - r * 0.42, r * 0.86, r * 0.26, 0); c.fill();
    c.fillStyle = colB || 'rgba(255,255,255,.5)';
    ellipse(c, x - r * 0.2, y - r * 0.46, r * 0.3, r * 0.12, 0); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.12)';
    c.lineWidth = 1.4 * s;
    c.stroke();
  }

  window.PapaKitchen.create({
    slug: 'wing-king',
    title: 'Wing King',
    tagline: 'Fry the wings, toss them in the sauce the ticket asks for, add the dips and sides, and get the basket out before the queue gives up.',
    controls: [
      'Click a wing or a sauce to fill the basket',
      'Lift the basket out of the fryer in the green zone',
      'Add the dips and sides, then serve'
    ],
    howto: [
      'Read the ticket. It lists the wings, the sauces and the sides.',
      'Click the wing types and sauces to fill the basket.',
      'Press Fry, then lift the basket while the bar is in the green zone.',
      'Add the celery, dips and chili flakes from the ticket.',
      'Serve the basket. Exact orders earn more stars and bigger tips.'
    ],
    tips: [
      'Sauce every wing and match each side for five stars. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#f7e6cf', bar: '#43190f', card: '#fffaf1', ink: '#3a1f14',
      muted: '#96705c', accent: '#d9532b', accent2: '#2f8f4e',
      wood: '#b9743f', woodDark: '#7c421f'
    },
    baseWord: 'basket',
    spread: 0.52,
    radius: 112,
    machine: 'fryer',
    finishKind: 'top',
    cookTime: 6,
    cookLabel: 'Fry →',
    stopLabel: 'Lift the basket',
    serveLabel: 'Serve →',
    cols: 5,
    fills: ['wings'],
    items: [
      { id: 'wings', label: 'Wings' },
      { id: 'drumsticks', label: 'Drumsticks' },
      { id: 'bites', label: 'Boneless' },
      { id: 'hot', label: 'Hot' },
      { id: 'bbq', label: 'BBQ' },
      { id: 'garlic', label: 'Garlic parm' },
      { id: 'honey', label: 'Honey mustard' },
      { id: 'teriyaki', label: 'Teriyaki' },
      { id: 'lemon', label: 'Lemon pepper' }
    ],
    finishingItems: [
      { id: 'celery', label: 'Celery' },
      { id: 'ranch', label: 'Ranch dip' },
      { id: 'blue', label: 'Blue cheese' },
      { id: 'chili', label: 'Chili flakes' },
      { id: 'sesame', label: 'Sesame' }
    ],

    name: function (id) {
      var map = {
        wings: 'Fried wings', drumsticks: 'Drumsticks', bites: 'Boneless bites',
        hot: 'Hot wings', bbq: 'BBQ wings', garlic: 'Garlic parmesan wings',
        honey: 'Honey mustard wings', teriyaki: 'Teriyaki wings', lemon: 'Lemon pepper wings',
        celery: 'Celery sticks', ranch: 'Ranch dip', blue: 'Blue cheese dip',
        chili: 'Chili flakes', sesame: 'Sesame seeds'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'wings', n: 1 }];
      var flavours = shuffle(['hot', 'bbq', 'garlic', 'honey', 'teriyaki', 'lemon'])
        .slice(0, Math.min(3, 1 + Math.floor(day / 2)));
      for (var i = 0; i < flavours.length; i++) {
        items.push({ id: flavours[i], n: 1 + Math.floor(Math.random() * 3) });
      }
      var sides = shuffle(['celery', 'ranch', 'blue', 'chili', 'sesame'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      for (var j = 0; j < sides.length; j++) items.push({ id: sides[j], n: 1 });
      return items;
    },

    demo: [
      ['hot', -46, -18, 1.1], ['bbq', -8, -40, 1.05],
      ['garlic', 34, -22, 1.1], ['honey', -26, 22, 1],
      ['teriyaki', 20, 26, 1.05], ['lemon', 58, 6, 0.95],
      ['ranch', -62, 46, 1], ['celery', 66, 42, 1]
    ],

    drawBase: function (c, cx, cy, R, n) {
      /* shadow */
      c.fillStyle = 'rgba(0,0,0,.14)';
      ellipse(c, cx, cy + R * 0.78, R * 0.99, R * 0.17, 0); c.fill();

      /* basket rim and body */
      rr(c, cx - R * 0.96, cy - R * 0.56, R * 1.92, R * 1.16, 18);
      c.fillStyle = '#7c421f';
      c.fill();
      rr(c, cx - R * 0.89, cy - R * 0.48, R * 1.78, R * 1.0, 13);
      c.fillStyle = '#a85f33';
      c.fill();

      /* paper liner with red checks */
      c.save();
      rr(c, cx - R * 0.83, cy - R * 0.44, R * 1.66, R * 0.94, 10);
      c.clip();
      c.fillStyle = '#f8f0e2';
      c.fillRect(cx - R, cy - R, R * 2, R * 2);
      c.fillStyle = 'rgba(196,60,44,.85)';
      var step = R * 0.22;
      for (var gy = -2; gy < 8; gy++) {
        for (var gx = -2; gx < 8; gx++) {
          if ((gx + gy) % 2) continue;
          c.fillRect(cx - R * 0.83 + gx * step, cy - R * 0.44 + gy * step, step, step);
        }
      }
      c.restore();

      /* liner folds */
      c.strokeStyle = 'rgba(120,70,40,.22)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - R * 0.78, cy - R * 0.4);
      c.lineTo(cx - R * 0.6, cy + R * 0.46);
      c.moveTo(cx + R * 0.78, cy - R * 0.4);
      c.lineTo(cx + R * 0.6, cy + R * 0.46);
      c.stroke();

      /* handle */
      c.strokeStyle = '#6d3a1c';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(cx, cy - R * 0.5, R * 0.62, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.14)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cx, cy - R * 0.5, R * 0.62, Math.PI * 1.16, Math.PI * 1.6);
      c.stroke();

      /* pile of crispy wings */
      if (n.wings) {
        var pile = [
          [-0.46, 0.02, 0.34, 1.02], [-0.18, -0.2, -0.5, 1.0],
          [0.12, -0.26, 0.2, 1.05], [0.44, -0.02, 0.62, 1.0],
          [-0.32, 0.26, -0.1, 1.04], [0.02, 0.24, 0.42, 1.02],
          [0.3, 0.28, 1.1, 0.96]
        ];
        for (var i = 0; i < pile.length; i++) {
          wing(c, cx + pile[i][0] * R, cy + pile[i][1] * R, pile[i][3], pile[i][2],
            i % 3 === 0 ? '#d99a4f' : '#c9853c', '#8f5522', 'rgba(255,238,190,.35)');
        }
      } else {
        c.fillStyle = 'rgba(120,70,30,.14)';
        ellipse(c, cx, cy + R * 0.1, R * 0.5, R * 0.26, 0); c.fill();
      }
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s;
      var i;
      if (id === 'wings') {
        wing(c, x, y, 1.05 * s, rot || 0.2, '#d99a4f', '#8f5522');
        return;
      }
      if (id === 'drumsticks') {
        c.save();
        c.translate(x, y);
        c.rotate(rot || 0.6);
        c.fillStyle = '#c9853c';
        ellipse(c, 0, 0, 22 * s, 12 * s, 0); c.fill();
        c.fillStyle = '#e2ab63';
        ellipse(c, -2 * s, -2 * s, 18 * s, 8.6 * s, 0); c.fill();
        c.fillStyle = '#f2e2c6';
        circle(c, 18 * s, 0, 6 * s); c.fill();
        circle(c, 21 * s, 0, 5 * s); c.fill();
        c.fillStyle = 'rgba(255,255,255,.3)';
        ellipse(c, -6 * s, -4 * s, 8 * s, 3.4 * s, -0.1); c.fill();
        c.restore();
        return;
      }
      if (id === 'bites') {
        var cols = ['#dda257', '#c9853c', '#e8b470'];
        for (i = 0; i < 3; i++) {
          c.fillStyle = '#8f5522';
          circle(c, x + (i - 1) * r * 0.62, y + (i % 2 ? -r * 0.24 : r * 0.22), r * 0.56); c.fill();
          c.fillStyle = cols[i];
          circle(c, x + (i - 1) * r * 0.62, y + (i % 2 ? -r * 0.26 : r * 0.2), r * 0.46); c.fill();
        }
        return;
      }
      if (id === 'hot' || id === 'bbq' || id === 'garlic' || id === 'honey' ||
          id === 'teriyaki' || id === 'lemon') {
        var base = id === 'hot' ? '#c8432a' : id === 'bbq' ? '#8a4423' :
          id === 'garlic' ? '#dcbd83' : id === 'honey' ? '#e0a93c' :
            id === 'teriyaki' ? '#6d4526' : '#e3c06a';
        var dark = id === 'hot' ? '#8c2a1b' : id === 'bbq' ? '#5e2c14' :
          id === 'garlic' ? '#a8844b' : id === 'honey' ? '#a8761d' :
            id === 'teriyaki' ? '#3f2513' : '#a8873a';
        wing(c, x, y, 1.05 * s, rot || 0.1, base, dark, 'rgba(255,255,255,.26)');
        if (id === 'hot') {
          c.fillStyle = '#f2c14e';
          for (i = 0; i < 4; i++) {
            circle(c, x + Math.cos(i * 1.6) * r * 0.8, y + Math.sin(i * 1.6) * r * 0.4, r * 0.08);
            c.fill();
          }
        } else if (id === 'garlic') {
          c.fillStyle = '#5d7d3a';
          for (i = 0; i < 4; i++) {
            circle(c, x + Math.cos(i * 1.9) * r * 0.8, y + Math.sin(i * 1.9) * r * 0.4, r * 0.09);
            c.fill();
          }
          c.fillStyle = 'rgba(255,255,255,.7)';
          for (i = 0; i < 3; i++) {
            circle(c, x + Math.cos(i * 2.4) * r * 0.5, y + Math.sin(i * 2.4) * r * 0.3, r * 0.06);
            c.fill();
          }
        } else if (id === 'teriyaki' || id === 'lemon') {
          c.fillStyle = id === 'lemon' ? '#3c2a14' : '#f6ead0';
          for (i = 0; i < 5; i++) {
            circle(c, x + Math.cos(i * 1.5) * r * 0.75, y + Math.sin(i * 1.5) * r * 0.45, r * 0.06);
            c.fill();
          }
        }
        return;
      }
      if (id === 'celery') {
        c.strokeStyle = '#6a9e3f';
        c.lineWidth = Math.max(2, r * 0.28);
        c.lineCap = 'round';
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(x - r * 0.7 + i * r * 0.24, y + r * 0.7);
          c.lineTo(x - r * 0.5 + i * r * 0.5, y - r * 0.7);
          c.stroke();
        }
        c.strokeStyle = '#a8cc72';
        c.lineWidth = Math.max(1, r * 0.1);
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(x - r * 0.72 + i * r * 0.24, y + r * 0.7);
          c.lineTo(x - r * 0.52 + i * r * 0.5, y - r * 0.7);
          c.stroke();
        }
        return;
      }
      if (id === 'ranch' || id === 'blue') {
        dipCup(c, x, y, s, id === 'ranch' ? '#f7f2e2' : '#f2ecd8',
          id === 'ranch' ? '#c9d68a' : '#9fb4c9');
        if (id === 'blue') {
          c.fillStyle = '#7d96ad';
          for (i = 0; i < 4; i++) {
            circle(c, x + Math.cos(i * 2) * r * 0.4, y - r * 0.42 + Math.sin(i * 2) * r * 0.1, r * 0.08);
            c.fill();
          }
        }
        return;
      }
      if (id === 'chili') {
        c.fillStyle = '#c0392b';
        for (i = 0; i < 6; i++) {
          c.save();
          c.translate(x + Math.cos(i * 2.1) * r * 0.6, y + Math.sin(i * 2.1) * r * 0.5);
          c.rotate(i);
          c.fillRect(-r * 0.16, -r * 0.05, r * 0.32, r * 0.1);
          c.restore();
        }
        return;
      }
      if (id === 'sesame') {
        c.fillStyle = '#f3e3bd';
        for (i = 0; i < 7; i++) {
          c.save();
          c.translate(x + Math.cos(i * 1.7) * r * 0.65, y + Math.sin(i * 1.7) * r * 0.55);
          c.rotate(i * 1.3);
          ellipse(c, 0, 0, r * 0.15, r * 0.08, 0);
          c.fill();
          c.restore();
        }
      }
    }
  });
})();
