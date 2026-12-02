/* eslint-disable no-unused-vars */
import React, { useState, useMemo, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import useGoogleMaps from "../../hooks/useGoogleMaps";
import GoogleMapsKeyNotice from "../common/GoogleMapsKeyNotice";
import {
  AlertTriangle,
  Zap,
  Gauge,
  TrendingDown,
  Download,
  Printer,
  RotateCw,
  Calendar,
  MapPin,
  Car,
  Clock,
  ShieldCheck,
  ShieldAlert,
  ChevronRight,
  Filter,
  CheckCircle2,
  X,
  ExternalLink,
  ChevronLeft,
  Flame,
  ArrowUpRight,
  Route as RouteIcon,
  Fuel,
  Activity,
  Layers,
  Sparkles,
  OctagonAlert,
  SlidersHorizontal,
  ChevronDown,
  BarChart3,
  CalendarDays,
  FileSpreadsheet,
  Compass,
  AlertOctagon,
  Crosshair,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import VehiclesStatusOption from "../AnalyticsSummary/VehiclesStatusOption";
import useDataQuery from "../../hooks/useDataQuery";

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" className="w-3.5 h-3.5 inline-block shrink-0" xmlns="http://www.w3.org/2000/svg">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>
);

const DrivingHazard = () => {
  const navigate = useNavigate();
  const { isLoaded, loadError, apiKey, updateApiKey, isKeyMissing } = useGoogleMaps();

  const mapDivRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const trafficLayerRef = useRef(null);
  const routeCasingRef = useRef(null);
  const routePolylineRef = useRef(null);
  const markersRef = useRef([]);
  const infoWindowRef = useRef(null);

  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector((state) => state.vehicles?.selectedLastImei);

  // Chosen vehicle IMEI from Redux selection
  const targetImei =
    selectedLastImei ||
    (selectedImeis && selectedImeis.length > 0 ? selectedImeis[0] : null) ||
    "";

  // Filter state
  const [period, setPeriod] = useState("today"); // 'today' | 'yesterday' | '7days' | 'month' | 'custom'
  const [customDate, setCustomDate] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all"); // 'all' | 'critical' | 'high' | 'moderate'
  const [typeFilter, setTypeFilter] = useState("all"); // 'all' | 'harsh-brake' | 'harsh-acceleration' | 'overspeed' | 'sharp-turn'
  const [mapTypeId, setMapTypeId] = useState("roadmap");
  const [trafficEnabled, setTrafficEnabled] = useState(false);
  const [selectedHazard, setSelectedHazard] = useState(null);

  // Build query URL
  let url = targetImei
    ? `/api/vts/drive-mark/driving-hazard?imei=${targetImei}&period=${period}`
    : `/api/vts/drive-mark/driving-hazard?period=${period}`;

  if (customDate) {
    url += `&date=${customDate}`;
  }

  const {
    data: hazardData,
    isLoading,
    refetch,
    isFetching,
  } = useDataQuery(
    ["drive-mark-driving-hazard", targetImei, period, customDate],
    url,
    true,
    { staleTime: 15000 }
  );

  const vehicle = hazardData?.vehicle || {
    name: targetImei ? "Vehicle" : "No Vehicle Selected",
    plateNumber: "---",
    category: "Car",
    speedLimit: 80,
    status: "Offline",
    isOnline: false,
    imei: targetImei || "---",
  };

  const metrics = hazardData?.metrics || {
    totalHazards: 0,
    harshBraking: 0,
    harshAcceleration: 0,
    overspeed: 0,
    sharpTurn: 0,
    criticalCount: 0,
    highRiskCount: 0,
    moderateCount: 0,
    distanceKm: 0,
    hazardRatePer100Km: 0,
  };

  const riskScore = hazardData?.riskScore ?? 100;
  const riskLevel = hazardData?.riskLevel || "Low Risk (Safe)";
  const riskColor = hazardData?.riskColor || "text-emerald-700 bg-emerald-50 border-emerald-200";
  const rawHazards = hazardData?.hazards || [];
  const routeSample = hazardData?.routeSample || [];
  const timelineChart = hazardData?.timelineChart || [];

  // Filter hazards by severity and type
  const filteredHazards = useMemo(() => {
    return rawHazards.filter((hz) => {
      if (severityFilter !== "all" && hz.severity !== severityFilter) return false;
      if (typeFilter !== "all" && hz.type !== typeFilter) return false;
      return true;
    });
  }, [rawHazards, severityFilter, typeFilter]);

  // Map Center Point
  const mapCenter = useMemo(() => {
    if (filteredHazards.length > 0) {
      return {
        lat: Number(filteredHazards[0].latitude),
        lng: Number(filteredHazards[0].longitude),
      };
    }
    if (routeSample && routeSample.length > 0) {
      return {
        lat: Number(routeSample[0][1]),
        lng: Number(routeSample[0][0]),
      };
    }
    return { lat: 23.8103, lng: 90.4125 };
  }, [filteredHazards, routeSample]);

  // Google Map Initialization
  useEffect(() => {
    if (!isLoaded || !mapDivRef.current || !window.google?.maps) return;

    if (!mapInstanceRef.current) {
      const map = new window.google.maps.Map(mapDivRef.current, {
        center: mapCenter,
        zoom: 12,
        mapTypeId: "roadmap",
        mapTypeControl: false,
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
      infoWindowRef.current = new window.google.maps.InfoWindow();

      routeCasingRef.current = new window.google.maps.Polyline({
        map,
        strokeColor: "#ffffff",
        strokeWeight: 6,
        strokeOpacity: 0.85,
        zIndex: 3,
      });

      routePolylineRef.current = new window.google.maps.Polyline({
        map,
        strokeColor: "#fe8d1c",
        strokeWeight: 4,
        strokeOpacity: 0.9,
        zIndex: 4,
      });

      mapInstanceRef.current = map;
    }
  }, [isLoaded]);

  // Map type & traffic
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

  // Render Route and Hazard Markers on Map
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google?.maps) return;
    const map = mapInstanceRef.current;

    const path = routeSample.map((pt) => ({ lat: pt[1], lng: pt[0] }));
    routeCasingRef.current?.setPath(path);
    routePolylineRef.current?.setPath(path);

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    const bounds = new window.google.maps.LatLngBounds();
    let hasBounds = false;

    if (path.length > 0) {
      path.forEach((p) => {
        bounds.extend(p);
        hasBounds = true;
      });
    }

    filteredHazards.forEach((hz) => {
      const pos = { lat: hz.latitude, lng: hz.longitude };
      bounds.extend(pos);
      hasBounds = true;

      const color =
        hz.severity === "critical"
          ? "#dc2626"
          : hz.type === "harsh-brake"
          ? "#ef4444"
          : hz.type === "harsh-acceleration"
          ? "#f97316"
          : hz.type === "overspeed"
          ? "#eab308"
          : "#8b5cf6";

      const marker = new window.google.maps.Marker({
        position: pos,
        map,
        title: `${hz.title} (${hz.speed} km/h)`,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: hz.severity === "critical" ? 8 : 6.5,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2.5,
        },
        zIndex: hz.severity === "critical" ? 10 : 5,
      });

      marker.addListener("click", () => {
        setSelectedHazard(hz);
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(`
            <div style="font-family: sans-serif; font-size: 12px; padding: 6px; max-width: 220px;">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px;">
                <strong style="color: ${color}; text-transform: uppercase; font-size: 11px;">${hz.title}</strong>
                <span style="background: #fee2e2; color: #991b1b; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold;">${hz.severity}</span>
              </div>
              <div style="color: #334155; margin-bottom: 4px;">${hz.description}</div>
              <div style="font-size: 11px; color: #64748b;">
                <div>Speed: <b>${hz.speed} km/h</b> (Limit: ${hz.speedLimit})</div>
                <div>Time: <b>${hz.formattedTime || new Date(hz.time).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })}</b></div>
              </div>
            </div>
          `);
          infoWindowRef.current.open(map, marker);
        }
      });

      markersRef.current.push(marker);
    });

    if (hasBounds) {
      map.fitBounds(bounds, { top: 30, bottom: 30, left: 30, right: 30 });
    }
  }, [routeSample, filteredHazards]);

  // Action: Focus and zoom on specific hazard
  const handleLocateHazard = (hz) => {
    if (!mapInstanceRef.current || !window.google?.maps) return;
    const map = mapInstanceRef.current;
    const pos = { lat: hz.latitude, lng: hz.longitude };
    map.setCenter(pos);
    map.setZoom(16);
    setSelectedHazard(hz);

    if (infoWindowRef.current) {
      infoWindowRef.current.setContent(`
        <div style="font-family: sans-serif; font-size: 12px; padding: 6px; max-width: 220px;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px;">
            <strong style="color: #dc2626; text-transform: uppercase; font-size: 11px;">${hz.title}</strong>
            <span style="background: #fee2e2; color: #991b1b; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold;">${hz.severity}</span>
          </div>
          <div style="color: #334155; margin-bottom: 4px;">${hz.description}</div>
          <div style="font-size: 11px; color: #64748b;">
            <div>Speed: <b>${hz.speed} km/h</b> (Limit: ${hz.speedLimit})</div>
            <div>Time: <b>${hz.formattedTime || new Date(hz.time).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })}</b></div>
          </div>
        </div>
      `);
      infoWindowRef.current.setPosition(pos);
      infoWindowRef.current.open(map);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!rawHazards || rawHazards.length === 0) return;
    const headers = "ID,Type,Title,Severity,Speed (km/h),Limit (km/h),Delta,Time,Latitude,Longitude\n";
    const rows = rawHazards
      .map(
        (h) =>
          `"${h.id}","${h.type}","${h.title}","${h.severity}",${h.speed},${h.speedLimit},"${h.delta}","${h.time}",${h.latitude},${h.longitude}`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
    const u = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", u);
    link.setAttribute("download", `driving-hazards-${period}-${vehicle.name}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 font-hind bg-slate-50/50 min-h-screen p-1 md:p-3 pb-16">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-xs border border-gray-100">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium mb-0.5">
            <Link to="/dashboard" className="hover:text-orange-500 transition-colors">
              Dashboard
            </Link>
            <ChevronRight size={12} />
            <Link to="/dashboard/drive-mark/daily-analytics" className="hover:text-orange-500 transition-colors">
              Drive Mark
            </Link>
            <ChevronRight size={12} />
            <span className="text-gray-700 font-semibold">Driving Hazard</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl md:text-2xl font-bold text-gray-800 tracking-tight flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-red-100 text-red-600">
                <AlertOctagon size={20} />
              </span>
              Driving Hazard & Risk Analysis <span className="text-orange-600 font-normal text-lg">(Drive Mark™)</span>
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <GoogleIcon />
              Google Maps
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">
            Real-time identification of road hazards, aggressive driving maneuvers, and geographic danger zones.
          </p>
        </div>

        {/* Date / Period Controls & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Period Tabs */}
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
                onClick={() => {
                  setPeriod(tab.id);
                  setCustomDate("");
                }}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  period === tab.id && !customDate
                    ? "bg-gradient-to-r from-orange-400 to-orange-500 text-white shadow-xs font-bold"
                    : "hover:text-gray-900 hover:bg-gray-200/60"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Date Picker */}
          <div className="flex items-center gap-1.5 bg-white border border-gray-200 px-2.5 py-1.5 rounded-xl text-xs text-gray-700 shadow-2xs">
            <Calendar size={13} className="text-orange-500" />
            <input
              type="date"
              value={customDate}
              onChange={(e) => {
                setCustomDate(e.target.value);
                setPeriod("custom");
              }}
              className="border-0 bg-transparent text-xs font-bold text-gray-800 focus:outline-none cursor-pointer"
            />
          </div>

          {/* Action Buttons */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xl border border-gray-200 shadow-2xs transition-colors cursor-pointer"
            title="Download Hazard Log CSV"
          >
            <FileSpreadsheet size={13} className="text-emerald-600" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xl border border-gray-200 shadow-2xs transition-colors cursor-pointer"
            title="Print Safety Hazard Audit"
          >
            <Printer size={13} />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={() => refetch()}
            className="p-2 bg-white hover:bg-gray-50 text-gray-600 hover:text-gray-900 rounded-xl border border-gray-200 shadow-2xs transition-colors cursor-pointer"
            title="Refresh Data"
          >
            <RotateCw size={13} className={isFetching ? "animate-spin text-orange-500" : ""} />
          </button>
        </div>
      </div>

      {/* Main Grid: Left 3 Columns Dashboard | Right 1 Column Vehicle Selection */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 items-start">
        {/* Left 3 Columns */}
        <div className="xl:col-span-3 space-y-4">
          {/* Vehicle Info Strip */}
          <div className="bg-white p-3.5 rounded-2xl shadow-xs border border-gray-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Car size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-gray-800 text-base">{vehicle.name}</h2>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold">
                    {vehicle.plateNumber || "Plate N/A"}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      vehicle.isOnline
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-gray-100 text-gray-600 border-gray-200"
                    }`}
                  >
                    {vehicle.status || "Offline"}
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-2">
                  <span>Category: <b>{vehicle.category}</b></span>
                  <span>•</span>
                  <span>Speed Limit: <b>{vehicle.speedLimit} km/h</b></span>
                  <span>•</span>
                  <span>IMEI: {vehicle.imei}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/dashboard/drive-mark/daily-analytics"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-700 font-semibold text-xs rounded-xl border border-orange-200 transition-colors"
              >
                <span>Daily Analytics</span>
                <ArrowUpRight size={13} />
              </Link>
              <Link
                to="/dashboard/vehicles/vehicle-route"
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gray-900 hover:bg-black text-white font-semibold text-xs rounded-xl shadow-xs transition-colors"
              >
                <RouteIcon size={14} />
                <span>Full Route Playback</span>
              </Link>
            </div>
          </div>

          {/* 1. Risk Index & Severity Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Risk Index Card */}
            <div className="md:col-span-4 bg-white rounded-2xl shadow-xs border border-gray-200 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldAlert size={14} className="text-red-500" />
                    Hazard Safety Index
                  </span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${riskColor}`}>
                    {riskLevel}
                  </span>
                </div>
                <div className="flex items-baseline gap-2 my-2">
                  <span className="text-5xl font-black text-gray-800">{riskScore}</span>
                  <span className="text-sm font-bold text-gray-400">/ 100</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {metrics.totalHazards > 0
                    ? `Detected ${metrics.totalHazards} hazard triggers across ${metrics.distanceKm} km traveled.`
                    : "Zero hazardous events detected for this vehicle in the selected timeframe."}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>Hazard Rate: <b>{metrics.hazardRatePer100Km} / 100km</b></span>
                <span className="text-red-600 font-semibold">{metrics.criticalCount} Critical</span>
              </div>
            </div>

            {/* Severity Distribution */}
            <div className="md:col-span-8 bg-white rounded-2xl shadow-xs border border-gray-200 p-5">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <AlertTriangle size={14} className="text-orange-500" />
                Hazard Severity & Threat Classification
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Critical */}
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                  <div className="flex items-center justify-between text-xs font-bold text-red-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <AlertOctagon size={14} />
                      Critical Threats
                    </span>
                    <span className="text-lg">{metrics.criticalCount}</span>
                  </div>
                  <p className="text-[11px] text-red-600/80 mt-1">
                    Extreme deceleration &gt;12 km/h/s or excessive speeding &gt;30% over limit.
                  </p>
                </div>

                {/* High Risk */}
                <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-200">
                  <div className="flex items-center justify-between text-xs font-bold text-orange-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <Zap size={14} />
                      High Risk
                    </span>
                    <span className="text-lg">{metrics.highRiskCount}</span>
                  </div>
                  <p className="text-[11px] text-orange-600/80 mt-1">
                    Aggressive acceleration, sharp swerves, or strong sudden braking.
                  </p>
                </div>

                {/* Moderate */}
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle size={14} />
                      Moderate Warnings
                    </span>
                    <span className="text-lg">{metrics.moderateCount}</span>
                  </div>
                  <p className="text-[11px] text-amber-600/80 mt-1">
                    Minor overspeed tolerance violations or elevated stop frequencies.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Key Hazard Metrics (4 KPI Cards) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {/* Harsh Braking */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Harsh Braking
              </span>
              <div className="text-2xl font-black text-red-600">{metrics.harshBraking}</div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <TrendingDown size={12} className="text-red-500" />
                <span>Threshold: ≤ -7.5 km/h/s</span>
              </div>
            </div>

            {/* Harsh Acceleration */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Harsh Acceleration
              </span>
              <div className="text-2xl font-black text-orange-600">{metrics.harshAcceleration}</div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <Zap size={12} className="text-orange-500" />
                <span>Threshold: ≥ +7.5 km/h/s</span>
              </div>
            </div>

            {/* Overspeed */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Overspeed Incidents
              </span>
              <div className="text-2xl font-black text-amber-600">{metrics.overspeed}</div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <Gauge size={12} className="text-amber-500" />
                <span>Speed Limit: {vehicle.speedLimit} km/h</span>
              </div>
            </div>

            {/* Sharp Turns */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Sharp Turns / Swerves
              </span>
              <div className="text-2xl font-black text-purple-600">{metrics.sharpTurn}</div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <Compass size={12} className="text-purple-500" />
                <span>Heading shift ≥ 40°</span>
              </div>
            </div>
          </div>

          {/* 3. Timeline Hazard Frequency Chart */}
          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <BarChart3 size={16} className="text-red-500" />
                  Hazard Distribution Timeline
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Hourly and daily occurrences of aggressive braking, rapid acceleration, and speed breaches.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  <span className="text-gray-600">Harsh Brake</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                  <span className="text-gray-600">Harsh Accel</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span className="text-gray-600">Overspeed</span>
                </div>
              </div>
            </div>

            <div className="h-56 w-full">
              {timelineChart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timelineChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="time"
                      tickLine={false}
                      axisLine={{ stroke: "#e2e8f0" }}
                      tick={{ fill: "#64748b", fontSize: 11 }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#64748b", fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-gray-900 text-white text-xs rounded-xl p-3 shadow-xl">
                              <div className="font-bold text-orange-400 mb-1">{label}</div>
                              <div className="text-red-400">Harsh Brake: <b>{data.harshBrake || 0}</b></div>
                              <div className="text-orange-400">Harsh Accel: <b>{data.harshAccel || 0}</b></div>
                              <div className="text-amber-400">Overspeed: <b>{data.overspeed || 0}</b></div>
                              <div className="mt-1 pt-1 border-t border-gray-700 font-bold">
                                Total Triggers: {data.total || 0}
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="harshBrake" fill="#ef4444" stackId="a" radius={[0, 0, 0, 0]} name="Harsh Brake" />
                    <Bar dataKey="harshAccel" fill="#f97316" stackId="a" radius={[0, 0, 0, 0]} name="Harsh Accel" />
                    <Bar dataKey="overspeed" fill="#eab308" stackId="a" radius={[3, 3, 0, 0]} name="Overspeed" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  No hazard occurrences in this timeframe.
                </div>
              )}
            </div>
          </div>

          {/* 4. Google Maps Hazard Hotspots & Trace */}
          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
            <div className="p-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <MapPin size={16} className="text-red-500" />
                  Geographic Hazard Map & Incident Hotspots
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Click any hazard pin to review exact speed, force delta, and coordinates.
                </p>
              </div>

              {/* Map Controls */}
              <div className="flex items-center gap-2">
                <div className="inline-flex bg-gray-100 rounded-xl p-0.5 border border-gray-200 text-xs">
                  {["roadmap", "satellite", "hybrid"].map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setMapTypeId(mode)}
                      className={`px-2.5 py-1 rounded-lg capitalize font-medium transition cursor-pointer ${
                        mapTypeId === mode ? "bg-white text-gray-900 shadow-xs" : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setTrafficEnabled(!trafficEnabled)}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    trafficEnabled
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                      : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  Traffic {trafficEnabled ? "ON" : "OFF"}
                </button>
              </div>
            </div>

            <div className="relative w-full h-80 bg-gray-100">
              <div ref={mapDivRef} className="w-full h-full" />
              {filteredHazards.length === 0 && routeSample.length === 0 && (
                <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex flex-col items-center justify-center text-gray-500 p-4">
                  <ShieldCheck size={36} className="text-emerald-400 mb-2" />
                  <span className="text-sm font-semibold text-gray-700">Zero Driving Hazards Recorded</span>
                  <span className="text-xs text-gray-400 mt-1">
                    No critical deceleration or excessive speeding events logged for this period.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 5. Detailed Hazard Events Log Table */}
          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
            <div className="p-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <AlertOctagon size={16} className="text-red-500" />
                  Hazard Incident Log ({filteredHazards.length} Events)
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Detailed telemetry audit log of sudden decelerations, rapid bursts, and speed violations.
                </p>
              </div>

              {/* Filters for Table */}
              <div className="flex items-center gap-2 text-xs">
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  className="bg-gray-50 border border-gray-200 text-gray-700 px-2.5 py-1.5 rounded-xl font-medium focus:outline-none"
                >
                  <option value="all">All Severities</option>
                  <option value="critical">Critical Only</option>
                  <option value="high">High Risk</option>
                  <option value="moderate">Moderate</option>
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="bg-gray-50 border border-gray-200 text-gray-700 px-2.5 py-1.5 rounded-xl font-medium focus:outline-none"
                >
                  <option value="all">All Hazard Types</option>
                  <option value="harsh-brake">Harsh Braking</option>
                  <option value="harsh-acceleration">Harsh Acceleration</option>
                  <option value="overspeed">Overspeed</option>
                  <option value="sharp-turn">Sharp Turn</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Time</th>
                    <th className="py-2.5 px-4 font-semibold">Hazard Type</th>
                    <th className="py-2.5 px-4 font-semibold">Severity</th>
                    <th className="py-2.5 px-4 font-semibold">Speed</th>
                    <th className="py-2.5 px-4 font-semibold">Force / Delta</th>
                    <th className="py-2.5 px-4 font-semibold">Coordinates</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredHazards.length > 0 ? (
                    filteredHazards.map((hz) => (
                      <tr key={hz.id} className="hover:bg-red-50/30 transition">
                        <td className="py-2.5 px-4 font-medium text-gray-900">
                          {hz.formattedTime || new Date(hz.time).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })}
                          <span className="block text-[10px] text-gray-400 font-normal">
                            {new Date(hz.time).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="font-bold text-gray-800 flex items-center gap-1.5">
                            {hz.type === "harsh-brake" ? (
                              <TrendingDown size={14} className="text-red-500" />
                            ) : hz.type === "harsh-acceleration" ? (
                              <Zap size={14} className="text-orange-500" />
                            ) : hz.type === "overspeed" ? (
                              <Gauge size={14} className="text-amber-500" />
                            ) : (
                              <Compass size={14} className="text-purple-500" />
                            )}
                            {hz.title}
                          </span>
                          <span className="text-[10px] text-gray-400 block truncate max-w-xs">{hz.description}</span>
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                              hz.severity === "critical"
                                ? "bg-red-100 text-red-700 border border-red-300"
                                : hz.severity === "high"
                                ? "bg-orange-100 text-orange-700 border border-orange-200"
                                : "bg-amber-100 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {hz.severity}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-gray-900">
                          {hz.speed} km/h
                          <span className="text-[10px] text-gray-400 block font-normal">
                            Limit: {hz.speedLimit} km/h
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-gray-700">
                          {hz.delta}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-gray-500">
                          {Number(hz.latitude).toFixed(4)}, {Number(hz.longitude).toFixed(4)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleLocateHazard(hz)}
                            className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold text-xs hover:underline cursor-pointer"
                          >
                            <Crosshair size={12} />
                            <span>Locate</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-400">
                        No hazard triggers found matching the selected criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right 1 Column: Vehicles Selection Option & Safety Guidelines */}
        <div className="xl:col-span-1 space-y-4">
          {/* Vehicles Status Option Component */}
          <VehiclesStatusOption />

          {/* Safety Benchmarks & Compliance Card */}
          <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-gray-100">
              <ShieldAlert size={14} className="text-red-500" />
              Safety Benchmark Criteria
            </h3>
            <ul className="text-xs space-y-2.5 text-gray-600">
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0 mt-1.5" />
                <span>
                  <b>Harsh Braking</b>: Deceleration &le; -7.5 km/h/s. Elevates risk of rear-end collision and tire wear.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0 mt-1.5" />
                <span>
                  <b>Harsh Acceleration</b>: G-force surge &ge; +7.5 km/h/s. Increases fuel burn and engine transmission stress.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                <span>
                  <b>Speed Violation</b>: Exceeding road/vehicle limit ({vehicle.speedLimit} km/h). Severe penalty when &gt;30% over limit.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0 mt-1.5" />
                <span>
                  <b>Cornering & Swerve</b>: Rapid course alterations &ge; 40° at speeds &gt;28 km/h. Risk of rollover or fishtailing.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DrivingHazard;
