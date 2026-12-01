// Travelled line of one vehicle on a Google map. Can be broken, so stretches
// with an unknown route are left empty instead of drawn across buildings.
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
    this.last = null; // null = next point starts a new line
    this.count = 0;
  }

  add({ lat, lng }) {
    const point = { lat, lng };
    if (!this.last) {
      this.startLine();
    } else if (metersBetween(this.last, point) < MIN_STEP_M) {
      return;
    }
    const { casing, core } = this.lines[this.lines.length - 1];
    const latLng = new window.google.maps.LatLng(lat, lng);
    // Appending to the path is cheap; setPath would resend every point.
    casing.getPath().push(latLng);
    core.getPath().push(latLng);
    this.last = point;
    this.count += 1;
    if (this.count > MAX_POINTS) this.dropOldest();
  }

  breakLine() {
    this.last = null;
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
    this.last = null;
    this.count = 0;
  }
}
