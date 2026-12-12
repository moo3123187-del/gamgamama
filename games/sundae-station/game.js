/* Sundae Station: a full ice cream shop shift in the style of the classic
   order games. Scoop, mix, blend, top and serve. Original art and code. */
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

  window.PapaKitchen.create({
    slug: 'sundae-station',
    title: 'Sundae Station',
    tagline: 'Build sundaes to order: pick the scoops, add the mix-ins, blend it, add the toppings and serve before the queue gives up.',
    controls: [
      'Click an item to put it in the cup',
      'Stop the blender in the green zone',
      'Add the toppings, then serve'
    ],
    howto: [
      'Read the ticket on the left: it lists the scoops, mix-ins and toppings.',
      'Click a scoop or a mix-in to add it. Click Undo to take one back.',
      'Press Blend, then stop the blender while the bar is in the green zone.',
      'Now add the whipped cream, cherry, sprinkles and sauce from the ticket.',
      'Serve the sundae. Exact orders earn more stars and bigger tips.'
    ],
    tips: [
      'Match every line of the ticket for a five star tip. If the patience bar empties, the customer leaves without paying.'
    ],
    palette: {
      bg: '#eaf6f1', bar: '#133c3b', card: '#fffdfa', ink: '#173a3a',
      muted: '#6f8b88', accent: '#e0559a', accent2: '#2aa39a',
      wood: '#bfe0d8', woodDark: '#8dbdb2'
    },
    baseWord: 'cup',
    spread: 0.4,
    radius: 112,
    machine: 'blender',
    finishKind: 'top',
    cookTime: 6,
    cookLabel: 'Blend →',
    stopLabel: 'Stop blender',
    serveLabel: 'Serve →',
    cols: 5,
    items: [
      { id: 'vanilla', label: 'Vanilla' },
      { id: 'chocolate', label: 'Chocolate' },
      { id: 'strawberry', label: 'Strawberry' },
      { id: 'mint', label: 'Mint' },
      { id: 'cookie', label: 'Cookie' },
      { id: 'brownie', label: 'Brownie' },
      { id: 'berry', label: 'Berries' },
      { id: 'peanut', label: 'Peanut' },
      { id: 'caramel', label: 'Caramel' },
      { id: 'banana', label: 'Banana' }
    ],
    finishingItems: [
      { id: 'cream', label: 'Whipped cream' },
      { id: 'cherry', label: 'Cherry' },
      { id: 'sprinkles', label: 'Sprinkles' },
      { id: 'fudge', label: 'Fudge' },
      { id: 'wafer', label: 'Wafer' }
    ],

    name: function (id) {
      var map = {
        vanilla: 'Vanilla scoop', chocolate: 'Chocolate scoop', strawberry: 'Strawberry scoop',
        mint: 'Mint scoop', cookie: 'Cookie bits', brownie: 'Brownie', berry: 'Berries',
        peanut: 'Peanuts', caramel: 'Caramel', banana: 'Banana',
        cream: 'Whipped cream', cherry: 'Cherry', sprinkles: 'Sprinkles',
        fudge: 'Fudge sauce', wafer: 'Wafer'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var flavors = shuffle(['vanilla', 'chocolate', 'strawberry', 'mint']).slice(0, day >= 3 ? 2 : 1);
      var mixes = shuffle(['cookie', 'brownie', 'berry', 'peanut', 'caramel', 'banana'])
        .slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      var toppings = shuffle(['cream', 'cherry', 'sprinkles', 'fudge', 'wafer'])
        .slice(0, Math.min(3, 1 + Math.floor(day / 3)));
      var items = [], i;
      for (i = 0; i < flavors.length; i++) items.push({ id: flavors[i], n: 1 + Math.floor(Math.random() * 2) });
      for (i = 0; i < mixes.length; i++) items.push({ id: mixes[i], n: 1 + Math.floor(Math.random() * 2) });
      for (i = 0; i < toppings.length; i++) items.push({ id: toppings[i], n: 1 });
      return items;
    },

    demo: [
      ['vanilla', -22, -26, 1.15], ['chocolate', 30, -8, 1.05],
      ['strawberry', 0, 32, 1.1], ['cream', -10, -58, 1.3],
      ['cherry', 38, -50, 1.25], ['sprinkles', -44, 18, 1.25]
    ],

    drawBase: function (c, cx, cy, R) {
      /* glass */
      c.fillStyle = 'rgba(0,0,0,.08)';
      c.beginPath();
      c.ellipse(cx, cy + R + 34, R * 0.62, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e8f4f2';
      c.beginPath();
      c.moveTo(cx - R * 0.55, cy - R * 0.2);
      c.lineTo(cx + R * 0.55, cy - R * 0.2);
      c.lineTo(cx + R * 0.34, cy + R * 0.92);
      c.lineTo(cx - R * 0.34, cy + R * 0.92);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(120,170,168,.5)';
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.fillRect(cx - R * 0.48, cy - R * 0.12, R * 0.1, R * 0.86);

      /* stem and foot */
      c.fillStyle = '#dfeeeb';
      c.fillRect(cx - R * 0.1, cy + R * 0.9, R * 0.2, R * 0.28);
      c.beginPath();
      c.ellipse(cx, cy + R * 1.2, R * 0.34, R * 0.1, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = 'rgba(255,255,255,.35)';
      circle(c, cx, cy + R * 0.6, R * 0.5);
      c.fill();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      var scoops = { vanilla: 1, chocolate: 1, strawberry: 1, mint: 1 };
      if (scoops[id]) {
        r = 38 * s;
        var base = id === 'vanilla' ? '#f6ead2' : id === 'chocolate' ? '#6d4528'
          : id === 'strawberry' ? '#f2a3b8' : '#a8e0c0';
        var light = id === 'vanilla' ? '#fdf8ec' : id === 'chocolate' ? '#8b5c38'
          : id === 'strawberry' ? '#f9c2d0' : '#cbf0d8';
        c.fillStyle = 'rgba(0,0,0,.08)';
        circle(c, x + r * 0.08, y + r * 0.1, r);
        c.fill();
        c.fillStyle = base;
        circle(c, x, y, r); c.fill();
        c.fillStyle = light;
        circle(c, x - r * 0.26, y - r * 0.28, r * 0.55); c.fill();
        c.fillStyle = 'rgba(0,0,0,.07)';
        circle(c, x + r * 0.3, y + r * 0.32, r * 0.4); c.fill();
        if (id === 'chocolate' || id === 'strawberry') {
          c.fillStyle = 'rgba(50,25,10,.2)';
          for (i = 0; i < 7; i++) {
            circle(c, x + Math.cos(i * 2.2) * r * 0.55, y + Math.sin(i * 2.2) * r * 0.55, r * 0.08);
            c.fill();
          }
        }
        if (id === 'mint') {
          c.fillStyle = '#3f2b1e';
          for (i = 0; i < 5; i++) {
            circle(c, x + Math.cos(i * 2.6) * r * 0.5, y + Math.sin(i * 2.6) * r * 0.5, r * 0.09);
            c.fill();
          }
        }
        return;
      }
      if (id === 'cookie') {
        c.fillStyle = '#c68a4a';
        circle(c, x, y, r * 0.9); c.fill();
        c.fillStyle = '#3a2317';
        for (i = 0; i < 4; i++) {
          circle(c, x + Math.cos(i * 1.9) * r * 0.45, y + Math.sin(i * 1.9) * r * 0.45, r * 0.15);
          c.fill();
        }
      } else if (id === 'brownie') {
        c.save();
        c.translate(x, y);
        c.rotate(rot || 0.25);
        c.fillStyle = '#4a2c1e';
        c.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
        c.fillStyle = '#6b4230';
        c.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 0.3);
        c.restore();
      } else if (id === 'berry') {
        var cols = ['#d6336c', '#a61e4d', '#e64980'];
        for (i = 0; i < 3; i++) {
          c.fillStyle = cols[i];
          circle(c, x + (i - 1) * r * 0.55, y + (i % 2 ? -r * 0.22 : r * 0.2), r * 0.45);
          c.fill();
        }
        c.fillStyle = '#2f6b2a';
        c.fillRect(x - r * 0.1, y - r * 0.75, r * 0.2, r * 0.24);
      } else if (id === 'peanut') {
        c.fillStyle = '#c99a5c';
        for (i = 0; i < 4; i++) {
          c.save();
          c.translate(x + (i - 1.5) * r * 0.42, y + Math.sin(i * 2.2) * r * 0.24);
          c.rotate(i * 1.1);
          c.beginPath();
          c.ellipse(0, 0, r * 0.26, r * 0.16, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      } else if (id === 'caramel') {
        c.fillStyle = 'rgba(202,138,58,.9)';
        circle(c, x - r * 0.2, y + r * 0.1, r * 0.6); c.fill();
        circle(c, x + r * 0.34, y - r * 0.16, r * 0.42); c.fill();
        c.strokeStyle = 'rgba(202,138,58,.8)';
        c.lineWidth = Math.max(2, r * 0.2);
        c.beginPath();
        c.arc(x, y, r * 0.8, 0.5, 2.2);
        c.stroke();
      } else if (id === 'banana') {
        c.fillStyle = '#f2d98a';
        c.beginPath();
        c.ellipse(x, y, r * 0.8, r * 0.42, -0.4, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#e0c46a';
        c.beginPath();
        c.ellipse(x, y + r * 0.12, r * 0.65, r * 0.2, -0.4, 0, Math.PI * 2);
        c.fill();
      } else if (id === 'cream') {
        c.fillStyle = '#ffffff';
        for (i = 0; i < 4; i++) {
          circle(c, x + Math.cos(i * 1.7) * r * 0.35, y + Math.sin(i * 1.7) * r * 0.2 - r * 0.1, r * 0.44);
          c.fill();
        }
        circle(c, x, y - r * 0.4, r * 0.46); c.fill();
        c.fillStyle = 'rgba(0,0,0,.06)';
        circle(c, x, y + r * 0.4, r * 0.42); c.fill();
      } else if (id === 'cherry') {
        c.strokeStyle = '#3f6b2a';
        c.lineWidth = Math.max(1.5, r * 0.16);
        c.beginPath();
        c.moveTo(x, y - r * 0.5);
        c.quadraticCurveTo(x + r * 0.6, y - r * 1.3, x + r * 0.25, y - r * 1.45);
        c.stroke();
        c.fillStyle = '#c92a3d';
        circle(c, x, y + r * 0.05, r * 0.62); c.fill();
        c.fillStyle = 'rgba(255,255,255,.5)';
        circle(c, x - r * 0.2, y - r * 0.16, r * 0.16); c.fill();
      } else if (id === 'sprinkles') {
        var sc = ['#e0559a', '#f2b322', '#38bdf8', '#4ade80', '#a855f7'];
        for (i = 0; i < 5; i++) {
          c.save();
          c.translate(x + (i - 2) * r * 0.42, y + Math.sin(i * 2.1) * r * 0.34);
          c.rotate(i * 0.9);
          c.fillStyle = sc[i];
          c.fillRect(-r * 0.22, -r * 0.07, r * 0.44, r * 0.14);
          c.restore();
        }
      } else if (id === 'fudge') {
        c.fillStyle = '#4a2a18';
        circle(c, x - r * 0.25, y + r * 0.1, r * 0.6); c.fill();
        circle(c, x + r * 0.35, y - r * 0.1, r * 0.45); c.fill();
        c.strokeStyle = '#4a2a18';
        c.lineWidth = Math.max(1.6, r * 0.18);
        c.beginPath();
        c.arc(x, y, r * 0.8, 0.6, 2.1);
        c.stroke();
      } else if (id === 'wafer') {
        c.save();
        c.translate(x, y);
        c.rotate(rot || 0.5);
        c.fillStyle = '#c98a4a';
        c.fillRect(-r * 0.28, -r * 1.1, r * 0.56, r * 2.1);
        c.strokeStyle = 'rgba(90,50,20,.4)';
        c.lineWidth = 2;
        for (i = 0; i < 4; i++) {
          c.beginPath();
          c.moveTo(-r * 0.28, -r * 0.8 + i * r * 0.5);
          c.lineTo(r * 0.28, -r * 0.8 + i * r * 0.5);
          c.stroke();
        }
        c.restore();
      }
    }
  });
})();
