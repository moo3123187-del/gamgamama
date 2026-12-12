/* Dog House: a full hot dog stand shift in the style of the classic order
   games. Grill the sausage, build the dog and add the sauces and toppings.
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

  /* ---------- the hot dog ---------- */

  function bunHalf(c, x, y, w, h) {
    c.fillStyle = '#c98a44';
    rr(c, x, y, w, h, h * 0.48);
    c.fill();
    c.fillStyle = '#e2ab63';
    rr(c, x + w * 0.06, y + h * 0.07, w * 0.88, h * 0.84, h * 0.42);
    c.fill();
    c.fillStyle = '#f0c688';
    rr(c, x + w * 0.14, y + h * 0.14, w * 0.7, h * 0.56, h * 0.3);
    c.fill();
    /* toasted spots */
    c.fillStyle = 'rgba(176,116,52,.5)';
    for (var i = 0; i < 7; i++) {
      circle(c, x + w * (0.2 + (i * 0.13) % 0.6), y + h * (0.24 + (i % 3) * 0.2), h * 0.035);
      c.fill();
    }
  }

  var drawBase = function (c, cx, cy, R, n) {
    c.fillStyle = 'rgba(0,0,0,.10)';
    c.beginPath();
    c.ellipse(cx, cy + R * 0.3, R * 1.06, R * 0.5, 0, 0, Math.PI * 2);
    c.fill();

    bunHalf(c, cx - R, cy - R * 0.62, R * 0.92, R * 1.24);
    bunHalf(c, cx + R * 0.08, cy - R * 0.62, R * 0.92, R * 1.24);

    if (n.sausage) {
      c.fillStyle = '#6d2a1c';
      rr(c, cx - R * 0.74, cy - R * 0.23, R * 1.48, R * 0.5, R * 0.25);
      c.fill();
      c.fillStyle = '#a8402c';
      rr(c, cx - R * 0.72, cy - R * 0.21, R * 1.44, R * 0.42, R * 0.21);
      c.fill();
      c.fillStyle = '#c25a3c';
      rr(c, cx - R * 0.62, cy - R * 0.16, R * 1.24, R * 0.14, R * 0.07);
      c.fill();

      /* grill marks and blisters */
      c.strokeStyle = 'rgba(70,25,12,.55)';
      c.lineWidth = Math.max(2, R * 0.05);
      for (var g = -3; g <= 3; g++) {
        c.beginPath();
        c.moveTo(cx + g * R * 0.2 - R * 0.06, cy - R * 0.2);
        c.lineTo(cx + g * R * 0.2 + R * 0.06, cy + R * 0.2);
        c.stroke();
      }
      c.fillStyle = 'rgba(255,220,180,.3)';
      circle(c, cx - R * 0.34, cy - R * 0.06, R * 0.05);
      c.fill();
      circle(c, cx + R * 0.28, cy + R * 0.04, R * 0.04);
      c.fill();
    }

    c.fillStyle = '#e8c48c';
    for (var s = 0; s < 12; s++) {
      var a = s * 2.399;
      circle(c, cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.5, R * 0.012 + 1);
      c.fill();
    }
  };

  /* ---------- the toppings ---------- */

  var drawItem = function (c, id, x, y, s, rot) {
    var r = 15 * s, i;
    c.save();
    if (rot) {
      c.translate(x, y);
      c.rotate(rot * 0.4);
      x = 0; y = 0;
    }

    if (id === 'sausage') {
      c.fillStyle = '#6d2a1c';
      rr(c, x - r * 1.1, y - r * 0.34, r * 2.2, r * 0.7, r * 0.34);
      c.fill();
      c.fillStyle = '#a8402c';
      rr(c, x - r * 1.06, y - r * 0.3, r * 2.12, r * 0.58, r * 0.29);
      c.fill();
      c.fillStyle = '#c25a3c';
      rr(c, x - r * 0.96, y - r * 0.24, r * 1.8, r * 0.16, r * 0.08);
      c.fill();
      c.strokeStyle = 'rgba(70,25,12,.5)';
      c.lineWidth = Math.max(1.4, r * 0.1);
      for (i = -2; i <= 2; i++) {
        c.beginPath();
        c.moveTo(x + i * r * 0.36, y - r * 0.26);
        c.lineTo(x + i * r * 0.36, y + r * 0.26);
        c.stroke();
      }
    } else if (id === 'cheese') {
      c.strokeStyle = '#e6a91f';
      c.lineWidth = Math.max(2.4, r * 0.24);
      for (i = 0; i < 5; i++) {
        c.beginPath();
        c.moveTo(x - r * 0.8 + i * r * 0.36, y + r * 0.2);
        c.quadraticCurveTo(x - r * 0.7 + i * r * 0.36, y - r * 0.3, x - r * 0.5 + i * r * 0.36, y - r * 0.1);
        c.stroke();
      }
      c.strokeStyle = '#f7c948';
      c.lineWidth = Math.max(1.2, r * 0.12);
      for (i = 0; i < 5; i++) {
        c.beginPath();
        c.moveTo(x - r * 0.8 + i * r * 0.36, y + r * 0.18);
        c.quadraticCurveTo(x - r * 0.7 + i * r * 0.36, y - r * 0.28, x - r * 0.5 + i * r * 0.36, y - r * 0.08);
        c.stroke();
      }
    } else if (id === 'chili') {
      c.fillStyle = '#7f2f18';
      c.beginPath();
      c.ellipse(x, y, r * 0.9, r * 0.55, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#a3441f';
      c.beginPath();
      c.ellipse(x - r * 0.1, y - r * 0.08, r * 0.7, r * 0.4, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#5d2010';
      for (i = 0; i < 6; i++) {
        circle(c, x + Math.cos(i * 1.8) * r * 0.45, y + Math.sin(i * 1.8) * r * 0.26, r * 0.1);
        c.fill();
      }
      c.fillStyle = '#d9784a';
      for (i = 0; i < 4; i++) {
        circle(c, x + Math.cos(i * 2.2) * r * 0.35, y + Math.sin(i * 2.2) * r * 0.2, r * 0.07);
        c.fill();
      }
    } else if (id === 'onion') {
      c.fillStyle = '#f1e5ea';
      for (i = 0; i < 6; i++) {
        c.save();
        c.translate(x + (i % 3 - 1) * r * 0.45, y + Math.floor(i / 3) * r * 0.3 - r * 0.15);
        c.rotate(i * 0.7);
        c.beginPath();
        c.ellipse(0, 0, r * 0.24, r * 0.09, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.strokeStyle = '#b98fc9';
      c.lineWidth = 1.4;
      for (i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(x + (i - 1) * r * 0.4, y, r * 0.2, 0.3, 2.6);
        c.stroke();
      }
    } else if (id === 'bacon') {
      c.strokeStyle = '#9c3a2d';
      c.lineWidth = Math.max(3, r * 0.4);
      c.beginPath();
      c.moveTo(x - r * 0.9, y);
      c.quadraticCurveTo(x - r * 0.3, y - r * 0.5, x + r * 0.1, y);
      c.quadraticCurveTo(x + r * 0.5, y + r * 0.5, x + r * 0.9, y);
      c.stroke();
      c.strokeStyle = '#d98b73';
      c.lineWidth = Math.max(1.2, r * 0.14);
      c.beginPath();
      c.moveTo(x - r * 0.84, y - r * 0.04);
      c.quadraticCurveTo(x - r * 0.3, y - r * 0.4, x + r * 0.08, y - r * 0.04);
      c.quadraticCurveTo(x + r * 0.46, y + r * 0.36, x + r * 0.84, y - r * 0.02);
      c.stroke();
    } else if (id === 'corn') {
      c.fillStyle = '#f2c14e';
      for (i = 0; i < 7; i++) {
        circle(c, x + Math.cos(i * 2.1) * r * 0.42, y + Math.sin(i * 2.1) * r * 0.3, r * 0.15);
        c.fill();
      }
      c.fillStyle = '#f7d878';
      for (i = 0; i < 5; i++) {
        circle(c, x + Math.cos(i * 2.4) * r * 0.36, y + Math.sin(i * 2.4) * r * 0.24, r * 0.08);
        c.fill();
      }
    } else if (id === 'jalapeno') {
      c.fillStyle = '#3f7f2f';
      circle(c, x, y, r * 0.66);
      c.fill();
      c.fillStyle = '#8dc26a';
      circle(c, x, y, r * 0.46);
      c.fill();
      c.fillStyle = '#2f6220';
      circle(c, x, y, r * 0.22);
      c.fill();
    } else if (id === 'ketchup' || id === 'mustard') {
      var col = id === 'ketchup' ? '#c0392b' : '#e6b422';
      var edge = id === 'ketchup' ? '#9c2b1f' : '#c49512';
      c.strokeStyle = edge;
      c.lineWidth = Math.max(5, r * 0.46);
      c.beginPath();
      for (i = 0; i <= 8; i++) {
        var zx = x - r * 0.95 + i * r * 0.24;
        var zy = y + (i % 2 ? -1 : 1) * r * 0.16;
        if (i === 0) c.moveTo(zx, zy);
        else c.lineTo(zx, zy);
      }
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = Math.max(2.6, r * 0.3);
      c.stroke();
    } else if (id === 'relish') {
      c.fillStyle = '#5f8f34';
      for (i = 0; i < 9; i++) {
        c.save();
        c.translate(x + Math.cos(i * 2.1) * r * 0.42, y + Math.sin(i * 2.1) * r * 0.28);
        c.rotate(i);
        c.fillRect(-r * 0.12, -r * 0.07, r * 0.24, r * 0.14);
        c.restore();
      }
      c.fillStyle = '#7fb04a';
      for (i = 0; i < 4; i++) {
        circle(c, x + Math.cos(i * 2.5) * r * 0.3, y + Math.sin(i * 2.5) * r * 0.2, r * 0.09);
        c.fill();
      }
    } else if (id === 'pickles') {
      c.fillStyle = '#4d7f2a';
      for (i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(x + (i - 1) * r * 0.5, y + (i % 2 ? -r * 0.16 : r * 0.14), r * 0.34, r * 0.22, 0.3 + i, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#7fb04a';
      for (i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(x + (i - 1) * r * 0.5 - r * 0.04, y + (i % 2 ? -r * 0.2 : r * 0.1), r * 0.2, r * 0.12, 0.3 + i, 0, Math.PI * 2);
        c.fill();
      }
    } else if (id === 'crispy-onion') {
      c.strokeStyle = '#c68a4a';
      c.lineWidth = Math.max(2.4, r * 0.2);
      for (i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(x + (i - 1.5) * r * 0.36, y, r * 0.24, 0.4, 3.4);
        c.stroke();
      }
      c.strokeStyle = '#e0b47a';
      c.lineWidth = Math.max(1.2, r * 0.1);
      for (i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(x + (i - 1.5) * r * 0.36, y, r * 0.2, 0.5, 3.3);
        c.stroke();
      }
    } else if (id === 'sauerkraut') {
      c.strokeStyle = '#e9ddb5';
      c.lineWidth = Math.max(2, r * 0.14);
      for (i = 0; i < 6; i++) {
        c.beginPath();
        c.moveTo(x + (i % 3 - 1) * r * 0.45 - r * 0.2, y + Math.floor(i / 3) * r * 0.3 - r * 0.1);
        c.quadraticCurveTo(x + (i % 3 - 1) * r * 0.45, y + Math.floor(i / 3) * r * 0.3 + r * 0.14,
          x + (i % 3 - 1) * r * 0.45 + r * 0.28, y + Math.floor(i / 3) * r * 0.3 - r * 0.02);
        c.stroke();
      }
    }
    c.restore();
  };

  window.PapaKitchen.create({
    slug: 'dog-house',
    title: 'Dog House',
    tagline: 'Grill each sausage, load the bun and finish the dog with the sauces and toppings on the ticket.',
    controls: [
      'Click an ingredient to load the bun',
      'Take the dog off the grill in the green zone',
      'Add the sauces, then serve'
    ],
    howto: [
      'Read the ticket on the left. It lists the sausage and the toppings.',
      'Click Sausage, Cheese, Chili and the rest to load the bun.',
      'Press Grill, then press Take it off while the bar is in the green zone.',
      'Add the sauces and cold toppings from the bottom of the ticket.',
      'Serve the dog. Close orders earn more stars and bigger tips.'
    ],
    tips: [
      'Match every line of the ticket for a five star tip. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#fdf0d8', bar: '#3a1414', card: '#fffaf2', ink: '#33201a',
      muted: '#8a6f63', accent: '#c0392b', accent2: '#2f8f4e',
      wood: '#b8642f', woodDark: '#8a4520'
    },
    baseWord: 'bun',
    spread: 0.4,
    radius: 112,
    machine: 'grill',
    finishKind: 'top',
    cookTime: 6,
    cookLabel: 'Grill →',
    stopLabel: 'Take it off',
    serveLabel: 'Serve →',
    cols: 4,
    fills: ['sausage'],
    items: [
      { id: 'sausage', label: 'Sausage' },
      { id: 'cheese', label: 'Cheese' },
      { id: 'chili', label: 'Chili' },
      { id: 'onion', label: 'Onion' },
      { id: 'bacon', label: 'Bacon' },
      { id: 'corn', label: 'Corn' },
      { id: 'jalapeno', label: 'Jalapeño' }
    ],
    finishingItems: [
      { id: 'ketchup', label: 'Ketchup' },
      { id: 'mustard', label: 'Mustard' },
      { id: 'relish', label: 'Relish' },
      { id: 'pickles', label: 'Pickles' },
      { id: 'crispy-onion', label: 'Crispy onion' },
      { id: 'sauerkraut', label: 'Sauerkraut' }
    ],

    name: function (id) {
      var map = {
        sausage: 'Sausage', cheese: 'Cheese', chili: 'Chili', onion: 'Onion',
        bacon: 'Bacon', corn: 'Corn', jalapeno: 'Jalapeño',
        ketchup: 'Ketchup', mustard: 'Mustard', relish: 'Relish', pickles: 'Pickles',
        'crispy-onion': 'Crispy onion', sauerkraut: 'Sauerkraut'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var order = [{ id: 'sausage', n: 1 }];
      var hot = shuffle(['cheese', 'chili', 'onion', 'bacon', 'corn', 'jalapeno'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      var cold = shuffle(['ketchup', 'mustard', 'relish', 'pickles', 'crispy-onion', 'sauerkraut'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      var i;
      for (i = 0; i < hot.length; i++) order.push({ id: hot[i], n: 1 });
      for (i = 0; i < cold.length; i++) order.push({ id: cold[i], n: 1 });
      return order;
    },

    demo: [
      ['cheese', -32, -12, 1], ['chili', 20, 4, 1],
      ['ketchup', -20, 24, 1], ['onion', 34, -18, 1],
      ['mustard', 24, -24, 1]
    ],

    drawBase: drawBase,
    drawItem: drawItem,

    demoHero: function (c, x, y) {
      drawBase(c, x, y, 132, { sausage: 1 });
      drawItem(c, 'chili', x + 22, y + 4, 1.05, 1);
      drawItem(c, 'cheese', x - 26, y - 10, 1, 2);
      drawItem(c, 'ketchup', x - 16, y + 22, 1, 3);
      drawItem(c, 'mustard', x + 30, y - 22, 1, 4);
      drawItem(c, 'onion', x + 2, y - 30, 0.9, 5);
    }
  });
})();
