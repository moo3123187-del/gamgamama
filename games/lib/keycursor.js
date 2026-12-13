/* Keyboard cursor for games that only read a mouse or a finger.
   Arrow keys or WASD move a ring over the game. Space or Enter presses
   the mouse button there, so these games also work with keys. */
(function () {
  var canvas = document.querySelector("canvas");
  if (canvas) {
    boot(canvas);
    return;
  }
  /* Phaser makes the canvas on window load, so wait for it. */
  window.addEventListener("load", function () {
    var tries = 0;
    (function find() {
      var c = document.querySelector("canvas");
      if (c) boot(c);
      else if (tries++ < 20) setTimeout(find, 100);
    })();
  });

  function boot(canvas) {
    if (canvas.getAttribute("data-keycursor")) return;
    canvas.setAttribute("data-keycursor", "1");

    var ring = document.createElement("div");
    ring.setAttribute("aria-hidden", "true");
    ring.style.cssText =
      "position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;" +
      "border:2px solid #fff;border-radius:50%;" +
      "box-shadow:0 0 0 2px rgba(0,0,0,.55),0 0 12px rgba(0,0,0,.45);" +
      "pointer-events:none;z-index:2147483646;opacity:0;transition:opacity .15s;" +
      "background:radial-gradient(circle,rgba(255,255,255,.25),rgba(255,255,255,0) 70%)";
    document.body.appendChild(ring);

    var x = 0, y = 0, ready = false, down = false;
    var held = { left: false, right: false, up: false, down: false };

    function place() {
      var r = canvas.getBoundingClientRect();
      if (!r.width) return;
      if (!ready) {
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
        ready = true;
      }
      x = Math.max(r.left + 3, Math.min(r.right - 3, x));
      y = Math.max(r.top + 3, Math.min(r.bottom - 3, y));
      ring.style.left = x + "px";
      ring.style.top = y + "px";
      ring.style.opacity = "1";
    }

    function send(type, buttons) {
      canvas.dispatchEvent(new MouseEvent(type, {
        bubbles: true, cancelable: true, view: window,
        clientX: x, clientY: y, button: 0, buttons: buttons
      }));
    }

    function move() {
      place();
      send("mousemove", down ? 1 : 0);
    }

    var last = 0, loop = null;
    function step(t) {
      var dt = Math.min(50, t - (last || t));
      last = t;
      var vx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      var vy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (vx || vy) {
        var len = Math.sqrt(vx * vx + vy * vy) || 1;
        x += (vx / len) * 0.42 * dt;
        y += (vy / len) * 0.42 * dt;
        move();
      }
      loop = requestAnimationFrame(step);
    }
    function start() { if (!loop) { last = 0; loop = requestAnimationFrame(step); } }
    function stop() { if (loop) { cancelAnimationFrame(loop); loop = null; } }

    function dirOf(e) {
      var k = e.key || "";
      if (k === "ArrowLeft" || k === "a" || k === "A") return "left";
      if (k === "ArrowRight" || k === "d" || k === "D") return "right";
      if (k === "ArrowUp" || k === "w" || k === "W") return "up";
      if (k === "ArrowDown" || k === "s" || k === "S") return "down";
      return "";
    }
    function isPress(e) {
      return e.key === " " || e.key === "Spacebar" || e.key === "Enter";
    }

    window.addEventListener("keydown", function (e) {
      var tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      var d = dirOf(e);
      if (d) {
        e.preventDefault();
        place();
        held[d] = true;
        start();
        return;
      }
      if (isPress(e)) {
        e.preventDefault();
        place();
        if (!down) { down = true; send("mousedown", 1); }
      }
    }, true);

    window.addEventListener("keyup", function (e) {
      var d = dirOf(e);
      if (d) {
        e.preventDefault();
        held[d] = false;
        if (!held.left && !held.right && !held.up && !held.down) stop();
        return;
      }
      if (isPress(e)) {
        e.preventDefault();
        if (down) { down = false; send("mouseup", 0); }
      }
    }, true);

    window.addEventListener("blur", function () {
      held.left = held.right = held.up = held.down = false;
      stop();
      if (down) { down = false; send("mouseup", 0); }
    });

    /* A real mouse still works and carries the ring with it. */
    canvas.addEventListener("mousemove", function (e) {
      if (!e.isTrusted) return;
      x = e.clientX;
      y = e.clientY;
      if (ready) {
        ring.style.left = x + "px";
        ring.style.top = y + "px";
        ring.style.opacity = "1";
      }
    });
  }
})();
