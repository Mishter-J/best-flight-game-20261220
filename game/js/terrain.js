'use strict';
/* Amber Vale: a river valley between two ridges, farmland on the floor,
   one grass-and-gravel strip, pine slopes, snow only on the high tops.
   Everything is a deterministic function of (x, z) — no assets, no seed
   files, the same valley on every load. */
window.Dawnwing = window.Dawnwing || {};
(function (D) {
  function hash2(x, z) {
    var s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function smoothNoise(x, z) {
    var xi = Math.floor(x), zi = Math.floor(z);
    var xf = x - xi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    var a = hash2(xi, zi), b = hash2(xi + 1, zi);
    var c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function riverCenterX(z) { return Math.sin(z * 0.00042) * 620 + Math.sin(z * 0.0016) * 140; }

  var RUNWAY = { x: -420, z0: -520, z1: 520, width: 46, alt: 118 };

  function terrainHeight(x, z) {
    var riverX = riverCenterX(z);
    var fromRiver = Math.abs(x - riverX);
    var valley = 118 + Math.min(1, fromRiver / 1500) * 60;
    var ridge = Math.pow(Math.max(0, (Math.abs(x) - 1150) / 2400), 1.7) * 980;
    var hills = smoothNoise(x * 0.00055, z * 0.00055) * 210
              + smoothNoise(x * 0.0021 + 9, z * 0.0021) * 46;
    var h = valley + ridge + hills * Math.min(1, Math.abs(x) / 1600 + 0.12);
    /* The river carves its bed below the fields. */
    if (fromRiver < 95) h = Math.min(h, 112 + fromRiver * 0.05);
    /* Flatten a bench for the airstrip and its apron. */
    var dx = Math.abs(x - RUNWAY.x);
    if (dx < 340 && z > RUNWAY.z0 - 420 && z < RUNWAY.z1 + 420) {
      var t = Math.max(0, 1 - dx / 340);
      var tz = Math.min(1, Math.min(z - (RUNWAY.z0 - 420), (RUNWAY.z1 + 420) - z) / 420);
      var blend = Math.min(1, t * 1.6) * Math.max(0, tz);
      h = h * (1 - blend) + RUNWAY.alt * blend;
    }
    return h;
  }

  function fieldColor(x, z, h) {
    var riverX = riverCenterX(z);
    if (Math.abs(x - riverX) < 58) return '#3e7ea6';               /* river */
    if (Math.abs(x - riverX) < 86) return '#c9b183';               /* banks */
    if (h > 880) return '#eef2f4';                                 /* snow */
    if (h > 640) return '#8d8a93';                                 /* rock */
    if (h > 430) return '#4a6b4f';                                 /* pine slope */
    if (h > 270) return '#6d8a55';                                 /* high pasture */
    /* Chequered farmland on the valley floor, amber and green. */
    var cell = Math.floor(x / 420) + Math.floor(z / 420);
    var tone = hash2(Math.floor(x / 420), Math.floor(z / 420));
    if (tone > 0.78) return '#d9a84e';
    if (tone > 0.58) return '#c98f3d';
    return cell % 2 === 0 ? '#7fa653' : '#69904a';
  }

  /* Project a world point into the chase camera. Camera sits behind and
     above the aircraft, looking along its heading with a soft pitch lag,
     so the horizon stays honest in a bank. */
  function makeCamera(p, width, height) {
    var rad = p.heading * Math.PI / 180;
    var back = 34, up = 11;
    var camX = p.x - Math.sin(rad) * back;
    var camZ = p.z - Math.cos(rad) * back;
    var camY = p.alt + up;
    var lookPitch = (p.pitch * 0.45 - 4) * Math.PI / 180;
    var focal = height * 1.05;
    return {
      x: camX, y: camY, z: camZ, heading: p.heading,
      project: function (wx, wy, wz) {
        var dx = wx - camX, dy = wy - camY, dz = wz - camZ;
        var sinH = Math.sin(rad), cosH = Math.cos(rad);
        var fwd = dx * sinH + dz * cosH;
        var right = dx * cosH - dz * sinH;
        if (fwd < 6) return null;
        var upv = dy - Math.tan(lookPitch) * fwd;
        return {
          x: width / 2 + (right / fwd) * focal,
          y: height * 0.52 - (upv / fwd) * focal,
          depth: fwd, scale: focal / fwd
        };
      }
    };
  }

  function drawSky(ctx, w, h, heading, pitch) {
    var horizon = h * 0.52 + pitch * 3.2;
    var grad = ctx.createLinearGradient(0, 0, 0, horizon + 60);
    grad.addColorStop(0, '#2e5f9e');
    grad.addColorStop(0.55, '#7fb2dd');
    grad.addColorStop(0.88, '#f2c98a');
    grad.addColorStop(1, '#f7ddae');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    /* Low morning sun, fixed in the east: a free compass. */
    var sunBearing = ((90 - heading + 540) % 360) - 180;
    if (Math.abs(sunBearing) < 95) {
      var sx = w / 2 + sunBearing * (w / 95);
      var sy = horizon - h * 0.24;
      var glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
      glow.addColorStop(0, 'rgba(255,244,200,0.95)');
      glow.addColorStop(0.25, 'rgba(255,214,140,0.55)');
      glow.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 160, sy - 160, 320, 320);
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 6.2832); ctx.fill();
    }
    return horizon;
  }

  function drawClouds(ctx, cam, w, time) {
    ctx.fillStyle = 'rgba(255,252,246,0.88)';
    for (var i = 0; i < 26; i++) {
      var cx = (hash2(i, 77) - 0.5) * 9000 + Math.sin(time * 0.01 + i) * 60;
      var cz = (hash2(i, 31) - 0.5) * 9000;
      var cy = 760 + hash2(i, 53) * 420;
      var s = cam.project(cx, cy, cz);
      if (!s || s.depth > 5200) continue;
      var r = Math.max(6, 74 * s.scale);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, r * 1.45, r * 0.55, 0, 0, 6.2832);
      ctx.ellipse(s.x - r * 0.75, s.y + r * 0.2, r * 0.85, r * 0.42, 0, 0, 6.2832);
      ctx.ellipse(s.x + r * 0.8, s.y + r * 0.18, r * 0.9, r * 0.44, 0, 0, 6.2832);
      ctx.ellipse(s.x - r * 0.25, s.y - r * 0.34, r * 0.72, r * 0.46, 0, 0, 6.2832);
      ctx.ellipse(s.x + r * 0.38, s.y - r * 0.28, r * 0.62, r * 0.4, 0, 0, 6.2832);
      ctx.fill();
      ctx.fillStyle = 'rgba(214,226,240,0.55)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + r * 0.34, r * 1.25, r * 0.3, 0, 0, 6.2832);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,252,246,0.88)';
    }
  }

  /* Painter's-algorithm heightfield: far rows first, each quad shaded by
     its field colour with a slope tint so ridges read as ridges. */
  function drawTerrain(ctx, cam, p, w, h) {
    var step = 150, reach = 3600;
    var gx = Math.round(p.x / step) * step;
    var gz = Math.round(p.z / step) * step;
    var quads = [];
    for (var ix = -reach; ix < reach; ix += step) {
      for (var iz = -reach; iz < reach; iz += step) {
        var x0 = gx + ix, z0 = gz + iz;
        var c = cam.project(x0 + step / 2, terrainHeight(x0 + step / 2, z0 + step / 2), z0 + step / 2);
        if (!c || c.depth > 4600) continue;
        quads.push({ x0: x0, z0: z0, depth: c.depth });
      }
    }
    quads.sort(function (a, b) { return b.depth - a.depth; });
    for (var q = 0; q < quads.length; q++) {
      var x = quads[q].x0, z = quads[q].z0;
      var corners = [
        [x, z], [x + step, z], [x + step, z + step], [x, z + step]
      ];
      var pts = [], ok = true, hSum = 0;
      for (var k = 0; k < 4; k++) {
        var hh = terrainHeight(corners[k][0], corners[k][1]);
        hSum += hh;
        var pr = cam.project(corners[k][0], hh, corners[k][1]);
        if (!pr) { ok = false; break; }
        pts.push(pr);
      }
      if (!ok) continue;
      var midH = hSum / 4;
      ctx.fillStyle = fieldColor(x + step / 2, z + step / 2, midH);
      ctx.globalAlpha = quads[q].depth > 3000 ? 0.82 : 1;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.lineTo(pts[3].x, pts[3].y);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRunway(ctx, cam) {
    var r = RUNWAY, hw = r.width / 2;
    var corners = [
      [r.x - hw, r.z0], [r.x + hw, r.z0], [r.x + hw, r.z1], [r.x - hw, r.z1]
    ].map(function (c) { return cam.project(c[0], r.alt + 1, c[1]); });
    if (corners.indexOf(null) >= 0) return;
    ctx.fillStyle = '#4c4f55';
    ctx.beginPath();
    corners.forEach(function (pt, i) { i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y); });
    ctx.closePath(); ctx.fill();
    /* Threshold bars and centreline dashes, both ends. */
    ctx.fillStyle = '#f4f1e6';
    for (var i = 0; i < 6; i++) {
      var bx = r.x - hw + 6 + i * ((r.width - 12) / 5);
      [[bx, r.z0 + 8], [bx, r.z1 - 8]].forEach(function (c) {
        var a = cam.project(c[0] - 2, r.alt + 1.4, c[1]);
        var b = cam.project(c[0] + 2, r.alt + 1.4, c[1] + (c[1] < 0 ? 46 : -46));
        if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
          Math.max(1.5, Math.abs(b.x - a.x)), Math.max(1.5, Math.abs(b.y - a.y)));
      });
    }
    for (var z = r.z0 + 90; z < r.z1 - 60; z += 110) {
      var d1 = cam.project(r.x, r.alt + 1.4, z);
      var d2 = cam.project(r.x, r.alt + 1.4, z + 52);
      if (d1 && d2) {
        ctx.strokeStyle = '#f4f1e6';
        ctx.lineWidth = Math.max(1, 2.4 * d1.scale);
        ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke();
      }
    }
    /* Edge lights: amber dots that say "land here" from far away. */
    for (var lz = r.z0; lz <= r.z1; lz += 130) {
      [-hw - 4, hw + 4].forEach(function (off) {
        var pt = cam.project(r.x + off, r.alt + 2, lz);
        if (!pt) return;
        ctx.fillStyle = '#ffd977';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(1.4, 2.6 * pt.scale), 0, 6.2832); ctx.fill();
      });
    }
    /* Windsock and a small hangar beside the apron. */
    var sock = cam.project(r.x + 90, r.alt + 26, -160);
    var pole = cam.project(r.x + 90, r.alt, -160);
    if (sock && pole) {
      ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = Math.max(1, 2 * pole.scale);
      ctx.beginPath(); ctx.moveTo(pole.x, pole.y); ctx.lineTo(sock.x, sock.y); ctx.stroke();
      ctx.fillStyle = '#e2703a';
      ctx.beginPath();
      ctx.moveTo(sock.x, sock.y);
      ctx.lineTo(sock.x + 34 * sock.scale, sock.y + 5 * sock.scale);
      ctx.lineTo(sock.x, sock.y + 11 * sock.scale);
      ctx.closePath(); ctx.fill();
    }
    var hangar = cam.project(r.x + 150, r.alt + 34, 240);
    var hangarBase = cam.project(r.x + 150, r.alt, 240);
    if (hangar && hangarBase && hangar.depth < 1900) {
      var hwPx = 58 * hangar.scale, hhPx = hangarBase.y - hangar.y;
      ctx.fillStyle = '#7a4a35';
      ctx.fillRect(hangar.x - hwPx / 2, hangar.y, hwPx, hhPx);
      ctx.fillStyle = '#5d3828';
      ctx.beginPath();
      ctx.moveTo(hangar.x - hwPx / 2 - 4, hangar.y);
      ctx.lineTo(hangar.x, hangar.y - hhPx * 0.42);
      ctx.lineTo(hangar.x + hwPx / 2 + 4, hangar.y);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawPines(ctx, cam, p) {
    ctx.fillStyle = '#33513a';
    for (var i = 0; i < 240; i++) {
      var tx = Math.floor(p.x / 260) * 260 + (hash2(i, 7) - 0.5) * 4200;
      var tz = Math.floor(p.z / 260) * 260 + (hash2(i, 13) - 0.5) * 4200;
      var th = terrainHeight(tx, tz);
      if (th < 240 || th > 720) continue;
      if (Math.abs(tx - RUNWAY.x) < 200 && tz > -900 && tz < 900) continue;
      var base = cam.project(tx, th, tz);
      var top = cam.project(tx, th + 26, tz);
      if (!base || !top || base.depth > 2600) continue;
      var wdt = Math.max(1.5, 13 * base.scale);
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(base.x - wdt, base.y);
      ctx.lineTo(base.x + wdt, base.y);
      ctx.closePath(); ctx.fill();
    }
  }

  D.RUNWAY = RUNWAY;
  D.terrainHeight = terrainHeight;
  D.riverCenterX = riverCenterX;
  D.makeCamera = makeCamera;
  D.drawSky = drawSky; D.drawClouds = drawClouds;
  D.drawTerrain = drawTerrain; D.drawRunway = drawRunway; D.drawPines = drawPines;
})(window.Dawnwing);
