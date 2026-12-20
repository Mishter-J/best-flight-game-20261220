'use strict';
/* Dawnwing Courier — flight model: throttle, energy, stall, fuel, damage.
   Units: metres, seconds, knots for the gauges, degrees for heading. */
window.Dawnwing = window.Dawnwing || {};
(function (D) {
  var KNOT = 0.514444;
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function wrapDeg(d) { d = d % 360; return d < 0 ? d + 360 : d; }

  function newAircraft() {
    return {
      x: 0, z: -2600, alt: 420,          /* south of the vale, inbound */
      heading: 0,                          /* degrees, 0 = north */
      pitch: 0, bank: 0,                   /* degrees */
      speedKt: 118, throttle: 0.62,
      fuel: 100, damage: 0, gearDown: true,
      verticalFpm: 0, stalled: false, onGround: false,
      propAngle: 0, gustPhase: 0
    };
  }

  /* One physics step. input: {pitch, roll, throttleDelta, brake}
     env: {groundAlt, windKt, windFromDeg, time} */
  function stepAircraft(p, input, env, dt) {
    dt = Math.min(dt, 0.05);
    p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
    var authority = clamp(p.speedKt / 95, 0.35, 1.25);
    p.bank += input.roll * 95 * authority * dt;
    if (input.roll === 0) p.bank -= p.bank * Math.min(1, dt * 1.1);
    p.bank = clamp(p.bank, -68, 68);
    p.pitch += input.pitch * 42 * authority * dt;
    if (input.pitch === 0) p.pitch -= p.pitch * Math.min(1, dt * 0.55);
    p.pitch = clamp(p.pitch, -34, 30);

    /* Coordinated turn: bank buys heading, speed makes it lazy. */
    var turnRate = 1091 * Math.tan(p.bank * Math.PI / 180) / Math.max(45, p.speedKt);
    p.heading = wrapDeg(p.heading + turnRate * dt);

    /* Energy: engine pushes, drag and climbing tax, diving pays back. */
    var thrust = p.throttle * 34 - (p.fuel <= 0 ? 34 : 0);
    var drag = 0.00155 * p.speedKt * p.speedKt + Math.abs(p.bank) * 0.04
             + (p.gearDown ? 2.4 : 0);
    var gravityTax = Math.sin(p.pitch * Math.PI / 180) * 38;
    p.speedKt = clamp(p.speedKt + (thrust - drag - gravityTax) * dt, 0, 212);
    if (input.brake && p.onGround) p.speedKt = Math.max(0, p.speedKt - 55 * dt);

    p.stalled = p.speedKt < 57 && !p.onGround;
    var liftPitch = p.stalled ? -9 : p.pitch;
    var climbMs = Math.sin(liftPitch * Math.PI / 180) * p.speedKt * KNOT
                - (p.stalled ? 7.5 : 0)
                - Math.max(0, Math.abs(p.bank) - 38) * 0.06;
    p.verticalFpm = climbMs * 196.85;
    p.alt += climbMs * dt;

    var rad = p.heading * Math.PI / 180;
    var groundSpeed = p.speedKt * KNOT * Math.cos(p.pitch * Math.PI / 180);
    var windRad = (env.windFromDeg + 180) * Math.PI / 180;
    p.x += (Math.sin(rad) * groundSpeed + Math.sin(windRad) * env.windKt * KNOT) * dt;
    p.z += (Math.cos(rad) * groundSpeed + Math.cos(windRad) * env.windKt * KNOT) * dt;

    /* Gusts nudge the wings near ridges; the pilot feels weather. */
    p.gustPhase += dt;
    if (env.turbulence > 0 && !p.onGround) {
      p.bank += Math.sin(p.gustPhase * 3.1) * env.turbulence * dt * 14;
      p.alt += Math.sin(p.gustPhase * 4.3 + 1.7) * env.turbulence * dt * 2.4;
    }

    p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.85));
    p.propAngle += dt * (4 + p.throttle * 46);

    var floor = env.groundAlt + 2.2;
    if (p.alt <= floor) {
      var sink = -p.verticalFpm;
      p.alt = floor;
      if (!p.onGround && sink > 620) p.damage = Math.min(100, p.damage + (sink - 620) / 14);
      if (!p.onGround && Math.abs(p.bank) > 24) p.damage = Math.min(100, p.damage + 26);
      p.onGround = true;
      p.pitch = Math.max(0, p.pitch - dt * 30);
      p.bank -= p.bank * Math.min(1, dt * 4);
      if (p.speedKt > 96) p.damage = Math.min(100, p.damage + dt * 9);
    } else if (p.alt > floor + 6) {
      p.onGround = false;
    }
    return p;
  }

  function compassPoint(heading) {
    var names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return names[Math.round(wrapDeg(heading) / 45) % 8];
  }
  function bearingTo(p, tx, tz) {
    return wrapDeg(Math.atan2(tx - p.x, tz - p.z) * 180 / Math.PI);
  }
  function distanceTo(p, tx, tz) {
    var dx = tx - p.x, dz = tz - p.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  D.clamp = clamp; D.wrapDeg = wrapDeg; D.KNOT = KNOT;
  D.newAircraft = newAircraft; D.stepAircraft = stepAircraft;
  D.compassPoint = compassPoint; D.bearingTo = bearingTo; D.distanceTo = distanceTo;
})(window.Dawnwing);
