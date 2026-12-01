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
  ChevronDown,
  BarChart3,
  CalendarDays,
  FileSpreadsheet,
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

const MonthlyAnalytics = () => {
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

  // Month state (defaults to current month YYYY-MM)
  const currentMonthStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [mapTypeId, setMapTypeId] = useState("roadmap");
  const [trafficEnabled, setTrafficEnabled] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);

  // Build query URL
  const url = targetImei
    ? `/api/vts/drive-mark/monthly-analytics?imei=${targetImei}&month=${selectedMonth}`
    : `/api/vts/drive-mark/monthly-analytics?month=${selectedMonth}`;

  const {
    data: analyticsData,
    isLoading,
    refetch,
    isFetching,
  } = useDataQuery(
    ["drive-mark-monthly-analytics", targetImei, selectedMonth],
    url,
    true,
    { staleTime: 15000 }
  );

  const vehicle = analyticsData?.vehicle || {
    name: targetImei ? "Vehicle" : "No Vehicle Selected",
    plateNumber: "---",
    category: "Car",
    speedLimit: 80,
    status: "Offline",
    isOnline: false,
    imei: targetImei || "---",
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
    (Array.isArray(analyticsData?.dailyBreakdown) && analyticsData.dailyBreakdown.length > 0)
  );

  const metrics = analyticsData?.metrics || {
    distanceKm: 0,
    totalDuration: "0h 0m",
    movingDuration: "0h 0m",
    idleDuration: "0h 0m",
    maxSpeed: 0,
    avgSpeed: 0,
    tripsCount: 0,
    activeDays: 0,
    idleDays: 30,
    harshAccelCount: 0,
    harshBrakeCount: 0,
    overspeedCount: 0,
    totalIncidents: 0,
    fuelLiters: 0,
    fuelCostBdt: 0,
  };

  const dailyChart = analyticsData?.dailyChart || [];
  const dailyBreakdown = analyticsData?.dailyBreakdown || [];
  const incidents = analyticsData?.incidents || [];
  const routeSample = analyticsData?.routeSample || [];
  const monthName = analyticsData?.monthName || "This Month";

  // Quick month switcher helpers
  const handleShiftMonth = (direction) => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + direction, 1);
    const newMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    setSelectedMonth(newMonth);
  };

  const handleQuickMonth = (offsetMonths) => {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - offsetMonths, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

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

  // Google Map Initialization
  useEffect(() => {
    if (!isLoaded || !mapDivRef.current || !window.google?.maps) return;

    if (!mapInstanceRef.current) {
      const map = new window.google.maps.Map(mapDivRef.current, {
        center: mapCenter,
        zoom: 11,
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
        strokeOpacity: 0.9,
        zIndex: 3,
      });

      routePolylineRef.current = new window.google.maps.Polyline({
        map,
        strokeColor: "#fe8d1c",
        strokeWeight: 4,
        strokeOpacity: 0.95,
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

  // Render Route and Incidents on Map
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google?.maps) return;
    const map = mapInstanceRef.current;

    const path = routeSample.map((pt) => ({ lat: pt[1], lng: pt[0] }));
    routeCasingRef.current?.setPath(path);
    routePolylineRef.current?.setPath(path);

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    if (path.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      path.forEach((p) => bounds.extend(p));
      map.fitBounds(bounds, { top: 30, bottom: 30, left: 30, right: 30 });
    }

    // Incident markers
    incidents.slice(0, 30).forEach((inc, idx) => {
      const color =
        inc.type === "harsh-brake"
          ? "#ef4444"
          : inc.type === "harsh-acceleration"
          ? "#f97316"
          : "#eab308";

      const marker = new window.google.maps.Marker({
        position: { lat: inc.latitude, lng: inc.longitude },
        map,
        title: `${inc.type.replace("-", " ").toUpperCase()} (${inc.speed} km/h)`,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 6,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
      });

      marker.addListener("click", () => {
        setSelectedIncident(inc);
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(`
            <div style="font-family: sans-serif; font-size: 12px; padding: 4px;">
              <strong style="color: ${color}; text-transform: uppercase;">${inc.type.replace("-", " ")}</strong>
              <div style="margin-top: 4px;">Speed: <b>${inc.speed} km/h</b></div>
              <div style="color: #64748b; font-size: 11px;">${new Date(inc.time).toLocaleString()}</div>
            </div>
          `);
          infoWindowRef.current.open(map, marker);
        }
      });

      markersRef.current.push(marker);
    });
  }, [routeSample, incidents]);

  // Export CSV function
  const handleExportCSV = () => {
    if (!dailyChart || dailyChart.length === 0) return;
    const headers = "Day,Date,Distance (km),Trips,Avg Speed (km/h),Max Speed (km/h),Moving Hours,Incidents,Score\n";
    const rows = dailyChart
      .map(
        (r) =>
          `${r.day},${r.date},${r.distance},${r.trips},${r.avgSpeed},${r.maxSpeed},${r.movingHours},${r.incidents},${r.score}`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `monthly-analytics-${selectedMonth}.csv`);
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
            <span className="text-gray-700 font-semibold">Monthly Analytics</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl md:text-2xl font-bold text-gray-800 tracking-tight flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-orange-100 text-orange-600">
                <BarChart3 size={20} />
              </span>
              Monthly Analytics (Drive Mark™)
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <GoogleIcon />
              Google Maps
            </span>
          </div>
        </div>

        {/* Month Selector Controls & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Month Switcher */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs font-semibold text-gray-600">
            <button
              type="button"
              onClick={() => handleQuickMonth(0)}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedMonth === currentMonthStr
                  ? "bg-gradient-to-r from-orange-400 to-orange-500 text-white shadow-xs font-bold"
                  : "hover:text-gray-900 hover:bg-gray-200/60"
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => handleQuickMonth(1)}
              className="px-3 py-1.5 rounded-lg hover:text-gray-900 hover:bg-gray-200/60 transition-all cursor-pointer"
            >
              Last Month
            </button>
            <button
              type="button"
              onClick={() => handleQuickMonth(2)}
              className="px-3 py-1.5 rounded-lg hover:text-gray-900 hover:bg-gray-200/60 transition-all cursor-pointer"
            >
              2 Months Ago
            </button>
          </div>

          {/* Month Picker */}
          <div className="flex items-center gap-1 bg-white border border-gray-200 px-2 py-1.5 rounded-xl text-xs text-gray-700 shadow-2xs">
            <button
              type="button"
              onClick={() => handleShiftMonth(-1)}
              className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-gray-800 transition"
              title="Previous Month"
            >
              <ChevronLeft size={13} />
            </button>
            <Calendar size={13} className="text-orange-500 ml-0.5" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="mx-1 border-0 bg-transparent text-xs font-bold text-gray-800 focus:outline-none cursor-pointer"
            />
            <button
              type="button"
              onClick={() => handleShiftMonth(1)}
              className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-gray-800 transition"
              title="Next Month"
            >
              <ChevronRight size={13} />
            </button>
          </div>

          {/* Action Buttons */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xl border border-gray-200 shadow-2xs transition-colors cursor-pointer"
            title="Download Monthly CSV Report"
          >
            <FileSpreadsheet size={13} className="text-emerald-600" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xl border border-gray-200 shadow-2xs transition-colors cursor-pointer"
            title="Print Monthly Summary"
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

      {/* Main Grid: Left 3 Columns Dashboard | Right 1 Column Vehicles Selection Option */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 items-start">
        {/* Left 3 Columns: Main Analytics Content */}
        <div className="xl:col-span-3 space-y-4">
          {/* Vehicle Info Strip */}
          <div className="bg-white p-3.5 rounded-2xl shadow-xs border border-gray-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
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
                  <span>Month: <b className="text-orange-600">{monthName}</b></span>
                  {vehicle.imei && vehicle.imei !== "---" && (
                    <>
                      <span>•</span>
                      <span>IMEI: {vehicle.imei}</span>
                    </>
                  )}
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

          {/* 1. Monthly Driver Behavior Scorecards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Overall Score */}
            <div className="lg:col-span-4 bg-white rounded-2xl shadow-xs border border-gray-200 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Award size={14} className="text-orange-500" />
                    Monthly Drive Mark™ Score
                  </span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${scores.gradeColor}`}>
                    {scores.grade}
                  </span>
                </div>

                <div className="flex items-baseline gap-2 my-2">
                  <span className="text-5xl font-black text-gray-800">
                    {scores.hasDrivingData ? scores.overall : "--"}
                  </span>
                  <span className="text-sm font-bold text-gray-400">/ 100</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {scores.hasDrivingData
                    ? `Aggregated driving safety performance over ${metrics.activeDays} active driving days in ${monthName}.`
                    : "No trip telemetry recorded for this vehicle in the selected month."}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <CalendarDays size={13} className="text-gray-400" />
                  Active Days: <b>{metrics.activeDays}</b> / {analyticsData?.daysInMonth || 30}
                </span>
                <span className="flex items-center gap-1">
                  <ShieldCheck size={13} className="text-emerald-500" />
                  Audit: {scores.hasDrivingData ? "Verified" : "Pending"}
                </span>
              </div>
            </div>

            {/* Sub-scores breakdown */}
            <div className="lg:col-span-8 bg-white rounded-2xl shadow-xs border border-gray-200 p-5">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <TrendingUp size={14} className="text-orange-500" />
                Monthly Safety & Compliance Breakdown
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Speed Compliance */}
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <Gauge size={14} className="text-blue-500" />
                      Speed Compliance
                    </span>
                    <span className="font-bold">{scores.hasDrivingData ? `${scores.speedCompliance}%` : "0%"}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden mt-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${scores.speedCompliance}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-gray-400 mt-1.5">
                    <span>Overspeed Incidents</span>
                    <span className="font-semibold text-gray-600">{metrics.overspeedCount} events</span>
                  </div>
                </div>

                {/* Smooth Braking */}
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <ShieldAlert size={14} className="text-emerald-500" />
                      Smooth Braking
                    </span>
                    <span className="font-bold">{scores.hasDrivingData ? `${scores.smoothBraking}%` : "0%"}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden mt-2">
                    <div
                      className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${scores.smoothBraking}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-gray-400 mt-1.5">
                    <span>Harsh Braking Events</span>
                    <span className="font-semibold text-gray-600">{metrics.harshBrakeCount} events</span>
                  </div>
                </div>

                {/* Smooth Acceleration */}
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <Zap size={14} className="text-amber-500" />
                      Smooth Acceleration
                    </span>
                    <span className="font-bold">{scores.hasDrivingData ? `${scores.smoothAcceleration}%` : "0%"}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden mt-2">
                    <div
                      className="bg-amber-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${scores.smoothAcceleration}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-gray-400 mt-1.5">
                    <span>Harsh Accelerations</span>
                    <span className="font-semibold text-gray-600">{metrics.harshAccelCount} events</span>
                  </div>
                </div>

                {/* Idling Efficiency */}
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5">
                      <Clock size={14} className="text-purple-500" />
                      Engine Idling Efficiency
                    </span>
                    <span className="font-bold">{scores.hasDrivingData ? `${scores.engineIdle}%` : "0%"}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden mt-2">
                    <div
                      className="bg-purple-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${scores.engineIdle}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-gray-400 mt-1.5">
                    <span>Total Idle Duration</span>
                    <span className="font-semibold text-gray-600">{metrics.idleDuration}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Key Monthly Fleet Metrics (5 KPI Cards) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {/* Total Distance */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Monthly Distance
              </span>
              <div className="text-xl font-bold text-gray-800">
                {metrics.distanceKm} <span className="text-xs font-medium text-gray-500">km</span>
              </div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <RouteIcon size={12} className="text-orange-500" />
                <span>{metrics.tripsCount} journeys</span>
              </div>
            </div>

            {/* Active Days */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Active Driving Days
              </span>
              <div className="text-xl font-bold text-gray-800">
                {metrics.activeDays}{" "}
                <span className="text-xs font-medium text-gray-500">/ {analyticsData?.daysInMonth || 30}</span>
              </div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <CalendarDays size={12} className="text-emerald-500" />
                <span>{metrics.idleDays} parked days</span>
              </div>
            </div>

            {/* Duration */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Driving Duration
              </span>
              <div className="text-xl font-bold text-gray-800">{metrics.movingDuration}</div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <Clock size={12} className="text-blue-500" />
                <span>Engine: {metrics.totalDuration}</span>
              </div>
            </div>

            {/* Speed & Max */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Top / Avg Speed
              </span>
              <div className="text-xl font-bold text-gray-800">
                {metrics.maxSpeed} <span className="text-xs font-normal text-gray-400">/ {metrics.avgSpeed}</span>
                <span className="text-xs font-medium text-gray-500 ml-1">km/h</span>
              </div>
              <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <Gauge size={12} className="text-amber-500" />
                <span>Limit: {vehicle.speedLimit} km/h</span>
              </div>
            </div>

            {/* Fuel & Cost */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-3.5 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Estimated Fuel & Cost
              </span>
              <div className="text-xl font-bold text-gray-800">
                {metrics.fuelLiters} <span className="text-xs font-medium text-gray-500">L</span>
              </div>
              <div className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                <Fuel size={12} />
                <span>≈ ৳{metrics.fuelCostBdt.toLocaleString()} BDT</span>
              </div>
            </div>
          </div>

          {/* 3. 30-Day Day-by-Day Activity & Distance Timeline Chart */}
          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <BarChart3 size={16} className="text-orange-500" />
                  30-Day Fleet Distance & Driving Trends ({monthName})
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Daily kilometers traversed and safety score evaluation across each day of the month.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-orange-500" />
                  <span className="text-gray-600 font-medium">Distance (km)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-emerald-500" />
                  <span className="text-gray-600 font-medium">Daily Drive Score</span>
                </div>
              </div>
            </div>

            <div className="h-64 w-full">
              {dailyChart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="day"
                      tickLine={false}
                      axisLine={{ stroke: "#e2e8f0" }}
                      tick={{ fill: "#64748b", fontSize: 11 }}
                      tickFormatter={(val) => `D${val}`}
                    />
                    <YAxis
                      yAxisId="left"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#64748b", fontSize: 11 }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 100]}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#10b981", fontSize: 11 }}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-gray-900 text-white text-xs rounded-xl p-3 shadow-xl">
                              <div className="font-bold text-orange-400 mb-1">
                                {data.label} ({data.date})
                              </div>
                              <div>Distance: <b>{data.distance} km</b></div>
                              <div>Trips: <b>{data.trips}</b></div>
                              <div>Avg Speed: <b>{data.avgSpeed} km/h</b></div>
                              <div>Top Speed: <b>{data.maxSpeed} km/h</b></div>
                              <div>Safety Incidents: <b>{data.incidents}</b></div>
                              <div className="mt-1 pt-1 border-t border-gray-700 text-emerald-400 font-semibold">
                                Drive Score: {data.score}/100
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar yAxisId="left" dataKey="distance" fill="#fe8d1c" radius={[4, 4, 0, 0]} name="Distance (km)" />
                    <Bar yAxisId="right" dataKey="score" fill="#10b981" radius={[4, 4, 0, 0]} opacity={0.6} name="Score" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  No monthly telemetry data to plot
                </div>
              )}
            </div>
          </div>

          {/* 4. Google Maps View & Safety Events Hotspots */}
          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
            <div className="p-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <MapPin size={16} className="text-orange-500" />
                  Monthly Fleet Route Coverage & Safety Hotspots
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Aggregated road telemetry traces and recorded safety events throughout {monthName}.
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
              {routeSample.length === 0 && (
                <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex flex-col items-center justify-center text-gray-500 p-4">
                  <MapPin size={32} className="text-gray-300 mb-2" />
                  <span className="text-sm font-semibold">No GPS Telemetry Points for {monthName}</span>
                  <span className="text-xs text-gray-400 mt-1">
                    Select an active vehicle to view monthly road tracking data.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 5. Daily Breakdown Table for the Month */}
          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
            <div className="p-3.5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <Calendar size={16} className="text-orange-500" />
                  Daily Breakdown Log ({dailyBreakdown.length} Active Days in {monthName})
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Detailed day-by-day fleet operations, driving hours, and safety performance summary.
                </p>
              </div>
              <button
                onClick={handleExportCSV}
                className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Download size={13} />
                Export Table
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Date</th>
                    <th className="py-2.5 px-4 font-semibold">Distance</th>
                    <th className="py-2.5 px-4 font-semibold">Moving Duration</th>
                    <th className="py-2.5 px-4 font-semibold">Top Speed</th>
                    <th className="py-2.5 px-4 font-semibold">Trips</th>
                    <th className="py-2.5 px-4 font-semibold">Safety Incidents</th>
                    <th className="py-2.5 px-4 font-semibold">Daily Score</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {dailyBreakdown.length > 0 ? (
                    dailyBreakdown.map((row) => (
                      <tr key={row.date} className="hover:bg-orange-50/40 transition">
                        <td className="py-2.5 px-4 font-bold text-gray-900">
                          {row.label} <span className="text-[11px] font-normal text-gray-400">({row.date})</span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-gray-900">{row.distance} km</td>
                        <td className="py-2.5 px-4 text-gray-600">{row.formattedMovingTime}</td>
                        <td className="py-2.5 px-4 text-gray-700">{row.maxSpeed} km/h</td>
                        <td className="py-2.5 px-4 text-gray-700">{row.trips} journeys</td>
                        <td className="py-2.5 px-4">
                          {row.incidents > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <AlertTriangle size={11} />
                              {row.incidents} events
                            </span>
                          ) : (
                            <span className="text-emerald-600 font-semibold flex items-center gap-1">
                              <CheckCircle2 size={12} /> Clean
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-bold text-[11px] ${
                              row.score >= 85
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : row.score >= 70
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : "bg-red-50 text-red-700 border border-red-200"
                            }`}
                          >
                            {row.score} / 100
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Link
                            to={`/dashboard/drive-mark/daily-analytics?date=${row.date}`}
                            className="inline-flex items-center gap-1 text-orange-600 hover:text-orange-700 font-semibold hover:underline"
                          >
                            <span>Inspect Day</span>
                            <ArrowUpRight size={12} />
                          </Link>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-400">
                        No active driving days recorded for {monthName}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right 1 Column: Vehicles Selection Option & Quick Safety Summary */}
        <div className="xl:col-span-1 space-y-4">
          {/* Vehicles Status Option Component */}
          <VehiclesStatusOption />

          {/* Quick Monthly Safety & Fleet Notes */}
          <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-gray-100">
              <ShieldCheck size={14} className="text-emerald-500" />
              Monthly Fleet Audit Notes
            </h3>
            {hasDrivingData ? (
              <ul className="text-xs space-y-2 text-gray-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    Speed compliance maintained at <b>{scores.speedCompliance}%</b> throughout {monthName}.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    Brake stability score of <b>{scores.smoothBraking}%</b> across all recorded routes.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    Fleet was active for <b>{metrics.activeDays}</b> days with <b>{metrics.tripsCount}</b> total trips.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    Estimated monthly fuel cost: <b>৳{metrics.fuelCostBdt.toLocaleString()} BDT</b>.
                  </span>
                </li>
              </ul>
            ) : (
              <div className="py-3 text-center text-xs text-gray-400 space-y-1">
                <ShieldCheck size={20} className="mx-auto text-gray-300" />
                <p className="font-semibold text-gray-600">No Monthly Observations</p>
                <p className="text-[11px] text-gray-400">
                  Select an active vehicle to view safety and audit notes.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MonthlyAnalytics;
