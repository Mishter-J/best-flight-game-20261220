'use strict';
/* The Dawnwing itself: a cream-and-ember high-wing courier monoplane,
   drawn from the chase camera with a spinning prop disc, lit nav lamps,
   flexing wing in a bank and a cargo crate slung under the belly. */
window.Dawnwing = window.Dawnwing || {};
(function (D) {
  function poly(ctx, pts, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(function (pt, i) { i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]); });
    ctx.closePath(); ctx.fill();
  }

  /* cx, cy: screen centre of the aircraft. size: wingspan in pixels.
     bank/pitch in degrees; the whole airframe rolls around its centre
     exactly as the horizon refuses to. */
  function drawAircraft(ctx, cx, cy, size, p, time) {
    var s = size / 340;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-p.bank * Math.PI / 180 * 0.82);
    ctx.translate(0, -p.pitch * 1.1 * s);
    var bob = Math.sin(time * 2.2) * 1.6 * s;
    ctx.translate(0, bob);

    /* Soft shadow of the airframe on the light: a dark echo below. */
    ctx.fillStyle = 'rgba(20,26,40,0.20)';
    ctx.beginPath();
    ctx.ellipse(0, 74 * s, 150 * s, 15 * s, 0, 0, 6.2832);
    ctx.fill();

    /* Tailplane and fin, ember red with a cream flash. */
    poly(ctx, [[-58, 26], [58, 26], [44, 40], [-44, 40]].map(scalePt(s)), '#b8432f');
    poly(ctx, [[-7, 30], [0, -34], [10, 30]].map(scalePt(s)), '#c94a33');
    poly(ctx, [[-2, -8], [0, -34], [6, -6]].map(scalePt(s)), '#f3e3c2');

    /* Main wing: one long high wing, slight dihedral, ember tips. */
    var flex = Math.abs(p.bank) * 0.16;
    poly(ctx, [[-172, -6 - flex], [-30, -20], [30, -20], [172, -6 - flex],
               [166, 8 - flex], [30, -4], [-30, -4], [-166, 8 - flex]].map(scalePt(s)), '#f0dfba');
    poly(ctx, [[-172, -6 - flex], [-128, -11 - flex * 0.7], [-126, 2 - flex * 0.7],
               [-166, 8 - flex]].map(scalePt(s)), '#c94a33');
    poly(ctx, [[172, -6 - flex], [128, -11 - flex * 0.7], [126, 2 - flex * 0.7],
               [166, 8 - flex]].map(scalePt(s)), '#c94a33');
    /* Wing ribs: faint lines that say "built, not drawn". */
    ctx.strokeStyle = 'rgba(120,90,50,0.35)';
    ctx.lineWidth = Math.max(1, 1.4 * s);
    for (var rib = -150; rib <= 150; rib += 25) {
      if (Math.abs(rib) < 34) continue;
      ctx.beginPath();
      ctx.moveTo(rib * s, (-13 - flex * Math.abs(rib) / 172) * s);
      ctx.lineTo(rib * s, (1 - flex * Math.abs(rib) / 172) * s);
      ctx.stroke();
    }
    /* Struts down to the fuselage. */
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = Math.max(1.4, 3 * s);
    ctx.beginPath();
    ctx.moveTo(-88 * s, 0); ctx.lineTo(-18 * s, 30 * s);
    ctx.moveTo(88 * s, 0); ctx.lineTo(18 * s, 30 * s);
    ctx.moveTo(-58 * s, -2 * s); ctx.lineTo(-18 * s, 30 * s);
    ctx.moveTo(58 * s, -2 * s); ctx.lineTo(18 * s, 30 * s);
    ctx.stroke();

    /* Fuselage: tapered body seen from behind-above, ember cheatline. */
    poly(ctx, [[-24, -16], [24, -16], [19, 34], [7, 52], [-7, 52], [-19, 34]].map(scalePt(s)), '#f6ead0');
    poly(ctx, [[-24, 8], [24, 8], [21, 24], [-21, 24]].map(scalePt(s)), '#c94a33');
    poly(ctx, [[-24, -16], [0, -26], [24, -16], [20, 6], [-20, 6]].map(scalePt(s)), '#e8d5ae');

    /* Canopy glass with a sky reflection and the pilot's silhouette. */
    ctx.fillStyle = '#274b63';
    ctx.beginPath(); ctx.ellipse(0, -8 * s, 17 * s, 15 * s, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(190,225,245,0.75)';
    ctx.beginPath(); ctx.ellipse(-6 * s, -14 * s, 8 * s, 5.5 * s, -0.5, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#1c2733';
    ctx.beginPath(); ctx.arc(2 * s, -4 * s, 6.5 * s, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(2 * s, -3 * s, 4.6 * s, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#5d3a26';
    ctx.beginPath(); ctx.arc(2 * s, -6.4 * s, 4.8 * s, Math.PI, 6.2832); ctx.fill();

    /* Engine cowling ring and the blurred prop disc in front. */
    ctx.fillStyle = '#a83a29';
    ctx.beginPath(); ctx.ellipse(0, -22 * s, 15 * s, 9 * s, 0, 0, 6.2832); ctx.fill();
    ctx.save();
    ctx.translate(0, -26 * s);
    ctx.fillStyle = 'rgba(60,50,44,0.16)';
    ctx.beginPath(); ctx.ellipse(0, 0, 58 * s, 31 * s, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(60,50,44,0.35)'; ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath(); ctx.ellipse(0, 0, 58 * s, 31 * s, 0, 0, 6.2832); ctx.stroke();
    ctx.rotate(Math.sin(p.propAngle) * 0.5);
    ctx.fillStyle = 'rgba(48,38,32,0.78)';
    ctx.beginPath(); ctx.ellipse(0, 0, 56 * s, 5 * s, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#f3e3c2';
    ctx.beginPath(); ctx.ellipse(-52 * s, 0, 6 * s, 4.6 * s, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(52 * s, 0, 6 * s, 4.6 * s, 0, 0, 6.2832); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#3a2e26';
    ctx.beginPath(); ctx.arc(0, -26 * s, 5 * s, 0, 6.2832); ctx.fill();

    /* Fixed gear with spats, and the cargo crate when loaded. */
    ctx.strokeStyle = '#6d5638'; ctx.lineWidth = Math.max(1.6, 3.4 * s);
    ctx.beginPath();
    ctx.moveTo(-14 * s, 38 * s); ctx.lineTo(-30 * s, 66 * s);
    ctx.moveTo(14 * s, 38 * s); ctx.lineTo(30 * s, 66 * s);
    ctx.stroke();
    [-30, 30].forEach(function (wx) {
      ctx.fillStyle = '#c94a33';
      ctx.beginPath(); ctx.ellipse(wx * s, 62 * s, 8 * s, 13 * s, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#2c2c30';
      ctx.beginPath(); ctx.ellipse(wx * s, 70 * s, 6.4 * s, 8 * s, 0, 0, 6.2832); ctx.fill();
    });
    if (p.cargoLoaded) {
      poly(ctx, [[-13, 46], [13, 46], [11, 66], [-11, 66]].map(scalePt(s)), '#9a6b3f');
      ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = Math.max(1, 2 * s);
      ctx.strokeRect(-13 * s, 46 * s, 26 * s, 20 * s);
      ctx.beginPath();
      ctx.moveTo(-13 * s, 46 * s); ctx.lineTo(13 * s, 66 * s);
      ctx.moveTo(13 * s, 46 * s); ctx.lineTo(-13 * s, 66 * s);
      ctx.stroke();
    }

    /* Navigation lamps: red left, green right, white tail, strobe blink. */
    lamp(ctx, -170 * s, (0 - flex) * s, '#ff4a3d', 5.5 * s);
    lamp(ctx, 170 * s, (0 - flex) * s, '#3dff7a', 5.5 * s);
    if (Math.sin(time * 5.2) > 0.72) lamp(ctx, 0, 52 * s, '#ffffff', 7 * s);
    /* Exhaust shimmer at full throttle. */
    if (p.throttle > 0.8) {
      ctx.fillStyle = 'rgba(255,190,120,0.35)';
      ctx.beginPath(); ctx.ellipse(14 * s, 30 * s, 10 * s, 4 * s, 0.4, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }
  function scalePt(s) { return function (pt) { return [pt[0] * s, pt[1] * s]; }; }
  function lamp(ctx, x, y, colour, r) {
    var glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
    glow.addColorStop(0, colour);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, Math.max(1.4, r * 0.42), 0, 6.2832); ctx.fill();
  }

  /* A falling crate with a little cream parachute, for the cargo drop. */
  function drawFallingCrate(ctx, x, y, s, sway) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(sway);
    ctx.fillStyle = '#f3e3c2';
    ctx.beginPath(); ctx.arc(0, 0, 26 * s, Math.PI, 6.2832); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c94a33';
    ctx.beginPath(); ctx.arc(0, 0, 26 * s, Math.PI * 1.28, Math.PI * 1.72); ctx.lineTo(0, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(60,45,30,0.8)'; ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.beginPath();
    ctx.moveTo(-24 * s, 0); ctx.lineTo(-8 * s, 30 * s);
    ctx.moveTo(24 * s, 0); ctx.lineTo(8 * s, 30 * s);
    ctx.moveTo(0, -24 * s); ctx.lineTo(0, 30 * s);
    ctx.stroke();
    poly(ctx, [[-11, 30], [11, 30], [9, 48], [-9, 48]].map(scalePt(s)), '#9a6b3f');
    ctx.restore();
  }

  D.drawAircraft = drawAircraft;
  D.drawFallingCrate = drawFallingCrate;
})(window.Dawnwing);
