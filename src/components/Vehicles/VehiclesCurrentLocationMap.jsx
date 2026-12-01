/* eslint-disable react-hooks/exhaustive-deps */
import React, { useRef, useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import useVtsAllDevices from "../../hooks/useVtsAllDevices";
import useCustomerVehicle from "../../hooks/useCustomerVehicle";
import useSelectedImeis from "../../hooks/useSelectedImeis";
import VehicleInfoCard from "../Vehicles/VehicleInfoCard";
import { useSelector, useDispatch } from "react-redux";
import { setSelectedLastImei } from "../../slices/vehiclesSlice";
import { getVehicleWaveColor } from "./statusConfig";
import jsPDF from "jspdf";
import {
  Share2,
  Printer,
  Scan,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Plus,
  Minus,
  Crosshair,
  Layers,
  Settings,
  X,
  ExternalLink,
  Route as RouteIcon,
  Sliders,
  Palette,
} from "lucide-react";
import VehicleStatusLegend from "./VehicleStatusLegend";
import useGoogleMaps from "../../hooks/useGoogleMaps";
import GoogleMapsKeyNotice from "../common/GoogleMapsKeyNotice";

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" className="w-4 h-4 inline-block" xmlns="http://www.w3.org/2000/svg">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>
);

const isValidCoord = (lng, lat) => {
  const L = Number(lng);
  const La = Number(lat);
  return (
    Number.isFinite(L) &&
    Number.isFinite(La) &&
    Math.abs(L) <= 180 &&
    Math.abs(La) <= 90 &&
    !(L === 0 && La === 0)
  );
};

const haversineMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const interpolateBearing = (start, end, t) => {
  let diff = (end - start) % 360;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return (start + diff * t + 360) % 360;
};

const calculateBearing = (lat1, lon1, lat2, lon2) => {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  const brng = toDeg(Math.atan2(y, x));
  return (brng + 360) % 360;
};

