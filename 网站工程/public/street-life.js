(() => {
  'use strict';

  const doc = window.document;
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const now = () => typeof performance === 'undefined' ? Date.now() : performance.now();
  const mayMove = () => !doc?.hidden && !motion?.matches;
  let running = mayMove(), anchor = now(), elapsed = 0;
  function seconds() {
    return (elapsed + (running ? Math.max(0, now() - anchor) : 0)) / 1000;
  }
  function syncClock() {
    const stamp = now();
    if (running) elapsed += Math.max(0, stamp - anchor);
    anchor = stamp;
    running = mayMove();
  }
  doc?.addEventListener('visibilitychange', syncClock);
  if (motion?.addEventListener) motion.addEventListener('change', syncClock);
  else motion?.addListener?.(syncClock);

  // Keep the paved bends rounded. Dwell points sit on the pavement outside a
  // destination, so the walker can ease to a stop exactly in front of it.
  function patrol(stops, speed) {
    const path = [];
    for (const [i, stop] of stops.entries()) {
      const [x,z,wait=0] = stop;
      if (wait) { path.push({x,z,wait}); continue; }
      const [ax,az] = stops[(i + stops.length - 1) % stops.length];
      const [bx,bz] = stops[(i + 1) % stops.length];
      const before = Math.hypot(ax-x, az-z), after = Math.hypot(bx-x, bz-z);
      const cut = Math.min(.68, before*.35, after*.35);
      const entryX = (ax-x)*cut/before, entryZ = (az-z)*cut/before;
      const exitX = (bx-x)*cut/after, exitZ = (bz-z)*cut/after;
      for (let j = 0; j <= 5; j++) {
        const t = j/5, u = 1-t;
        path.push({x:x + u*u*entryX + t*t*exitX, z:z + u*u*entryZ + t*t*exitZ});
      }
    }
    let length = 0, duration = 0;
    const legs = path.map(({x,z,wait=0}, index) => {
      const next = path[(index+1) % path.length];
      const dx = next.x-x, dz = next.z-z, span = Math.hypot(dx,dz);
      const acceleration = Math.min(.55, span/speed*.45);
      const launch = wait ? acceleration : 0, brake = next.wait ? acceleration : 0;
      const travel = span/speed + (launch+brake)/2;
      const leg = {x,z,dx,dz,span,wait,launch,brake,travel,heading:Math.atan2(dx,dz),
        startTime:duration, startDistance:length};
      duration += wait+travel;
      length += span;
      return leg;
    });
    return {legs,length,duration,speed,stoppedAt:null,heldSeconds:0};
  }

  const vendor = window.StreetBag.items.find(item => item.id === 'mio');
  const vendorPose = {x:vendor.x, z:vendor.z, approach:vendor.approach, heading:0, walking:false, stride:0};
  const streets = {
    // A delivery round past the post office, up the central crossing to the
    // gallery, then around the outside of the east block back to the mailboxes.
    lin:patrol([
      [10.32,6.58,1.1], [8.34,6.35], [5.79,6.25], [3.36,6.20],
      [2.44,5.78], [2.39,3.25], [2.43,2.48], [2.72,1.31],
      [2.72,-1.27], [2.84,-2.39], [3.11,-2.68,2.6], [4.02,-2.70],
      [6.36,-2.73], [8.93,-2.77,3.4], [10.90,-2.75], [11.68,-2.40],
      [11.68,-1.55], [11.68,1.08], [12.06,1.46], [13.60,1.60],
      [13.77,2.39], [13.69,4.76], [13.35,5.76], [12.74,6.58],
      [12.37,6.77], [11.32,6.78]
    ], .93)
  };

  function pointAt(leg, along) {
    const u = Math.max(0,Math.min(1,along/leg.span));
    return {x:leg.x+leg.dx*u, z:leg.z+leg.dz*u};
  }
  function turn(from, to, progress) {
    const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return from + delta * progress;
  }
  function pose(id) {
    if (id === vendor.id) return vendorPose;
    const route = streets[id];
    if (!route) return null;
    const local = (route.stoppedAt ?? seconds()) - route.heldSeconds;
    const phase = local % route.duration;
    const {legs,speed} = route;
    const index = legs.findIndex(leg => phase < leg.startTime + leg.wait + leg.travel);
    const leg = legs[index < 0 ? 0 : index];
    const t = Math.max(0,phase - leg.startTime - leg.wait);
    const remaining = Math.max(0,leg.travel - t);
    let along = speed*(t - leg.launch/2);
    let gait = 1;
    if (t < leg.launch) {
      gait = t/leg.launch;
      along = .5*speed*t*gait;
    } else if (remaining < leg.brake) {
      gait = remaining/leg.brake;
      along = leg.span - .5*speed*remaining*gait;
    }
    const {x,z} = pointAt(leg,along);
    const distance = leg.startDistance+along;
    // Stand one step farther along the same cleared route. This stays reachable
    // even when the walker is rounding furniture or crossing a narrow pavement.
    const ahead = (distance+1.02) % route.length;
    const next = legs.find(part => ahead < part.startDistance+part.span) || legs[0];
    const approach = pointAt(next, ahead-next.startDistance);
    const walking = running && route.stoppedAt === null && phase >= leg.startTime + leg.wait;
    let heading = leg.heading;
    if (leg.wait && t === 0) {
      const previous = legs[(Math.max(0,index)+legs.length-1)%legs.length];
      heading = turn(local<leg.wait ? 0 : previous.heading, heading, Math.min(1,(phase-leg.startTime)/.75));
    }
    if (route.stoppedAt !== null) heading = Math.atan2(approach.x-x,approach.z-z);
    return {x,z,approach,heading,walking,stride:walking ? Math.sin(distance*9.7)*gait : 0};
  }
  function hold(id) {
    const route = streets[id];
    if (!route) return pose(id);
    if (route.stoppedAt === null) route.stoppedAt = seconds();
    return pose(id);
  }
  function release(id) {
    const route = streets[id];
    if (!route || route.stoppedAt === null) return;
    route.heldSeconds += seconds() - route.stoppedAt;
    route.stoppedAt = null;
  }

  window.KadaiStreetLife = {pose, hold, release, get moving() { return running; }};
})();
