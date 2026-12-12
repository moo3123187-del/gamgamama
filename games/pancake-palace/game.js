/* Pancake Palace: a breakfast diner shift in the style of the classic order
   games. Build the stack, flip it, add syrup and serve. Original art and code. */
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

  window.PapaKitchen.create({
    slug: 'pancake-palace',
    title: 'Pancake Palace',
    tagline: 'Stack pancakes to order, flip them golden, load the plate with fruit and syrup and serve before the coffee goes cold.',
    controls: [
      'Click the batter, then add pancakes to the stack',
      'Flip the stack and stop in the green zone',
      'Add fruit, butter and syrup, then serve'
    ],
    howto: [
      'Read the ticket on the left. It lists the batter, the number of pancakes and the toppings.',
      'Click Batter, then Pancake once for each pancake on the ticket.',
      'Add the fruit and nuts. Click Undo to take one back.',
      'Press Flip, then take the stack off while the bar is in the green zone.',
      'Pour the syrup, add the butter, then serve the plate.'
    ],
    tips: [
      'A tall golden stack with every topping earns five stars. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#fdf1dc', bar: '#2f2a3d', card: '#fffdf7', ink: '#3a2f26',
      muted: '#8b7a68', accent: '#e07a1f', accent2: '#3f8f5a',
      wood: '#d9a662', woodDark: '#9a6b34'
    },
    baseWord: 'stack',
    spread: 0.5,
    radius: 112,
    machine: 'griddle',
    finishKind: 'top',
    cookTime: 6,
    cookLabel: 'Flip →',
    stopLabel: 'Take them off',
    serveLabel: 'Serve →',
    cols: 5,
    fills: ['batter'],
    stack: ['pancake'],
    items: [
      { id: 'batter', label: 'Batter' },
      { id: 'pancake', label: 'Pancake' },
      { id: 'blueberry', label: 'Blueberry' },
      { id: 'banana', label: 'Banana' },
      { id: 'chocochip', label: 'Choc chip' },
      { id: 'bacon', label: 'Bacon' },
      { id: 'pecan', label: 'Pecan' },
      { id: 'strawberry', label: 'Strawberry' },
      { id: 'cinnamon', label: 'Cinnamon' },
      { id: 'walnut', label: 'Walnut' }
    ],
    finishingItems: [
      { id: 'syrup', label: 'Syrup' },
      { id: 'butter', label: 'Butter' },
      { id: 'cream', label: 'Cream' },
      { id: 'berries', label: 'Berries' },
      { id: 'sugar', label: 'Sugar' }
    ],

    name: function (id) {
      var map = {
        batter: 'Pancake batter', pancake: 'Pancake', blueberry: 'Blueberries',
        banana: 'Banana', chocochip: 'Chocolate chips', bacon: 'Bacon',
        pecan: 'Pecans', strawberry: 'Strawberry', cinnamon: 'Cinnamon',
        walnut: 'Walnuts', syrup: 'Maple syrup', butter: 'Butter',
        cream: 'Whipped cream', berries: 'Berries', sugar: 'Powdered sugar'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [
        { id: 'batter', n: 1 },
        { id: 'pancake', n: 2 + Math.floor(Math.random() * 3) }
      ], i;
      var tops = shuffle(['blueberry', 'banana', 'chocochip', 'bacon', 'pecan', 'strawberry', 'cinnamon', 'walnut'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 2)));
      for (i = 0; i < tops.length; i++) items.push({ id: tops[i], n: 1 + Math.floor(Math.random() * 3) });
      var fins = shuffle(['syrup', 'butter', 'cream', 'berries', 'sugar'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      for (i = 0; i < fins.length; i++) items.push({ id: fins[i], n: 1 });
      return items;
    },

    demo: [
      ['blueberry', -34, -28, 1], ['blueberry', 26, -36, 0.9],
      ['banana', 34, 22, 0.95], ['pecan', -30, 30, 0.9],
      ['butter', 6, -4, 0.95], ['syrup', 10, 12, 0.9]
    ],

    drawBase: function (c, cx, cy, R, n) {
      var isTitle = n.sauce !== undefined;
      var layers = n.pancake || (isTitle ? 3 : 1);
      layers = Math.max(1, Math.min(5, layers));
      var cooked = n.batter !== undefined || isTitle || n.pancake !== undefined;
      var i;

      /* plate */
      c.fillStyle = 'rgba(0,0,0,.08)';
      circle(c, cx, cy + 8, R + 24);
      c.fill();
      c.fillStyle = '#f7f2e8';
      circle(c, cx, cy, R + 20);
      c.fill();
      c.strokeStyle = '#dcd1bf';
      c.lineWidth = 2;
      circle(c, cx, cy, R + 20);
      c.stroke();
      c.fillStyle = '#efe6d6';
      circle(c, cx, cy, R + 12);
      c.fill();
      c.fillStyle = '#fffaf0';
      circle(c, cx, cy, R + 7);
      c.fill();

      /* the stack, bottom layer first */
      for (i = 0; i < layers; i++) {
        var ly = cy + (layers - 1 - i) * 5;
        var lr = R * (0.97 - i * 0.012);
        c.fillStyle = cooked ? '#c8842f' : '#e2caa0';
        c.beginPath();
        c.ellipse(cx, ly + 6, lr * 0.99, lr * 0.3, 0, 0, Math.PI * 2);
        c.fill();
        var g = c.createRadialGradient(cx - lr * 0.3, ly - lr * 0.32, lr * 0.08, cx, ly, lr);
        if (cooked) {
          g.addColorStop(0, '#f4d089');
          g.addColorStop(0.65, '#e5b05a');
          g.addColorStop(1, '#cd8c37');
        } else {
          g.addColorStop(0, '#f8ebcd');
          g.addColorStop(1, '#dcc294');
        }
        c.fillStyle = g;
        circle(c, cx, ly, lr);
        c.fill();
        c.strokeStyle = cooked ? 'rgba(150,90,25,.4)' : 'rgba(175,145,95,.4)';
        c.lineWidth = Math.max(2, R * 0.022);
        circle(c, cx, ly, lr * 0.985);
        c.stroke();
      }

      if (cooked) {
        /* browning rings and bubbles on the top face */
        c.strokeStyle = 'rgba(150,85,20,.16)';
        c.lineWidth = Math.max(3, R * 0.04);
        circle(c, cx, cy, R * 0.62);
        c.stroke();
        c.beginPath();
        c.arc(cx, cy, R * 0.38, 0.4, 5.4);
        c.stroke();
        c.fillStyle = 'rgba(130,70,10,.2)';
        for (i = 0; i < 16; i++) {
          var a = i * 2.399, d = R * (((i * 13) % 80) / 100 + 0.08);
          circle(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (0.012 + (i % 3) * 0.006));
          c.fill();
        }
        c.fillStyle = 'rgba(255,245,215,.22)';
        circle(c, cx - R * 0.22, cy - R * 0.3, R * 0.16);
        c.fill();
      }
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      if (id === 'pancake') {
        if (s > 0.6) return; /* the layers are drawn by drawBase */
        for (i = 0; i < 3; i++) {
          c.fillStyle = i === 0 ? '#c8842f' : i === 1 ? '#e0a94f' : '#efc575';
          c.beginPath();
          c.ellipse(x, y + r * 0.26 - i * r * 0.24, r * 0.82, r * 0.3, 0, 0, Math.PI * 2);
          c.fill();
        }
        return;
      }
      if (id === 'batter') {
        c.fillStyle = '#f8ebcd';
        circle(c, x, y, r * 0.72);
        c.fill();
        c.strokeStyle = '#dcc294';
        c.lineWidth = 2;
        c.stroke();
        return;
      }
      if (id === 'blueberry') {
        for (i = 0; i < 4; i++) {
          var ba = i * 1.7;
          c.fillStyle = '#2f3f7a';
          circle(c, x + Math.cos(ba) * r * 0.42, y + Math.sin(ba) * r * 0.36, r * 0.26);
          c.fill();
          c.fillStyle = '#5d6fb5';
          circle(c, x + Math.cos(ba) * r * 0.42 - r * 0.06, y + Math.sin(ba) * r * 0.36 - r * 0.06, r * 0.09);
          c.fill();
        }
      } else if (id === 'banana') {
        for (i = 0; i < 3; i++) {
          c.fillStyle = '#f4e2a0';
          circle(c, x + (i - 1) * r * 0.5, y + (i % 2 ? -r * 0.16 : r * 0.14), r * 0.32);
          c.fill();
          c.fillStyle = '#d9bd6c';
          circle(c, x + (i - 1) * r * 0.5, y + (i % 2 ? -r * 0.16 : r * 0.14), r * 0.12);
          c.fill();
        }
      } else if (id === 'chocochip') {
        c.fillStyle = '#3b2314';
        for (i = 0; i < 5; i++) {
          c.save();
          c.translate(x + Math.cos(i * 2.1) * r * 0.45, y + Math.sin(i * 1.7) * r * 0.4);
          c.rotate(i * 1.2);
          c.beginPath();
          c.moveTo(0, -r * 0.24);
          c.lineTo(r * 0.18, r * 0.16);
          c.lineTo(-r * 0.18, r * 0.16);
          c.closePath();
          c.fill();
          c.restore();
        }
      } else if (id === 'bacon') {
        c.save();
        c.translate(x, y);
        c.rotate(rot || 0.2);
        c.fillStyle = '#a33c32';
        c.beginPath();
        c.moveTo(-r, -r * 0.3);
        c.quadraticCurveTo(0, -r * 0.65, r, -r * 0.1);
        c.lineTo(r * 0.9, y * 0 + r * 0.3);
        c.quadraticCurveTo(0, 0, -r * 0.9, r * 0.3);
        c.closePath();
        c.fill();
        c.strokeStyle = '#e2a08a';
        c.lineWidth = Math.max(1.4, r * 0.16);
        c.beginPath();
        c.moveTo(-r * 0.85, -r * 0.08);
        c.quadraticCurveTo(0, -r * 0.4, r * 0.85, r * 0.08);
        c.stroke();
        c.restore();
      } else if (id === 'pecan') {
        c.fillStyle = '#b07a44';
        for (i = 0; i < 2; i++) {
          c.beginPath();
          c.ellipse(x + (i - 0.5) * r * 0.7, y, r * 0.4, r * 0.24, i ? 0.4 : -0.4, 0, Math.PI * 2);
          c.fill();
        }
        c.strokeStyle = '#7c4a24';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x - r * 0.75, y);
        c.lineTo(x + r * 0.75, y);
        c.stroke();
      } else if (id === 'strawberry') {
        c.fillStyle = '#d92b3d';
        c.beginPath();
        c.moveTo(x, y + r * 0.8);
        c.quadraticCurveTo(x - r * 0.8, y, x - r * 0.5, y - r * 0.5);
        c.quadraticCurveTo(x, y - r * 0.8, x + r * 0.5, y - r * 0.5);
        c.quadraticCurveTo(x + r * 0.8, y, x, y + r * 0.8);
        c.fill();
        c.fillStyle = '#3f8f4a';
        for (i = 0; i < 5; i++) {
          c.save();
          c.translate(x + (i - 2) * r * 0.18, y - r * 0.5);
          c.rotate((i - 2) * 0.4);
          c.beginPath();
          c.ellipse(0, -r * 0.16, r * 0.08, r * 0.22, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        c.fillStyle = '#ffe9b0';
        for (i = 0; i < 5; i++) {
          circle(c, x + Math.cos(i * 2.3) * r * 0.32, y + Math.sin(i * 1.8) * r * 0.28, r * 0.04);
          c.fill();
        }
      } else if (id === 'cinnamon') {
        c.strokeStyle = 'rgba(120,70,25,.65)';
        c.lineWidth = Math.max(1.3, r * 0.12);
        for (i = 0; i < 4; i++) {
          c.beginPath();
          c.arc(x, y, r * (0.3 + i * 0.16), 0.3 + i, 2.5 + i);
          c.stroke();
        }
      } else if (id === 'walnut') {
        c.fillStyle = '#b8895a';
        circle(c, x, y, r * 0.66);
        c.fill();
        c.strokeStyle = '#8a5c30';
        c.lineWidth = Math.max(1.3, r * 0.12);
        for (i = 0; i < 3; i++) {
          c.beginPath();
          c.arc(x - r * 0.2 + i * r * 0.2, y, r * 0.45, -1.2, 1.2);
          c.stroke();
        }
      } else if (id === 'syrup') {
        c.save();
        c.globalAlpha = 0.85;
        c.fillStyle = '#a95d18';
        c.beginPath();
        c.ellipse(x, y, r * 0.85, r * 0.42, (rot || 0) * 0.3, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#8c4a10';
        c.lineWidth = Math.max(2, r * 0.14);
        c.beginPath();
        c.moveTo(x + r * 0.4, y + r * 0.2);
        c.quadraticCurveTo(x + r * 0.9, y + r * 0.6, x + r * 0.7, y + r * 0.9);
        c.stroke();
        c.fillStyle = 'rgba(255,235,190,.35)';
        c.beginPath();
        c.ellipse(x - r * 0.2, y - r * 0.1, r * 0.3, r * 0.1, -0.2, 0, Math.PI * 2);
        c.fill();
        c.restore();
      } else if (id === 'butter') {
        c.fillStyle = '#f2d05a';
        c.fillRect(x - r * 0.55, y - r * 0.4, r * 1.1, r * 0.8);
        c.fillStyle = '#fbe89a';
        c.fillRect(x - r * 0.55, y - r * 0.4, r * 1.1, r * 0.26);
        c.fillStyle = 'rgba(255,255,255,.4)';
        c.fillRect(x - r * 0.4, y - r * 0.34, r * 0.3, r * 0.1);
      } else if (id === 'cream') {
        c.fillStyle = '#ffffff';
        for (i = 0; i < 3; i++) {
          circle(c, x + Math.cos(i * 2.1) * r * 0.34, y + Math.sin(i * 2.1) * r * 0.16, r * 0.42);
          c.fill();
        }
        circle(c, x, y - r * 0.36, r * 0.38);
        c.fill();
        c.fillStyle = 'rgba(0,0,0,.05)';
        circle(c, x, y + r * 0.3, r * 0.34);
        c.fill();
      } else if (id === 'berries') {
        var bc = ['#d6336c', '#2f3f7a', '#a61e4d', '#4a2540'];
        for (i = 0; i < 4; i++) {
          c.fillStyle = bc[i];
          circle(c, x + Math.cos(i * 1.9) * r * 0.4, y + Math.sin(i * 1.9) * r * 0.36, r * 0.28);
          c.fill();
        }
      } else if (id === 'sugar') {
        c.fillStyle = 'rgba(255,255,255,.95)';
        for (i = 0; i < 12; i++) {
          circle(c, x + Math.cos(i * 2.4) * r * 0.55, y + Math.sin(i * 1.6) * r * 0.5, r * 0.055);
          c.fill();
        }
      }
    }
  });
})();