export default function VehiclesCurrentLocationMap({ showTraffic }) {
  const { isLoaded, loadError, apiKey, updateApiKey, isKeyMissing } = useGoogleMaps();

  const containerRef = useRef(null);
  const wrapperRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const trafficLayerRef = useRef(null);
  const overlaysRef = useRef([]);
  const overlaysMapRef = useRef({});
  const polylinesRef = useRef({});
  const trailsCoordsRef = useRef({});
  const cardOverlayRef = useRef(null);
  const cardContainerRef = useRef(null);
  if (!cardContainerRef.current && typeof document !== "undefined") {
    const el = document.createElement("div");
    el.className = "katsana-vehicle-card-overlay";
    cardContainerRef.current = el;
  }

  // Prevent map gestures when interacting inside the vehicle info card
  useEffect(() => {
    const el = cardContainerRef.current;
    if (!el) return;
    const stopPropagation = (e) => e.stopPropagation();
    el.addEventListener("click", stopPropagation);
    el.addEventListener("dblclick", stopPropagation);
    el.addEventListener("mousedown", stopPropagation);
    el.addEventListener("touchstart", stopPropagation);
    el.addEventListener("pointerdown", stopPropagation);
    el.addEventListener("wheel", stopPropagation);
    return () => {
      el.removeEventListener("click", stopPropagation);
      el.removeEventListener("dblclick", stopPropagation);
      el.removeEventListener("mousedown", stopPropagation);
      el.removeEventListener("touchstart", stopPropagation);
      el.removeEventListener("pointerdown", stopPropagation);
      el.removeEventListener("wheel", stopPropagation);
    };
  }, []);

  const [trafficEnabled, setTrafficEnabled] = useState(false);
  const isTrafficActive = showTraffic !== undefined ? Boolean(showTraffic) : trafficEnabled;
  const [controlsOpen, setControlsOpen] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [showKeyModal, setShowKeyModal] = useState(false);

  // Configurable Trail Settings (thickness, opacity, Katsana color, arrows)
  const [trailSettings, setTrailSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("katsana_trail_settings");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      thickness: 5, // Slightly thicker line for travelled route
      opacity: 0.95, // 95% opacity
      color: "#fe8d1c", // Katsana signature vivid orange
      showArrows: true,
      arrowScale: 2.2,
    };
  });
  const [showTrailSettingsModal, setShowTrailSettingsModal] = useState(false);
  const trailSettingsRef = useRef(trailSettings);

  useEffect(() => {
    trailSettingsRef.current = trailSettings;
    try {
      localStorage.setItem("katsana_trail_settings", JSON.stringify(trailSettings));
    } catch (e) {}

    // Live update all active polylines on the map
    Object.values(polylinesRef.current).forEach(({ casing, core }) => {
      const arrowSymbol = {
        path: window.google?.maps?.SymbolPath?.FORWARD_CLOSED_ARROW || 1,
        scale: 2.2,
        strokeColor: "#ffffff",
        fillColor: trailSettings.color,
        fillOpacity: 1,
        strokeWeight: 1,
      };

      casing?.setOptions({
        strokeWeight: trailSettings.thickness + 3,
        strokeOpacity: Math.min(1, trailSettings.opacity + 0.05),
      });

      core?.setOptions({
        strokeColor: trailSettings.color,
        strokeWeight: trailSettings.thickness,
        strokeOpacity: trailSettings.opacity,
        icons: trailSettings.showArrows
          ? [
              {
                icon: arrowSymbol,
                offset: "30px",
                repeat: "80px",
              },
            ]
          : [],
      });
    });
  }, [trailSettings]);

  const handleClearTrails = () => {
    Object.keys(trailsCoordsRef.current).forEach((imei) => {
      trailsCoordsRef.current[imei] = [];
      const poly = polylinesRef.current[imei];
      if (poly) {
        poly.casing?.setPath([]);
        poly.core?.setPath([]);
      }
    });
  };

  const dispatch = useDispatch();
  const selectedLastImei = useSelector((state) => state.vehicles?.selectedLastImei);
  const { data: customerVehicles = [] } = useCustomerVehicle();
  const { filteredDevices: vtsFilteredDevices } = useVtsAllDevices();

  const baseDevices = useMemo(() => {
    return Array.isArray(vtsFilteredDevices) ? vtsFilteredDevices : [];
  }, [vtsFilteredDevices]);

  const vehiclesData = useMemo(() => {
    return Array.isArray(customerVehicles) ? customerVehicles : [];
  }, [customerVehicles]);

  const mapDevices = useMemo(() => {
    if (baseDevices.length > 0) return baseDevices;
    return vehiclesData;
  }, [baseDevices, vehiclesData]);

  const vehicleImageMap = useMemo(() => {
    const map = {};
    vehiclesData.forEach((vehicle) => {
      if (vehicle.imei) {
        const cat = String(vehicle.category || vehicle.categorary || vehicle.vehicle_type || '').toLowerCase();
        const img = vehicle.vehicle_type_image || (cat.includes('truck') ? '/icons/vehicle/truck.svg' : cat.includes('bike') || cat.includes('motorcycle') ? '/icons/vehicle/motorcycle.svg' : '/car-icon.svg');
        map[vehicle.imei] = img;
      }
    });
    return map;
  }, [vehiclesData]);

  const selectedVehicleFull = useMemo(() => {
    if (!selectedVehicleId) return null;
    const deviceInfo = baseDevices?.find(
      (d) => (d.device_data?.imei ?? d.imei) === selectedVehicleId,
    );
    const vehicleInfo = vehiclesData?.find(
      (v) => String(v?.imei) === String(selectedVehicleId),
    );
    if (!deviceInfo && !vehicleInfo) return null;
    return { ...vehicleInfo, ...deviceInfo };
  }, [vehiclesData, baseDevices, selectedVehicleId]);

  // 1. Initialize Google Map
  useEffect(() => {
    if (!isLoaded || !containerRef.current || !window.google?.maps?.Map) return;

    if (!mapInstanceRef.current) {
      const map = new window.google.maps.Map(containerRef.current, {
        center: { lat: 23.685, lng: 90.3563 },
        zoom: 14,
        mapTypeId: "roadmap",
        mapTypeControl: true,
        mapTypeControlOptions: {
          style: window.google?.maps?.MapTypeControlStyle?.HORIZONTAL_BAR || 1,
          position: window.google?.maps?.ControlPosition?.TOP_LEFT || 1,
          mapTypeIds: ["roadmap", "satellite", "hybrid", "terrain"],
        },
        streetViewControl: true,
        streetViewControlOptions: {
          position: window.google?.maps?.ControlPosition?.RIGHT_BOTTOM || 9,
        },
        fullscreenControl: false,
        zoomControl: false,
      });

      trafficLayerRef.current = new window.google.maps.TrafficLayer();
      if (isTrafficActive) {
        trafficLayerRef.current.setMap(map);
      }
      map.addListener("click", () => {
        setSelectedVehicleId(null);
      });
      mapInstanceRef.current = map;
    }
  }, [isLoaded]);

  // 2. Toggle Traffic Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!trafficLayerRef.current && window.google?.maps?.TrafficLayer) {
      trafficLayerRef.current = new window.google.maps.TrafficLayer();
    }
    if (!trafficLayerRef.current) return;

    if (isTrafficActive) {
      trafficLayerRef.current.setMap(map);
    } else {
      trafficLayerRef.current.setMap(null);
    }
  }, [isTrafficActive]);

  // Position Card OverlayView directly on top of the selected vehicle marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !window.google?.maps?.OverlayView) return;

    if (!selectedVehicleId || !selectedVehicleFull) {
      if (cardOverlayRef.current) {
        cardOverlayRef.current.setMap(null);
        cardOverlayRef.current = null;
      }
      return;
    }

    const rawLat = Number(
      selectedVehicleFull.lat ??
      selectedVehicleFull.latitude ??
      selectedVehicleFull.vts_device?.lat ??
      0
    );
    const rawLng = Number(
      selectedVehicleFull.lng ??
      selectedVehicleFull.longitude ??
      selectedVehicleFull.vts_device?.lng ??
      0
    );

    if (!isValidCoord(rawLng, rawLat)) return;

    class VehicleCardOverlay extends window.google.maps.OverlayView {
      constructor(lat, lng, container) {
        super();
        this.lat = lat;
        this.lng = lng;
        this.container = container;
        this.setMap(map);
      }

      onAdd() {
        const panes = this.getPanes();
        this.container.style.position = "absolute";
        this.container.style.zIndex = "105";
        this.container.style.pointerEvents = "auto";
        this.container.style.left = "0px";
        this.container.style.top = "0px";
        this.container.style.willChange = "transform";
        this.container.style.transform = "translate3d(-9999px, -9999px, 0) translate(-50%, -100%)";
        panes?.floatPane?.appendChild(this.container);
      }

      draw() {
        const projection = this.getProjection();
        if (!projection || !this.container) return;
        const latLng = new window.google.maps.LatLng(this.lat, this.lng);
        const point = projection.fromLatLngToDivPixel(latLng);
        if (point) {
          const isNearTop = point.y < 260;
          const yOffset = isNearTop ? 45 : -65;
          const transformY = isNearTop ? "translate(-50%, 0%)" : "translate(-50%, -100%)";
          this.container.style.transform = `translate3d(${point.x}px, ${point.y + yOffset}px, 0) ${transformY}`;
        }
      }

      onRemove() {
        if (this.container && this.container.parentNode) {
          this.container.parentNode.removeChild(this.container);
        }
      }

      updatePosition(lat, lng) {
        this.lat = lat;
        this.lng = lng;
        this.draw();
      }
    }

    if (cardOverlayRef.current) {
      cardOverlayRef.current.updatePosition(rawLat, rawLng);
    } else {
      cardOverlayRef.current = new VehicleCardOverlay(rawLat, rawLng, cardContainerRef.current);
    }

    return () => {
      if (cardOverlayRef.current) {
        cardOverlayRef.current.setMap(null);
        cardOverlayRef.current = null;
      }
    };
  }, [selectedVehicleId, selectedVehicleFull, isLoaded]);

  const selectedVehicleIdRef = useRef(selectedVehicleId);
  useEffect(() => {
    selectedVehicleIdRef.current = selectedVehicleId;
  }, [selectedVehicleId]);

  // Clean unmount for persistent overlays and trails
  useEffect(() => {
    return () => {
      Object.keys(overlaysMapRef.current).forEach((imei) => {
        try {
          overlaysMapRef.current[imei]?.setMap(null);
        } catch (e) {}
      });
      overlaysMapRef.current = {};

      Object.keys(polylinesRef.current).forEach((imei) => {
        try {
          polylinesRef.current[imei]?.casing?.setMap(null);
          polylinesRef.current[imei]?.core?.setMap(null);
        } catch (e) {}
      });
      polylinesRef.current = {};
      trailsCoordsRef.current = {};
    };
  }, []);

  // 3. Render and Update Custom Markers & Breadcrumb Trails for vehicles
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !window.google?.maps?.OverlayView) return;

    const appendTrailCoord = (imei, lat, lng) => {
      if (!isValidCoord(lng, lat)) return;
      let trail = trailsCoordsRef.current[imei] || [];

      if (trail.length === 0) {
        trail.push({ lat, lng });
        trailsCoordsRef.current[imei] = trail;
        const poly = polylinesRef.current[imei];
        if (poly) {
          poly.casing?.setPath(trail);
          poly.core?.setPath(trail);
        }
        return;
      }

      const last = trail[trail.length - 1];
      const dist = haversineMeters(last.lat, last.lng, lat, lng);

      // 1. Avoid duplicate GPS points (< 1.5m delta)
      if (dist < 1.5) {
        // Minor micro-delta: smoothly update tip coordinate without duplicate node bloat
        trail[trail.length - 1] = { lat, lng };
      } else if (dist > 5000) {
        // 2. Filter unreasonable GPS jumps (> 5000m)
        return;
      } else {
        // 3. Chronological valid road coordinate
        trail.push({ lat, lng });
        // Preserve extensive continuous route history (up to 5,000 points)
        if (trail.length > 5000) {
          trail.splice(0, trail.length - 5000);
        }
      }

      trailsCoordsRef.current[imei] = trail;
      const poly = polylinesRef.current[imei];
      if (poly) {
        poly.casing?.setPath(trail);
        poly.core?.setPath(trail);
      }
    };

    const initVehicleTrail = (imei, device) => {
      if (!polylinesRef.current[imei]) {
        const arrowSymbol = {
          path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 2.2,
          strokeColor: "#ffffff",
          fillColor: trailSettingsRef.current.color,
          fillOpacity: 1,
          strokeWeight: 1,
        };

        const casing = new window.google.maps.Polyline({
          map,
          strokeColor: "#ffffff", // Pure white outer casing for crisp contrast in both Roadmap and Satellite
          strokeWeight: trailSettingsRef.current.thickness + 3,
          strokeOpacity: Math.min(1, trailSettingsRef.current.opacity + 0.05),
          zIndex: 4,
        });

        const core = new window.google.maps.Polyline({
          map,
          strokeColor: trailSettingsRef.current.color, // Katsana signature vibrant orange
          strokeWeight: trailSettingsRef.current.thickness,
          strokeOpacity: trailSettingsRef.current.opacity,
          zIndex: 5,
          icons: trailSettingsRef.current.showArrows
            ? [
                {
                  icon: arrowSymbol,
                  offset: "30px",
                  repeat: "80px",
                },
              ]
            : [],
        });

        polylinesRef.current[imei] = { casing, core };
      }

      // Start fresh trace strictly from loading time forward (do not preload past history)
      if (!trailsCoordsRef.current[imei]) {
        const curLat = Number(device.lat ?? device.latitude ?? device.vts_device?.lat ?? 0);
        const curLng = Number(device.lng ?? device.longitude ?? device.vts_device?.lng ?? 0);
        const initTrail = isValidCoord(curLng, curLat) ? [{ lat: curLat, lng: curLng }] : [];
        trailsCoordsRef.current[imei] = initTrail;
        polylinesRef.current[imei]?.casing?.setPath([]);
        polylinesRef.current[imei]?.core?.setPath([]);
      }
    };

    class VehicleMarkerOverlay extends window.google.maps.OverlayView {
      constructor(device, onClick) {
        super();
        this.imei = String(device.device_data?.imei ?? device.imei);
        this.device = device;
        this.onClick = onClick;
        this.div = null;
        this.currentLat = Number(device.lat ?? device.latitude ?? device.vts_device?.lat ?? 0);
        this.currentLng = Number(device.lng ?? device.longitude ?? device.vts_device?.lng ?? 0);
        this.currentHeading = Number(device.course ?? device.bearing ?? device.heading ?? 0);
        // Base asset graphic is drawn angled at -45 deg (NW); offset by +45 deg to align straight forward along travel heading
        this.continuousHeading = this.currentHeading + 45;
        const packetTime = new Date(
          device.gpsTime || device.time || device.timestamp || device.device_time || 0
        ).getTime();
        this.lastTimestamp = Number.isFinite(packetTime) && packetTime > 0 ? packetTime : 0;
        this.animRaf = null;
        this.setMap(map);
      }

      onAdd() {
        const div = document.createElement("div");
        div.style.position = "absolute";
        div.style.cursor = "pointer";
        div.style.userSelect = "none";
        div.style.zIndex = "10";
        div.style.left = "0px";
        div.style.top = "0px";
        div.style.willChange = "transform";
        div.style.transform = "translate3d(-9999px, -9999px, 0)";

        const vehicleImage = vehicleImageMap[this.imei] || "/car-icon.svg";
        const waveColor = getVehicleWaveColor(this.device);
        const name = this.device.name || this.device.plateNumber || this.device.vehicle_name || `Tracker ${this.imei.slice(-4)}`;

        div.innerHTML = `
          <div class="relative flex flex-col items-center justify-center -translate-x-1/2 -translate-y-full pointer-events-auto">
            <div class="marker-label px-1.5 py-0.5 mb-1 bg-slate-900/85 backdrop-blur-xs text-white text-[10px] font-medium rounded shadow-sm whitespace-nowrap border border-slate-700/50">
              ${name}
            </div>
            <div class="relative flex items-center justify-center">
              <div class="marker-circle car-status-circle" style="background-color: ${waveColor};"></div>
              <div class="car-wave-container">
                <div class="marker-wave-1 car-wave-ring" style="background-color: ${waveColor};"></div>
                <div class="marker-wave-2 car-wave-ring wave-2" style="background-color: ${waveColor};"></div>
              </div>
              <div class="marker-rotator" style="transform: rotate(${Math.round(this.continuousHeading)}deg); will-change: transform;">
                <img src="${vehicleImage}" alt="${name}" class="marker-img w-8 h-8 drop-shadow-md" onerror="this.src='/car-icon.svg';" />
              </div>
            </div>
          </div>
        `;

        div.addEventListener("click", (e) => {
          e.stopPropagation();
          this.onClick(this.device);
        });

        this.div = div;
        const panes = this.getPanes();
        panes?.overlayMouseTarget?.appendChild(div);
      }

      draw() {
        const overlayProjection = this.getProjection();
        if (!overlayProjection || !this.div) return;
        if (!isValidCoord(this.currentLng, this.currentLat)) return;

        const latLng = new window.google.maps.LatLng(this.currentLat, this.currentLng);
        const point = overlayProjection.fromLatLngToDivPixel(latLng);
        if (point) {
          this.div.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
        }
      }

      updateHeading(targetDeg) {
        if (!this.div) return;
        const rotator = this.div.querySelector(".marker-rotator");
        if (!rotator) return;

        // Base asset graphic is drawn angled at -45 deg (NW); offset by +45 deg to align straight forward along travel heading
        const alignedDeg = targetDeg + 45;

        if (this.continuousHeading === undefined) {
          this.continuousHeading = alignedDeg;
        } else {
          let diff = (alignedDeg - this.continuousHeading) % 360;
          if (diff > 180) diff -= 360;
          if (diff < -180) diff += 360;
          this.continuousHeading += diff;
        }
        rotator.style.transform = `rotate(${Math.round(this.continuousHeading)}deg)`;
      }

      updateDOMContent() {
        if (!this.div) return;
        const name = this.device.name || this.device.plateNumber || this.device.vehicle_name || `Tracker ${this.imei.slice(-4)}`;
        const label = this.div.querySelector(".marker-label");
        if (label && label.textContent !== name) label.textContent = name;

        const waveColor = getVehicleWaveColor(this.device);
        const circle = this.div.querySelector(".marker-circle");
        if (circle) circle.style.backgroundColor = waveColor;
        const w1 = this.div.querySelector(".marker-wave-1");
        if (w1) w1.style.backgroundColor = waveColor;
        const w2 = this.div.querySelector(".marker-wave-2");
        if (w2) w2.style.backgroundColor = waveColor;

        const vehicleImage = vehicleImageMap[this.imei] || "/car-icon.svg";
        const img = this.div.querySelector(".marker-img");
        if (img && img.src !== vehicleImage) img.src = vehicleImage;
      }

      updateDevice(newDevice) {
        // 1. Receive new GPS coordinates & validate
        const targetLat = Number(newDevice.lat ?? newDevice.latitude ?? newDevice.vts_device?.lat ?? 0);
        const targetLng = Number(newDevice.lng ?? newDevice.longitude ?? newDevice.vts_device?.lng ?? 0);
        if (!isValidCoord(targetLng, targetLat)) {
          // Keep last valid known location firmly without jumps or errors
          return;
        }

        // 2. Handle delayed GPS packets / timestamp freshness check & interval calculation
        const newPacketTime = new Date(
          newDevice.gpsTime || newDevice.time || newDevice.timestamp || newDevice.device_time || 0
        ).getTime();
        let updateIntervalMs = 0;
        if (Number.isFinite(newPacketTime) && newPacketTime > 0) {
          if (this.lastTimestamp > 0) {
            if (newPacketTime < this.lastTimestamp) {
              // Reject stale/delayed out-of-order GPS packet to prevent backward leaps
              return;
            }
            updateIntervalMs = newPacketTime - this.lastTimestamp;
          }
          this.lastTimestamp = newPacketTime;
        }

        this.device = newDevice;
        this.updateDOMContent();

        // 3. Do not animate a vehicle when it is offline or has no valid new position
        const isOffline =
          newDevice.online === 'offline' ||
          newDevice.status === 'offline' ||
          String(newDevice.is_online).toLowerCase() === 'false';

        if (isOffline) {
          if (this.animRaf) {
            cancelAnimationFrame(this.animRaf);
            this.animRaf = null;
          }
          this.currentLat = targetLat;
          this.currentLng = targetLng;
          this.draw();
          return;
        }

        // 4. Compare with previous GPS position: calculate distance and bearing
        const startLat = this.currentLat;
        const startLng = this.currentLng;
        const startHeading = this.currentHeading;
        const distM = haversineMeters(startLat, startLng, targetLat, targetLng);

        // 5. Determine whether vehicle is actually moving / Never make a stationary vehicle appear to be moving
        const speed = Number(newDevice.speed ?? newDevice.spd ?? 0);
        const engineOff = newDevice.ignition === false || newDevice.acc === 0 || newDevice.acc === "0" || newDevice.engine === false;
        const isStationary = speed <= 1.5 || engineOff;

        // If vehicle is stationary or engine is off, anchor firmly against GPS fluctuations (< 15m)
        if (isStationary) {
          if (distM < 15.0) {
            // Stationary: do not animate marker, keep anchored, do not match road
            if (newDevice.course !== undefined && newDevice.course !== null && Number(newDevice.course) > 0 && speed > 1.5) {
              this.currentHeading = Number(newDevice.course);
              this.updateHeading(this.currentHeading);
            }
            return;
          }
        }

        // Dynamic deadband threshold for moving vehicles to eliminate jitter
        const deadbandThreshold = 1.0;
        if (distM < deadbandThreshold) {
          return;
        }

        // 6. Handle delayed GPS packets / abnormal coordinate leaps (>10 km jump)
        if (distM > 10000) {
          if (this.animRaf) {
            cancelAnimationFrame(this.animRaf);
            this.animRaf = null;
          }
          this.currentLat = targetLat;
          this.currentLng = targetLng;
          this.draw();
          appendTrailCoord(this.imei, targetLat, targetLng);
          return;
        }

        // 7. Avoid sudden backward movement caused by GPS multipath noise
        const directAzimuth = calculateBearing(startLat, startLng, targetLat, targetLng);
        let targetHeading = Number(newDevice.course ?? newDevice.bearing ?? newDevice.heading ?? 0);
        if (!targetHeading || targetHeading === 0) {
          targetHeading = directAzimuth;
        }

        // If vehicle is traveling forward at speed >= 5 km/h, check if coordinate jumped backwards (>135° opposite to heading for short distance < 25m)
        if (speed >= 5 && distM < 25) {
          let bearingDiff = Math.abs((directAzimuth - startHeading + 540) % 360 - 180);
          if (bearingDiff > 135) {
            // Unrealistic backward twitch from GPS signal bounce while moving forward: drop jitter packet
            return;
          }
        }

        // 8. Match GPS position to the road network where possible and animate smoothly
        fetch("/api/vts/maps/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imei: this.imei,
            origin: {
              lat: startLat,
              lng: startLng,
              heading: startHeading,
              speed: Number(this.device.speed ?? this.device.spd ?? 0),
            },
            destination: {
              lat: targetLat,
              lng: targetLng,
              heading: targetHeading,
              speed,
            },
          }),
        })
          .then((r) => r.json())
          .then((matchRes) => {
            const roadWaypoints =
              matchRes && Array.isArray(matchRes.path) && matchRes.path.length >= 2
                ? matchRes.path
                : [
                    { lat: startLat, lng: startLng },
                    { lat: targetLat, lng: targetLng },
                  ];
            this.startRoadGliding(roadWaypoints, targetHeading, speed, updateIntervalMs);
          })
          .catch(() => {
            // Linear fallback if offline or request fails
            this.startRoadGliding(
              [
                { lat: startLat, lng: startLng },
                { lat: targetLat, lng: targetLng },
              ],
              targetHeading,
              speed,
              updateIntervalMs
            );
          });
      }

      startRoadGliding(waypoints, targetHeading, speed = 0, intervalMs = 0) {
        if (!waypoints || waypoints.length < 2) return;

        if (this.animRaf) {
          cancelAnimationFrame(this.animRaf);
          this.animRaf = null;
        }

        // Calculate cumulative segment distances along road waypoints
        const segDistances = [0];
        let totalRoadDistance = 0;
        for (let i = 0; i < waypoints.length - 1; i++) {
          const d = haversineMeters(
            waypoints[i].lat,
            waypoints[i].lng,
            waypoints[i + 1].lat,
            waypoints[i + 1].lng
          );
          totalRoadDistance += d;
          segDistances.push(totalRoadDistance);
        }

        if (totalRoadDistance < 0.5) {
          const endPoint = waypoints[waypoints.length - 1];
          this.currentLat = endPoint.lat;
          this.currentLng = endPoint.lng;
          this.draw();
          return;
        }

        const startHeading = this.currentHeading;
        const startTime = performance.now();

        // Keep animation synchronized with incoming GPS data & speed:
        // 1. If periodic GPS interval is detected (1s to 20s), synchronize duration to 95% of interval
        // 2. Otherwise use speed: duration = (distance / speedMps)
        // 3. Clamped comfortably (2500ms to 8000ms) to ensure slow, smooth travel
        let duration = 3500;
        if (intervalMs >= 1000 && intervalMs <= 20000) {
          duration = Math.min(10000, Math.max(1200, intervalMs * 0.95));
        } else if (speed >= 3) {
          const speedMps = speed * 0.2778; // km/h to m/s
          duration = Math.min(8000, Math.max(2500, (totalRoadDistance / speedMps) * 1000));
        } else {
          duration = Math.min(7000, Math.max(3000, totalRoadDistance * 80));
        }

        const animate = (currentTime) => {
          const elapsed = currentTime - startTime;
          const rawT = Math.min(1, elapsed / duration);
          // Ease-in-out cubic curve (soft start, steady road cruise, gentle arrival)
          const t =
            rawT < 0.5
              ? 4 * rawT * rawT * rawT
              : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

          // Distance traveled along the road network so far
          const currentDist = t * totalRoadDistance;

          // Find the active road segment for this distance
          let segIdx = 0;
          for (let i = 0; i < waypoints.length - 1; i++) {
            if (currentDist >= segDistances[i] && currentDist <= segDistances[i + 1]) {
              segIdx = i;
              break;
            }
            if (i === waypoints.length - 2) {
              segIdx = i;
            }
          }

          const segStartDist = segDistances[segIdx];
          const segEndDist = segDistances[segIdx + 1];
          const segLength = segEndDist - segStartDist;

          let segFraction = 0;
          if (segLength > 0.001) {
            segFraction = Math.min(1, Math.max(0, (currentDist - segStartDist) / segLength));
          }

          const pA = waypoints[segIdx];
          const pB = waypoints[segIdx + 1];

          // Interpolate coordinate along the road curve
          this.currentLat = pA.lat + (pB.lat - pA.lat) * segFraction;
          this.currentLng = pA.lng + (pB.lng - pA.lng) * segFraction;

          // Road segment bearing: vehicle icon points in the actual direction of travel
          const segmentBearing = calculateBearing(pA.lat, pA.lng, pB.lat, pB.lng);
          this.currentHeading = interpolateBearing(this.currentHeading, segmentBearing, 0.25);

          this.draw();
          this.updateHeading(this.currentHeading);

          // Extend breadcrumb trail along the actual road path
          appendTrailCoord(this.imei, this.currentLat, this.currentLng);

          // Pinned popup card follows vehicle marker along the road
          if (selectedVehicleIdRef.current === this.imei) {
            cardOverlayRef.current?.updatePosition(this.currentLat, this.currentLng);
          }

          if (rawT < 1) {
            this.animRaf = requestAnimationFrame(animate);
          } else {
            const finalPoint = waypoints[waypoints.length - 1];
            this.currentLat = finalPoint.lat;
            this.currentLng = finalPoint.lng;
            this.currentHeading = targetHeading || segmentBearing;
            this.draw();
            this.updateHeading(this.currentHeading);
            appendTrailCoord(this.imei, finalPoint.lat, finalPoint.lng);
            if (selectedVehicleIdRef.current === this.imei) {
              cardOverlayRef.current?.updatePosition(finalPoint.lat, finalPoint.lng);
            }
            this.animRaf = null;
          }
        };

        this.animRaf = requestAnimationFrame(animate);
      }

      onRemove() {
        if (this.animRaf) {
          cancelAnimationFrame(this.animRaf);
          this.animRaf = null;
        }
        if (this.div && this.div.parentNode) {
          this.div.parentNode.removeChild(this.div);
          this.div = null;
        }
      }
    }

    const activeImeis = new Set();
    mapDevices.forEach((d) => {
      const imei = String(d.device_data?.imei ?? d.imei);
      if (!imei) return;
      activeImeis.add(imei);

      initVehicleTrail(imei, d);

      let overlay = overlaysMapRef.current[imei];
      if (!overlay) {
        overlay = new VehicleMarkerOverlay(d, (device) => {
          const devImei = String(device.device_data?.imei ?? device.imei);
          setSelectedVehicleId(devImei);
          dispatch(setSelectedLastImei(devImei));
          const pLat = Number(device.lat ?? device.latitude ?? device.vts_device?.lat ?? 23.8103);
          const pLng = Number(device.lng ?? device.longitude ?? device.vts_device?.lng ?? 90.4125);
          map.panTo({ lat: pLat, lng: pLng });
          if (map.getZoom() < 14) map.setZoom(15);
          setTimeout(() => {
            if (mapInstanceRef.current) {
              mapInstanceRef.current.panBy(0, -130);
            }
          }, 120);
        });
        overlaysMapRef.current[imei] = overlay;
      } else {
        overlay.updateDevice(d);
      }
    });

    // Remove overlays and polylines for removed devices
    Object.keys(overlaysMapRef.current).forEach((imei) => {
      if (!activeImeis.has(imei)) {
        overlaysMapRef.current[imei]?.setMap(null);
        delete overlaysMapRef.current[imei];
        if (polylinesRef.current[imei]) {
          polylinesRef.current[imei].casing?.setMap(null);
          polylinesRef.current[imei].core?.setMap(null);
          delete polylinesRef.current[imei];
        }
        delete trailsCoordsRef.current[imei];
      }
    });
  }, [mapDevices, vehicleImageMap, isLoaded]);

  // 4. Focus on Last Selected IMEI or single vehicle
  useEffect(() => {
    if (!selectedLastImei || !mapInstanceRef.current) return;
    const device = baseDevices.find(
      (d) => (d.device_data?.imei ?? d.imei) === selectedLastImei,
    );
    if (!device) return;

    const lat = Number(device.lat ?? device.latitude ?? device.vts_device?.lat);
    const lng = Number(device.lng ?? device.longitude ?? device.vts_device?.lng);
    if (isValidCoord(lng, lat)) {
      setSelectedVehicleId(selectedLastImei);
      mapInstanceRef.current.panTo({ lat, lng });
      if (mapInstanceRef.current.getZoom() < 14) {
        mapInstanceRef.current.setZoom(15);
      }
      setTimeout(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.panBy(0, -130);
        }
      }, 120);
    }
  }, [selectedLastImei, baseDevices]);

  // 5. Fit Bounds to active fleet
  const fitToAll = () => {
    const map = mapInstanceRef.current;
    if (!map || !window.google?.maps || !mapDevices.length) return;

    const bounds = new window.google.maps.LatLngBounds();
    let hasCoords = false;

    mapDevices.forEach((d) => {
      const lat = Number(d.lat ?? d.latitude ?? d.vts_device?.lat);
      const lng = Number(d.lng ?? d.longitude ?? d.vts_device?.lng);
      if (isValidCoord(lng, lat)) {
        bounds.extend({ lat, lng });
        hasCoords = true;
      }
    });

    if (hasCoords) {
      map.fitBounds(bounds, { top: 80, right: 80, bottom: 80, left: 80 });
    }
  };

  const hasFitInitialBounds = useRef(false);
  useEffect(() => {
    if (mapDevices.length > 0 && mapInstanceRef.current && !hasFitInitialBounds.current) {
      hasFitInitialBounds.current = true;
      const timer = setTimeout(fitToAll, 500);
      return () => clearTimeout(timer);
    }
  }, [mapDevices.length, isLoaded]);

  const zoomIn = () => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setZoom(mapInstanceRef.current.getZoom() + 1);
  };

  const zoomOut = () => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setZoom(mapInstanceRef.current.getZoom() - 1);
  };

  const panBy = (dx, dy) => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.panBy(dx, dy);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    alert("Map link copied");
  };

  const handlePrint = async () => {
    const mapDiv = containerRef.current;
    if (!mapDiv) return;

    const pdf = new jsPDF({
      orientation: "landscape",
      unit: "px",
      format: [mapDiv.offsetWidth, mapDiv.offsetHeight],
    });
    pdf.save("vehicle-current-location-map.pdf");
  };

  if (isKeyMissing) {
    return (
      <div className="w-full h-140 rounded-2xl overflow-hidden bg-slate-50">
        <GoogleMapsKeyNotice onSetKey={updateApiKey} loadError={loadError} />
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className="relative w-full h-140 rounded-2xl overflow-hidden bg-slate-100"
    >
      {/* Google Map Container Element */}
      <div ref={containerRef} className="w-full h-full" />



      {/* Selected Vehicle Info Card Popup - Positioned dynamically on top of the vehicle marker */}
      {selectedVehicleId && selectedVehicleFull && cardContainerRef.current && createPortal(
        <div className="relative flex flex-col items-center drop-shadow-2xl">
          <div className="relative">
            <VehicleInfoCard
              vehicle={selectedVehicleFull}
              onClose={() => setSelectedVehicleId(null)}
            />
          </div>
          {/* Tooltip Triangle Pointer pointing directly to the vehicle marker */}
          <div className="w-0 h-0 border-l-[11px] border-l-transparent border-r-[11px] border-r-transparent border-t-[13px] border-t-white drop-shadow-md -mt-0.5"></div>
        </div>,
        cardContainerRef.current
      )}

      {/* Fullscreen Button */}
      <button
        onClick={() => {
          const el = wrapperRef.current;
          if (!el) return;
          !document.fullscreenElement
            ? el.requestFullscreen()
            : document.exitFullscreen();
        }}
        className="absolute top-3 right-3 z-20 w-9 h-9 md:w-11 md:h-11 bg-white rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 transition cursor-pointer border border-gray-100"
        title="Toggle Fullscreen"
      >
        <Scan className="w-4 h-4 md:w-5 md:h-5 text-gray-700" />
      </button>

      {/* Zoom, Pan, and Direction Controls */}
      <div className="absolute bottom-4 right-3 z-20 pointer-events-none">
        {controlsOpen && (
          <div className="mb-14 flex flex-col items-center gap-2 pointer-events-auto">
            <button
              onClick={fitToAll}
              className="w-8 h-8 md:w-10 md:h-10 bg-white cursor-pointer rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 text-gray-700 hover:text-blue-600 transition"
              title="Fit Fleet Vehicles"
            >
              <Crosshair className="w-4 h-4 md:w-5 md:h-5" />
            </button>
            <button
              onClick={zoomIn}
              className="w-8 h-8 md:w-10 md:h-10 bg-white cursor-pointer rounded-full shadow-md flex items-center justify-center hover:bg-gray-50"
              title="Zoom In"
            >
              <Plus className="w-4 h-4 md:w-5 md:h-5 text-gray-700" />
            </button>
            <button
              onClick={zoomOut}
              className="w-8 h-8 md:w-10 md:h-10 bg-white cursor-pointer rounded-full shadow-md flex items-center justify-center hover:bg-gray-50"
              title="Zoom Out"
            >
              <Minus className="w-4 h-4 md:w-5 md:h-5 text-gray-700" />
            </button>
            <div className="relative w-20 h-20 md:w-28 md:h-28">
              <button
                onClick={() => panBy(-120, 0)}
                className="absolute left-0 top-1/2 -translate-y-1/2 w-7 h-7 md:w-10 md:h-10 bg-white cursor-pointer rounded-full shadow-md flex items-center justify-center hover:bg-gray-50"
              >
                <ChevronLeft className="w-4 h-4 md:w-5 md:h-5 text-gray-700" />
              </button>
              <button
                onClick={() => panBy(120, 0)}
                className="absolute right-0 top-1/2 -translate-y-1/2 w-7 h-7 md:w-10 md:h-10 bg-white cursor-pointer rounded-full shadow-md flex items-center justify-center hover:bg-gray-50"
              >
                <ChevronRight className="w-4 h-4 md:w-5 md:h-5 text-gray-700" />
              </button>
              <button
                onClick={() => panBy(0, -120)}
                className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-7 md:w-10 md:h-10 bg-white cursor-pointer rounded-full shadow-md flex items-center justify-center hover:bg-gray-50"
              >
                <ChevronUp className="w-4 h-4 md:w-5 md:h-5 text-gray-700" />
              </button>
              <button
                onClick={() => panBy(0, 120)}
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-7 h-7 md:w-10 md:h-10 bg-white cursor-pointer rounded-full shadow-md flex items-center justify-center hover:bg-gray-50"
              >
                <ChevronDown className="w-4 h-4 md:w-5 md:h-5 text-gray-700" />
              </button>
            </div>
          </div>
        )}
        <button
          onClick={() => setControlsOpen((p) => !p)}
          className="pointer-events-auto absolute bottom-0 right-0 w-10 h-10 md:w-12 md:h-12 bg-white cursor-pointer rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 transition border border-gray-100"
          title="Toggle Navigation Controls"
        >
          <Scan className="w-4 h-4 md:w-5 md:h-5 text-gray-700" />
        </button>
      </div>

      {/* Bottom Bar: Status Legend & Action Buttons */}
      <div>
        <VehicleStatusLegend />
        <div className="absolute bottom-4 left-3 z-20 flex items-center gap-2">
          <button
            onClick={handleShare}
            className="flex items-center justify-center gap-2 cursor-pointer bg-amber-50 hover:bg-amber-100 rounded-full md:rounded-2xl px-2 md:px-4 h-8 md:h-11 shadow-sm transition border border-amber-200/50"
            title="Copy Map Link"
          >
            <Share2 className="w-4 h-4 md:w-5 md:h-5 text-amber-900" />
            <span className="hidden md:inline text-sm font-medium text-amber-900">Share</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center justify-center gap-2 cursor-pointer bg-amber-50 hover:bg-amber-100 rounded-full md:rounded-2xl px-2 md:px-4 h-8 md:h-11 shadow-sm transition border border-amber-200/50"
            title="Export Map PDF"
          >
            <Printer className="w-4 h-4 md:w-5 md:h-5 text-amber-900" />
            <span className="hidden md:inline text-sm font-medium text-amber-900">Print</span>
          </button>
        </div>
      </div>

      {/* API Key Settings Modal */}
      {showKeyModal && (
        <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 max-w-md w-full">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <GoogleIcon />
                <h4 className="font-semibold text-gray-800 text-sm">Google Maps API Key</h4>
              </div>
              <button
                onClick={() => setShowKeyModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-3">
              Currently active API Key:{" "}
              <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-gray-700">
                {apiKey ? `${apiKey.substring(0, 8)}...${apiKey.substring(apiKey.length - 4)}` : "None"}
              </code>
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowKeyModal(false);
                  updateApiKey("");
                }}
                className="flex-1 py-2 px-3 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-medium cursor-pointer transition border border-red-200"
              >
                Change / Remove Key
              </button>
              <button
                onClick={() => setShowKeyModal(false)}
                className="py-2 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-medium cursor-pointer transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
