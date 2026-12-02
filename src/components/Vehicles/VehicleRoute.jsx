/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable no-unused-vars */
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  FastForward,
  Repeat,
  Crosshair,
  Gauge,
  Clock,
  MapPin,
  Car,
  Layers,
  Scan,
  Download,
  Calendar,
  ChevronRight,
  Route as RouteIcon,
  CircleDot,
  Flame,
  CheckCircle2,
  ParkingSquare,
  Compass,
  ArrowUpRight,
  TrendingUp,
  Settings,
} from "lucide-react";
import VehiclesStatusOption from "../AnalyticsSummary/VehiclesStatusOption";
import useDataQuery from "../../hooks/useDataQuery";
import useGoogleMaps from "../../hooks/useGoogleMaps";
import GoogleMapsKeyNotice from "../common/GoogleMapsKeyNotice";

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" className="w-4 h-4 inline-block shrink-0" xmlns="http://www.w3.org/2000/svg">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>
);

// Haversine distance in meters
function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Calculate bearing between two points in degrees (0 = North, 90 = East, 180 = South, 270 = West)
function calculateBearing(lat1, lon1, lat2, lon2) {
  const y = Math.sin(((lon2 - lon1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.cos(((lon2 - lon1) * Math.PI) / 180);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

// Smooth angle interpolation without 360 wraparound jumps
function interpolateBearing(b1, b2, t) {
  let diff = (b2 - b1) % 360;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return ((b1 + diff * t) % 360 + 360) % 360;
}

// Strictly on-path route densifier with uniform step size and index mapping
function densifyRouteStrictlyOnPath(pts, maxStepMeters = 5) {
  if (!pts || pts.length < 2) return pts || [];
  const result = [];
  const n = pts.length;
  const rawToDenseMap = new Array(n);

  for (let i = 0; i < n - 1; i++) {
    rawToDenseMap[i] = result.length;
    const pCurr = pts[i];
    const pNext = pts[i + 1];

    const distM = haversineMeters(
      pCurr.latitude,
      pCurr.longitude,
      pNext.latitude,
      pNext.longitude
    );

    // Uniform step calculation: avoid teleport caps so long segments remain smooth
    const steps = Math.max(1, Math.min(250, Math.ceil(distM / maxStepMeters)));
    const bearing = calculateBearing(
      pCurr.latitude,
      pCurr.longitude,
      pNext.latitude,
      pNext.longitude
    );

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const lat = pCurr.latitude + (pNext.latitude - pCurr.latitude) * t;
      const lon = pCurr.longitude + (pNext.longitude - pCurr.longitude) * t;
      const spd = pCurr.speed + (pNext.speed - pCurr.speed) * t;

      const tCurr = new Date(pCurr.time).getTime();
      const tNext = new Date(pNext.time).getTime();
      const timeMs = tCurr + (tNext - tCurr) * t;

      const distKm =
        pCurr.distanceKm + (pNext.distanceKm - pCurr.distanceKm) * t;

      result.push({
        latitude: lat,
        longitude: lon,
        speed: Math.round(spd),
        course: Math.round(bearing),
        time: new Date(timeMs).toISOString(),
        acc: spd > 0 || pCurr.acc,
        distanceKm: Math.round(distKm * 100) / 100,
        originalIndex: i,
        segmentDistanceM: distM / steps,
      });
    }
  }

  rawToDenseMap[n - 1] = result.length;
  // Final destination point
  const last = pts[n - 1];
  const prev = pts[n - 2];
  const finalBearing = prev
    ? calculateBearing(prev.latitude, prev.longitude, last.latitude, last.longitude)
    : last.course || 0;

  result.push({
    latitude: last.latitude,
    longitude: last.longitude,
    speed: last.speed,
    course: Math.round(finalBearing),
    time: last.time,
    acc: last.acc,
    distanceKm: last.distanceKm,
    originalIndex: n - 1,
    segmentDistanceM: 0,
  });

  result.rawToDenseMap = rawToDenseMap;
  return result;
}

const VehicleRoute = () => {
  const { isLoaded, loadError, apiKey, updateApiKey, isKeyMissing } = useGoogleMaps();

  const containerRef = useRef(null);
  const mapDivRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const trafficLayerRef = useRef(null);

  // Polyline refs
  const fullCasingPolylineRef = useRef(null);
  const fullPolylineRef = useRef(null);
  const travelledCasingPolylineRef = useRef(null);
  const travelledPolylineRef = useRef(null);

  // Marker refs
  const startMarkerRef = useRef(null);
  const endMarkerRef = useRef(null);
  const stopMarkersRef = useRef([]);
  const vehicleCursorOverlayRef = useRef(null);
  const cursorDivRef = useRef(null);

  // Redux selection for active vehicle
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  const targetImei =
    selectedLastImei ||
    (selectedImeis && selectedImeis.length > 0 ? selectedImeis[0] : null) ||
    "";

  // Filter state
  const [period, setPeriod] = useState("7days");
  const [mapTypeId, setMapTypeId] = useState("roadmap");
  const [trafficEnabled, setTrafficEnabled] = useState(false);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(2);
  const [isLoop, setIsLoop] = useState(false);
  const [followVehicle, setFollowVehicle] = useState(true);
  const [selectedStop, setSelectedStop] = useState(null);
  const [skipStoppages, setSkipStoppages] = useState(true);

  // Fetch Route Data
  const url = targetImei ? `/api/vts/vehicles/${targetImei}/route?period=${period}` : null;
  const { data: routeData, isLoading, refetch } = useDataQuery(
    ["vehicle-route-playback", targetImei, period],
    url,
    Boolean(targetImei),
    {
      staleTime: 10000,
    }
  );

  const rawPoints = useMemo(() => {
    if (routeData?.points && Array.isArray(routeData.points)) {
      return routeData.points;
    }
    return [];
  }, [routeData]);

  const densePoints = useMemo(() => {
    if (rawPoints.length === 0) return [];
    return densifyRouteStrictlyOnPath(rawPoints, 5);
  }, [rawPoints]);

  const stats = routeData?.stats || {
    totalPoints: 0,
    distanceKm: 0,
    duration: "0s",
    maxSpeed: 0,
    avgSpeed: 0,
    stopsCount: 0,
  };

  const stops = useMemo(() => {
    if (!routeData?.stops || !Array.isArray(routeData.stops)) {
      return [];
    }
    if (!densePoints || densePoints.length === 0) return routeData.stops;

    const rawMap = densePoints.rawToDenseMap || [];
    return routeData.stops.map((st, i) => {
      let denseIdx = -1;
      if (st.pointIndex !== undefined && rawMap[st.pointIndex] !== undefined) {
        denseIdx = rawMap[st.pointIndex];
      }
      if (denseIdx === -1) {
        denseIdx = densePoints.findIndex(
          (p) =>
            Math.abs(p.latitude - st.latitude) < 0.0006 &&
            Math.abs(p.longitude - st.longitude) < 0.0006
        );
      }
      return {
        ...st,
        denseIndex: denseIdx >= 0 ? denseIdx : 0,
        stopNumber: i + 1,
      };
    });
  }, [routeData, densePoints]);

  const vehicle = routeData?.vehicle || {
    name: "Vehicle",
    plateNumber: "---",
    category: "Car",
    status: "Online",
    isOnline: true,
  };

  // High precision cursor state
  const [cursorPos, setCursorPos] = useState({
    latitude: 23.8103,
    longitude: 90.4125,
    speed: 0,
    course: 0,
    distanceKm: 0,
    time: new Date().toISOString(),
    progress: 0,
  });

  const startPoint = densePoints[0];
  const endPoint = densePoints[densePoints.length - 1];

  // Animation controller ref
  const animRef = useRef({
    progress: 0,
    lastTime: 0,
    rafId: null,
  });

  // 1. Initialize Google Map
  useEffect(() => {
    if (!isLoaded || !mapDivRef.current || !window.google?.maps?.Map || !window.google?.maps?.OverlayView) return;

    if (!mapInstanceRef.current) {
      const map = new window.google.maps.Map(mapDivRef.current, {
        center: { lat: 23.8103, lng: 90.4125 },
        zoom: 13,
        mapTypeId: "roadmap",
        mapTypeControl: false, // Custom controls in header
        streetViewControl: true,
        streetViewControlOptions: {
          position: window.google?.maps?.ControlPosition?.RIGHT_BOTTOM || 9,
        },
        fullscreenControl: false,
        zoomControl: true,
        zoomControlOptions: {
          position: window.google?.maps?.ControlPosition?.RIGHT_CENTER || 8,
        },
      });

      trafficLayerRef.current = new window.google.maps.TrafficLayer();
      mapInstanceRef.current = map;

      // Custom Vehicle Cursor HTML OverlayView
      class VehicleCursorOverlay extends window.google.maps.OverlayView {
        constructor() {
          super();
          this.div = null;
          this.pos = new window.google.maps.LatLng(23.8103, 90.4125);
        }
        onAdd() {
          const panes = this.getPanes();
          if (cursorDivRef.current) {
            this.div = cursorDivRef.current;
            (panes.floatPane || panes.overlayMouseTarget).appendChild(this.div);
          }
        }
        draw() {
          const projection = this.getProjection();
          if (!projection || !this.div) return;
          const point = projection.fromLatLngToDivPixel(this.pos);
          if (point) {
            this.div.style.left = `${point.x}px`;
            this.div.style.top = `${point.y}px`;
            this.div.style.display = "flex";
          }
        }
        onRemove() {
          if (this.div && this.div.parentNode) {
            this.div.parentNode.removeChild(this.div);
          }
        }
        setPosition(lat, lng) {
          this.pos = new window.google.maps.LatLng(lat, lng);
          this.draw();
        }
      }

      const cursorOverlay = new VehicleCursorOverlay();
      cursorOverlay.setMap(map);
      vehicleCursorOverlayRef.current = cursorOverlay;

      // Setup Polylines
      // 1. FULL ROUTE TRACE (High-visibility Royal Blue Route Line with White Border & Directional Arrows)
      fullCasingPolylineRef.current = new window.google.maps.Polyline({
        map,
        strokeColor: "#ffffff",
        strokeWeight: 9,
        strokeOpacity: 0.95,
        zIndex: 4,
      });

      const lineArrowSymbol = {
        path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
        scale: 2.4,
        strokeColor: "#ffffff",
        fillColor: "#1d4ed8",
        fillOpacity: 1,
        strokeWeight: 1.5,
      };

      fullPolylineRef.current = new window.google.maps.Polyline({
        map,
        strokeColor: "#2563eb", // Vibrant high-visibility royal blue route trace
        strokeWeight: 5.5,
        strokeOpacity: 0.9,
        zIndex: 5,
        icons: [
          {
            icon: lineArrowSymbol,
            offset: "35px",
            repeat: "100px",
          },
        ],
      });

      // 2. ACTIVE TRACING LINE (Vibrant Katsana orange that dynamically follows vehicle cursor)
      travelledCasingPolylineRef.current = new window.google.maps.Polyline({
        map,
        strokeColor: "#ffffff",
        strokeWeight: 10,
        strokeOpacity: 0.95,
        zIndex: 8,
      });

      travelledPolylineRef.current = new window.google.maps.Polyline({
        map,
        strokeColor: "#fe8d1c", // Katsana Vibrant Tracing Orange
        strokeWeight: 6.5,
        strokeOpacity: 1.0,
        zIndex: 9,
      });
    }
  }, [isLoaded]);

  // 2. Toggle Map Type & Traffic Layer
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setMapTypeId(mapTypeId);
  }, [mapTypeId]);

  useEffect(() => {
    if (!trafficLayerRef.current || !mapInstanceRef.current) return;
    if (trafficEnabled) {
      trafficLayerRef.current.setMap(mapInstanceRef.current);
    } else {
      trafficLayerRef.current.setMap(null);
    }
  }, [trafficEnabled]);

  // Fit map bounds to whole route when points load
  const fitToRoute = () => {
    const map = mapInstanceRef.current;
    if (!map || !window.google?.maps) return;

    try {
      if (densePoints.length > 0) {
        const bounds = new window.google.maps.LatLngBounds();
        densePoints.forEach((p) => {
          bounds.extend({ lat: p.latitude, lng: p.longitude });
        });
        map.fitBounds(bounds, {
          top: 60,
          bottom: 120,
          left: 60,
          right: 60,
        });
      } else {
        const lat = Number(routeData?.vehicle?.latestPosition?.latitude || cursorPos.latitude || 23.8103);
        const lng = Number(routeData?.vehicle?.latestPosition?.longitude || cursorPos.longitude || 90.4125);
        map.panTo({ lat, lng });
        map.setZoom(14);
      }
    } catch (e) {
      console.warn("Failed to fit bounds", e);
    }
  };

  // 3. Update Map Polylines and Markers when densePoints or stops change
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google?.maps) return;
    const map = mapInstanceRef.current;

    // A. Update Full Route Path
    if (densePoints.length >= 2) {
      const gPath = densePoints.map((p) => ({ lat: p.latitude, lng: p.longitude }));
      fullCasingPolylineRef.current?.setPath(gPath);
      fullPolylineRef.current?.setPath(gPath);

      // Reset travelled line to initial point
      const initTravelled = [gPath[0], gPath[0]];
      travelledCasingPolylineRef.current?.setPath(initTravelled);
      travelledPolylineRef.current?.setPath(initTravelled);
    } else {
      fullCasingPolylineRef.current?.setPath([]);
      fullPolylineRef.current?.setPath([]);
      travelledCasingPolylineRef.current?.setPath([]);
      travelledPolylineRef.current?.setPath([]);
    }

    // B. Start & End Markers
    if (startMarkerRef.current) startMarkerRef.current.setMap(null);
    if (endMarkerRef.current) endMarkerRef.current.setMap(null);

    if (startPoint) {
      startMarkerRef.current = new window.google.maps.Marker({
        position: { lat: startPoint.latitude, lng: startPoint.longitude },
        map,
        title: "Route Start",
        label: {
          text: "A",
          color: "#ffffff",
          fontWeight: "bold",
          fontSize: "11px",
        },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: "#10b981",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2.5,
        },
        zIndex: 10,
      });
    }

    if (endPoint) {
      endMarkerRef.current = new window.google.maps.Marker({
        position: { lat: endPoint.latitude, lng: endPoint.longitude },
        map,
        title: "Route Finish",
        label: {
          text: "B",
          color: "#ffffff",
          fontWeight: "bold",
          fontSize: "11px",
        },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: "#ef4444",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2.5,
        },
        zIndex: 10,
      });
    }

    // C. Stop Markers
    stopMarkersRef.current.forEach((m) => m.setMap(null));
    stopMarkersRef.current = [];

    stops.forEach((st, idx) => {
      const stopMarker = new window.google.maps.Marker({
        position: { lat: st.latitude, lng: st.longitude },
        map,
        title: `Stop P${idx + 1}: ${st.duration}`,
        label: {
          text: `P${idx + 1}`,
          color: "#ffffff",
          fontWeight: "bold",
          fontSize: "10px",
        },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 13,
          fillColor: "#f59e0b",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
        zIndex: 9,
      });

      stopMarker.addListener("click", () => {
        setSelectedStop(st);
        smoothMoveToStop(st.denseIndex);
      });

      stopMarkersRef.current.push(stopMarker);
    });

    // Auto-fit to route
    const timer = setTimeout(() => {
      fitToRoute();
    }, 400);

    return () => clearTimeout(timer);
  }, [densePoints.length, stops.length, isLoaded]);

  // Reset playback when points or target vehicle changes
  useEffect(() => {
    animRef.current.progress = 0;
    setIsPlaying(false);
    if (densePoints.length > 0) {
      const p = densePoints[0];
      setCursorPos({
        latitude: p.latitude,
        longitude: p.longitude,
        speed: p.speed,
        course: p.course,
        distanceKm: p.distanceKm,
        time: p.time,
        progress: 0,
      });
      vehicleCursorOverlayRef.current?.setPosition(p.latitude, p.longitude);
    } else {
      const lat = Number(routeData?.vehicle?.latestPosition?.latitude || 23.8103);
      const lng = Number(routeData?.vehicle?.latestPosition?.longitude || 90.4125);
      setCursorPos({
        latitude: lat,
        longitude: lng,
        speed: 0,
        course: 0,
        distanceKm: 0,
        time: new Date().toISOString(),
        progress: 0,
      });
      vehicleCursorOverlayRef.current?.setPosition(lat, lng);
    }
  }, [targetImei, period, densePoints.length, routeData]);

  // Update position at specific float progress (60 FPS smooth interpolation strictly on path)
  const applyProgress = (prog, updateMapLayer = true) => {
    if (densePoints.length < 2) return;
    const maxIdx = densePoints.length - 1;
    const clampedProg = Math.max(0, Math.min(maxIdx, prog));

    const idx = Math.floor(clampedProg);
    const frac = clampedProg - idx;
    const p1 = densePoints[idx];
    const p2 = densePoints[Math.min(idx + 1, maxIdx)];

    if (!p1 || !p2) return;

    // Strict linear interpolation along the exact road segment
    const lng = p1.longitude + (p2.longitude - p1.longitude) * frac;
    const lat = p1.latitude + (p2.latitude - p1.latitude) * frac;
    const spd = p1.speed + (p2.speed - p1.speed) * frac;
    const segBearing = calculateBearing(p1.latitude, p1.longitude, p2.latitude, p2.longitude);
    const smoothCourse = interpolateBearing(p1.course || segBearing, p2.course || segBearing, frac);
    const distKm = p1.distanceKm + (p2.distanceKm - p1.distanceKm) * frac;

    setCursorPos({
      latitude: lat,
      longitude: lng,
      speed: Math.round(spd),
      course: Math.round(smoothCourse),
      distanceKm: Math.round(distKm * 100) / 100,
      time: p1.time,
      progress: clampedProg,
    });

    // Update vehicle cursor overlay position on Google Map
    if (vehicleCursorOverlayRef.current) {
      vehicleCursorOverlayRef.current.setPosition(lat, lng);
    }

    // Update active travelled polyline (DYNAMIC TRACING LINE)
    if (updateMapLayer && travelledPolylineRef.current) {
      try {
        const travelledCoords = densePoints
          .slice(0, idx + 1)
          .map((pt) => ({ lat: pt.latitude, lng: pt.longitude }));
        travelledCoords.push({ lat, lng });

        travelledCasingPolylineRef.current?.setPath(travelledCoords);
        travelledPolylineRef.current.setPath(travelledCoords);
      } catch (e) {}
    }

    // Camera following
    if (followVehicle && mapInstanceRef.current) {
      try {
        const center = mapInstanceRef.current.getCenter();
        if (center) {
          const distM = haversineMeters(center.lat(), center.lng(), lat, lng);
          if (distM > 60) {
            mapInstanceRef.current.panTo({ lat, lng });
          }
        }
      } catch (e) {}
    }
  };

  // Smoothly move along the exact road path to any target stop with active tracing line
  const smoothMoveToStop = (targetDenseIndex, onComplete) => {
    if (densePoints.length < 2) return;
    if (animRef.current.rafId) {
      cancelAnimationFrame(animRef.current.rafId);
      animRef.current.rafId = null;
    }
    setIsPlaying(false);

    const startProg = animRef.current.progress;
    const endProg = Math.max(0, Math.min(densePoints.length - 1, targetDenseIndex));

    if (Math.abs(endProg - startProg) < 1) {
      animRef.current.progress = endProg;
      applyProgress(endProg, true);
      if (onComplete) onComplete();
      return;
    }

    const frameDiff = Math.abs(endProg - startProg);
    // Relaxed, slow, and cinematic gliding pace (3.5s to 7.5s)
    const duration = Math.min(7500, Math.max(3500, frameDiff * 10));
    const startTime = performance.now();

    const animateTransition = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth cubic ease-in-out curve
      const easeT = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const currentProg = startProg + (endProg - startProg) * easeT;

      animRef.current.progress = currentProg;
      applyProgress(currentProg, true);

      if (t < 1) {
        animRef.current.rafId = requestAnimationFrame(animateTransition);
      } else {
        animRef.current.progress = endProg;
        applyProgress(endProg, true);
        animRef.current.rafId = null;
        if (onComplete) onComplete();
      }
    };

    animRef.current.rafId = requestAnimationFrame(animateTransition);
  };

  // Move smoothly to Next Stop with tracing line
  const handleNextStop = () => {
    if (stops.length === 0 || densePoints.length === 0) return;
    const curProg = animRef.current.progress;
    const nextSt = stops.find((s) => s.denseIndex > curProg + 5);
    if (nextSt) {
      setSelectedStop(nextSt);
      smoothMoveToStop(nextSt.denseIndex);
    } else {
      smoothMoveToStop(densePoints.length - 1);
    }
  };

  // Move smoothly to Previous Stop with tracing line
  const handlePrevStop = () => {
    if (stops.length === 0 || densePoints.length === 0) return;
    const curProg = animRef.current.progress;
    const prevSt = [...stops].reverse().find((s) => s.denseIndex < curProg - 5);
    if (prevSt) {
      setSelectedStop(prevSt);
      smoothMoveToStop(prevSt.denseIndex);
    } else {
      smoothMoveToStop(0);
    }
  };

  // 60 FPS RequestAnimationFrame Continuous Playback Loop (Distance & Speed proportional)
  useEffect(() => {
    if (!isPlaying || densePoints.length < 2) return;

    animRef.current.lastTime = performance.now();

    const animate = (now) => {
      const dt = Math.min((now - animRef.current.lastTime) / 1000, 0.1);
      animRef.current.lastTime = now;

      const idx = Math.floor(animRef.current.progress);
      const currPt = densePoints[idx] || densePoints[0];
      const ptSpeed = currPt?.speed || 0;

      // Distance and speed proportional advancement (slow, steady, and smooth playback)
      let metersPerSec = 10 * playbackSpeed;
      if (ptSpeed > 0) {
        metersPerSec = Math.max(6, (ptSpeed * 1000 / 3600) * 0.5) * playbackSpeed;
      } else if (skipStoppages) {
        metersPerSec = 18 * playbackSpeed;
      } else {
        metersPerSec = 3 * playbackSpeed;
      }

      const stepDistM = currPt?.segmentDistanceM || 5;
      const progressDelta = (metersPerSec * dt) / Math.max(1, stepDistM);
      const nextProg = animRef.current.progress + progressDelta;

      if (nextProg >= densePoints.length - 1) {
        if (isLoop) {
          animRef.current.progress = 0;
          applyProgress(0, true);
          animRef.current.rafId = requestAnimationFrame(animate);
        } else {
          animRef.current.progress = densePoints.length - 1;
          applyProgress(densePoints.length - 1, true);
          setIsPlaying(false);
        }
      } else {
        animRef.current.progress = nextProg;
        applyProgress(nextProg, true);
        animRef.current.rafId = requestAnimationFrame(animate);
      }
    };

    animRef.current.rafId = requestAnimationFrame(animate);

    return () => {
      if (animRef.current.rafId) {
        cancelAnimationFrame(animRef.current.rafId);
      }
    };
  }, [isPlaying, densePoints, playbackSpeed, isLoop, followVehicle, skipStoppages]);

  // Playback Control Handlers
  const handleTogglePlay = () => {
    if (animRef.current.progress >= densePoints.length - 1) {
      animRef.current.progress = 0;
      applyProgress(0, true);
      setIsPlaying(true);
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  const handleRestart = () => {
    animRef.current.progress = 0;
    applyProgress(0, true);
    setIsPlaying(false);
  };

  const handleStepBack = () => {
    const next = Math.max(0, animRef.current.progress - 30);
    animRef.current.progress = next;
    applyProgress(next, true);
  };

  const handleStepForward = () => {
    const next = Math.min(
      densePoints.length - 1,
      animRef.current.progress + 30
    );
    animRef.current.progress = next;
    applyProgress(next, true);
  };

  const handleScrubberChange = (e) => {
    const val = parseFloat(e.target.value);
    animRef.current.progress = val;
    applyProgress(val, true);
  };

  // CSV Export
  const exportRouteCSV = () => {
    if (rawPoints.length === 0) return;
    const headers = [
      "Index",
      "Timestamp",
      "Latitude",
      "Longitude",
      "Speed (km/h)",
      "Heading (deg)",
      "CumDistance (km)",
    ];
    const rows = rawPoints.map((p, idx) => [
      idx + 1,
      `"${p.time}"`,
      p.latitude,
      p.longitude,
      p.speed,
      p.course,
      p.distanceKm,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Route_${vehicle.plateNumber || targetImei}_${period}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Fullscreen Toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => {
        console.warn("Fullscreen request error:", err);
      });
    } else {
      document.exitFullscreen().catch((err) => {
        console.warn("Exit fullscreen error:", err);
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className="space-y-4 font-hind bg-slate-50/50 min-h-screen p-1 md:p-2"
    >
      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-xs border border-gray-100">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium mb-0.5">
            <Link
              to="/dashboard"
              className="hover:text-orange-500 transition-colors"
            >
              Dashboard
            </Link>
            <ChevronRight size={12} />
            <Link
              to="/dashboard/vehicles/dashboard"
              className="hover:text-orange-500 transition-colors"
            >
              Vehicles
            </Link>
            <ChevronRight size={12} />
            <span className="text-gray-700 font-semibold">Vehicle Route</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl md:text-2xl font-bold text-gray-800 tracking-tight flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-orange-100 text-orange-600">
                <RouteIcon size={20} />
              </span>
              Vehicle Route Playback
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <GoogleIcon />
              Google Maps
            </span>
          </div>
        </div>

        {/* Period Selector Tabs */}
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs font-semibold text-gray-600">
          {[
            { id: "today", label: "Today" },
            { id: "yesterday", label: "Yesterday" },
            { id: "7days", label: "Last 7 Days" },
            { id: "month", label: "This Month" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                period === tab.id
                  ? "bg-linear-to-r from-orange-400 to-orange-500 text-white shadow-xs font-bold"
                  : "hover:text-gray-900 hover:bg-gray-200/60"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Left 3 Columns Map + Controller | Right 1 Column Drawer */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 items-start">
        {/* Left 3 Columns: Map & Playback Deck */}
        <div className="xl:col-span-3 bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden flex flex-col">
          {/* Subheader bar above map */}
          <div className="px-4 py-2.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 bg-white">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 text-xs font-bold border border-orange-200">
                <Car size={13} className="text-orange-600" />
                <span>{vehicle.name}</span>
                <span className="text-gray-400">|</span>
                <span className="font-mono text-[11px] text-gray-600">
                  {vehicle.plateNumber}
                </span>
              </div>

              {densePoints.length > 0 && (
                <span className="text-[11px] text-gray-500 font-mono hidden md:inline">
                  Strict Path ({densePoints.length} frames)
                </span>
              )}
            </div>

            {/* Google Map Type Switcher & Tools */}
            <div className="flex items-center gap-1.5 text-xs">
              <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => setMapTypeId("roadmap")}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                    mapTypeId === "roadmap"
                      ? "bg-white text-blue-700 shadow-2xs font-bold"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                  title="Google Roadmap"
                >
                  <GoogleIcon />
                  <span>Roadmap</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMapTypeId("satellite")}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    mapTypeId === "satellite"
                      ? "bg-white text-blue-700 shadow-2xs font-bold"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                  title="Google Satellite"
                >
                  Satellite
                </button>
                <button
                  type="button"
                  onClick={() => setMapTypeId("hybrid")}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    mapTypeId === "hybrid"
                      ? "bg-white text-blue-700 shadow-2xs font-bold"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                  title="Google Hybrid"
                >
                  Hybrid
                </button>
              </div>

              {/* Traffic toggle */}
              <button
                type="button"
                onClick={() => setTrafficEnabled(!trafficEnabled)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1 cursor-pointer ${
                  trafficEnabled
                    ? "bg-emerald-500 text-white border-emerald-600 shadow-2xs"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
                title="Toggle Google Live Traffic"
              >
                <Layers size={13} />
                <span>Traffic</span>
              </button>

              <button
                type="button"
                onClick={exportRouteCSV}
                disabled={rawPoints.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:border-orange-300 hover:bg-orange-50 text-gray-700 text-xs font-medium rounded-lg transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
                title="Download CSV coordinates log"
              >
                <Download size={13} className="text-orange-500" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1.5 bg-white border border-gray-200 hover:bg-orange-50 hover:text-orange-600 rounded-lg text-gray-600 transition-colors shadow-2xs cursor-pointer"
                title="Toggle Fullscreen"
              >
                <Scan size={14} />
              </button>
            </div>
          </div>

          {/* Quick Route Summary Strip */}
          <div className="px-4 py-2.5 bg-gray-50/70 border-b border-gray-200 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                <RouteIcon size={14} />
              </div>
              <div>
                <p className="text-[10px] text-gray-400 uppercase font-semibold">
                  Distance
                </p>
                <p className="font-bold text-gray-800 text-xs">
                  {stats.distanceKm}{" "}
                  <span className="text-[10px] font-normal text-gray-500">km</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                <Clock size={14} />
              </div>
              <div>
                <p className="text-[10px] text-gray-400 uppercase font-semibold">
                  Duration
                </p>
                <p className="font-bold text-gray-800 text-xs">
                  {stats.duration}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
                <Gauge size={14} />
              </div>
              <div>
                <p className="text-[10px] text-gray-400 uppercase font-semibold">
                  Top Speed
                </p>
                <p className="font-bold text-gray-800 text-xs">
                  {stats.maxSpeed}{" "}
                  <span className="text-[10px] font-normal text-gray-500">km/h</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <TrendingUp size={14} />
              </div>
              <div>
                <p className="text-[10px] text-gray-400 uppercase font-semibold">
                  Avg Speed
                </p>
                <p className="font-bold text-gray-800 text-xs">
                  {stats.avgSpeed}{" "}
                  <span className="text-[10px] font-normal text-gray-500">km/h</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                <ParkingSquare size={14} />
              </div>
              <div>
                <p className="text-[10px] text-gray-400 uppercase font-semibold">
                  Stops
                </p>
                <p className="font-bold text-gray-800 text-xs">
                  {stats.stopsCount}{" "}
                  <span className="text-[10px] font-normal text-gray-500">stops</span>
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Google Map Area */}
          <div className="relative w-full h-[480px] bg-slate-100 overflow-hidden">
            {isKeyMissing ? (
              <GoogleMapsKeyNotice
                apiKey={apiKey}
                onSaveKey={updateApiKey}
                isMissing={isKeyMissing}
              />
            ) : (
              <div ref={mapDivRef} className="w-full h-full" />
            )}

            {/* Custom Hidden/Floating Vehicle Cursor Overlay Container */}
            <div
              ref={cursorDivRef}
              style={{
                position: "absolute",
                transform: "translate(-50%, -50%)",
                pointerEvents: "none",
                display: "none",
                zIndex: 100,
              }}
              className="items-center justify-center"
            >
              {/* Animated Pulsing Beacon Halo Wave at the tip of the tracing line */}
              <div
                className={`absolute w-14 h-14 rounded-full opacity-60 animate-ping ${
                  cursorPos.speed > 0 ? "bg-orange-400" : "bg-amber-400"
                }`}
              />
              <div className="absolute w-12 h-12 rounded-full border-2 border-orange-500/60 bg-orange-500/20" />

              {/* Bold Oriented Vehicle Cursor sitting directly on top of the Route Trace */}
              <div
                className="w-11 h-11 rounded-full bg-white shadow-2xl border-2 border-orange-500 flex items-center justify-center z-10 will-change-transform"
                style={{
                  transform: `rotate(${cursorPos.course || 0}deg)`,
                  transformOrigin: "center center",
                  transition: "transform 100ms linear",
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-6 h-6 text-orange-600 fill-orange-500"
                >
                  <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z" />
                </svg>
              </div>

              {/* Dynamic Pinned HUD Pill */}
              <div className="absolute -top-11 bg-slate-900/95 backdrop-blur-md text-white px-3 py-1 rounded-xl shadow-2xl text-[11px] whitespace-nowrap border border-orange-400/60 flex items-center gap-2 z-20">
                <span className="font-bold text-emerald-400 font-mono">
                  {cursorPos.speed} km/h
                </span>
                <span className="text-gray-400">•</span>
                <span className="font-mono text-gray-200">
                  {cursorPos.distanceKm.toFixed(1)} km
                </span>
                <span className="text-gray-400">•</span>
                <span className="text-orange-400 font-semibold font-mono text-[10px]">
                  {Math.round(cursorPos.course || 0)}°
                </span>
              </div>
            </div>

            {/* Map Overlay Quick Controls */}
            <div className="absolute top-3 right-3 flex flex-col gap-2 z-10">
              <button
                type="button"
                onClick={fitToRoute}
                className="w-8 h-8 rounded-lg bg-white shadow-md border border-gray-200 text-gray-700 hover:text-orange-600 hover:bg-orange-50 flex items-center justify-center transition-colors cursor-pointer"
                title="Fit Route to View"
              >
                <Crosshair size={15} />
              </button>
            </div>

            {/* Floating Live Telematics Card */}
            <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm p-3 rounded-xl shadow-lg border border-gray-200 text-xs z-10 max-w-xs space-y-1.5 hidden sm:block">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-gray-800 flex items-center gap-1.5">
                  <Car size={14} className="text-orange-500" />
                  {vehicle.name}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    densePoints.length === 0
                      ? "bg-gray-100 text-gray-700 border border-gray-200"
                      : cursorPos.speed > 0
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                      : "bg-amber-100 text-amber-800 border border-amber-200"
                  }`}
                >
                  {densePoints.length === 0
                    ? "Parked / Stationary"
                    : cursorPos.speed > 0
                    ? "Moving on Route"
                    : "Idle / Stopped"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div>
                  <span className="text-gray-400 block text-[10px]">Speed</span>
                  <span className="font-bold font-mono text-orange-600 text-sm">
                    {cursorPos.speed} km/h
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Distance</span>
                  <span className="font-bold font-mono text-gray-700 text-sm">
                    {cursorPos.distanceKm.toFixed(1)} / {stats.distanceKm} km
                  </span>
                </div>
              </div>

              <div className="text-[10px] text-gray-500 font-mono pt-1 border-t border-gray-100 flex items-center gap-1">
                <Clock size={11} className="text-gray-400" />
                {new Date(cursorPos.time).toLocaleTimeString("en-GB", {
                  timeZone: "Asia/Dhaka",
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}{" "}
                • {new Date(cursorPos.time).toLocaleDateString("en-GB", {
                  timeZone: "Asia/Dhaka",
                  day: "2-digit",
                  month: "short",
                })}
              </div>
            </div>

            {/* Empty state overlay when 0 movement frames */}
            {densePoints.length === 0 && !isLoading && (
              <div className="absolute inset-x-4 top-16 md:inset-auto md:top-4 md:right-14 z-20 pointer-events-none">
                <div className="bg-white/95 backdrop-blur-sm border border-gray-200 shadow-lg rounded-xl p-3 flex items-center gap-3 pointer-events-auto max-w-sm">
                  <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-500 flex items-center justify-center shrink-0">
                    <RouteIcon size={16} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-800">
                      No Movements Recorded
                    </p>
                    <p className="text-[11px] text-gray-500">
                      No trips or movement telemetry found for this vehicle in the selected period. Vehicle is currently parked.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM PLAYBACK CONTROLLER DECK */}
          <div className="p-4 bg-orange-50/50 border-t border-gray-200 flex flex-col gap-3">
            {/* Timeline Progress Scrubber */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                <span className="flex items-center gap-1.5">
                  <Clock size={12} className="text-orange-500" />
                  <span className="font-mono text-gray-800 font-bold">
                    Frame {Math.round(cursorPos.progress) + 1}
                  </span>
                  <span className="text-gray-400">/</span>
                  <span className="font-mono text-gray-500">
                    {densePoints.length}
                  </span>
                  <span className="text-gray-300">•</span>
                  <span className="font-mono text-gray-600">
                    {new Date(cursorPos.time).toLocaleTimeString("en-GB", {
                      timeZone: "Asia/Dhaka",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </span>
                </span>

                <span className="font-mono text-orange-600 font-bold">
                  {cursorPos.distanceKm.toFixed(1)} km / {stats.distanceKm} km
                </span>
              </div>

              {/* Progress Slider */}
              <div className="relative flex items-center">
                <input
                  type="range"
                  min="0"
                  max={Math.max(1, densePoints.length - 1)}
                  step="0.1"
                  value={cursorPos.progress}
                  onChange={handleScrubberChange}
                  className="w-full h-2.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-500 transition-all focus:outline-hidden"
                  style={{
                    background: `linear-gradient(to right, #fe8d1c ${
                      densePoints.length > 1
                        ? (cursorPos.progress / (densePoints.length - 1)) * 100
                        : 0
                    }%, #e5e7eb ${
                      densePoints.length > 1
                        ? (cursorPos.progress / (densePoints.length - 1)) * 100
                        : 0
                    }%)`,
                  }}
                />
              </div>
            </div>

            {/* Playback Button Controls & Options */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {/* Center Playback Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="p-2 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-orange-600 hover:bg-orange-50 transition-colors shadow-2xs cursor-pointer"
                  title="Reset to Start"
                >
                  <RotateCcw size={15} />
                </button>

                {/* Prev Stop Button */}
                <button
                  type="button"
                  onClick={handlePrevStop}
                  disabled={densePoints.length === 0}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-gray-200 hover:border-orange-300 hover:bg-orange-50 text-gray-700 text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-40"
                  title="Smoothly glide to Previous Stop with tracing line"
                >
                  <SkipBack size={14} className="text-orange-500" />
                  <span className="hidden sm:inline">Prev Stop</span>
                </button>

                {/* Primary Play / Pause Button */}
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  disabled={densePoints.length === 0}
                  className={`flex items-center gap-2 px-5 py-2 rounded-xl font-bold text-xs shadow-md transition-all ${
                    densePoints.length === 0
                      ? "bg-gray-300 text-gray-500 cursor-not-allowed shadow-none"
                      : "bg-linear-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600 text-white hover:shadow-lg cursor-pointer"
                  }`}
                  title={densePoints.length === 0 ? "No movement frames to play" : "Play route"}
                >
                  {isPlaying ? (
                    <>
                      <Pause size={16} className="fill-white" />
                      <span>PAUSE</span>
                    </>
                  ) : (
                    <>
                      <Play size={16} className="fill-white" />
                      <span>
                        {cursorPos.progress >= densePoints.length - 1
                          ? "REPLAY"
                          : "PLAY"}
                      </span>
                    </>
                  )}
                </button>

                {/* Next Stop Button */}
                <button
                  type="button"
                  onClick={handleNextStop}
                  disabled={densePoints.length === 0}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-gray-200 hover:border-orange-300 hover:bg-orange-50 text-gray-700 text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-40"
                  title="Smoothly glide to Next Stop with tracing line"
                >
                  <span className="hidden sm:inline">Next Stop</span>
                  <SkipForward size={14} className="text-orange-500" />
                </button>
              </div>

              {/* Right Side Options & Controls */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Skip Idle Stoppages Toggle */}
                <button
                  type="button"
                  onClick={() => setSkipStoppages(!skipStoppages)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    skipStoppages
                      ? "bg-amber-50 text-amber-800 border-amber-300 shadow-2xs"
                      : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
                  }`}
                  title="Smoothly fast-forward stationary idle time at stops"
                >
                  <Flame size={13} className={skipStoppages ? "text-amber-500 fill-amber-400" : "text-gray-400"} />
                  <span>{skipStoppages ? "Skip Idle: ON" : "Skip Idle: OFF"}</span>
                </button>

                {/* Speed Multiplier Pill Selector */}
                <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-gray-200 shadow-2xs text-xs">
                  <span className="font-semibold text-gray-400 text-[11px] px-2 flex items-center gap-1">
                    <FastForward size={12} className="text-orange-500" />
                    Speed:
                  </span>
                  {[1, 2, 5, 10, 20].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setPlaybackSpeed(s)}
                      className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold transition-all cursor-pointer ${
                        playbackSpeed === s
                          ? "bg-linear-to-r from-orange-400 to-orange-500 text-white shadow-2xs"
                          : "text-gray-600 hover:bg-orange-50 hover:text-orange-600"
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>

                {/* Loop & Follow Vehicle Toggles */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsLoop(!isLoop)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      isLoop
                        ? "bg-orange-100 border-orange-300 text-orange-800 shadow-2xs"
                        : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                    title="Loop playback when reaching finish"
                  >
                    <Repeat
                      size={13}
                      className={isLoop ? "text-orange-600" : "text-gray-400"}
                    />
                    <span>Loop</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFollowVehicle(!followVehicle)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      followVehicle
                        ? "bg-emerald-100 border-emerald-300 text-emerald-800 shadow-2xs"
                        : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                    title="Smoothly keep camera centered on vehicle cursor"
                  >
                    <Compass
                      size={13}
                      className={followVehicle ? "text-emerald-600" : "text-gray-400"}
                    />
                    <span>Follow Vehicle</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 1 Column: Vehicle Status Drawer & Trip Log */}
        <div className="xl:col-span-1 space-y-4">
          {/* Vehicles Status Drawer */}
          <VehiclesStatusOption />

          {/* Stops Summary Card */}
          {stops.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                  <ParkingSquare size={14} className="text-orange-500" />
                  Detected Stops ({stops.length})
                </h3>
                <span className="text-[11px] text-gray-400">Idle &gt; 1m</span>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {stops.map((st, i) => {
                  const isCurrent = Math.abs(cursorPos.progress - (st.denseIndex || 0)) < 20;
                  return (
                    <div
                      key={st.id || i}
                      onClick={() => {
                        setSelectedStop(st);
                        smoothMoveToStop(st.denseIndex || 0);
                      }}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between text-xs ${
                        isCurrent
                          ? "bg-orange-50/90 border-orange-400 shadow-xs ring-1 ring-orange-300"
                          : "border-gray-100 bg-gray-50/70 hover:bg-orange-50/60 hover:border-orange-200"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-full font-bold text-[10px] flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? "bg-orange-500 text-white shadow-xs animate-pulse"
                            : "bg-amber-100 text-amber-800"
                        }`}>
                          P{i + 1}
                        </span>
                        <div>
                          <p className="font-semibold text-gray-800 flex items-center gap-1.5">
                            <span>Stop #{i + 1}</span>
                            {isCurrent && (
                              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 bg-orange-100 text-orange-700 rounded-full">
                                Active
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            {new Date(st.startTime).toLocaleTimeString("en-GB", {
                              timeZone: "Asia/Dhaka",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-bold text-amber-700 font-mono text-[11px] bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          {st.duration}
                        </span>
                        <span className="text-[10px] text-orange-600 font-semibold group-hover:underline">
                          Trace →
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VehicleRoute;
