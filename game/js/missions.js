'use strict';
/* Three sorties over Amber Vale, each asking for a different kind of
   flying: thread the sky rings, drop the mail crate on the meadow
   target, then bring her home and land on the strip. Fuel and damage
   carry across the whole sortie, so every leg is a decision. */
window.Dawnwing = window.Dawnwing || {};
(function (D) {
  var RINGS = [
    { x: -420, z: 900,  alt: 430, r: 62 },
    { x: 240,  z: 1750, alt: 520, r: 58 },
    { x: 980,  z: 2350, alt: 610, r: 56 },
    { x: 620,  z: 3250, alt: 540, r: 54 },
    { x: -260, z: 3900, alt: 660, r: 52 },
    { x: -1050, z: 3150, alt: 580, r: 52 },
    { x: -1250, z: 2050, alt: 500, r: 50 },
    { x: -760, z: 1050, alt: 450, r: 50 }
  ];
  var DROP_TARGET = { x: 520, z: -1500, r: 120 };
  var VILLAGES = [
    { x: 760, z: 620, name: 'Millbrook' },
    { x: -980, z: 2600, name: 'Pine Hollow' },
    { x: 620, z: -1900, name: 'Low Fenwick' }
  ];

  function newSortie() {
    return {
      phase: 'rings',           /* rings -> cargo -> landing -> done */
      ringIndex: 0, ringsThreaded: 0, ringsMissed: 0,
      crate: null,              /* {x,z,alt,vy,sway} while falling */
      dropScore: null, landed: null,
      score: 0, elapsed: 0, message: '', messageUntil: 0,
      finished: false, verdict: ''
    };
  }

  function currentTarget(sortie) {
    if (sortie.phase === 'rings') {
      var ring = RINGS[sortie.ringIndex];
      return ring ? { x: ring.x, z: ring.z, alt: ring.alt, label: 'RING ' + (sortie.ringIndex + 1) } : null;
    }
    if (sortie.phase === 'cargo') {
      return { x: DROP_TARGET.x, z: DROP_TARGET.z, alt: 300, label: 'DROP' };
    }
    if (sortie.phase === 'landing') {
      return { x: D.RUNWAY.x, z: 0, alt: D.RUNWAY.alt, label: 'STRIP' };
    }
    return null;
  }

  function say(sortie, text, now, seconds) {
    sortie.message = text;
    sortie.messageUntil = now + (seconds || 3.4);
  }

  /* Advance the sortie. Returns an event string for sound/flash hooks. */
  function updateSortie(sortie, p, now, dt) {
    sortie.elapsed += dt;
    var event = '';
    if (sortie.phase === 'rings') {
      var ring = RINGS[sortie.ringIndex];
      if (ring) {
        var d = D.distanceTo(p, ring.x, ring.z);
        var through = d < ring.r * 0.92 && Math.abs(p.alt - ring.alt) < ring.r * 0.92;
        if (through) {
          var centred = 1 - Math.min(1, Math.abs(p.alt - ring.alt) / ring.r);
          var points = 120 + Math.round(centred * 80);
          sortie.score += points;
          sortie.ringsThreaded++;
          sortie.ringIndex++;
          say(sortie, 'Ring threaded  +' + points, now);
          event = 'ring';
          if (sortie.ringIndex >= RINGS.length) {
            sortie.phase = 'cargo';
            p.cargoLoaded = true;
            say(sortie, 'All rings done. Mail crate loaded — fly south to the meadow target, press SPACE to drop.', now, 6);
          }
        } else if (d < ring.r * 0.55 && Math.abs(p.alt - ring.alt) >= ring.r * 0.92) {
          /* Flew through the hoop's plane but outside it: a miss, move on. */
          sortie.ringsMissed++;
          sortie.ringIndex++;
          say(sortie, 'Missed that ring — next one.', now);
          event = 'miss';
          if (sortie.ringIndex >= RINGS.length) {
            sortie.phase = 'cargo';
            p.cargoLoaded = true;
            say(sortie, 'Rings done. Mail crate loaded — head south, SPACE drops it.', now, 6);
          }
        }
      }
    }
    if (sortie.crate) {
      var c = sortie.crate;
      c.vy = Math.min(11, c.vy + dt * 5);
      c.alt -= c.vy * dt;
      c.sway += dt * 1.6;
      c.x += Math.sin(c.sway) * dt * 6 + 2.2 * dt;   /* drifts with the west wind */
      var ground = D.terrainHeight(c.x, c.z);
      if (c.alt <= ground + 2) {
        var off = D.distanceTo({ x: c.x, z: c.z }, DROP_TARGET.x, DROP_TARGET.z);
        sortie.dropScore = Math.max(0, Math.round(500 - off * 2.4));
        sortie.score += sortie.dropScore;
        say(sortie, off < 40 ? 'Bullseye! The mail lands on the blanket  +' + sortie.dropScore
                  : off < 140 ? 'Crate down in the meadow  +' + sortie.dropScore
                  : 'Crate down ' + Math.round(off) + ' m from the blanket  +' + sortie.dropScore, now, 5);
        sortie.crate = null;
        sortie.phase = 'landing';
        event = 'drop';
      }
    }
    if (sortie.phase === 'landing' && p.onGround && p.speedKt < 14) {
      var onStrip = Math.abs(p.x - D.RUNWAY.x) < D.RUNWAY.width / 2 + 6
                 && p.z > D.RUNWAY.z0 && p.z < D.RUNWAY.z1;
      sortie.landed = onStrip;
      sortie.finished = true;
      sortie.phase = 'done';
      if (onStrip) {
        var landingPoints = Math.max(60, 420 - Math.round(p.damage * 3.4));
        sortie.score += landingPoints;
        sortie.verdict = p.damage < 8 ? 'A landing the vale will talk about. The Dawnwing rolls to a stop, mail delivered.'
          : p.damage < 40 ? 'Home, with a few new dents to explain at supper.'
          : 'Home — barely. The mechanic is already shaking his head.';
        event = 'landed';
      } else {
        sortie.verdict = 'Down in a field, short of the strip. The mail walks the last mile.';
        event = 'field';
      }
    }
    if (p.damage >= 100 && !sortie.finished) {
      sortie.finished = true;
      sortie.phase = 'done';
      sortie.verdict = 'The Dawnwing comes apart over Amber Vale. The mail, at least, is insured.';
      event = 'crash';
    }
    if (p.fuel <= 0 && p.onGround && p.speedKt < 8 && !sortie.finished) {
      sortie.finished = true;
      sortie.phase = 'done';
      sortie.verdict = 'Tanks dry and rolling to a stop. Throttle discipline is a kind of kindness.';
      event = 'dry';
    }
    return event;
  }

  function dropCrate(sortie, p, now) {
    if (sortie.phase !== 'cargo' || !p.cargoLoaded || sortie.crate) return false;
    p.cargoLoaded = false;
    sortie.crate = { x: p.x, z: p.z, alt: p.alt - 4, vy: 2, sway: 0 };
    say(sortie, 'Crate away!', now, 2.2);
    return true;
  }

  /* ---- World dressing drawn from mission data ---- */
  function drawRing(ctx, cam, ring, isNext, time) {
    var centre = cam.project(ring.x, ring.alt, ring.z);
    if (!centre) return;
    var rPx = ring.r * centre.scale;
    if (rPx < 3) return;
    var pulse = isNext ? 1 + Math.sin(time * 3.4) * 0.045 : 1;
    /* Halo first, then the hoop, then its lit rim segments. */
    var halo = ctx.createRadialGradient(centre.x, centre.y, rPx * 0.7, centre.x, centre.y, rPx * 1.45);
    halo.addColorStop(0, isNext ? 'rgba(255,205,110,0.34)' : 'rgba(160,200,235,0.16)');
    halo.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rPx * 1.45 * pulse, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = isNext ? '#ffcf6e' : 'rgba(190,220,245,0.75)';
    ctx.lineWidth = Math.max(2, rPx * 0.075);
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rPx * pulse, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = isNext ? '#fff3d0' : 'rgba(240,248,255,0.8)';
    ctx.lineWidth = Math.max(1, rPx * 0.028);
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rPx * pulse * 0.93, 0, 6.2832); ctx.stroke();
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + (isNext ? time * 0.7 : 0);
      ctx.fillStyle = isNext ? '#fff0c0' : '#cfe6f7';
      ctx.beginPath();
      ctx.arc(centre.x + Math.cos(a) * rPx * pulse, centre.y + Math.sin(a) * rPx * pulse,
              Math.max(1.6, rPx * 0.045), 0, 6.2832);
      ctx.fill();
    }
    if (isNext && rPx > 26) {
      ctx.fillStyle = '#ffe9bd';
      ctx.font = '700 ' + Math.round(Math.max(13, rPx * 0.3)) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('FLY THROUGH', centre.x, centre.y - rPx * pulse - 12);
    }
  }

  function drawDropTarget(ctx, cam, time) {
    var t = DROP_TARGET;
    var ground = D.terrainHeight(t.x, t.z);
    [t.r, t.r * 0.66, t.r * 0.34].forEach(function (radius, i) {
      var pts = [];
      for (var a = 0; a <= 24; a++) {
        var ang = a / 24 * 6.2832;
        var px = t.x + Math.cos(ang) * radius, pz = t.z + Math.sin(ang) * radius;
        var pr = cam.project(px, D.terrainHeight(px, pz) + 2, pz);
        if (pr) pts.push(pr);
      }
      if (pts.length < 8) return;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(201,74,51,0.78)' : 'rgba(246,234,208,0.85)';
      ctx.beginPath();
      pts.forEach(function (pt, j) { j ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y); });
      ctx.closePath(); ctx.fill();
    });
    /* A light pillar so the meadow reads from altitude. */
    var base = cam.project(t.x, ground + 2, t.z);
    var top = cam.project(t.x, ground + 320, t.z);
    if (base && top) {
      var grad = ctx.createLinearGradient(0, top.y, 0, base.y);
      grad.addColorStop(0, 'rgba(255,215,140,0)');
      grad.addColorStop(1, 'rgba(255,215,140,' + (0.34 + Math.sin(time * 2.6) * 0.1) + ')');
      ctx.fillStyle = grad;
      var half = Math.max(3, 26 * base.scale);
      ctx.fillRect(base.x - half, top.y, half * 2, base.y - top.y);
    }
  }

  function drawVillages(ctx, cam) {
    VILLAGES.forEach(function (v) {
      for (var i = 0; i < 14; i++) {
        var hx = v.x + ((i * 137) % 340) - 170;
        var hz = v.z + ((i * 211) % 340) - 170;
        var hg = D.terrainHeight(hx, hz);
        var base = cam.project(hx, hg, hz);
        var roof = cam.project(hx, hg + 17, hz);
        if (!base || !roof || base.depth > 3200) continue;
        var wpx = Math.max(2, 30 * base.scale);
        var hpx = Math.max(2, base.y - roof.y);
        ctx.fillStyle = i % 3 === 0 ? '#e6d7b8' : '#d9c49c';
        ctx.fillRect(base.x - wpx / 2, roof.y, wpx, hpx);
        ctx.fillStyle = i % 2 === 0 ? '#a84a33' : '#7a4a35';
        ctx.beginPath();
        ctx.moveTo(base.x - wpx / 2 - 2, roof.y);
        ctx.lineTo(base.x, roof.y - hpx * 0.55);
        ctx.lineTo(base.x + wpx / 2 + 2, roof.y);
        ctx.closePath(); ctx.fill();
        if (base.depth < 1500) {
          ctx.fillStyle = '#ffd977';
          ctx.fillRect(base.x - wpx * 0.22, roof.y + hpx * 0.4, Math.max(1.4, wpx * 0.16), Math.max(1.4, hpx * 0.24));
        }
      }
    });
  }

  D.RINGS = RINGS; D.DROP_TARGET = DROP_TARGET;
  D.newSortie = newSortie; D.currentTarget = currentTarget;
  D.updateSortie = updateSortie; D.dropCrate = dropCrate; D.say = say;
  D.drawRing = drawRing; D.drawDropTarget = drawDropTarget; D.drawVillages = drawVillages;
})(window.Dawnwing);
