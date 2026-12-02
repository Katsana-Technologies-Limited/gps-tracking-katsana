// Smooth, road-aware marker motion for ONE vehicle. Map-library independent:
// it calls onFrame({ lat, lng, heading, onRoad }) and the caller moves the
// marker. onRoad is false while the true route is unknown (no road match, lost
// signal): move the marker, but do not draw a trail there.
//
// Fixes are played back slightly behind real time at constant speed between
// GPS timestamps. The marker is never eased to a stop between fixes, never
// restarted by a repeated poll, and never extrapolated past the last fix.

const DEFAULTS = {
  minDelayMs: 3000, // playback delay adapts between these two
  maxDelayMs: 12000, // tracker sends every 10 s on straight roads
  maxSpeedKmh: 180, // implied speed above this = bad fix
  confirmJumpFixes: 3, // ...unless this many consecutive fixes agree
  maxGapMs: 30000, // longer silence is not replayed in slow motion
  teleportMeters: 1000, // after such a gap, jump instead of gliding
  parkedRadiusM: 15,
  parkedSpeedKmh: 2,
  matchTimeoutMs: 1500,
  snapMaxOffsetM: 30, // reject a snapped path further than this from GPS
  snapMinRatio: 0.75, // snapped length / straight length
  snapMaxRatio: 1.6,
  snapSlackM: 12, // short hops: small absolute difference is fine
  matchMinM: 2, // match even short hops, so the marker stays on the road
  unmatchedTrailM: 12, // longer unmatched stretches are not drawn
};

const rad = (d) => (d * Math.PI) / 180;

export const distanceM = (a, b) => {
  const s =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) *
      Math.cos(rad(b.lat)) *
      Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(s)));
};

const bearing = (a, b) => {
  const dl = rad(b.lng - a.lng);
  const y = Math.sin(dl) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
};

const isPoint = (p) =>
  Number.isFinite(p?.lat) &&
  Number.isFinite(p?.lng) &&
  Math.abs(p.lat) <= 90 &&
  Math.abs(p.lng) <= 180 &&
  !(Math.abs(p.lat) < 0.01 && Math.abs(p.lng) < 0.01);

const pathLength = (path) =>
  path.slice(1).reduce((sum, p, i) => sum + distanceM(path[i], p), 0);

// Trust a map-matched path only if it agrees with the GPS fixes.
export const acceptSnappedPath = (path, from, to, options = {}) => {
  const o = { ...DEFAULTS, ...options };
  if (!Array.isArray(path) || path.length < 2 || !path.every(isPoint))
    return false;
  if (distanceM(path[0], from) > o.snapMaxOffsetM) return false;
  if (distanceM(path[path.length - 1], to) > o.snapMaxOffsetM) return false;
  const straight = distanceM(from, to);
  const ratio = pathLength(path) / Math.max(straight, 1);
  const extra = Math.abs(pathLength(path) - straight);
  return (ratio >= o.snapMinRatio && ratio <= o.snapMaxRatio) || extra <= o.snapSlackM;
};

// Enter the path at its closest point ahead, never by driving back to its start.
const joinPath = (pos, path) => {
  const k = Math.cos(rad(pos.lat));
  let best = { d: Infinity };
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = (b.lng - a.lng) * k;
    const dy = b.lat - a.lat;
    const l = dx * dx + dy * dy;
    const t = l
      ? Math.max(
          0,
          Math.min(
            1,
            ((pos.lng - a.lng) * k * dx + (pos.lat - a.lat) * dy) / l,
          ),
        )
      : 0;
    const p = {
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
    };
    const d = distanceM(pos, p);
    if (d < best.d) best = { d, p, rest: path.slice(i) };
  }
  return best.p ? [pos, best.p, ...best.rest] : [pos, ...path.slice(1)];
};

export class VehicleMotion {
  // matchPath(from, to) => Promise<[{lat,lng}]>, optional.
  constructor({ onFrame, matchPath, ...options }) {
    this.o = { ...DEFAULTS, ...options };
    this.onFrame = onFrame;
    this.matchPath = matchPath;
    this.segments = [];
    this.last = null; // last accepted GPS fix
    this.pos = null; // rendered position
    this.heading = 0;
    this.onRoad = true;
    this.play = null; // playback clock, in GPS time
    this.offset = Infinity; // smallest (arrival - gpsTime) seen
    this.delay = this.o.minDelayMs;
    this.suspects = [];
    this.queue = Promise.resolve();
    this.raf = null;
    this.prevNow = null;
    this.dead = false;
  }

