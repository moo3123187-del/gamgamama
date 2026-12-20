/* Starlift Program — synthesized sound. No audio files. */
(function () {
  "use strict";
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, musicGain = null, rumbleGain = null, rumbleSrc = null, noiseBuf = null;
  var muted = false, scene = "none", musicTimer = null, musicStep = 0, padOscs = [], padGain = null;
  try { muted = localStorage.getItem("ug.mute") === "true"; } catch (e) {}

  function ensure() {
    if (ctx || !AC) return ctx;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.0; musicGain.connect(master);
      // noise buffer for rumble / whooshes
      var len = Math.floor(ctx.sampleRate * 1.5), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
      // rumble chain
      rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0; rumbleGain.connect(master);
      rumbleSrc = ctx.createBufferSource(); rumbleSrc.buffer = noiseBuf; rumbleSrc.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 160; lp.Q.value = 0.8;
      rumbleSrc.connect(lp); lp.connect(rumbleGain); rumbleSrc.start(0);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function resume() {
    if (!ensure()) return;
    if (ctx.state === "suspended" && !muted) { try { ctx.resume(); } catch (e) {} }
  }

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem("ug.mute", muted ? "true" : "false"); } catch (e) {}
    if (window.__arcadeAudio && typeof window.__arcadeAudio.setMuted === "function") {
      try { window.__arcadeAudio.setMuted(muted); } catch (e) {}
    }
    if (master && ctx) { try { master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.03); } catch (e) { master.gain.value = muted ? 0 : 0.55; } }
    if (!muted) resume();
    updateButtons();
  }

  function toggleMute() { setMuted(!muted); return muted; }
  function isMuted() { return muted; }

  function updateButtons() {
    var ids = ["titleMute", "hudMute", "vabMute", "pauseMute"];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) { el.textContent = muted ? "×" : "♪"; el.setAttribute("aria-pressed", String(muted)); el.title = muted ? "Sound off" : "Sound on"; }
    }
  }

  function note(freq, t, dur, type, vol, dest) {
    if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.1), t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noiseBurst(t, dur, vol, freq, q) {
    if (!ctx || !noiseBuf) return;
    var s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq || 800; f.Q.value = q || 0.8;
    var g = ctx.createGain(); g.gain.setValueAtTime(vol || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
  }

  function sfx(name) {
    if (!ctx || muted) return;
    var t = ctx.currentTime;
    try {
      if (name === "click") { note(660, t, 0.06, "triangle", 0.08); note(990, t + 0.03, 0.05, "sine", 0.05); }
      else if (name === "add") { note(392, t, 0.08, "triangle", 0.09); note(523, t + 0.06, 0.1, "triangle", 0.09); }
      else if (name === "remove") { note(392, t, 0.08, "triangle", 0.08); note(294, t + 0.06, 0.1, "triangle", 0.07); }
      else if (name === "deny") { note(180, t, 0.12, "square", 0.05); note(140, t + 0.1, 0.16, "square", 0.05); }
      else if (name === "launch") { noiseBurst(t, 1.2, 0.25, 140, 0.5); note(55, t, 0.8, "sawtooth", 0.12); note(82, t + 0.1, 0.7, "sawtooth", 0.08); }
      else if (name === "stage") { noiseBurst(t, 0.25, 0.22, 260, 0.7); note(90, t, 0.18, "square", 0.1); }
      else if (name === "chute") { noiseBurst(t, 0.55, 0.18, 900, 0.4); note(520, t, 0.2, "sine", 0.06); note(780, t + 0.12, 0.25, "sine", 0.05); }
      else if (name === "beep") { note(880, t, 0.08, "sine", 0.06); }
      else if (name === "warp") { note(440, t, 0.08, "sine", 0.05); note(660, t + 0.05, 0.08, "sine", 0.05); }
      else if (name === "fanfare") {
        var seq = [523, 659, 784, 1047, 784, 1047, 1319];
        for (var i = 0; i < seq.length; i++) { note(seq[i], t + i * 0.11, 0.28, "triangle", 0.11); note(seq[i] / 2, t + i * 0.11, 0.28, "sine", 0.06); }
      }
      else if (name === "boom") { noiseBurst(t, 1.4, 0.4, 90, 0.4); note(48, t, 1.0, "sawtooth", 0.16); }
      else if (name === "unlock") { note(659, t, 0.12, "triangle", 0.09); note(880, t + 0.1, 0.16, "triangle", 0.09); note(1175, t + 0.2, 0.25, "triangle", 0.08); }
      else if (name === "ignition") { noiseBurst(t, 1.9, 0.22, 170, 0.45); note(46, t, 1.2, "sawtooth", 0.1); note(92, t + 0.25, 1.0, "triangle", 0.05); note(184, t + 0.5, 0.8, "sine", 0.03); }
      else if (name === "liftoff") { noiseBurst(t, 2.1, 0.28, 105, 0.4); note(58, t, 1.5, "sawtooth", 0.13); note(116, t + 0.08, 1.1, "triangle", 0.06); note(233, t + 0.16, 0.9, "sine", 0.04); }
      else if (name === "chime") { note(784, t, 0.16, "sine", 0.06); note(1047, t + 0.09, 0.3, "sine", 0.05); note(1319, t + 0.18, 0.36, "triangle", 0.035); }
      else if (name === "whoosh") { noiseBurst(t, 0.55, 0.14, 520, 0.5); note(220, t, 0.4, "sine", 0.04); note(330, t + 0.18, 0.5, "triangle", 0.035); }
      else if (name === "evo") { noiseBurst(t, 0.5, 0.12, 1200, 0.6); note(330, t, 0.25, "sine", 0.05); note(495, t + 0.12, 0.3, "sine", 0.04); }
      else if (name === "flag") { note(392, t, 0.12, "triangle", 0.08); note(523, t + 0.08, 0.12, "triangle", 0.08); note(659, t + 0.16, 0.32, "triangle", 0.09); noiseBurst(t, 0.22, 0.08, 300, 0.6); }
      else if (name === "dock") { note(196, t, 0.2, "square", 0.06); noiseBurst(t + 0.18, 0.25, 0.2, 180, 0.8); note(523, t + 0.3, 0.16, "triangle", 0.07); note(659, t + 0.42, 0.3, "triangle", 0.07); }
      else if (name === "science") { note(880, t, 0.09, "sine", 0.07); note(1175, t + 0.09, 0.12, "sine", 0.06); note(1568, t + 0.2, 0.22, "triangle", 0.04); }
      else if (name === "transmit") { note(1047, t, 0.06, "sine", 0.06); note(1319, t + 0.08, 0.06, "sine", 0.06); note(1047, t + 0.16, 0.06, "sine", 0.06); note(1568, t + 0.24, 0.26, "triangle", 0.05); }
      else if (name === "thud") { noiseBurst(t, 0.35, 0.28, 80, 0.5); note(52, t, 0.3, "sawtooth", 0.12); }
      else if (name === "rover") { note(150, t, 0.16, "sawtooth", 0.05); note(225, t + 0.08, 0.2, "triangle", 0.06); noiseBurst(t, 0.3, 0.08, 360, 0.7); }
      else if (name === "reentry") { noiseBurst(t, 1.7, 0.3, 230, 0.5); note(68, t, 1.3, "sawtooth", 0.1); note(136, t + 0.2, 1.0, "triangle", 0.06); }
    } catch (e) {}
  }

  function stopPad() {
    for (var i = 0; i < padOscs.length; i++) { try { padOscs[i].stop(); } catch (e) {} }
    padOscs = [];
    if (padGain) { try { padGain.disconnect(); } catch (e) {} padGain = null; }
  }

  function startPad(notes, vol) {
    stopPad();
    if (!ctx) return;
    padGain = ctx.createGain(); padGain.gain.value = 0.0001; padGain.connect(musicGain);
    try { padGain.gain.setTargetAtTime(vol || 0.12, ctx.currentTime, 0.8); } catch (e) { padGain.gain.value = vol || 0.12; }
    for (var i = 0; i < notes.length; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = i === 0 ? "sine" : "triangle"; o.frequency.value = notes[i];
      g.gain.value = i === 0 ? 0.5 : 0.22;
      o.connect(g); g.connect(padGain); o.start(); padOscs.push(o);
    }
  }

  function setScene(name) {
    scene = name || "none";
    if (!ensure()) return;
    resume();
    if (musicGain) { try { musicGain.gain.setTargetAtTime(scene === "none" ? 0 : 0.55, ctx.currentTime, 0.4); } catch (e) {} }
    if (scene === "title") startPad([130.81, 196.0, 261.63, 329.63], 0.10);
    else if (scene === "vab") startPad([110.0, 164.81, 220.0, 261.63], 0.08);
    else if (scene === "flight") startPad([98.0, 146.83, 196.0, 246.94], 0.07);
    else if (scene === "space") startPad([73.42, 110.0, 146.83, 220.0], 0.10);
    else stopPad();
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    if (scene !== "none") {
      musicTimer = setInterval(function () {
        if (!ctx || muted || scene === "none") return;
        var t = ctx.currentTime;
        var scales = {
          title: [261.63, 329.63, 392.0, 523.25, 440.0, 329.63],
          vab: [220.0, 261.63, 329.63, 392.0, 329.63, 261.63],
          flight: [196.0, 246.94, 293.66, 392.0, 293.66, 246.94],
          space: [146.83, 220.0, 293.66, 369.99, 440.0, 293.66]
        };
        var sc = scales[scene] || scales.title;
        var f = sc[musicStep % sc.length];
        note(f, t, 0.55, "triangle", 0.035, musicGain);
        if (musicStep % 4 === 0) note(f / 2, t, 0.9, "sine", 0.04, musicGain);
        musicStep++;
      }, 520);
    }
  }

  function setThrust(throttle, active) {
    if (!ctx || !rumbleGain) return;
    var v = (active && !muted) ? Math.max(0, Math.min(1, throttle)) * 0.32 : 0;
    try { rumbleGain.gain.setTargetAtTime(v, ctx.currentTime, 0.08); } catch (e) { rumbleGain.gain.value = v; }
  }

  function suspend() { if (ctx && ctx.state === "running") { try { ctx.suspend(); } catch (e) {} } }
  function resumeAudio() { if (ctx && ctx.state === "suspended" && !muted) { try { ctx.resume(); } catch (e) {} } }

  window.addEventListener("message", function (e) { if (e.data && typeof e.data.arcadeMute === "boolean") setMuted(e.data.arcadeMute); });
  window.addEventListener("storage", function (e) { if (e.key === "ug.mute") setMuted(e.newValue === "true"); });

  window.SLAudio = {
    init: function () { ensure(); resume(); updateButtons(); },
    setScene: setScene, setThrust: setThrust, sfx: sfx, setMuted: setMuted, toggleMute: toggleMute,
    isMuted: isMuted, updateButtons: updateButtons, suspend: suspend, resume: resumeAudio,
    get ctx() { return ctx; }
  };
})();
