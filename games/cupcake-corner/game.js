/* Cupcake Corner: a cupcake shop shift in the style of the classic order
   games. Fill the tray, bake, frost and decorate. Original art and code. */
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

  var FLAVORS = ['vanilla', 'chocolate', 'strawberry', 'lemon', 'carrot', 'velvet', 'blueberry'];
  var FROSTINGS = ['buttercream', 'chocfrost', 'pinkfrost', 'lemonfrost'];
  var DECOR = ['sprinkles', 'cherry', 'drizzle', 'crumb', 'coconut'];

  var CAKE = {
    vanilla: '#f3d9a4', chocolate: '#8a5a38', strawberry: '#f2b7c4',
    lemon: '#f7e39a', carrot: '#d98a3c', velvet: '#a83a3a', blueberry: '#8d7ab8'
  };

  window.PapaKitchen.create({
    slug: 'cupcake-corner',
    title: 'Cupcake Corner',
    tagline: 'Fill the tray with the right cupcakes, bake them golden, then swirl on the frosting and decorations before the customer gives up.',
    controls: [
      'Click an item to add it to the cupcake',
      'Bake it, then take the tray out in the green zone',
      'Frost it and add the toppings, then serve'
    ],
    howto: [
      'Read the ticket on the left. It lists the cupcake flavours, frostings and decorations.',
      'Click the batter and the paper wrapper to start the cupcake.',
      'Click each flavour on the ticket. Every click adds one cupcake to the tray.',
      'Press Bake, then press Take them out while the bar is in the green zone.',
      'Now add the frosting and the decorations from the ticket, then serve.'
    ],
    tips: [
      'The ticket must match line by line. Frosting and decorations are added at the second counter, after baking.'
    ],
    palette: {
      bg: '#f8ece3', bar: '#3b2230', card: '#fffdf9', ink: '#3b2230',
      muted: '#96798a', accent: '#d9578a', accent2: '#3f9e6b',
      wood: '#e0ad76', woodDark: '#b07a45'
    },
    baseWord: 'cupcake',
    spread: 0.35,
    radius: 112,
    machine: 'oven',
    finishKind: 'top',
    cookTime: 7,
    cookLabel: 'Bake →',
    stopLabel: 'Take them out',
    serveLabel: 'Serve →',
    cols: 5,
    fills: ['batter', 'wrapper'],
    items: [
      { id: 'batter', label: 'Batter' },
      { id: 'wrapper', label: 'Wrapper' },
      { id: 'vanilla', label: 'Vanilla' },
      { id: 'chocolate', label: 'Chocolate' },
      { id: 'strawberry', label: 'Strawberry' },
      { id: 'lemon', label: 'Lemon' },
      { id: 'carrot', label: 'Carrot' },
      { id: 'velvet', label: 'Red velvet' },
      { id: 'blueberry', label: 'Blueberry' }
    ],
    finishingItems: [
      { id: 'buttercream', label: 'Buttercream' },
      { id: 'chocfrost', label: 'Choc frosting' },
      { id: 'pinkfrost', label: 'Pink frosting' },
      { id: 'lemonfrost', label: 'Lemon frosting' },
      { id: 'sprinkles', label: 'Sprinkles' },
      { id: 'cherry', label: 'Cherry' },
      { id: 'drizzle', label: 'Drizzle' },
      { id: 'crumb', label: 'Cookie crumb' },
      { id: 'coconut', label: 'Coconut' }
    ],

    name: function (id) {
      var map = {
        batter: 'Cake batter', wrapper: 'Paper wrapper',
        vanilla: 'Vanilla cake', chocolate: 'Chocolate cake', strawberry: 'Strawberry cake',
        lemon: 'Lemon cake', carrot: 'Carrot cake', velvet: 'Red velvet cake',
        blueberry: 'Blueberry cake',
        buttercream: 'Buttercream', chocfrost: 'Chocolate frosting', pinkfrost: 'Pink frosting',
        lemonfrost: 'Lemon frosting', sprinkles: 'Sprinkles', cherry: 'Cherry',
        drizzle: 'Caramel drizzle', crumb: 'Cookie crumb', coconut: 'Coconut'
      };
      return map[id] || id;
    },

    makeOrder: function (day) {
      var items = [{ id: 'batter', n: 1 }, { id: 'wrapper', n: 1 }];
      var flavours = shuffle(FLAVORS).slice(0, Math.min(2, 1 + Math.floor(day / 3)));
      var i;
      for (i = 0; i < flavours.length; i++) {
        items.push({ id: flavours[i], n: 1 + Math.floor(Math.random() * 2) });
      }
      items.push({ id: pick(FROSTINGS), n: 1 });
      var deco = shuffle(DECOR).slice(0, Math.min(2, 1 + Math.floor(day / 4)));
      for (i = 0; i < deco.length; i++) items.push({ id: deco[i], n: 1 });
      return items;
    },

    demo: [
      ['vanilla', -18, -12, 1.05], ['chocolate', 20, 4, 1],
      ['buttercream', -6, -26, 1.15], ['cherry', 8, -54, 1.2],
      ['sprinkles', -22, 12, 1.15], ['crumb', 26, -18, 1.1]
    ],

    drawBase: function (c, cx, cy, R, n) {
      var tint = '#e8b878';
      if (n.chocolate) tint = CAKE.chocolate;
      else if (n.velvet) tint = CAKE.velvet;
      else if (n.blueberry) tint = CAKE.blueberry;
      else if (n.strawberry) tint = CAKE.strawberry;
      else if (n.lemon) tint = CAKE.lemon;
      else if (n.carrot) tint = CAKE.carrot;
      else if (n.vanilla) tint = CAKE.vanilla;

      /* plate shadow */
      c.fillStyle = 'rgba(0,0,0,.10)';
      c.beginPath();
      c.ellipse(cx, cy + R * 0.98, R * 0.78, R * 0.13, 0, 0, Math.PI * 2);
      c.fill();

      /* cake dome */
      var domeBottom = cy + R * 0.18;
      c.beginPath();
      c.moveTo(cx - R * 0.64, domeBottom);
      c.bezierCurveTo(cx - R * 0.70, cy - R * 0.66, cx + R * 0.70, cy - R * 0.66, cx + R * 0.64, domeBottom);
      c.closePath();
      var g = c.createLinearGradient(cx, cy - R * 0.7, cx, cy + R * 0.3);
      g.addColorStop(0, tint);
      g.addColorStop(1, shade(tint, -26));
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = 'rgba(90,50,20,.18)';
      c.lineWidth = 2;
      c.stroke();

      /* baked crumbs and a soft top highlight */
      c.save();
      c.globalAlpha = 0.24;
      c.fillStyle = '#5a3320';
      for (var i = 0; i < 26; i++) {
        var a = i * 2.399, rr2 = ((i * 13) % 100) / 100;
        circle(c, cx + Math.cos(a) * R * rr2 * 0.5, cy - R * 0.08 + Math.sin(a) * R * rr2 * 0.42, R * 0.014 + 1);
        c.fill();
      }
      c.restore();
      c.fillStyle = 'rgba(255,255,255,.28)';
      c.beginPath();
      c.ellipse(cx - R * 0.24, cy - R * 0.34, R * 0.22, R * 0.11, -0.4, 0, Math.PI * 2);
      c.fill();

      /* paper wrapper with fluted ridges */
      var topY = cy + R * 0.08, botY = cy + R * 0.94;
      var topW = R * 0.68, botW = R * 0.52;
      c.beginPath();
      c.moveTo(cx - topW, topY);
      c.lineTo(cx + topW, topY);
      c.lineTo(cx + botW, botY);
      c.quadraticCurveTo(cx, botY + R * 0.08, cx - botW, botY);
      c.closePath();
      var wg = c.createLinearGradient(cx - topW, 0, cx + topW, 0);
      wg.addColorStop(0, '#e59f4e');
      wg.addColorStop(0.45, '#f6c27c');
      wg.addColorStop(0.75, '#eaa95c');
      wg.addColorStop(1, '#cf8a3c');
      c.fillStyle = wg;
      c.fill();

      c.save();
      c.clip();
      c.strokeStyle = 'rgba(120,66,20,.24)';
      c.lineWidth = Math.max(1, R * 0.012);
      for (var f = 0; f <= 14; f++) {
        var t = f / 14;
        var xt = cx - topW + topW * 2 * t;
        var xb = cx - botW + botW * 2 * t;
        c.beginPath();
        c.moveTo(xt, topY);
        c.lineTo(xb, botY);
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,.18)';
      c.fillRect(cx - topW, topY, R * 0.1, botY - topY);
      c.restore();

      /* scalloped paper rim */
      c.fillStyle = '#f9d9a8';
      for (var s = 0; s < 9; s++) {
        var sx = cx - topW + (topW * 2) * (s + 0.5) / 9;
        circle(c, sx, topY - R * 0.012, topW / 9 * 0.92);
        c.fill();
      }
      c.strokeStyle = 'rgba(120,66,20,.22)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - topW, topY);
      c.lineTo(cx + topW, topY);
      c.stroke();
    },

    drawItem: function (c, id, x, y, s, rot) {
      var r = 15 * s, i;
      if (CAKE[id]) {
        var col = CAKE[id];
        c.fillStyle = 'rgba(0,0,0,.10)';
        circle(c, x + r * 0.1, y + r * 0.14, r * 0.95); c.fill();
        c.fillStyle = col;
        circle(c, x, y, r * 0.9); c.fill();
        c.fillStyle = shade(col, 20);
        circle(c, x - r * 0.22, y - r * 0.26, r * 0.44); c.fill();
        c.fillStyle = shade(col, -18);
        for (i = 0; i < 6; i++) {
          circle(c, x + Math.cos(i * 2.1) * r * 0.5, y + Math.sin(i * 2.1) * r * 0.5, r * 0.07);
          c.fill();
        }
      } else if (id === 'batter') {
        c.fillStyle = '#f0cf92';
        c.beginPath();
        c.moveTo(x - r, y + r * 0.6);
        c.bezierCurveTo(x - r, y - r * 0.9, x + r, y - r * 0.9, x + r, y + r * 0.6);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.35)';
        circle(c, x - r * 0.3, y + r * 0.05, r * 0.2); c.fill();
      } else if (id === 'wrapper') {
        c.fillStyle = '#f6c27c';
        c.beginPath();
        c.moveTo(x - r * 0.9, y - r * 0.6);
        c.lineTo(x + r * 0.9, y - r * 0.6);
        c.lineTo(x + r * 0.62, y + r * 0.9);
        c.lineTo(x - r * 0.62, y + r * 0.9);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(120,66,20,.3)';
        c.lineWidth = Math.max(1, r * 0.1);
        for (i = -2; i <= 2; i++) {
          c.beginPath();
          c.moveTo(x + i * r * 0.35, y - r * 0.55);
          c.lineTo(x + i * r * 0.24, y + r * 0.85);
          c.stroke();
        }
      } else if (id === 'buttercream' || id === 'chocfrost' || id === 'pinkfrost' || id === 'lemonfrost') {
        var base = id === 'buttercream' ? '#fdf3e0' : id === 'chocfrost' ? '#5e3a28'
          : id === 'pinkfrost' ? '#f4a8c4' : '#f7e08e';
        c.fillStyle = 'rgba(0,0,0,.10)';
        c.beginPath();
        c.ellipse(x, y + r * 0.5, r * 0.95, r * 0.25, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = base;
        c.beginPath();
        c.moveTo(x - r * 0.95, y + r * 0.32);
        c.bezierCurveTo(x - r * 1.1, y - r * 0.4, x - r * 0.2, y - r * 0.62, x - r * 0.25, y - r * 0.18);
        c.bezierCurveTo(x - r * 0.3, y - r * 0.9, x + r * 0.35, y - r * 0.95, x + r * 0.3, y - r * 0.3);
        c.bezierCurveTo(x + r * 0.9, y - r * 0.62, x + r * 1.05, y + r * 0.14, x + r * 0.92, y + r * 0.32);
        c.closePath();
        c.fill();
        c.fillStyle = shade(base, 26);
        c.beginPath();
        c.ellipse(x - r * 0.3, y - r * 0.5, r * 0.22, r * 0.1, -0.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(90,50,20,.13)';
        c.lineWidth = Math.max(1, r * 0.05);
        c.beginPath();
        c.moveTo(x - r * 0.8, y + r * 0.06);
        c.quadraticCurveTo(x, y - r * 0.2, x + r * 0.8, y + r * 0.02);
        c.stroke();
      } else if (id === 'sprinkles') {
        var sc = ['#e0559a', '#f2b322', '#38bdf8', '#4ade80', '#a855f7'];
        for (i = 0; i < 6; i++) {
          c.save();
          c.translate(x + (i % 3 - 1) * r * 0.5, y + (Math.floor(i / 3) - 0.5) * r * 0.5);
          c.rotate(i * 0.9 + (rot || 0));
          c.fillStyle = sc[i % sc.length];
          c.fillRect(-r * 0.2, -r * 0.07, r * 0.4, r * 0.14);
          c.restore();
        }
      } else if (id === 'cherry') {
        c.strokeStyle = '#3f6b2a';
        c.lineWidth = Math.max(1.4, r * 0.14);
        c.beginPath();
        c.moveTo(x, y - r * 0.5);
        c.quadraticCurveTo(x + r * 0.55, y - r * 1.25, x + r * 0.15, y - r * 1.4);
        c.stroke();
        c.fillStyle = '#c92a3d';
        circle(c, x, y + r * 0.05, r * 0.6); c.fill();
        c.fillStyle = 'rgba(255,255,255,.5)';
        circle(c, x - r * 0.2, y - r * 0.15, r * 0.16); c.fill();
      } else if (id === 'drizzle') {
        c.strokeStyle = '#b5762a';
        c.lineWidth = Math.max(1.6, r * 0.18);
        c.beginPath();
        c.moveTo(x - r * 0.8, y - r * 0.2);
        for (i = 0; i < 4; i++) {
          c.quadraticCurveTo(x - r * 0.4 + i * r * 0.4, y + (i % 2 ? -r * 0.5 : r * 0.3), x - r * 0.4 + (i + 1) * r * 0.4, y);
        }
        c.stroke();
      } else if (id === 'crumb') {
        c.fillStyle = '#8b5a33';
        for (i = 0; i < 6; i++) {
          circle(c, x + Math.cos(i * 1.8) * r * 0.5, y + Math.sin(i * 1.8) * r * 0.4, r * 0.14);
          c.fill();
        }
        c.fillStyle = '#a9764a';
        circle(c, x, y, r * 0.18); c.fill();
      } else if (id === 'coconut') {
        c.strokeStyle = '#fdfbf4';
        c.lineWidth = Math.max(1.2, r * 0.1);
        for (i = 0; i < 7; i++) {
          var ca = i * 0.9;
          c.beginPath();
          c.moveTo(x + Math.cos(ca) * r * 0.25, y + Math.sin(ca) * r * 0.2);
          c.lineTo(x + Math.cos(ca) * r * 0.75, y + Math.sin(ca) * r * 0.62);
          c.stroke();
        }
      }
    }
  });

  function shade(hex, amt) {
    var v = hex.replace('#', '');
    var r = parseInt(v.substr(0, 2), 16), g = parseInt(v.substr(2, 2), 16), b = parseInt(v.substr(4, 2), 16);
    r = Math.max(0, Math.min(255, r + amt));
    g = Math.max(0, Math.min(255, g + amt));
    b = Math.max(0, Math.min(255, b + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
})();