  // fix: { lat, lng, speed, course, time } (time = GPS time, ms).
  // Safe to call repeatedly with the same fix.
  push(fix, now = Date.now()) {
    if (this.dead || !isPoint(fix) || !Number.isFinite(fix.time)) return false;
    if (!this.last) {
      this.last = fix;
      this.pos = { lat: fix.lat, lng: fix.lng };
      this.heading = fix.course || 0;
      this.play = fix.time;
      this.offset = now - fix.time;
      this.emit();
      return true;
    }
    if (fix.time <= this.last.time) return false;
    if (!this.isPlausible(fix)) return false;

    const from = this.last;
    const meters = distanceM(from, fix);
    const parked =
      (fix.speed ?? 0) <= this.o.parkedSpeedKmh &&
      meters < this.o.parkedRadiusM;
    // Parked drift: advance time but keep the anchor position.
    const to = parked ? { ...fix, lat: from.lat, lng: from.lng } : fix;
    this.last = to;

    const gap = to.time - from.time;
    this.offset = Math.min(this.offset, now - fix.time);
    if (gap <= this.o.maxGapMs) {
      const late = now - fix.time - this.offset;
      const needed = Math.min(
        this.o.maxDelayMs,
        Math.max(this.o.minDelayMs, gap + late + 500),
      );
      // Grow quickly when the stream is slow, shrink slowly.
      this.delay =
        needed > this.delay ? needed : this.delay * 0.95 + needed * 0.05;
    }

    this.addSegment(from, to, parked);
    this.start();
    return true;
  }

  isPlausible(fix) {
    const kmh = (a) =>
      (distanceM(a, fix) / Math.max(fix.time - a.time, 1000)) * 3600;
    if (kmh(this.last) <= this.o.maxSpeedKmh) {
      this.suspects = [];
      return true;
    }
    const prev = this.suspects[this.suspects.length - 1];
    if (prev && fix.time <= prev.time) return false; // repeated poll
    if (prev && kmh(prev) > this.o.maxSpeedKmh) this.suspects = [];
    this.suspects.push(fix);
    if (this.suspects.length < this.o.confirmJumpFixes) return false;
    this.suspects = []; // consistent new location: accept it
    return true;
  }

  addSegment(from, to, parked) {
    const meters = distanceM(from, to);
    const gap = to.time - from.time;
    const implied = (meters / Math.max(gap, 1000)) * 3600;
    const seg = {
      start: from.time,
      end: to.time,
      path: [
        { lat: from.lat, lng: from.lng },
        { lat: to.lat, lng: to.lng },
      ],
      jump: false,
      ready: true,
      onRoad: true,
    };
    if (implied > this.o.maxSpeedKmh) {
      seg.jump = true;
      seg.onRoad = false;
    } else if (gap > this.o.maxGapMs) {
      seg.jump = meters > this.o.teleportMeters;
      seg.onRoad = !seg.jump;
      const speed = Math.max(to.speed || 0, 15) / 3.6;
      seg.start = to.time - Math.min(10000, (meters / speed) * 1000);
    }
    this.segments.push(seg);
    if (this.segments.length > 120) this.segments.shift();

    if (!this.matchPath || seg.jump) return;
    if (parked || meters < this.o.matchMinM) {
      // Stopped or creeping: stay on the last road point, not the raw fix.
      seg.ready = false;
      this.queue = this.queue.then(() => {
        if (this.snapped) {
          seg.path = [{ ...this.snapped }, { ...this.snapped }];
          seg.onRoad = true;
        }
        seg.ready = true;
      });
      return;
    }
    // Matching is strictly ordered and time-limited: a slow or stale reply
    // can never overwrite a newer one. Each request starts from the previous
    // snapped point, so consecutive paths join on the road instead of
    // zigzagging between the raw fix and the road.
    seg.ready = false;
    this.queue = this.queue.then(async () => {
      const snapped = this.snapped;
      const segBearing = bearing(from, to);
      const sharpTurn =
        this.snappedHeading != null &&
        Math.abs(((segBearing - this.snappedHeading + 540) % 360) - 180) > 85;
      const origin =
        !sharpTurn && snapped && distanceM(snapped, from) <= this.o.snapMaxOffsetM
          ? { ...from, lat: snapped.lat, lng: snapped.lng }
          : from;
      const timeout = new Promise((r) =>
        setTimeout(() => r(null), this.o.matchTimeoutMs),
      );
      const path = await Promise.race([
        Promise.resolve()
          .then(() => this.matchPath(origin, to))
          .catch(() => null),
        timeout,
      ]);
      if (acceptSnappedPath(path, origin, to, this.o)) {
        seg.path = path;
        this.snapped = path[path.length - 1];
        this.snappedHeading = bearing(path[0], path[path.length - 1]);
      } else {
        this.snapped = null;
        this.snappedHeading = null;
      }
      seg.onRoad = !seg.jump;
      seg.ready = true;
    });
  }

