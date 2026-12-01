// Travelled line of one vehicle on a Google map. Can be broken, so stretches
// with an unknown route are left empty instead of drawn across buildings.
// Keeps the leading tip glued to the exact vehicle center on every animation frame.
const MAX_POINTS = 5000;
const MIN_STEP_M = 2;

const metersBetween = (a, b) => {
  const k = Math.PI / 180;
  const x = (b.lng - a.lng) * k * Math.cos(a.lat * k);
  return 6371000 * Math.hypot(x, (b.lat - a.lat) * k);
};

export class VehicleTrail {
  constructor(map, style) {
    this.map = map;
    this.style = style;
    this.lines = [];
    this.lastCommitted = null; // null = next point starts a new polyline segment
    this.hasLiveTip = false;
    this.count = 0;
  }

  /**
   * Pin the leading tip of the trail strictly to the vehicle's live (lat, lng).
   * Commits permanent vertices every MIN_STEP_M meters while keeping the final
   * vertex glued to the vehicle icon center with zero gap.
   */
  add({ lat, lng }) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const point = { lat, lng };
    const latLng = new window.google.maps.LatLng(lat, lng);

    if (!this.lastCommitted) {
      this.startLine();
      const { casing, core } = this.lines[this.lines.length - 1];
      casing.getPath().push(latLng);
      core.getPath().push(latLng);
      this.lastCommitted = point;
      this.hasLiveTip = false;
      this.count += 1;
      return;
    }

    const { casing, core } = this.lines[this.lines.length - 1];
    const casingPath = casing.getPath();
    const corePath = core.getPath();
    const dist = metersBetween(this.lastCommitted, point);

    if (dist < MIN_STEP_M) {
      // Keep the trail head strictly attached to the live marker position
      if (this.hasLiveTip && corePath.getLength() > 0) {
        const idx = corePath.getLength() - 1;
        casingPath.setAt(idx, latLng);
        corePath.setAt(idx, latLng);
      } else if (dist > 0.15) {
        casingPath.push(latLng);
        corePath.push(latLng);
        this.hasLiveTip = true;
        this.count += 1;
      }
      return;
    }

    if (this.hasLiveTip && corePath.getLength() > 0) {
      const idx = corePath.getLength() - 1;
      casingPath.setAt(idx, latLng);
      corePath.setAt(idx, latLng);
      this.hasLiveTip = false;
    } else {
      casingPath.push(latLng);
      corePath.push(latLng);
      this.count += 1;
    }

    this.lastCommitted = point;
    if (this.count > MAX_POINTS) this.dropOldest();
  }

  /**
   * Seed initial historical tail points so the vehicle begins right at the head of its trail.
   */
  seed(points = []) {
    if (!Array.isArray(points) || points.length === 0 || this.count > 0) return;
    for (const p of points) {
      const lat = Number(p.lat ?? p.latitude);
      const lng = Number(p.lng ?? p.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
        this.add({ lat, lng });
      }
    }
  }

  breakLine() {
    this.lastCommitted = null;
    this.hasLiveTip = false;
  }

  startLine() {
    const { color, thickness, opacity, showArrows } = this.style;
    const { Polyline, SymbolPath } = window.google.maps;
    const casing = new Polyline({
      map: this.map,
      path: [],
      strokeColor: "#ffffff",
      strokeWeight: thickness + 3,
      strokeOpacity: Math.min(1, opacity + 0.05),
      zIndex: 4,
    });
    const core = new Polyline({
      map: this.map,
      path: [],
      strokeColor: color,
      strokeWeight: thickness,
      strokeOpacity: opacity,
      zIndex: 5,
      icons: showArrows
        ? [
            {
              icon: {
                path: SymbolPath.FORWARD_CLOSED_ARROW,
                scale: 2.2,
                strokeColor: "#ffffff",
                fillColor: color,
                fillOpacity: 1,
                strokeWeight: 1,
              },
              offset: "30px",
              repeat: "80px",
            },
          ]
        : [],
    });
    this.lines.push({ casing, core });
  }

  dropOldest() {
    const { casing, core } = this.lines[0];
    casing.getPath().removeAt(0);
    core.getPath().removeAt(0);
    this.count -= 1;
    if (!core.getPath().getLength() && this.lines.length > 1) {
      casing.setMap(null);
      core.setMap(null);
      this.lines.shift();
    }
  }

  remove() {
    this.lines.forEach(({ casing, core }) => {
      casing.setMap(null);
      core.setMap(null);
    });
    this.lines = [];
    this.lastCommitted = null;
    this.hasLiveTip = false;
    this.count = 0;
  }
}
