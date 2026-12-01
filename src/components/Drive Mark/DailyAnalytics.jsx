/* eslint-disable no-unused-vars */
import React, { useState, useMemo, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import useGoogleMaps from "../../hooks/useGoogleMaps";
import GoogleMapsKeyNotice from "../common/GoogleMapsKeyNotice";
import {
  Award,
  Zap,
  Gauge,
  AlertTriangle,
  TrendingUp,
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
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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

const DailyAnalytics = () => {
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
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  // Chosen vehicle IMEI
  const targetImei =
    selectedLastImei ||
    (selectedImeis && selectedImeis.length > 0 ? selectedImeis[0] : null) ||
    "";

  // Filter state
  const [period, setPeriod] = useState("today"); // 'today' | 'yesterday' | '7days' | 'month'
  const [customDate, setCustomDate] = useState("");
  const [mapTypeId, setMapTypeId] = useState("roadmap");
  const [trafficEnabled, setTrafficEnabled] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [selectedTrip, setSelectedTrip] = useState(null);

  // Build URL query
  let url = targetImei ? `/api/vts/drive-mark/daily-analytics?imei=${targetImei}&period=${period}` : null;
  if (url && customDate) {
    url += `&date=${customDate}`;
  }

  const {
    data: analyticsData,
    isLoading,
    refetch,
    isFetching,
  } = useDataQuery(
    ["drive-mark-daily-analytics", targetImei, period, customDate],
    url,
    Boolean(targetImei),
    {
      staleTime: 10000,
    }
  );

  const vehicle = analyticsData?.vehicle || {
    name: targetImei ? "Vehicle" : "No Vehicle Selected",
    plateNumber: "---",
    category: "Car",
    speedLimit: 80,
    status: "Offline",
    isOnline: false,
  };

  const scores = analyticsData?.scores || {
    overall: 0,
    grade: "No Data",
    gradeColor: "text-gray-400 bg-gray-50 border-gray-200",
    speedCompliance: 0,
    smoothBraking: 0,
    smoothAcceleration: 0,
    engineIdle: 0,
    hasDrivingData: false,
  };

  const hasDrivingData = Boolean(
    scores.hasDrivingData ||
    (analyticsData?.metrics && (analyticsData.metrics.distanceKm > 0 || analyticsData.metrics.tripsCount > 0)) ||
    (Array.isArray(analyticsData?.trips) && analyticsData.trips.length > 0)
  );

  const metrics = analyticsData?.metrics || {
    distanceKm: 0,
    totalDuration: "0m",
    movingDuration: "0m",
    idleDuration: "0m",
    maxSpeed: 0,
    avgSpeed: 0,
    tripsCount: 0,
    harshAccelCount: 0,
    harshBrakeCount: 0,
    overspeedCount: 0,
    totalIncidents: 0,
    fuelLiters: 0,
    fuelCostBdt: 0,
  };

  const trips = analyticsData?.trips || [];
  const hourlyChart = analyticsData?.hourlyChart || [];
  const incidents = analyticsData?.incidents || [];
  const routeSample = analyticsData?.routeSample || [];

  // Map Center Point
  const mapCenter = useMemo(() => {
    if (routeSample && routeSample.length > 0) {
      return {
        lat: Number(routeSample[0][1]),
        lng: Number(routeSample[0][0]),
      };
    }
    return { lat: 23.8103, lng: 90.4125 };
  }, [routeSample]);

  // 1. Initialize Google Map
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
        strokeWeight: 7,
        strokeOpacity: 0.9,
        zIndex: 3,
      });

      routePolylineRef.current = new window.google.maps.Polyline({
        map,
        strokeColor: "#fe8d1c",
        strokeWeight: 4.5,
        strokeOpacity: 0.95,
        zIndex: 4,
      });

      mapInstanceRef.current = map;
    }
  }, [isLoaded]);

  // 2. Toggle Map Type & Traffic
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

  // 3. Render Route & Markers
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google?.maps) return;
    const map = mapInstanceRef.current;

    // Convert route coordinates to Google Maps LatLng
    const path = routeSample.map((pt) => ({ lat: pt[1], lng: pt[0] }));
    routeCasingRef.current?.setPath(path);
    routePolylineRef.current?.setPath(path);

    // Clear old markers
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    // Start marker
    if (path.length > 0) {
      const startMarker = new window.google.maps.Marker({
        position: path[0],
        map,
        title: "Route Start",
        label: {
          text: "A",
          color: "#ffffff",
          fontWeight: "bold",
          fontSize: "10px",
        },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: "#10b981",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
        zIndex: 10,
      });
      markersRef.current.push(startMarker);
    }

    // End marker
    if (path.length > 1) {
      const endMarker = new window.google.maps.Marker({
        position: path[path.length - 1],
        map,
        title: "Route End",
        label: {
          text: "B",
          color: "#ffffff",
          fontWeight: "bold",
          fontSize: "10px",
        },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: "#ef4444",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
        zIndex: 10,
      });
      markersRef.current.push(endMarker);
    }

    // Incident markers
    incidents.forEach((inc) => {
      const color =
        inc.type === "harsh-acceleration"
          ? "#f59e0b"
          : inc.type === "harsh-brake"
          ? "#ef4444"
          : "#fe8d1c";

      const incMarker = new window.google.maps.Marker({
        position: { lat: inc.latitude, lng: inc.longitude },
        map,
        title: `${inc.type}: ${inc.speed} km/h`,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
        zIndex: 15,
      });

      incMarker.addListener("click", () => {
        setSelectedIncident(inc);
      });

      markersRef.current.push(incMarker);
    });

    // Auto-fit to route bounds
    if (path.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      path.forEach((p) => bounds.extend(p));
      map.fitBounds(bounds, { top: 40, bottom: 40, left: 40, right: 40 });
    }
  }, [routeSample, incidents, isLoaded]);

  // Export CSV
  const handleExportCSV = () => {
    if (trips.length === 0) return;
    const headers = [
      "Trip ID",
      "Start Time",
      "End Time",
      "Distance (km)",
      "Duration",
      "Avg Speed (km/h)",
      "Max Speed (km/h)",
      "Score",
      "Harsh Accels",
      "Harsh Brakes",
      "Overspeeds",
    ];
    const rows = trips.map((t, idx) => [
      idx + 1,
      `"${t.startTime}"`,
      `"${t.endTime}"`,
      t.distanceKm,
      `"${t.duration}"`,
      t.avgSpeed,
      t.maxSpeed,
      t.score,
      t.harshAccels,
      t.harshBrakes,
      t.overspeeds,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Daily_Analytics_${vehicle.plateNumber || targetImei}_${period}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4 font-hind bg-slate-50/50 min-h-screen p-1 md:p-2">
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
            <span className="text-gray-500">Drive Mark</span>
            <ChevronRight size={12} />
            <span className="text-gray-700 font-semibold">Daily Analytics</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl md:text-2xl font-bold text-gray-800 tracking-tight flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-orange-100 text-orange-600">
                <Award size={20} />
              </span>
              Daily Analytics (Drive Mark™)
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <GoogleIcon />
              Google Maps
            </span>
          </div>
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
                    ? "bg-linear-to-r from-orange-400 to-orange-500 text-white shadow-xs font-bold"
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
              className="outline-hidden text-xs cursor-pointer font-medium"
            />
          </div>

          {/* Action Buttons */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:border-orange-300 hover:bg-orange-50 text-gray-700 text-xs font-medium rounded-xl transition-colors shadow-2xs cursor-pointer"
            title="Export CSV"
          >
            <Download size={13} className="text-orange-500" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-medium rounded-xl transition-colors shadow-2xs cursor-pointer"
            title="Print Report"
          >
            <Printer size={13} className="text-gray-500" />
            <span className="hidden sm:inline">Print</span>
          </button>

          <button
            type="button"
            onClick={() => refetch()}
            className="p-2 bg-white border border-gray-200 hover:bg-orange-50 hover:text-orange-600 text-gray-600 rounded-xl transition-colors shadow-2xs cursor-pointer"
            title="Refresh Data"
          >
            <RotateCw
              size={13}
              className={`${isFetching ? "animate-spin text-orange-500" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Main Grid: Left 3 Columns Dashboard | Right 1 Column Vehicle Drawer */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 items-start">
        {/* Left 3 Columns */}
        <div className="xl:col-span-3 space-y-4">
          {/* Vehicle Info Strip */}
          <div className="bg-white p-3.5 rounded-2xl shadow-xs border border-gray-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                <Car size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-gray-800 text-base">
                    {vehicle.name}
                  </h2>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold">
                    {vehicle.plateNumber}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      vehicle.isOnline
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-gray-100 text-gray-600 border-gray-200"
                    }`}
                  >
                    {vehicle.status}
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-2">
                  <span>Category: {vehicle.category}</span>
                  <span>•</span>
                  <span>Speed Limit: {vehicle.speedLimit} km/h</span>
                  <span>•</span>
                  <span>IMEI: {vehicle.imei}</span>
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/vehicles/vehicle-route"
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-700 font-semibold text-xs rounded-xl border border-orange-200 transition-colors"
            >
              <RouteIcon size={14} />
              <span>Full Route Playback</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>

          {/* Drive Mark™ Hero Score Section */}
          <div className="bg-gradient-to-br from-white via-orange-50/20 to-white p-5 rounded-2xl shadow-xs border border-orange-200/80 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            {/* 1. Large Circular Score Gauge */}
            <div className="flex flex-col items-center justify-center text-center p-3 border-b md:border-b-0 md:border-r border-gray-100">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                <Sparkles size={12} className="text-orange-500" />
                Drive Mark™ Score
              </span>

              {/* Radial Circle */}
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  {/* Background Circle */}
                  <path
                    className="text-gray-100"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  {/* Progress Circle */}
                  <path
                    className={`${
                      hasDrivingData
                        ? scores.overall >= 88
                          ? "text-emerald-500"
                          : scores.overall >= 75
                          ? "text-blue-500"
                          : scores.overall >= 60
                          ? "text-amber-500"
                          : "text-red-500"
                        : "text-gray-300"
                    }`}
                    strokeDasharray={`${hasDrivingData ? scores.overall : 0}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-3xl font-extrabold text-gray-800 font-mono tracking-tight">
                    {hasDrivingData ? scores.overall : "--"}
                  </span>
                  <span className="text-[10px] text-gray-400 font-medium -mt-1">
                    {hasDrivingData ? "out of 100" : "No Activity"}
                  </span>
                </div>
              </div>

              <div className="mt-3">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
                    hasDrivingData
                      ? scores.gradeColor
                      : "text-gray-500 bg-gray-50 border-gray-200"
                  }`}
                >
                  Grade: {hasDrivingData ? scores.grade : "No Trips Recorded"}
                </span>
              </div>
            </div>

            {/* 2. Behavior Breakdown Progress Bars */}
            <div className="space-y-3 md:col-span-2">
              <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Activity size={14} className="text-orange-500" />
                  Driving Behavior Breakdown
                </h3>
                <span className="text-[11px] text-gray-400">
                  Calculated from live CAN &amp; GPS telematics
                </span>
              </div>

              {/* Speed Compliance */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-gray-600 flex items-center gap-1.5">
                    <Gauge size={13} className="text-blue-500" />
                    Speed Compliance
                  </span>
                  <span className="font-mono text-gray-800">
                    {hasDrivingData ? `${scores.speedCompliance}%` : "0% (No trips)"}
                  </span>
                </div>
                <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-blue-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${hasDrivingData ? scores.speedCompliance : 0}%` }}
                  />
                </div>
              </div>

              {/* Smooth Braking */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-gray-600 flex items-center gap-1.5">
                    <OctagonAlert size={13} className="text-emerald-500" />
                    Smooth Braking (No Harsh Stops)
                  </span>
                  <span className="font-mono text-gray-800">
                    {hasDrivingData ? `${scores.smoothBraking}%` : "0% (No trips)"}
                  </span>
                </div>
                <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${hasDrivingData ? scores.smoothBraking : 0}%` }}
                  />
                </div>
              </div>

              {/* Smooth Acceleration */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-gray-600 flex items-center gap-1.5">
                    <Zap size={13} className="text-amber-500" />
                    Smooth Acceleration (Gentle Throttle)
                  </span>
                  <span className="font-mono text-gray-800">
                    {hasDrivingData ? `${scores.smoothAcceleration}%` : "0% (No trips)"}
                  </span>
                </div>
                <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-amber-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${hasDrivingData ? scores.smoothAcceleration : 0}%` }}
                  />
                </div>
              </div>

              {/* Engine & Idling Health */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-gray-600 flex items-center gap-1.5">
                    <Clock size={13} className="text-purple-500" />
                    Idling Efficiency (Low Idle Time)
                  </span>
                  <span className="font-mono text-gray-800">
                    {hasDrivingData ? `${scores.engineIdle}%` : "0% (No trips)"}
                  </span>
                </div>
                <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-purple-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${hasDrivingData ? scores.engineIdle : 0}%` }}
                  />
                </div>
              </div>

              {!hasDrivingData && (
                <div className="mt-2.5 p-2.5 bg-gray-50 border border-gray-200/80 rounded-xl flex items-center gap-2 text-xs text-gray-500">
                  <ShieldCheck size={14} className="text-gray-400 shrink-0" />
                  <span>
                    No driving trips or telematics recorded for this period. Scores will calculate automatically once the vehicle drives.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 5 Primary Telematics KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {/* 1. Distance */}
            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase">
                  Distance
                </span>
                <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                  <RouteIcon size={14} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-lg font-extrabold text-gray-800 font-mono">
                  {metrics.distanceKm}{" "}
                  <span className="text-xs font-normal text-gray-500">km</span>
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">Total Travel</p>
              </div>
            </div>

            {/* 2. Driving Duration */}
            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase">
                  Duration
                </span>
                <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                  <Clock size={14} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-lg font-extrabold text-gray-800 font-mono">
                  {metrics.totalDuration}
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  Moving: {metrics.movingDuration}
                </p>
              </div>
            </div>

            {/* 3. Speed Profile */}
            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase">
                  Top / Avg Speed
                </span>
                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <Gauge size={14} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-lg font-extrabold text-gray-800 font-mono">
                  {metrics.maxSpeed}{" "}
                  <span className="text-xs font-normal text-gray-500">
                    / {metrics.avgSpeed}
                  </span>
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">km/h speed</p>
              </div>
            </div>

            {/* 4. Harsh Incidents */}
            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase">
                  Harsh Incidents
                </span>
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    metrics.totalIncidents > 0
                      ? "bg-red-100 text-red-600"
                      : "bg-emerald-100 text-emerald-600"
                  }`}
                >
                  <AlertTriangle size={14} />
                </div>
              </div>
              <div className="mt-2">
                <p
                  className={`text-lg font-extrabold font-mono ${
                    metrics.totalIncidents > 0
                      ? "text-red-600"
                      : "text-emerald-600"
                  }`}
                >
                  {metrics.totalIncidents}
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  {metrics.harshAccelCount} Accel • {metrics.harshBrakeCount} Brake
                </p>
              </div>
            </div>

            {/* 5. Fuel & Cost */}
            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col justify-between col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase">
                  Fuel &amp; Cost
                </span>
                <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
                  <Fuel size={14} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-lg font-extrabold text-gray-800 font-mono">
                  {metrics.fuelLiters}{" "}
                  <span className="text-xs font-normal text-gray-500">L</span>
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  ৳{metrics.fuelCostBdt} BDT est.
                </p>
              </div>
            </div>
          </div>

          {/* 24-Hour Hourly Activity & Speed Timeline Chart */}
          <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <Activity size={16} className="text-orange-500" />
                  24-Hour Hourly Speed &amp; Activity Timeline
                </h3>
                <p className="text-xs text-gray-400">
                  Hourly distance, average velocity, and driving events
                  throughout the day
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 text-gray-500">
                  <span className="w-3 h-3 rounded-xs bg-orange-500 inline-block" />
                  Distance (km)
                </span>
                <span className="flex items-center gap-1 text-gray-500">
                  <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block" />
                  Avg Speed (km/h)
                </span>
              </div>
            </div>

            <div className="w-full h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={hourlyChart}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="distanceGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#fe8d1c" stopOpacity={0.6} />
                      <stop offset="95%" stopColor="#fe8d1c" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="speedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f1f5f9"
                  />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 10, fill: "#94a3b8" }}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 23, 42, 0.95)",
                      borderRadius: "12px",
                      border: "none",
                      color: "#fff",
                      fontSize: "11px",
                    }}
                    labelStyle={{ fontWeight: "bold", color: "#f97316" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="distance"
                    name="Distance (km)"
                    stroke="#fe8d1c"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#distanceGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="avgSpeed"
                    name="Avg Speed (km/h)"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#speedGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Google Map: Route Trace & Driving Incident Markers */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="px-4 py-2.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-800 text-xs flex items-center gap-1.5">
                  <MapPin size={14} className="text-primary-orange" />
                  Daily Route Trace &amp; Safety Events Map
                </span>
                <span className="text-[11px] text-gray-400 font-mono">
                  {routeSample.length} points
                </span>
              </div>

              {/* Google Map Type Switcher & Traffic */}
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
                  >
                    Hybrid
                  </button>
                </div>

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
              </div>
            </div>

            <div className="relative w-full h-[380px] bg-slate-100">
              {isKeyMissing ? (
                <GoogleMapsKeyNotice
                  apiKey={apiKey}
                  onSaveKey={updateApiKey}
                  isMissing={isKeyMissing}
                />
              ) : (
                <div ref={mapDivRef} className="w-full h-full" />
              )}
            </div>
          </div>

          {/* Individual Trips Table */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                  <RouteIcon size={14} className="text-orange-500" />
                  Trips Log ({trips.length} Journey{trips.length === 1 ? "" : "s"})
                </h3>
                <p className="text-[11px] text-gray-400">
                  Individual drive segments with duration, distance, and safety score
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50/80 text-[11px] uppercase tracking-wider text-gray-500 font-bold border-b border-gray-100">
                  <tr>
                    <th className="px-4 py-2.5">Trip</th>
                    <th className="px-4 py-2.5">Start Time</th>
                    <th className="px-4 py-2.5">End Time</th>
                    <th className="px-4 py-2.5">Distance</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Max Speed</th>
                    <th className="px-4 py-2.5">Safety Score</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {trips.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-gray-400 italic"
                      >
                        No discrete trips recorded for this date.
                      </td>
                    </tr>
                  ) : (
                    trips.map((tr, idx) => (
                      <tr
                        key={tr.id || idx}
                        className="hover:bg-orange-50/40 transition-colors"
                      >
                        <td className="px-4 py-3 font-bold text-gray-800 flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-mono text-[10px]">
                            {idx + 1}
                          </span>
                          Trip #{idx + 1}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-gray-700">
                          {new Date(tr.startTime).toLocaleTimeString("en-GB", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-gray-700">
                          {new Date(tr.endTime).toLocaleTimeString("en-GB", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-gray-800">
                          {tr.distanceKm} km
                        </td>
                        <td className="px-4 py-3 text-gray-600 font-medium">
                          {tr.duration}
                        </td>
                        <td className="px-4 py-3 font-mono text-orange-600 font-bold">
                          {tr.maxSpeed} km/h
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold font-mono text-[10px] border ${
                              tr.score >= 88
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : tr.score >= 75
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {tr.score} / 100
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to="/dashboard/vehicles/vehicle-route"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 font-semibold text-[11px] transition-colors"
                          >
                            <span>Replay</span>
                            <ArrowUpRight size={11} />
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right 1 Column: Vehicles Status Option Drawer */}
        <div className="xl:col-span-1 space-y-4">
          <VehiclesStatusOption />

          {/* Quick Safety Summary Card */}
          <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-gray-100">
              <ShieldCheck size={14} className="text-emerald-500" />
              Safety &amp; Compliance Notes
            </h3>
            {hasDrivingData ? (
              <ul className="text-xs space-y-2 text-gray-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    size={14}
                    className="text-emerald-500 shrink-0 mt-0.5"
                  />
                  <span>
                    Speed stayed within {vehicle.speedLimit} km/h safety benchmark
                    for {scores.speedCompliance}% of the journey.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    size={14}
                    className="text-emerald-500 shrink-0 mt-0.5"
                  />
                  <span>
                    Brake stability scored {scores.smoothBraking}%, minimizing tire
                    and brake pad wear.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    size={14}
                    className="text-emerald-500 shrink-0 mt-0.5"
                  />
                  <span>
                    Estimated fuel cost of ৳{metrics.fuelCostBdt} based on optimal
                    gear-shift patterns.
                  </span>
                </li>
              </ul>
            ) : (
              <div className="py-3 text-center text-xs text-gray-400 space-y-1">
                <ShieldCheck size={20} className="mx-auto text-gray-300" />
                <p className="font-semibold text-gray-600">No Safety Observations</p>
                <p className="text-[11px] text-gray-400">
                  Compliance observations will appear here once trips occur.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DailyAnalytics;
