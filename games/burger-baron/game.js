/* Burger Baron: a full burger shop shift in the style of the classic order
   games. Stack the burger, grill it, add the fresh toppings and serve.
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

  /* ---------- the burger ---------- */

  function bun(c, cx, cy, R) {
    /* bottom bun seen from above: toasted ring, soft middle */
    c.fillStyle = 'rgba(0,0,0,.10)';
    c.beginPath();
    c.ellipse(cx, cy + R * 0.1, R * 1.03, R * 0.96, 0, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#c08240';
    circle(c, cx, cy, R);
    c.fill();
    c.fillStyle = '#dfa963';
    circle(c, cx, cy - R * 0.02, R * 0.96);
    c.fill();
    c.fillStyle = '#f0c98e';
    circle(c, cx, cy - R * 0.06, R * 0.78);
    c.fill();

    /* toasted edge bumps */
    c.fillStyle = '#c5853d';
    for (var b = 0; b < 30; b++) {
      var a = b / 30 * Math.PI * 2;
      circle(c, cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9, R * 0.045);
      c.fill();
    }

    /* sesame seeds */
    c.fillStyle = '#f6e3b4';
    for (var s = 0; s < 16; s++) {
      var sa = s * 2.399, sr = 0.24 + ((s * 13) % 60) / 100;
      c.save();
      c.translate(cx + Math.cos(sa) * R * sr, cy + Math.sin(sa) * R * sr * 0.86);
      c.rotate(sa);
      c.beginPath();
      c.ellipse(0, 0, R * 0.035, R * 0.018, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    c.fillStyle = 'rgba(255,255,255,.16)';
    c.beginPath();
    c.ellipse(cx - R * 0.22, cy - R * 0.3, R * 0.3, R * 0.18, -0.4, 0, Math.PI * 2);
    c.fill();
  }

  function patty(c, cx, cy, R) {
    c.fillStyle = '#5d3218';
    circle(c, cx, cy + R * 0.03, R * 0.88);
    c.fill();
    c.fillStyle = '#7d4726';
    circle(c, cx, cy, R * 0.84);
    c.fill();
    c.fillStyle = '#95603a';
    circle(c, cx, cy - R * 0.02, R * 0.74);
    c.fill();

    /* grill marks */
    c.strokeStyle = 'rgba(43,20,8,.55)';
    c.lineWidth = Math.max(2, R * 0.06);
    for (var i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(cx + i * R * 0.26 - R * 0.16, cy - R * 0.62);
      c.lineTo(cx + i * R * 0.26 + R * 0.16, cy + R * 0.62);
      c.stroke();
    }
    c.fillStyle = 'rgba(255,220,170,.16)';
    circle(c, cx - R * 0.26, cy - R * 0.3, R * 0.2);
    c.fill();
  }

  function cheeseSlice(c, cx, cy, R) {
    c.save();
    c.translate(cx, cy);
    c.rotate(0.12);
    c.fillStyle = '#e0a521';
    rr(c, -R * 0.78, -R * 0.78, R * 1.56, R * 1.56, R * 0.12);
    c.fill();
    c.fillStyle = '#f7c948';
    rr(c, -R * 0.74, -R * 0.74, R * 1.48, R * 1.48, R * 0.1);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)';
    rr(c, -R * 0.6, -R * 0.62, R * 0.9, R * 0.18, R * 0.09);
    c.fill();
    c.restore();

    /* melted drips over the edge */
    c.fillStyle = '#f7c948';
    for (var d = 0; d < 6; d++) {
      var a = d * 1.05 + 0.4;
      c.beginPath();
      c.ellipse(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86, R * 0.1, R * 0.16, a, 0, Math.PI * 2);
      c.fill();
    }
  }

  var drawBase = function (c, cx, cy, R, n) {
    bun(c, cx, cy, R);
    if (n.patty) patty(c, cx, cy, R * 0.84);
    if (n.cheese) cheeseSlice(c, cx, cy, R * 0.5);

    c.strokeStyle = 'rgba(90,50,20,.22)';
    c.lineWidth = Math.max(1, R * 0.018);
    circle(c, cx, cy, R * 0.97);
    c.stroke();
  };

  /* ---------- the ingredients ---------- */

  var drawItem = function (c, id, x, y, s, rot) {
    var r = 15 * s, i;
    var a = rot || 0;
    c.save();
    if (rot) {
      c.translate(x, y);
      c.rotate(a * 0.4);
      x = 0; y = 0;
    }

    if (id === 'patty') {
      c.fillStyle = '#4a2411';
      circle(c, x, y, r);
      c.fill();
      c.fillStyle = '#7a4527';
      circle(c, x, y, r * 0.86);
      c.fill();
      c.strokeStyle = 'rgba(43,20,8,.6)';
      c.lineWidth = Math.max(1.4, r * 0.14);
      for (i = -1; i <= 1; i++) {
        c.beginPath();
        c.moveTo(x + i * r * 0.36, y - r * 0.6);
        c.lineTo(x + i * r * 0.36, y + r * 0.6);
        c.stroke();
      }
    } else if (id === 'cheese') {
      c.fillStyle = '#e0a521';
      c.save();
      c.translate(x, y);
      c.rotate(0.2);
      c.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
      c.fillStyle = '#f7c948';
      c.fillRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
      c.restore();
    } else if (id === 'bacon') {
      c.strokeStyle = '#9c3a2d';
      c.lineWidth = Math.max(3, r * 0.42);
      c.beginPath();
      c.moveTo(x - r, y);
      c.quadraticCurveTo(x - r * 0.4, y - r * 0.7, x, y);
      c.quadraticCurveTo(x + r * 0.4, y + r * 0.7, x + r, y);
      c.stroke();
      c.strokeStyle = '#d98b73';
      c.lineWidth = Math.max(1.2, r * 0.16);
      c.beginPath();
      c.moveTo(x - r * 0.9, y - r * 0.06);
      c.quadraticCurveTo(x - r * 0.4, y - r * 0.56, x + r * 0.05, y - r * 0.06);
      c.quadraticCurveTo(x + r * 0.45, y + r * 0.44, x + r * 0.9, y - r * 0.04);
      c.stroke();
    } else if (id === 'egg') {
      c.fillStyle = '#fffaf0';
      c.beginPath();
      c.moveTo(x - r * 0.9, y - r * 0.1);
      c.quadraticCurveTo(x - r * 0.7, y - r * 0.9, x + r * 0.05, y - r * 0.7);
      c.quadraticCurveTo(x + r * 0.85, y - r * 0.8, x + r * 0.9, y + r * 0.1);
      c.quadraticCurveTo(x + r * 0.8, y + r * 0.85, x, y + r * 0.75);
      c.quadraticCurveTo(x - r * 0.95, y + r * 0.8, x - r * 0.9, y - r * 0.1);
      c.closePath();
      c.fill();
      c.fillStyle = '#f2b322';
      circle(c, x, y, r * 0.38);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.5)';
      circle(c, x - r * 0.12, y - r * 0.14, r * 0.14);
      c.fill();
    } else if (id === 'mushroom') {
      c.fillStyle = '#e4d2b2';
      c.beginPath();
      c.ellipse(x, y - r * 0.05, r * 0.9, r * 0.62, 0, Math.PI, 0);
      c.fill();
      c.fillStyle = '#c9b28b';
      c.fillRect(x - r * 0.18, y - r * 0.06, r * 0.36, r * 0.7);
      c.fillStyle = '#f4e8cd';
      c.beginPath();
      c.ellipse(x - r * 0.2, y - r * 0.2, r * 0.28, r * 0.14, -0.3, Math.PI, 0);
      c.fill();
    } else if (id === 'onion-ring') {
      c.strokeStyle = '#d9a95c';
      c.lineWidth = Math.max(3, r * 0.34);
      circle(c, x, y, r * 0.62);
      c.stroke();
      c.strokeStyle = '#f0cc8c';
      c.lineWidth = Math.max(1.4, r * 0.14);
      circle(c, x, y, r * 0.68);
      c.stroke();
    } else if (id === 'jalapeno') {
      c.fillStyle = '#3f7f2f';
      circle(c, x, y, r * 0.7);
      c.fill();
      c.fillStyle = '#8dc26a';
      circle(c, x, y, r * 0.5);
      c.fill();
      c.fillStyle = '#4d8c38';
      circle(c, x, y, r * 0.26);
      c.fill();
    } else if (id === 'lettuce') {
      c.fillStyle = '#4f9a3a';
      c.beginPath();
      for (i = 0; i < 12; i++) {
        var ang = i / 12 * Math.PI * 2;
        var rad = i % 2 ? r * 0.82 : r * 1.02;
        c.lineTo(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad * 0.9);
      }
      c.closePath();
      c.fill();
      c.fillStyle = '#77bd58';
      c.beginPath();
      for (i = 0; i < 10; i++) {
        var ang2 = i / 10 * Math.PI * 2;
        var rad2 = i % 2 ? r * 0.5 : r * 0.7;
        c.lineTo(x + Math.cos(ang2) * rad2, y + Math.sin(ang2) * rad2 * 0.9);
      }
      c.closePath();
      c.fill();
    } else if (id === 'tomato') {
      c.fillStyle = '#b8302a';
      circle(c, x, y, r * 0.82);
      c.fill();
      c.fillStyle = '#d94a3a';
      circle(c, x, y, r * 0.68);
      c.fill();
      c.fillStyle = '#f08a72';
      circle(c, x, y, r * 0.42);
      c.fill();
      c.fillStyle = '#f7d98a';
      for (i = 0; i < 5; i++) {
        var ta = i / 5 * Math.PI * 2;
        c.beginPath();
        c.ellipse(x + Math.cos(ta) * r * 0.3, y + Math.sin(ta) * r * 0.3, r * 0.09, r * 0.05, ta, 0, Math.PI * 2);
        c.fill();
      }
    } else if (id === 'pickle') {
      c.fillStyle = '#4d7f2a';
      c.beginPath();
      c.ellipse(x, y, r * 0.72, r * 0.55, 0.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#7fb04a';
      c.beginPath();
      c.ellipse(x - r * 0.08, y - r * 0.06, r * 0.5, r * 0.36, 0.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#3f6a22';
      for (i = 0; i < 5; i++) {
        circle(c, x + Math.cos(i * 1.7) * r * 0.3, y + Math.sin(i * 1.7) * r * 0.22, r * 0.05);
        c.fill();
      }
    } else if (id === 'ketchup' || id === 'mustard' || id === 'mayo') {
      var col = id === 'ketchup' ? '#c0392b' : id === 'mustard' ? '#e6b422' : '#f6f1e4';
      var edge = id === 'ketchup' ? '#9c2b1f' : id === 'mustard' ? '#c49512' : '#ddd5c4';
      c.strokeStyle = edge;
      c.lineWidth = Math.max(5, r * 0.52);
      c.beginPath();
      c.moveTo(x - r * 0.9, y + r * 0.1);
      c.quadraticCurveTo(x - r * 0.3, y - r * 0.5, x + r * 0.2, y + r * 0.1);
      c.quadraticCurveTo(x + r * 0.7, y + r * 0.6, x + r, y - r * 0.1);
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = Math.max(3, r * 0.34);
      c.stroke();
    }
    c.restore();
  };

  window.PapaKitchen.create({
    slug: 'burger-baron',
    title: 'Burger Baron',
    tagline: 'Stack each burger to the ticket, grill it, then add the fresh toppings and sauces before the customer gives up.',
    controls: [
      'Click an ingredient to stack it',
      'Take the burger off the grill in the green zone',
      'Click the fresh toppings, then serve'
    ],
    howto: [
      'Read the ticket on the left. It lists the patties, cheese and toppings.',
      'Click Patty, Cheese and the cooked toppings to stack the burger.',
      'Press Grill, then press Take it off while the bar is in the green zone.',
      'Add the lettuce, tomato, pickle and sauces from the bottom of the ticket.',
      'Serve the burger. Close orders earn more stars and bigger tips.'
    ],
    tips: [
      'Every line of the ticket must match. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#fbeccd', bar: '#2b1710', card: '#fffaf0', ink: '#33241a',
      muted: '#8a7563', accent: '#d1472a', accent2: '#2f8f4e',
      wood: '#c07a3c', woodDark: '#8a5526'
    },
    baseWord: 'burger',
    spread: 0.56,
    radius: 112,
    machine: 'grill',
    finishKind: 'top',
    cookTime: 7,
    cookLabel: 'Grill →',
    stopLabel: 'Take it off',
    serveLabel: 'Serve →',
    cols: 5,
    fills: ['patty', 'cheese'],
    items: [
      { id: 'patty', label: 'Patty' },
      { id: 'cheese', label: 'Cheese' },
      { id: 'bacon', label: 'Bacon' },
      { id: 'egg', label: 'Fried egg' },
      { id: 'mushroom', label: 'Mushroom' },
      { id: 'onion-ring', label: 'Onion ring' },
      { id: 'jalapeno', label: 'Jalapeño' }
    ],
    finishingItems: [
      { id: 'lettuce', label: 'Lettuce' },
      { id: 'tomato', label: 'Tomato' },
      { id: 'pickle', label: 'Pickle' },
      { id: 'ketchup', label: 'Ketchup' },
      { id: 'mustard', label: 'Mustard' },
      { id: 'mayo', label: 'Mayo' }
    ],

    name: function (id) {
      var map = {
        patty: 'Beef patty', cheese: 'Cheese slice', bacon: 'Bacon', egg: 'Fried egg',
        mushroom: 'Mushrooms', 'onion-ring': 'Onion ring', jalapeno: 'Jalapeño',
        lettuce: 'Lettuce', tomato: 'Tomato', pickle: 'Pickle',
        ketchup: 'Ketchup', mustard: 'Mustard', mayo: 'Mayo'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var order = [{ id: 'patty', n: 1 }];
      if (Math.random() < 0.75) order.push({ id: 'cheese', n: 1 });
      var hot = shuffle(['bacon', 'egg', 'mushroom', 'onion-ring', 'jalapeno'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      var fresh = shuffle(['lettuce', 'tomato', 'pickle', 'ketchup', 'mustard', 'mayo'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      var i;
      for (i = 0; i < hot.length; i++) order.push({ id: hot[i], n: 1 });
      for (i = 0; i < fresh.length; i++) order.push({ id: fresh[i], n: 1 });
      return order;
    },

    demo: [
      ['bacon', -30, -26, 1], ['tomato', 34, -18, 1.05],
      ['lettuce', -24, 30, 1.1], ['pickle', 30, 28, 1],
      ['ketchup', -2, -44, 1]
    ],

    drawBase: drawBase,
    drawItem: drawItem,

    demoHero: function (c, x, y) {
      drawBase(c, x, y, 132, { patty: 1, cheese: 1 });
      drawItem(c, 'lettuce', x - 34, y + 34, 1.05, 1);
      drawItem(c, 'tomato', x + 38, y - 20, 1.1, 2);
      drawItem(c, 'bacon', x - 30, y - 30, 1, 3);
      drawItem(c, 'pickle', x + 30, y + 30, 1, 4);
      drawItem(c, 'ketchup', x + 2, y - 46, 1, 5);
    }
  });
})();
