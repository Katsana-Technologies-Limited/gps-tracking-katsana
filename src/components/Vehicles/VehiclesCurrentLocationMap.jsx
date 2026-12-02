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
  Loader2,
} from "lucide-react";
import VehicleStatusLegend from "./VehicleStatusLegend";
import useGoogleMaps from "../../hooks/useGoogleMaps";
import GoogleMapsKeyNotice from "../common/GoogleMapsKeyNotice";
import useLiveVehicle from "../../services/liveVehicle";
import { VehicleTrail } from "../../utilits/vehicleTrail";
import { getVehicleCategoryIcon } from "../../utilits/vehicleIcons";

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

export default function VehiclesCurrentLocationMap({ showTraffic }) {
  const { isLoaded, loadError, apiKey, updateApiKey, isKeyMissing } = useGoogleMaps();

  const containerRef = useRef(null);
  const wrapperRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const trafficLayerRef = useRef(null);
  const overlaysRef = useRef([]);
  const overlaysMapRef = useRef({});
  const trailsRef = useRef({});
  const startLiveVehicle = useLiveVehicle();
  const followedImeiRef = useRef(null);
  const selectedLastImeiRef = useRef(null);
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
  const [trailSettings] = useState(() => {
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
        map[vehicle.imei] = getVehicleCategoryIcon(vehicle);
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

    const marker = overlaysMapRef.current[selectedVehicleId];
    const cardLat = marker?.currentLat ?? rawLat;
    const cardLng = marker?.currentLng ?? rawLng;
    if (!isValidCoord(cardLng, cardLat)) return;

    class VehicleCardOverlay extends window.google.maps.OverlayView {
      constructor(lat, lng, container) {
        super();
        this.lat = lat;
        this.lng = lng;
        this.container = container;
        this.resizeObserver = null;
        this.stopMapEvent = (e) => e.stopPropagation();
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
        this.container.style.transform = "translate3d(-9999px, -9999px, 0)";
        this.container.addEventListener("wheel", this.stopMapEvent, { passive: true });
        this.container.addEventListener("mousedown", this.stopMapEvent);
        this.container.addEventListener("touchstart", this.stopMapEvent, { passive: true });
        panes?.floatPane?.appendChild(this.container);

        if (typeof ResizeObserver !== "undefined") {
          this.resizeObserver = new ResizeObserver(() => {
            requestAnimationFrame(() => this.draw());
          });
          this.resizeObserver.observe(this.container);
        }
        requestAnimationFrame(() => this.draw());
      }

      draw() {
        const projection = this.getProjection();
        if (!projection || !this.container) return;
        const mapDiv = map.getDiv();
        const mapW = mapDiv?.clientWidth || 800;
        const mapH = mapDiv?.clientHeight || 560;
        const pad = 12;
        const gap = 36;

        // Ensure card can never exceed the map viewport height
        const maxCardH = Math.max(200, mapH - pad * 2);
        this.container.style.maxHeight = `${maxCardH}px`;
        this.container.style.display = "flex";

        const latLng = new window.google.maps.LatLng(this.lat, this.lng);
        const divPt = projection.fromLatLngToDivPixel(latLng);
        const viewPt = projection.fromLatLngToContainerPixel(latLng);
        if (!divPt || !viewPt) return;

        const cardW = Math.min(this.container.offsetWidth || 384, mapW - pad * 2);
        const cardH = Math.min(this.container.offsetHeight || 340, maxCardH);
        const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

        let left;
        let top;
        let placement = "top";

        if (viewPt.y - gap - cardH >= pad) {
          // Fits cleanly above the vehicle
          placement = "top";
          top = viewPt.y - gap - cardH;
          left = viewPt.x - cardW / 2;
        } else if (viewPt.y + gap + cardH <= mapH - pad) {
          // Fits cleanly below the vehicle
          placement = "bottom";
          top = viewPt.y + gap;
          left = viewPt.x - cardW / 2;
        } else if (viewPt.x + gap + cardW <= mapW - pad) {
          // Fits cleanly to the right of the vehicle
          placement = "right";
          left = viewPt.x + gap;
          top = viewPt.y - cardH / 2;
        } else if (viewPt.x - gap - cardW >= pad) {
          // Fits cleanly to the left of the vehicle
          placement = "left";
          left = viewPt.x - gap - cardW;
          top = viewPt.y - cardH / 2;
        } else {
          // Compact viewport: keep centered and strictly inside map edges
          placement = "center";
          left = viewPt.x - cardW / 2;
          top = viewPt.y - cardH / 2;
        }

        // Strictly clamp within visible map bounds so no portion is clipped off-screen
        left = clamp(left, pad, Math.max(pad, mapW - cardW - pad));
        top = clamp(top, pad, Math.max(pad, mapH - cardH - pad));

        const pointer = this.container.querySelector(".card-tooltip-pointer");
        if (pointer) {
          pointer.style.display = placement === "top" ? "block" : "none";
        }

        const dx = left - viewPt.x;
        const dy = top - viewPt.y;
        this.container.style.transform = `translate3d(${Math.round(divPt.x + dx)}px, ${Math.round(divPt.y + dy)}px, 0)`;
      }

      onRemove() {
        if (this.resizeObserver) {
          this.resizeObserver.disconnect();
          this.resizeObserver = null;
        }
        if (this.container) {
          this.container.removeEventListener("wheel", this.stopMapEvent);
          this.container.removeEventListener("mousedown", this.stopMapEvent);
          this.container.removeEventListener("touchstart", this.stopMapEvent);
          if (this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
          }
        }
      }

      updatePosition(lat, lng) {
        this.lat = lat;
        this.lng = lng;
        this.draw();
      }
    }

    if (cardOverlayRef.current) {
      cardOverlayRef.current.updatePosition(cardLat, cardLng);
    } else {
      cardOverlayRef.current = new VehicleCardOverlay(cardLat, cardLng, cardContainerRef.current);
    }

    return () => {
      if (cardOverlayRef.current) {
        cardOverlayRef.current.setMap(null);
        cardOverlayRef.current = null;
      }
    };
  }, [selectedVehicleId, Boolean(selectedVehicleFull), isLoaded]);

  const selectedVehicleIdRef = useRef(selectedVehicleId);
  useEffect(() => {
    selectedVehicleIdRef.current = selectedVehicleId;
  }, [selectedVehicleId]);
  useEffect(() => {
    selectedLastImeiRef.current = selectedLastImei;
  }, [selectedLastImei]);

  // Clean unmount for persistent overlays and trails
  useEffect(() => {
    return () => {
      Object.keys(overlaysMapRef.current).forEach((imei) => {
        try {
          overlaysMapRef.current[imei]?.setMap(null);
        } catch (e) {}
      });
      overlaysMapRef.current = {};

      Object.values(trailsRef.current).forEach((trail) => trail.remove());
      trailsRef.current = {};
    };
  }, []);

  // 3. Render and Update Custom Markers & Breadcrumb Trails for vehicles
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !window.google?.maps?.OverlayView) return;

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
        // Top-down vehicle SVG nose points strictly North (0°); rotate directly by compass heading
        this.continuousHeading = this.currentHeading;
        this.trail = new VehicleTrail(map, trailSettings);
        if (isValidCoord(this.currentLng, this.currentLat)) {
          this.trail.add({ lat: this.currentLat, lng: this.currentLng });
        }
        trailsRef.current[this.imei] = this.trail;
        this.live = startLiveVehicle(this.imei, (frame) => this.onFrame(frame));
        this.live.push(device);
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

        const vehicleImage = vehicleImageMap[this.imei] || getVehicleCategoryIcon(this.device);
        const waveColor = getVehicleWaveColor(this.device);
        const name = this.device.name || this.device.plateNumber || this.device.vehicle_name || `Tracker ${this.imei.slice(-4)}`;

        div.innerHTML = `
          <div class="relative flex items-center justify-center -translate-x-1/2 -translate-y-1/2 pointer-events-auto" style="width: 50px; height: 50px;">
            <div class="marker-label absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-1.5 py-0.5 bg-slate-900/85 backdrop-blur-xs text-white text-[10px] font-medium rounded shadow-sm whitespace-nowrap border border-slate-700/50">
              ${name}
            </div>
            <div class="marker-circle car-status-circle" style="background-color: ${waveColor};"></div>
            <div class="car-wave-container">
              <div class="marker-wave-1 car-wave-ring" style="background-color: ${waveColor};"></div>
              <div class="marker-wave-2 car-wave-ring wave-2" style="background-color: ${waveColor};"></div>
            </div>
            <div class="marker-heading-ring absolute inset-0 flex items-start justify-center pointer-events-none" style="z-index: 12; transform: rotate(${Math.round(this.continuousHeading)}deg); will-change: transform;">
              <div style="width: 0; height: 0; margin-top: -5px; border-left: 5px solid transparent; border-right: 5px solid transparent; border-bottom: 8px solid #ffffff; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.45));"></div>
            </div>
            <div class="marker-rotator relative flex items-center justify-center" style="z-index: 10; transform: rotate(${Math.round(this.continuousHeading)}deg); will-change: transform;">
              <img src="${vehicleImage}" alt="${name}" class="marker-img w-9 h-9 drop-shadow-md" onerror="this.src='/icons/vehicle/top-car.svg';" />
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
        const headingRing = this.div.querySelector(".marker-heading-ring");
        if (!rotator) return;

        // Shortest-arc continuous rotation for top-down vehicle icon & nose indicator (0° = North)
        if (this.continuousHeading === undefined) {
          this.continuousHeading = targetDeg;
        } else {
          let diff = (targetDeg - this.continuousHeading) % 360;
          if (diff > 180) diff -= 360;
          if (diff < -180) diff += 360;
          this.continuousHeading += diff;
        }

        const rot = `rotate(${Math.round(this.continuousHeading)}deg)`;
        rotator.style.transform = rot;
        if (headingRing) {
          headingRing.style.transform = rot;
        }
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

        const vehicleImage = vehicleImageMap[this.imei] || getVehicleCategoryIcon(this.device);
        const img = this.div.querySelector(".marker-img");
        if (img && img.getAttribute("src") !== vehicleImage) img.setAttribute("src", vehicleImage);
      }

      updateDevice(newDevice) {
        this.device = newDevice;
        this.updateDOMContent();
        this.live.push(newDevice);
      }

      onFrame({ lat, lng, heading, onRoad }) {
        const moved =
          Math.abs(lat - this.currentLat) > 1e-6 ||
          Math.abs(lng - this.currentLng) > 1e-6;
        this.currentLat = lat;
        this.currentLng = lng;
        this.currentHeading = heading;
        this.draw();
        this.updateHeading(heading);
        if (onRoad) this.trail.add({ lat, lng });
        else this.trail.breakLine();

        if (selectedVehicleIdRef.current === this.imei) {
          cardOverlayRef.current?.updatePosition(lat, lng);
        }

        // Follow the specifically clicked vehicle (or the sole vehicle if only 1 exists)
        const totalOverlays = Object.keys(overlaysMapRef.current).length;
        const activeFollowImei =
          followedImeiRef.current ||
          (totalOverlays === 1 ? this.imei : null);
        const isMoving = moved || Number(this.device?.speed || 0) > 2;
        if (activeFollowImei === this.imei && isMoving) {
          this.keepInView(true);
        }
      }

      // Smoothly follow and keep the followed vehicle centered at street zoom
      keepInView(autoZoom = false) {
        const now = performance.now();
        if (autoZoom && map.getZoom() < 17 && now - (this.lastZoom ?? 0) > 2000) {
          this.lastZoom = now;
          map.setZoom(17);
        }
        const point = this.getProjection()?.fromLatLngToContainerPixel(
          new window.google.maps.LatLng(this.currentLat, this.currentLng),
        );
        if (!point) return;
        const { clientWidth: w, clientHeight: h } = map.getDiv();
        const centered =
          Math.abs(point.x - w / 2) < w * 0.12 &&
          Math.abs(point.y - h / 2) < h * 0.12;
        if (centered || now - (this.lastPan ?? 0) < 400) return;
        this.lastPan = now;
        map.panTo({ lat: this.currentLat, lng: this.currentLng });
      }

      onRemove() {
        this.live.stop();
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

      let overlay = overlaysMapRef.current[imei];
      if (!overlay) {
        overlay = new VehicleMarkerOverlay(d, (device) => {
          const devImei = String(device.device_data?.imei ?? device.imei);
          followedImeiRef.current = devImei;
          focusedImeiRef.current = devImei;
          setSelectedVehicleId(devImei);
          dispatch(setSelectedLastImei(devImei));
          const marker = overlaysMapRef.current[devImei];
          if (marker && isValidCoord(marker.currentLng, marker.currentLat)) {
            map.panTo({ lat: marker.currentLat, lng: marker.currentLng });
            if (map.getZoom() < 17) map.setZoom(17);
          }
        });
        overlaysMapRef.current[imei] = overlay;
      } else {
        overlay.updateDevice(d);
      }
    });

    // Remove overlays and polylines for removed devices
    Object.keys(overlaysMapRef.current).forEach((imei) => {
      if (!activeImeis.has(imei)) {
        if (followedImeiRef.current === imei) {
          followedImeiRef.current = null;
        }
        overlaysMapRef.current[imei]?.setMap(null);
        delete overlaysMapRef.current[imei];
        trailsRef.current[imei]?.remove();
        delete trailsRef.current[imei];
      }
    });
  }, [mapDevices, vehicleImageMap, isLoaded]);

  // 4. Focus and follow when a specific vehicle is clicked in the fleet sidebar
  const focusedImeiRef = useRef(selectedLastImei);
  useEffect(() => {
    if (!selectedLastImei || !mapInstanceRef.current) return;
    // Selection changes only: re-centring on every GPS update makes the map jump.
    if (focusedImeiRef.current === selectedLastImei) return;
    const device = baseDevices.find(
      (d) => (d.device_data?.imei ?? d.imei) === selectedLastImei,
    );
    if (!device) return;

    const marker = overlaysMapRef.current[selectedLastImei];
    const lat = Number(marker?.currentLat ?? device.lat ?? device.latitude ?? device.vts_device?.lat);
    const lng = Number(marker?.currentLng ?? device.lng ?? device.longitude ?? device.vts_device?.lng);
    if (isValidCoord(lng, lat)) {
      focusedImeiRef.current = selectedLastImei;
      followedImeiRef.current = selectedLastImei;
      setSelectedVehicleId(selectedLastImei);
      mapInstanceRef.current.panTo({ lat, lng });
      if (mapInstanceRef.current.getZoom() < 17) {
        mapInstanceRef.current.setZoom(17);
      }
    }
  }, [selectedLastImei, baseDevices]);

  // 5. Fit Bounds to all active vehicles (shows all when multiple exist; zooms & follows when single)
  const fitToAll = () => {
    const map = mapInstanceRef.current;
    if (!map || !window.google?.maps || !mapDevices.length) return;

    const validDevices = mapDevices
      .map((d) => ({
        imei: String(d.device_data?.imei ?? d.imei ?? ""),
        lat: Number(d.lat ?? d.latitude ?? d.vts_device?.lat),
        lng: Number(d.lng ?? d.longitude ?? d.vts_device?.lng),
      }))
      .filter((p) => isValidCoord(p.lng, p.lat));

    if (validDevices.length === 1) {
      followedImeiRef.current = validDevices[0].imei || null;
      map.panTo({ lat: validDevices[0].lat, lng: validDevices[0].lng });
      map.setZoom(17);
      return;
    }

    // Multiple vehicles: show all on screen without locking onto a single vehicle until clicked
    followedImeiRef.current = null;
    setSelectedVehicleId(null);

    const bounds = new window.google.maps.LatLngBounds();
    validDevices.forEach((p) => {
      bounds.extend({ lat: p.lat - 0.002, lng: p.lng - 0.002 });
      bounds.extend({ lat: p.lat + 0.002, lng: p.lng + 0.002 });
    });

    if (validDevices.length > 0) {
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
      {!isLoaded && !isKeyMissing && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-100/70"
          role="status"
          aria-live="polite"
        >
          <span className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-3 text-sm text-slate-600 shadow">
            {loadError ? (
              "Map failed to load."
            ) : (
              <>
                <Loader2 size={18} className="animate-spin text-[#4880ba]" />
                Loading map...
              </>
            )}
          </span>
        </div>
      )}



      {/* Selected Vehicle Info Card Popup - Positioned dynamically inside visible map bounds */}
      {selectedVehicleId && selectedVehicleFull && cardContainerRef.current && createPortal(
        <div className="relative flex flex-col items-center max-h-full drop-shadow-2xl">
          <div className="relative max-h-full flex">
            <VehicleInfoCard
              vehicle={selectedVehicleFull}
              onClose={() => setSelectedVehicleId(null)}
            />
          </div>
          {/* Tooltip Triangle Pointer (shown only when placed directly above the marker) */}
          <div className="card-tooltip-pointer w-0 h-0 border-l-[11px] border-l-transparent border-r-[11px] border-r-transparent border-t-[13px] border-t-white drop-shadow-md -mt-0.5"></div>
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
