'use strict';
/* Instruments that look flown: a lit panel of round gauges (airspeed,
   attitude, altimeter, heading, vertical speed, fuel), a throttle
   quadrant, warning lamps, and a slim mission ribbon up top.
   Altitude, speed and heading are also spelled out in big numerals so
   they survive being shrunk to a thumbnail. */
window.Dawnwing = window.Dawnwing || {};
(function (D) {
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function gaugeFace(ctx, cx, cy, r, label) {
    var bezel = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r * 1.12);
    bezel.addColorStop(0, '#5a5148'); bezel.addColorStop(0.8, '#2e2a26'); bezel.addColorStop(1, '#171512');
    ctx.fillStyle = bezel;
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.1, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#14181f';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill();
    /* Warm panel light pooling on the glass. */
    var light = ctx.createRadialGradient(cx, cy - r * 0.55, 2, cx, cy, r * 1.15);
    light.addColorStop(0, 'rgba(255,205,130,0.30)');
    light.addColorStop(1, 'rgba(255,205,130,0)');
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '600 ' + Math.max(8, r * 0.2) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + r * 0.4);
  }
  function needle(ctx, cx, cy, r, angle, colour, width) {
    ctx.strokeStyle = colour; ctx.lineWidth = width || 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - Math.sin(angle) * r * 0.18, cy + Math.cos(angle) * r * 0.18);
    ctx.lineTo(cx + Math.sin(angle) * r * 0.8, cy - Math.cos(angle) * r * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.1, 0, 6.2832); ctx.fill();
  }
  function ticks(ctx, cx, cy, r, from, to, count, labels) {
    ctx.fillStyle = '#e8dcc0'; ctx.strokeStyle = '#e8dcc0';
    ctx.font = '600 ' + Math.max(9, r * 0.3) + 'px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var i = 0; i <= count; i++) {
      var a = from + (to - from) * i / count;
      var major = i % 2 === 0;
      ctx.lineWidth = major ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * r * (major ? 0.78 : 0.85), cy - Math.cos(a) * r * (major ? 0.78 : 0.85));
      ctx.lineTo(cx + Math.sin(a) * r * 0.95, cy - Math.cos(a) * r * 0.95);
      ctx.stroke();
      if (labels && labels[i] !== undefined && labels[i] !== '') {
        ctx.fillText(labels[i], cx + Math.sin(a) * r * 0.6, cy - Math.cos(a) * r * 0.6);
      }
    }
    ctx.textBaseline = 'alphabetic';
  }

  function drawAirspeed(ctx, cx, cy, r, kt) {
    gaugeFace(ctx, cx, cy, r, 'KNOTS');
    /* Green arc = happy, amber = careful, red line = never. */
    arcBand(ctx, cx, cy, r, 57, 165, '#57b06a');
    arcBand(ctx, cx, cy, r, 165, 196, '#e0a83c');
    ticks(ctx, cx, cy, r, -2.35, 2.35, 10, ['0', '', '40', '', '80', '', '120', '', '160', '', '200']);
    needle(ctx, cx, cy, r, -2.35 + D.clamp(kt, 0, 200) / 200 * 4.7, '#ffb84d', 3.4);
  }
  function arcBand(ctx, cx, cy, r, kt0, kt1, colour) {
    ctx.strokeStyle = colour; ctx.lineWidth = r * 0.11;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.88, -Math.PI / 2 + (-2.35 + kt0 / 200 * 4.7),
            -Math.PI / 2 + (-2.35 + kt1 / 200 * 4.7));
    ctx.stroke();
  }
  function drawAttitude(ctx, cx, cy, r, pitch, bank) {
    gaugeFace(ctx, cx, cy, r, 'HORIZON');
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.96, 0, 6.2832); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(bank * Math.PI / 180);
    var shift = D.clamp(pitch, -30, 30) * r * 0.028;
    ctx.fillStyle = '#4d84b8'; ctx.fillRect(-r, -r + shift, r * 2, r - shift);
    ctx.fillStyle = '#8a5f36'; ctx.fillRect(-r, shift, r * 2, r);
    ctx.strokeStyle = '#f3e3c2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r, shift); ctx.lineTo(r, shift); ctx.stroke();
    ctx.lineWidth = 1.4;
    [-20, -10, 10, 20].forEach(function (deg) {
      var y = shift - deg * r * 0.028, half = deg % 20 === 0 ? r * 0.34 : r * 0.2;
      ctx.beginPath(); ctx.moveTo(-half, y); ctx.lineTo(half, y); ctx.stroke();
    });
    ctx.restore();
    /* Fixed aircraft symbol: the little wings you fly by. */
    ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx - r * 0.2, cy + r * 0.14);
    ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.2, cy + r * 0.14);
    ctx.stroke();
    ctx.fillStyle = '#ffd977';
    ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, 6.2832); ctx.fill();
  }
  function drawAltimeter(ctx, cx, cy, r, altFt) {
    gaugeFace(ctx, cx, cy, r, 'FEET');
    ticks(ctx, cx, cy, r, 0, 6.2832, 10, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '']);
    var hundreds = (altFt % 1000) / 1000 * 6.2832;
    var thousands = (altFt % 10000) / 10000 * 6.2832;
    needle(ctx, cx, cy, r * 0.62, thousands, '#e8dcc0', 4.4);
    needle(ctx, cx, cy, r, hundreds, '#ffb84d', 3);
  }
  function drawHeading(ctx, cx, cy, r, heading) {
    gaugeFace(ctx, cx, cy, r, 'HEADING');
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(-heading * Math.PI / 180);
    var points = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
    ctx.fillStyle = '#e8dcc0';
    ctx.font = '700 ' + Math.max(10, r * 0.34) + 'px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    points.forEach(function (label, i) {
      var a = i * Math.PI / 6;
      ctx.fillStyle = label === 'N' ? '#ff7a5c' : '#e8dcc0';
      ctx.fillText(label, Math.sin(a) * r * 0.66, -Math.cos(a) * r * 0.66);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * r * 0.84, -Math.cos(a) * r * 0.84);
      ctx.lineTo(Math.sin(a) * r * 0.96, -Math.cos(a) * r * 0.96);
      ctx.stroke();
    });
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    /* Lubber line and a miniature aircraft, nose up. */
    ctx.fillStyle = '#ffd977';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - r * 0.98); ctx.lineTo(cx + 6, cy - r * 0.98); ctx.lineTo(cx, cy - r * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.34); ctx.lineTo(cx, cy + r * 0.3);
    ctx.moveTo(cx - r * 0.4, cy + r * 0.02); ctx.lineTo(cx + r * 0.4, cy + r * 0.02);
    ctx.moveTo(cx - r * 0.2, cy + r * 0.3); ctx.lineTo(cx + r * 0.2, cy + r * 0.3);
    ctx.stroke();
  }
  function drawVerticalSpeed(ctx, cx, cy, r, fpm) {
    gaugeFace(ctx, cx, cy, r, 'CLIMB');
    ticks(ctx, cx, cy, r, -2.2, 2.2, 8, ['-2', '', '-1', '', '0', '', '1', '', '2']);
    needle(ctx, cx, cy, r, D.clamp(fpm, -2000, 2000) / 2000 * 2.2, '#8fd0ff', 3);
  }
  function drawFuel(ctx, cx, cy, r, fuel, damage) {
    gaugeFace(ctx, cx, cy, r, 'FUEL');
    ticks(ctx, cx, cy, r, -2.1, 2.1, 4, ['E', '', '1/2', '', 'F']);
    needle(ctx, cx, cy, r, -2.1 + D.clamp(fuel, 0, 100) / 100 * 4.2,
           fuel < 18 ? '#ff5a4d' : '#ffb84d', 3);
    if (damage > 4) {
      ctx.fillStyle = damage > 60 ? '#ff5a4d' : '#e0a83c';
      ctx.font = '700 ' + Math.max(9, r * 0.26) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('DMG ' + Math.round(damage) + '%', cx, cy - r * 0.42);
    }
  }

  /* The full panel: dark leather, brass screws, six lit gauges,
     throttle quadrant on the right, warning lamps on the left. */
  function drawPanel(ctx, w, h, p, state) {
    var panelH = 168, y0 = h - panelH;
    var grad = ctx.createLinearGradient(0, y0, 0, h);
    grad.addColorStop(0, '#3a332b'); grad.addColorStop(0.12, '#2b2620'); grad.addColorStop(1, '#1b1712');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, w, panelH);
    ctx.fillStyle = '#57493a'; ctx.fillRect(0, y0, w, 5);
    ctx.fillStyle = 'rgba(255,205,130,0.13)'; ctx.fillRect(0, y0 + 5, w, 26);
    [[18, y0 + 18], [w - 18, y0 + 18], [18, h - 18], [w - 18, h - 18]].forEach(function (screw) {
      ctx.fillStyle = '#a8895a';
      ctx.beginPath(); ctx.arc(screw[0], screw[1], 5, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#5d4a2c'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(screw[0] - 3.4, screw[1] + 2); ctx.lineTo(screw[0] + 3.4, screw[1] - 2); ctx.stroke();
    });

    var cy = y0 + panelH / 2 + 6, r = 56;
    var altFt = Math.max(0, (p.alt - 118) * 3.28084);
    drawAirspeed(ctx, w * 0.5 - 330, cy, r, p.speedKt);
    drawAttitude(ctx, w * 0.5 - 198, cy, r, p.pitch, p.bank);
    drawAltimeter(ctx, w * 0.5 - 66, cy, r, altFt);
    drawHeading(ctx, w * 0.5 + 66, cy, r, p.heading);
    drawVerticalSpeed(ctx, w * 0.5 + 198, cy, r, p.verticalFpm);
    drawFuel(ctx, w * 0.5 + 330, cy, r, p.fuel, p.damage);

    /* Big numerals: ALT / SPD / HDG, readable at thumbnail size. */
    ctx.textAlign = 'center';
    var numerals = [
      ['ALT ' + Math.round(altFt).toLocaleString('en-US') + ' FT', w * 0.5 - 198],
      ['SPD ' + Math.round(p.speedKt) + ' KT', w * 0.5],
      ['HDG ' + String(Math.round(p.heading) % 360).padStart(3, '0') + '° ' + D.compassPoint(p.heading), w * 0.5 + 198]
    ];
    numerals.forEach(function (n) {
      ctx.font = '700 25px Georgia, serif';
      ctx.fillStyle = 'rgba(10,10,14,0.72)';
      roundRect(ctx, n[1] - 104, y0 - 46, 208, 38, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(255,205,130,0.55)'; ctx.lineWidth = 1.4;
      roundRect(ctx, n[1] - 104, y0 - 46, 208, 38, 9); ctx.stroke();
      ctx.fillStyle = '#ffe9bd';
      ctx.fillText(n[0], n[1], y0 - 19);
    });

    /* Warning lamps, left cluster. */
    var lamps = [
      ['STALL', p.stalled, '#ff5a4d'],
      ['FUEL', p.fuel < 18, '#ffb84d'],
      ['GEAR', p.gearDown, '#7dd87d'],
      ['CARGO', !!p.cargoLoaded, '#8fd0ff']
    ];
    lamps.forEach(function (lamp, i) {
      var lx = 54, ly = y0 + 40 + i * 32;
      ctx.fillStyle = lamp[1] ? lamp[2] : '#3a362f';
      ctx.beginPath(); ctx.arc(lx, ly, 8, 0, 6.2832); ctx.fill();
      if (lamp[1]) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.arc(lx - 2.4, ly - 2.4, 2.6, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = lamp[1] ? '#ffe9bd' : '#8a7f6c';
      ctx.font = '700 15px Georgia, serif'; ctx.textAlign = 'left';
      ctx.fillText(lamp[0], lx + 16, ly + 5);
    });

    /* Throttle quadrant, right: lever in a slot, mixture beside it. */
    var qx = w - 118, qy = y0 + 30, qh = 108;
    ctx.fillStyle = '#241f19';
    roundRect(ctx, qx - 34, qy - 12, 84, qh + 34, 10); ctx.fill();
    ctx.strokeStyle = '#57493a'; ctx.lineWidth = 1.6;
    roundRect(ctx, qx - 34, qy - 12, 84, qh + 34, 10); ctx.stroke();
    ctx.fillStyle = '#100d0a';
    roundRect(ctx, qx - 5, qy, 10, qh, 5); ctx.fill();
    var leverY = qy + qh * (1 - p.throttle);
    ctx.strokeStyle = '#c9b183'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(qx, qy + qh); ctx.lineTo(qx, leverY); ctx.stroke();
    ctx.fillStyle = '#c94a33';
    ctx.beginPath(); ctx.arc(qx, leverY, 13, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(qx - 4, leverY - 4, 4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#d8c9a3'; ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('THR ' + Math.round(p.throttle * 100) + '%', qx, qy + qh + 20);
    ctx.fillText(state.windLabel || '', qx, qy - 20);
  }

  /* Mission ribbon: goal, progress pips, score and clock. */
  function drawRibbon(ctx, w, state) {
    ctx.fillStyle = 'rgba(16,18,28,0.78)';
    roundRect(ctx, w / 2 - 380, 14, 760, 54, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,130,0.6)'; ctx.lineWidth = 1.6;
    roundRect(ctx, w / 2 - 380, 14, 760, 54, 12); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9bd';
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText(state.missionTitle, w / 2, 40);
    ctx.font = '600 16px Georgia, serif';
    ctx.fillStyle = '#cfe3f5';
    ctx.fillText(state.missionDetail, w / 2, 61);
    ctx.textAlign = 'left';
    ctx.font = '700 20px Georgia, serif'; ctx.fillStyle = '#ffe9bd';
    ctx.fillText('SCORE ' + state.score, 22, 40);
    ctx.font = '600 15px Georgia, serif'; ctx.fillStyle = '#cfe3f5';
    ctx.fillText(state.clockLabel, 22, 62);
    ctx.textAlign = 'right';
    ctx.font = '700 20px Georgia, serif'; ctx.fillStyle = '#ffe9bd';
    ctx.fillText(state.bestLabel, w - 22, 40);
  }

  /* Off-screen target arrow at the screen edge, with range. */
  function drawTargetArrow(ctx, w, h, bearing, heading, rangeM, label) {
    var rel = ((bearing - heading + 540) % 360) - 180;
    var cx = w / 2 + D.clamp(rel, -70, 70) * (w / 150);
    var cy = 118;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rel * Math.PI / 180);
    ctx.fillStyle = '#ffd977';
    ctx.beginPath();
    ctx.moveTo(0, -17); ctx.lineTo(11, 10); ctx.lineTo(0, 4); ctx.lineTo(-11, 10);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9bd'; ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(label + ' ' + (rangeM > 950 ? (rangeM / 1000).toFixed(1) + ' km' : Math.round(rangeM) + ' m'), cx, cy + 34);
  }

  D.drawPanel = drawPanel; D.drawRibbon = drawRibbon;
  D.drawTargetArrow = drawTargetArrow; D.roundRect = roundRect;
})(window.Dawnwing);