  start() {
    if (this.raf !== null || this.dead) return;
    if (typeof requestAnimationFrame !== "function") return;
    this.prevNow = null;
    const loop = () => {
      this.raf = this.step(Date.now()) ? requestAnimationFrame(loop) : null;
    };
    this.raf = requestAnimationFrame(loop);
  }

  // Advance one frame. Returns false when there is nothing left to play.
  step(now) {
    if (this.dead || this.play === null) return false;
    const dt = this.prevNow === null ? 0 : Math.max(0, now - this.prevNow);
    this.prevNow = now;

    const target = now - this.offset - this.delay;
    const error = target - this.play;
    if (dt > 5000 || error > 60000) {
      this.play = Math.max(this.play, target); // tab was in background
    } else {
      const rate = 1 + Math.max(-0.5, Math.min(1, error / 8000));
      this.play += dt * rate;
    }

    while (this.segments.length) {
      const seg = this.segments[0];
      if (!seg.ready) {
        this.play = Math.min(this.play, Math.max(seg.start, this.lastEnd ?? 0));
        break;
      }
      if (seg.jump) {
        this.finish(seg);
        continue;
      }
      if (seg.joined === undefined) this.join(seg);
      if (this.play < seg.end) break;
      this.finish(seg);
    }

    const seg = this.segments[0];
    if (!seg) {
      // Underrun: hold at the last fix rather than guessing ahead.
      this.play = Math.min(this.play, this.last.time);
      this.emit();
      return target < this.last.time;
    }
    if (seg.ready && this.play >= seg.start) {
      const t = (this.play - seg.start) / Math.max(1, seg.end - seg.start);
      this.moveAlong(seg, Math.max(0, Math.min(1, t)), dt);
    }
    this.emit();
    return true;
  }

  // Begin exactly where the marker is, so a snapped path can't teleport it.
  join(seg) {
    seg.path = joinPath(this.pos, seg.path);
    seg.lengths = [0];
    for (let i = 1; i < seg.path.length; i++)
      seg.lengths.push(
        seg.lengths[i - 1] + distanceM(seg.path[i - 1], seg.path[i]),
      );
    seg.joined = true;
    // Keep trail continuous when connecting onto a snapped road path (no stub gap)
    seg.stub = 0;
    this.onRoad = seg.onRoad;
  }

  moveAlong(seg, t, dt) {
    const total = seg.lengths[seg.lengths.length - 1];
    if (total < 0.5) return;
    const d = total * t;
    if (seg.onRoad) this.onRoad = d >= seg.stub;
    let i = 1;
    while (i < seg.lengths.length - 1 && seg.lengths[i] < d) i++;
    const a = seg.path[i - 1];
    const b = seg.path[i];
    const span = seg.lengths[i] - seg.lengths[i - 1];
    const k = span > 0 ? (d - seg.lengths[i - 1]) / span : 1;
    this.pos = {
      lat: a.lat + (b.lat - a.lat) * k,
      lng: a.lng + (b.lng - a.lng) * k,
    };
    if (span > 0.2) {
      const targetBearing = bearing(a, b);
      const diff = ((targetBearing - this.heading + 540) % 360) - 180;
      // Tight heading tracking so vehicle strictly faces its live direction of travel
      const alpha = dt > 0 ? 1 - Math.exp(-dt / 100) : 1;
      this.heading = (this.heading + diff * alpha + 360) % 360;
    }
  }

  finish(seg) {
    this.pos = { ...seg.path[seg.path.length - 1] };
    this.lastEnd = seg.end;
    if (seg.jump) {
      this.play = Math.max(this.play, seg.end);
      this.onRoad = false;
    }
    this.segments.shift();
  }

  emit() {
    this.onFrame?.({
      ...this.pos,
      heading: this.heading,
      onRoad: this.onRoad,
    });
  }

  destroy() {
    this.dead = true;
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
  }
}
