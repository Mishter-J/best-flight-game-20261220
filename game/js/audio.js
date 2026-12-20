'use strict';
/* All sound is synthesised in the browser: a puttering radial engine,
   wind that rises with airspeed, a chime for a ring, a soft thump for
   the crate. Nothing is loaded; audio starts on the first key or click,
   as browsers require. */
window.Dawnwing = window.Dawnwing || {};
(function (D) {
  var ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

  function ensureAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    var engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter); engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    /* Wind: looped filtered noise, gain follows airspeed. */
    var len = ctx.sampleRate * 2;
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 3.2;
    }
    var wind = ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    var windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 640; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter); windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    wind.start();
  }

  function updateAudio(p, flying) {
    if (!ctx || muted) return;
    var t = ctx.currentTime;
    var rpm = 38 + p.throttle * 74 + (p.fuel <= 0 ? -30 : 0);
    engineOsc.frequency.setTargetAtTime(Math.max(18, rpm), t, 0.08);
    engineGain.gain.setTargetAtTime(flying ? 0.028 + p.throttle * 0.05 : 0, t, 0.12);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.11, p.speedKt / 1900) : 0, t, 0.2);
  }

  function tone(freq, at, dur, type, gain) {
    if (!ctx || muted) return;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.value = freq;
    var start = ctx.currentTime + at;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain || 0.09, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(start); osc.stop(start + dur + 0.05);
  }
  function playEvent(event) {
    if (!ctx || muted) return;
    if (event === 'ring') { tone(880, 0, 0.35); tone(1318, 0.09, 0.45); }
    else if (event === 'miss') { tone(220, 0, 0.3, 'triangle', 0.07); }
    else if (event === 'drop') { tone(392, 0, 0.4, 'triangle'); tone(523, 0.12, 0.5, 'triangle'); }
    else if (event === 'landed') { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, i * 0.13, 0.6); }); }
    else if (event === 'crash' || event === 'field' || event === 'dry') { tone(146, 0, 0.9, 'triangle', 0.12); }
    else if (event === 'crate') { tone(659, 0, 0.25); }
    else if (event === 'stall') { tone(1174, 0, 0.16, 'square', 0.035); }
  }
  function toggleMute() {
    muted = !muted;
    if (muted && engineGain) { engineGain.gain.value = 0; windGain.gain.value = 0; }
    return muted;
  }

  D.ensureAudio = ensureAudio; D.updateAudio = updateAudio;
  D.playEvent = playEvent; D.toggleMute = toggleMute;
})(window.Dawnwing);
