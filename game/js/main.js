'use strict';
/* Dawnwing Courier — main loop, screens and controls.
   Fly with arrows or WASD (pitch and bank), Shift/Ctrl or R/F for
   throttle, drag with the mouse to steer, SPACE drops the mail crate,
   G toggles gear, C swaps chase/cockpit framing, P pauses, M mutes. */
(function (D) {
  var canvas = document.getElementById('sky');
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;

  var screen = 'menu';            /* menu | flying | paused | debrief */
  var plane = D.newAircraft();
  var sortie = D.newSortie();
  var keys = {};
  var mouseSteer = null;
  var cockpitView = false;
  var time = 0, lastStamp = 0, stallBeepAt = 0;
  var best = 0;
  try { best = Number(localStorage.getItem('dawnwing-best') || 0) || 0; } catch (e) { best = 0; }
  var wind = { windKt: 9, windFromDeg: 262 };

  function fitCanvas() {
    var scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  function resetSortie(scene) {
    plane = D.newAircraft();
    sortie = D.newSortie();
    plane.cargoLoaded = false;
    if (scene === 'ring') {
      /* On final for the first ring, valley and strip spread below. */
      plane.x = -452; plane.z = 330; plane.alt = 448;
      plane.heading = 3; plane.pitch = 3; plane.bank = -11;
      plane.speedKt = 124; plane.throttle = 0.72; plane.gearDown = false;
      plane.fuel = 88;
    } else if (scene === 'cargo') {
      sortie.phase = 'cargo'; sortie.ringIndex = D.RINGS.length;
      sortie.ringsThreaded = 7; sortie.score = 1180;
      plane.cargoLoaded = true;
      plane.x = 235; plane.z = -2240; plane.alt = 408;
      plane.heading = 24; plane.pitch = -4; plane.bank = 12;
      plane.speedKt = 112; plane.throttle = 0.55; plane.gearDown = false;
      plane.fuel = 54;
    } else if (scene === 'landing') {
      sortie.phase = 'landing'; sortie.ringIndex = D.RINGS.length;
      sortie.ringsThreaded = 7; sortie.score = 1620; sortie.dropScore = 440;
      plane.x = D.RUNWAY.x + 18; plane.z = -880; plane.alt = 224;
      plane.heading = 1; plane.pitch = -5; plane.bank = -4;
      plane.speedKt = 84; plane.throttle = 0.38; plane.gearDown = true;
      plane.fuel = 31;
    } else {
      /* A fresh sortie starts airborne south of the vale, rings ahead. */
      plane.x = -420; plane.z = -1500; plane.alt = 470;
      plane.heading = 0; plane.speedKt = 116; plane.throttle = 0.62;
      plane.gearDown = false;
    }
  }

  /* ?scene=ring|cargo|landing|menu stages a real moment of the game,
     the same states a player reaches; used for the maker's screenshots. */
  var params = new URLSearchParams(window.location.search);
  var staged = params.get('scene');
  if (staged === 'ring' || staged === 'cargo' || staged === 'landing') {
    resetSortie(staged);
    screen = 'flying';
  } else {
    resetSortie('ring');
    screen = 'menu';
  }

  function startFlying() {
    D.ensureAudio();
    if (screen === 'menu' || screen === 'debrief') resetSortie('fresh');
    screen = 'flying';
  }

  window.addEventListener('keydown', function (ev) {
    var k = ev.key.toLowerCase();
    keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) ev.preventDefault();
    D.ensureAudio();
    if (screen === 'menu' && (k === 'enter' || k === ' ')) startFlying();
    else if (screen === 'debrief' && k === 'enter') startFlying();
    else if (k === 'p' && (screen === 'flying' || screen === 'paused')) {
      screen = screen === 'flying' ? 'paused' : 'flying';
    } else if (k === 'm') { D.say(sortie, D.toggleMute() ? 'Sound off' : 'Sound on', time, 1.6); }
    else if (k === 'c' && screen === 'flying') cockpitView = !cockpitView;
    else if (k === 'g' && screen === 'flying' && !plane.onGround) {
      plane.gearDown = !plane.gearDown;
      D.say(sortie, plane.gearDown ? 'Gear down — three greens' : 'Gear up — cleaner and faster', time, 1.8);
    } else if (k === ' ' && screen === 'flying') {
      if (D.dropCrate(sortie, plane, time)) D.playEvent('crate');
    } else if (k === 'r' && screen === 'debrief') startFlying();
  });
  window.addEventListener('keyup', function (ev) { keys[ev.key.toLowerCase()] = false; });
  canvas.addEventListener('pointerdown', function (ev) {
    D.ensureAudio();
    if (screen === 'menu' || screen === 'debrief') { startFlying(); return; }
    mouseSteer = { x: ev.clientX, y: ev.clientY };
  });
  window.addEventListener('pointermove', function (ev) {
    if (mouseSteer) { mouseSteer.x = ev.clientX; mouseSteer.y = ev.clientY; }
  });
  window.addEventListener('pointerup', function () { mouseSteer = null; });

  function readInput() {
    var input = { pitch: 0, roll: 0, throttleDelta: 0, brake: false };
    if (keys['arrowleft'] || keys['a']) input.roll -= 1;
    if (keys['arrowright'] || keys['d']) input.roll += 1;
    if (keys['arrowup'] || keys['w']) input.pitch -= 1;    /* stick forward: nose down */
    if (keys['arrowdown'] || keys['s']) input.pitch += 1;  /* pull back: climb */
    if (keys['shift'] || keys['r']) input.throttleDelta += 1;
    if (keys['control'] || keys['f']) input.throttleDelta -= 1;
    if (keys['b']) input.brake = true;
    if (mouseSteer) {
      var rect = canvas.getBoundingClientRect();
      var nx = (mouseSteer.x - rect.left) / rect.width - 0.5;
      var ny = (mouseSteer.y - rect.top) / rect.height - 0.5;
      input.roll += D.clamp(nx * 3.2, -1, 1);
      input.pitch += D.clamp(-ny * 3.2, -1, 1);
    }
    return input;
  }

  function missionText() {
    if (sortie.phase === 'rings') {
      return {
        title: 'SKY RINGS  ' + sortie.ringsThreaded + ' / ' + D.RINGS.length,
        detail: 'Thread ring ' + (sortie.ringIndex + 1) + ' — centre it for bonus points'
      };
    }
    if (sortie.phase === 'cargo') {
      return { title: 'MAIL DROP', detail: 'Line up on the meadow blanket, then SPACE to drop the crate' };
    }
    if (sortie.phase === 'landing') {
      return { title: 'BRING HER HOME', detail: 'Land on the Amber Vale strip — gentle sink, wings level, then brake (B)' };
    }
    return { title: 'SORTIE COMPLETE', detail: sortie.verdict };
  }
  function clockLabel() {
    var m = Math.floor(sortie.elapsed / 60), s = Math.floor(sortie.elapsed % 60);
    return 'TIME ' + m + ':' + String(s).padStart(2, '0');
  }

  function drawWorld() {
    var cam = D.makeCamera(plane, W, H);
    D.drawSky(ctx, W, H, plane.heading, plane.pitch);
    D.drawTerrain(ctx, cam, plane, W, H);
    D.drawRunway(ctx, cam);
    D.drawVillages(ctx, cam);
    D.drawPines(ctx, cam, plane);
    if (sortie.phase === 'cargo' || sortie.crate) D.drawDropTarget(ctx, cam, time);
    D.RINGS.forEach(function (ring, i) {
      if (sortie.phase === 'rings' && i >= sortie.ringIndex && i < sortie.ringIndex + 3) {
        D.drawRing(ctx, cam, ring, i === sortie.ringIndex, time);
      }
    });
    if (sortie.crate) {
      var c = sortie.crate;
      var pt = cam.project(c.x, c.alt, c.z);
      if (pt) D.drawFallingCrate(ctx, pt.x, pt.y, Math.max(0.35, 2.4 * pt.scale), Math.sin(c.sway) * 0.16);
    }
    D.drawClouds(ctx, cam, W, time);
    /* The aircraft, large in frame; cockpit view shrinks her to a nose. */
    if (cockpitView && screen === 'flying') {
      D.drawAircraft(ctx, W / 2, H * 0.86, 620, plane, time);
    } else {
      D.drawAircraft(ctx, W / 2, H * 0.56, 400, plane, time);
    }
    return cam;
  }

  function drawCockpitFrame() {
    /* Window pillars and glareshield for the cockpit framing. */
    ctx.fillStyle = 'rgba(24,20,16,0.92)';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(60, H - 168); ctx.lineTo(0, H - 168);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W, 0); ctx.lineTo(W - 150, 0); ctx.lineTo(W - 60, H - 168); ctx.lineTo(W, H - 168);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(0, 0, W, 34);
  }

  function drawMenu() {
    ctx.fillStyle = 'rgba(14,16,26,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd977';
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText('A M B E R   V A L E   A I R   M A I L', W / 2, 118);
    ctx.fillStyle = '#fff3d8';
    ctx.font = '700 92px Georgia, serif';
    ctx.fillText('Dawnwing Courier', W / 2, 208);
    ctx.font = 'italic 600 30px Georgia, serif';
    ctx.fillStyle = '#ffe0ae';
    ctx.fillText('Thread the sky rings. Drop the mail. Bring her home.', W / 2, 256);
    var lines = [
      'Arrows / WASD — bank and pitch        Shift / Ctrl — throttle',
      'Drag mouse to steer        SPACE — drop crate        G — gear',
      'C — cockpit view        B — brake        P — pause        M — mute',
      '',
      'One tank of fuel for the whole sortie. Stall below 57 knots.',
      'Hard arrivals bend the aeroplane; the score remembers.'
    ];
    ctx.font = '600 23px Georgia, serif';
    ctx.fillStyle = '#eef3fa';
    lines.forEach(function (line, i) { ctx.fillText(line, W / 2, 322 + i * 34); });
    var pulse = 0.72 + Math.sin(time * 3) * 0.28;
    ctx.fillStyle = 'rgba(255,217,119,' + pulse + ')';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('PRESS ENTER OR CLICK TO FLY', W / 2, 552);
    if (best > 0) {
      ctx.font = '600 21px Georgia, serif'; ctx.fillStyle = '#cfe3f5';
      ctx.fillText('Best sortie so far: ' + best, W / 2, 588);
    }
  }

  function drawDebrief() {
    ctx.fillStyle = 'rgba(14,16,26,0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd977'; ctx.font = '700 30px Georgia, serif';
    ctx.fillText('S O R T I E   D E B R I E F', W / 2, 150);
    ctx.fillStyle = '#fff3d8'; ctx.font = '700 72px Georgia, serif';
    ctx.fillText('Score ' + sortie.score, W / 2, 232);
    ctx.font = 'italic 600 26px Georgia, serif'; ctx.fillStyle = '#ffe0ae';
    wrapText(sortie.verdict, W / 2, 292, 880, 34);
    var rows = [
      'Sky rings threaded:  ' + sortie.ringsThreaded + ' of ' + D.RINGS.length +
        (sortie.ringsMissed ? '  (' + sortie.ringsMissed + ' missed)' : ''),
      'Mail drop:  ' + (sortie.dropScore === null ? 'never dropped' : sortie.dropScore + ' points'),
      'Landing:  ' + (sortie.landed === null ? '—' : sortie.landed ? 'on the strip' : 'off the strip'),
      'Fuel remaining:  ' + Math.round(plane.fuel) + '%      Damage:  ' + Math.round(plane.damage) + '%',
      'Sortie time:  ' + clockLabel().slice(5)
    ];
    ctx.font = '600 25px Georgia, serif'; ctx.fillStyle = '#eef3fa';
    rows.forEach(function (row, i) { ctx.fillText(row, W / 2, 392 + i * 40); });
    ctx.fillStyle = '#ffd977'; ctx.font = '700 30px Georgia, serif';
    ctx.fillText('PRESS ENTER TO FLY AGAIN', W / 2, 640);
  }
  function wrapText(text, cx, y, maxWidth, lineHeight) {
    var words = text.split(' '), line = '', yy = y;
    words.forEach(function (word) {
      var trial = line ? line + ' ' + word : word;
      if (ctx.measureText(trial).width > maxWidth && line) {
        ctx.fillText(line, cx, yy); yy += lineHeight; line = word;
      } else line = trial;
    });
    if (line) ctx.fillText(line, cx, yy);
  }

  function frame(stamp) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (stamp - lastStamp) / 1000 || 0.016);
    lastStamp = stamp;
    time += dt;

    if (screen === 'flying') {
      var ground = D.terrainHeight(plane.x, plane.z);
      var ridgeNear = ground > 420 ? 0.7 : 0.18;
      D.stepAircraft(plane, readInput(),
        { groundAlt: ground, windKt: wind.windKt, windFromDeg: wind.windFromDeg, turbulence: ridgeNear }, dt);
      var event = D.updateSortie(sortie, plane, time, dt);
      if (event) D.playEvent(event);
      if (plane.stalled && time > stallBeepAt) { D.playEvent('stall'); stallBeepAt = time + 0.55; }
      if (sortie.finished) {
        screen = 'debrief';
        if (sortie.score > best) {
          best = sortie.score;
          try { localStorage.setItem('dawnwing-best', String(best)); } catch (e) { /* private mode */ }
        }
      }
    } else if (screen === 'menu') {
      /* Gentle demo circuit behind the title: she flies herself. */
      plane.bank = Math.sin(time * 0.24) * 16;
      plane.pitch = 2 + Math.sin(time * 0.4) * 2;
      plane.propAngle += dt * 34;
      var rad = plane.heading * Math.PI / 180;
      plane.x += Math.sin(rad) * 30 * dt;
      plane.z += Math.cos(rad) * 30 * dt;
      plane.heading = D.wrapDeg(plane.heading + Math.sin(time * 0.24) * 2.4 * dt);
      if (plane.z > 2600) { plane.z = 60; plane.x = -455; plane.heading = 4; }
    }
    D.updateAudio(plane, screen === 'flying');

    drawWorld();
    if (cockpitView && screen === 'flying') drawCockpitFrame();
    var mission = missionText();
    D.drawRibbon(ctx, W, {
      missionTitle: mission.title, missionDetail: mission.detail,
      score: sortie.score, clockLabel: clockLabel(),
      bestLabel: best > 0 ? 'BEST ' + best : 'AMBER VALE'
    });
    if (screen === 'flying' || screen === 'paused') {
      var target = D.currentTarget(sortie);
      if (target) {
        D.drawTargetArrow(ctx, W, H, D.bearingTo(plane, target.x, target.z),
          plane.heading, D.distanceTo(plane, target.x, target.z), target.label);
      }
    }
    D.drawPanel(ctx, W, H, plane, { windLabel: 'WIND 262°/9KT' });
    if (sortie.message && time < sortie.messageUntil && screen === 'flying') {
      ctx.textAlign = 'center';
      ctx.font = '700 27px Georgia, serif';
      var tw = ctx.measureText(sortie.message).width;
      ctx.fillStyle = 'rgba(14,16,26,0.8)';
      D.roundRect(ctx, W / 2 - tw / 2 - 22, H - 248, tw + 44, 46, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(255,217,119,0.7)'; ctx.lineWidth = 1.6;
      D.roundRect(ctx, W / 2 - tw / 2 - 22, H - 248, tw + 44, 46, 11); ctx.stroke();
      ctx.fillStyle = '#ffe9bd';
      ctx.fillText(sortie.message, W / 2, H - 217);
    }
    if (screen === 'menu') drawMenu();
    if (screen === 'debrief') drawDebrief();
    if (screen === 'paused') {
      ctx.fillStyle = 'rgba(14,16,26,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d8';
      ctx.font = '700 64px Georgia, serif';
      ctx.fillText('Paused', W / 2, H / 2 - 10);
      ctx.font = '600 24px Georgia, serif'; ctx.fillStyle = '#ffe0ae';
      ctx.fillText('P to resume — the vale waits', W / 2, H / 2 + 38);
    }
    /* Stall shake: the airframe complains before it quits. */
    if (plane.stalled && screen === 'flying') {
      ctx.fillStyle = 'rgba(255,70,50,0.10)';
      ctx.fillRect(0, 0, W, 10); ctx.fillRect(0, H - 10, W, 10);
    }
  }
  requestAnimationFrame(frame);
})(window.Dawnwing);
