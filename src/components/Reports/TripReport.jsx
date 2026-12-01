/* eslint-disable no-unused-vars */
import React, { useState, useMemo } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Navigation,
  Route,
  MapPin,
  Calendar,
  Clock,
  Car,
  Activity,
  Zap,
  TrendingUp,
  Search,
  Download,
  Printer,
  RotateCw,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Fuel,
  Gauge,
  Layers,
  Filter,
  CheckCircle2,
  Flag,
  ArrowRight,
  Play,
  ExternalLink,
  ShieldCheck,
  CalendarDays,
  X,
  Compass,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from "recharts";
import VehiclesStatusOption from "../AnalyticsSummary/VehiclesStatusOption";
import useDataQuery from "../../hooks/useDataQuery";

// Helper to format Date to YYYY-MM-DD
function formatDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Helpers for default ranges
function getTodayDateString() {
  return formatDateISO(new Date());
}

function getDaysAgoDateString(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return formatDateISO(d);
}

function getFirstDayOfMonthString() {
  const now = new Date();
  return formatDateISO(new Date(now.getFullYear(), now.getMonth(), 1));
}

const PRESET_RANGES = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7days", label: "Last 7 Days" },
  { id: "14days", label: "Last 14 Days" },
  { id: "30days", label: "Last 30 Days" },
  { id: "thismonth", label: "This Month" },
  { id: "custom", label: "Custom Range" },
];

const TripReport = () => {
  const navigate = useNavigate();
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  // Date Range States
  const [rangePreset, setRangePreset] = useState("7days");
  const [startDate, setStartDate] = useState(() => getDaysAgoDateString(6));
  const [endDate, setEndDate] = useState(getTodayDateString);

  // Filters & UI States
  const [searchFilter, setSearchFilter] = useState("");
  const [distanceFilter, setDistanceFilter] = useState("all"); // 'all' | 'short' | 'medium' | 'long'
  const [showChart, setShowChart] = useState(true);
  const [chartMetric, setChartMetric] = useState("distance"); // 'distance' | 'trips' | 'duration'
  const [selectedTripModal, setSelectedTripModal] = useState(null);
  const [expandedTripId, setExpandedTripId] = useState(null);

  // Preset Selection
  const handleSelectPreset = (presetId) => {
    setRangePreset(presetId);
    const today = getTodayDateString();

    if (presetId === "today") {
      setStartDate(today);
      setEndDate(today);
    } else if (presetId === "yesterday") {
      const yest = getDaysAgoDateString(1);
      setStartDate(yest);
      setEndDate(yest);
    } else if (presetId === "7days") {
      setStartDate(getDaysAgoDateString(6));
      setEndDate(today);
    } else if (presetId === "14days") {
      setStartDate(getDaysAgoDateString(13));
      setEndDate(today);
    } else if (presetId === "30days") {
      setStartDate(getDaysAgoDateString(29));
      setEndDate(today);
    } else if (presetId === "thismonth") {
      setStartDate(getFirstDayOfMonthString());
      setEndDate(today);
    }
  };

  // Shift Period (-1 or +1)
  const shiftPeriod = (delta) => {
    const s = new Date(startDate);
    const e = new Date(endDate);
    const diffDays = Math.max(
      1,
      Math.round((e.getTime() - s.getTime()) / (1000 * 3600 * 24)) + 1
    );

    const shiftAmount = delta * diffDays;
    s.setDate(s.getDate() + shiftAmount);
    e.setDate(e.getDate() + shiftAmount);

    setStartDate(formatDateISO(s));
    setEndDate(formatDateISO(e));
    setRangePreset("custom");
  };

  // Build IMEI parameter
  let imeiQuery = "";
  if (selectedImeis && selectedImeis.length === 1) {
    imeiQuery = `&imei=${selectedImeis[0]}`;
  } else if (selectedImeis && selectedImeis.length > 1) {
    imeiQuery = `&imei=${selectedImeis.join(",")}`;
  } else if (selectedLastImei) {
    imeiQuery = `&imei=${selectedLastImei}`;
  }

  const queryKeyParam =
    selectedImeis && selectedImeis.length > 0
      ? selectedImeis.slice().sort().join(",")
      : selectedLastImei || "all";

  const url = `/api/vts/reports/trip?startDate=${startDate}&endDate=${endDate}&range=${rangePreset}${imeiQuery}`;

  const {
    data: responseData,
    isLoading,
    refetch,
  } = useDataQuery(
    ["trip-report", startDate, endDate, rangePreset, queryKeyParam],
    url,
    true,
    { refetchInterval: 30000 }
  );

  const summary = responseData?.summary || {};
  const rawTrips = useMemo(() => {
    if (responseData?.trips && Array.isArray(responseData.trips)) {
      return responseData.trips;
    }
    return [];
  }, [responseData]);

  const chartData = useMemo(() => {
    if (responseData?.chartData && Array.isArray(responseData.chartData)) {
      return responseData.chartData;
    }
    return [];
  }, [responseData]);

  // Filtered trips
  const filteredTrips = useMemo(() => {
    return rawTrips.filter((t) => {
      // Search text filter
      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase().trim();
        const matchPlate = t.vrn && t.vrn.toLowerCase().includes(q);
        const matchBstId = t.bstId && t.bstId.toLowerCase().includes(q);
        const matchImei = t.imei && String(t.imei).includes(q);
        const matchStart =
          t.startLocation?.address &&
          t.startLocation.address.toLowerCase().includes(q);
        const matchEnd =
          t.endLocation?.address &&
          t.endLocation.address.toLowerCase().includes(q);
        const matchDate = t.date && t.date.includes(q);

        if (!matchPlate && !matchBstId && !matchImei && !matchStart && !matchEnd && !matchDate) {
          return false;
        }
      }

      // Distance threshold filter
      if (distanceFilter === "short" && t.distanceKm >= 1) return false;
      if (
        distanceFilter === "medium" &&
        (t.distanceKm < 1 || t.distanceKm > 5)
      )
        return false;
      if (distanceFilter === "long" && t.distanceKm <= 5) return false;

      return true;
    });
  }, [rawTrips, searchFilter, distanceFilter]);

  // Quick action: navigate to Vehicle Playback
  const handleOpenPlayback = (trip) => {
    if (!trip) return;
    const startIso = trip.startTime || "";
    const endIso = trip.endTime || "";
    navigate(
      `/dashboard/vehicle-playback?imei=${trip.imei}&start=${encodeURIComponent(
        startIso
      )}&end=${encodeURIComponent(endIso)}`
    );
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (!rawTrips || rawTrips.length === 0) return;

    const headers = [
      "Trip #",
      "Date",
      "BSTID",
      "Vehicle Plate",
      "Category",
      "IMEI",
      "Start Time",
      "End Time",
      "Origin Address",
      "Destination Address",
      "Distance (KM)",
      "Moving Duration",
      "Stoppage Before",
      "Max Speed (KM/H)",
      "Avg Speed (KM/H)",
      "Est. Fuel (L)",
      "Driving Score",
    ];

    const rows = rawTrips.map((t) => [
      t.tripNumber,
      `"${t.date || ""}"`,
      `"${t.bstId || ""}"`,
      `"${t.vrn || ""}"`,
      `"${t.category || ""}"`,
      `"${t.imei || ""}"`,
      `"${t.startTimeFormatted || ""}"`,
      `"${t.endTimeFormatted || ""}"`,
      `"${(t.startLocation?.address || "").replace(/"/g, '""')}"`,
      `"${(t.endLocation?.address || "").replace(/"/g, '""')}"`,
      t.distanceKm,
      `"${t.durationFormatted || ""}"`,
      `"${t.stoppageFormatted || ""}"`,
      t.maxSpeed,
      t.avgSpeed,
      t.estimatedFuel,
      t.score,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Trip_Report_${startDate}_to_${endDate}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  // Custom Chart Tooltip
  const CustomChartTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-gray-900 text-white p-3 rounded-xl shadow-2xl text-xs space-y-1.5 border border-gray-700 min-w-44">
          <div className="flex items-center justify-between border-b border-gray-700 pb-1">
            <span className="font-bold text-orange-400">{data.displayDate}</span>
            <span className="text-[10px] text-gray-400 font-medium">{data.dayName}</span>
          </div>
          <div className="flex items-center justify-between text-gray-200">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
              <span>Distance:</span>
            </span>
            <span className="font-extrabold text-white text-sm">{data.distanceKm} km</span>
          </div>
          <div className="flex items-center justify-between text-gray-300">
            <span className="text-gray-400">Total Trips:</span>
            <span className="font-medium text-white">{data.tripsCount}</span>
          </div>
          <div className="flex items-center justify-between text-gray-300">
            <span className="text-gray-400">Drive Time:</span>
            <span className="font-medium text-white">
              {Math.floor(data.durationMin / 60)}h {data.durationMin % 60}m
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-5 p-4 h-full">
      {/* Left Area: Main Trip Report Dashboard */}
      <div className="xl:col-span-3 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-full">
        {/* Header Toolbar */}
        <div className="p-4 bg-orange-50/70 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-orange-500 text-white rounded-xl shadow-xs">
              <Route size={22} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                Trip Report
              </h1>
              <p className="text-xs text-gray-500 font-medium">
                Detailed trip logs, origin & destination points, driving duration & stoppage analysis
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 border border-orange-200 flex items-center gap-1.5 ml-1">
              <TrendingUp size={13} />
              {summary.totalTrips || 0} Trips · {summary.totalDistanceKm || 0} KM
            </span>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Range Presets Selector */}
            <div className="flex items-center bg-white border border-gray-200 rounded-lg shadow-2xs p-0.5">
              {PRESET_RANGES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`text-xs px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                    rangePreset === preset.id
                      ? "bg-orange-500 text-white shadow-2xs font-semibold"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Custom Date Pickers */}
            <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2 py-1 shadow-2xs text-xs">
              <Calendar size={13} className="text-orange-500 shrink-0" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setRangePreset("custom");
                }}
                className="focus:outline-hidden text-gray-700 font-medium bg-transparent text-xs"
              />
              <span className="text-gray-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setRangePreset("custom");
                }}
                className="focus:outline-hidden text-gray-700 font-medium bg-transparent text-xs"
              />
            </div>

            {/* Step Navigation */}
            <div className="flex items-center bg-white border border-gray-200 rounded-lg shadow-2xs overflow-hidden">
              <button
                type="button"
                onClick={() => shiftPeriod(-1)}
                className="p-1.5 hover:bg-gray-100 text-gray-600 transition-colors"
                title="Previous Period"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => shiftPeriod(1)}
                className="p-1.5 hover:bg-gray-100 text-gray-600 transition-colors"
                title="Next Period"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Toggle Chart */}
            <button
              type="button"
              onClick={() => setShowChart((prev) => !prev)}
              className={`p-1.5 border rounded-lg transition-colors shadow-2xs flex items-center gap-1 text-xs font-medium px-2.5 ${
                showChart
                  ? "bg-orange-100 border-orange-300 text-orange-700"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
              title="Toggle Chart"
            >
              <BarChart3 size={14} className="text-orange-600" />
              <span>Chart</span>
            </button>

            {/* Refresh */}
            <button
              type="button"
              onClick={() => refetch()}
              className="p-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-orange-600 transition-colors shadow-2xs"
              title="Refresh Data"
            >
              <RotateCw size={15} className={isLoading ? "animate-spin" : ""} />
            </button>

            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1 px-3 py-1.5 bg-white border border-gray-200 hover:border-orange-300 hover:bg-orange-50 text-gray-700 text-xs font-medium rounded-lg transition-colors shadow-2xs"
            >
              <Download size={14} className="text-orange-500" />
              <span>CSV</span>
            </button>

            {/* Print */}
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-medium rounded-lg transition-colors shadow-2xs"
            >
              <Printer size={14} className="text-gray-500" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Trip KPI Summary Badges */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 p-4 bg-gray-50/70 border-b border-gray-200">
          {/* Card 1: Total Trips */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold shrink-0">
              <Route size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Total Trips
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {summary.totalTrips || 0}{" "}
                <span className="text-xs font-normal text-gray-500">Completed</span>
              </div>
            </div>
          </div>

          {/* Card 2: Total Distance */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold shrink-0">
              <TrendingUp size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Distance Traveled
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {summary.totalDistanceKm || 0}{" "}
                <span className="text-xs font-normal text-gray-500">KM</span>
              </div>
            </div>
          </div>

          {/* Card 3: Drive Duration */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold shrink-0">
              <Clock size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Drive Duration
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {summary.totalDurationFormatted || "0m"}
              </div>
            </div>
          </div>

          {/* Card 4: Avg Trip Distance */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold shrink-0">
              <Activity size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Avg Distance
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {summary.avgTripDistanceKm || 0}{" "}
                <span className="text-xs font-normal text-gray-500">KM/Trip</span>
              </div>
            </div>
          </div>

          {/* Card 5: Peak Speed */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center font-bold shrink-0">
              <Gauge size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Peak Speed
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {summary.maxSpeed || 0}{" "}
                <span className="text-xs font-normal text-gray-500">KM/H</span>
              </div>
            </div>
          </div>

          {/* Card 6: Fuel Consumed */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center font-bold shrink-0">
              <Fuel size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Est. Fuel
              </div>
              <div className="text-base font-extrabold text-gray-800">
                ~{summary.estimatedFuelLiters || 0}{" "}
                <span className="text-xs font-normal text-gray-500">Liters</span>
              </div>
            </div>
          </div>
        </div>

        {/* Visual Chart View */}
        {showChart && chartData.length > 0 && (
          <div className="p-4 border-b border-gray-200 bg-white">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BarChart3 size={16} className="text-orange-500" />
                <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Daily Trip Mileage & Frequency ({startDate} to {endDate})
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setChartMetric("distance")}
                  className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                    chartMetric === "distance"
                      ? "bg-orange-500 text-white font-semibold"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Distance (km)
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric("trips")}
                  className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                    chartMetric === "trips"
                      ? "bg-orange-500 text-white font-semibold"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Trips Count
                </button>
              </div>
            </div>

            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f1f5f9"
                  />
                  <XAxis
                    dataKey="displayDate"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<CustomChartTooltip />} />
                  <Bar
                    dataKey={chartMetric === "distance" ? "distanceKm" : "tripsCount"}
                    name={chartMetric === "distance" ? "Distance (km)" : "Trips"}
                    radius={[6, 6, 0, 0]}
                  >
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          entry.distanceKm > 0 || entry.tripsCount > 0
                            ? "#f97316"
                            : "#e2e8f0"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Filters Toolbar */}
        <div className="p-3 bg-gray-50/90 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
              <Filter size={13} className="text-orange-500" />
              <span>Filter:</span>
            </span>
            <div className="flex items-center bg-gray-200/80 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setDistanceFilter("all")}
                className={`text-xs px-2.5 py-1 rounded-md font-medium transition-all ${
                  distanceFilter === "all"
                    ? "bg-white text-gray-800 shadow-xs font-semibold"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                All Trips
              </button>
              <button
                type="button"
                onClick={() => setDistanceFilter("short")}
                className={`text-xs px-2.5 py-1 rounded-md font-medium transition-all ${
                  distanceFilter === "short"
                    ? "bg-white text-gray-800 shadow-xs font-semibold"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                &lt; 1 KM
              </button>
              <button
                type="button"
                onClick={() => setDistanceFilter("medium")}
                className={`text-xs px-2.5 py-1 rounded-md font-medium transition-all ${
                  distanceFilter === "medium"
                    ? "bg-white text-gray-800 shadow-xs font-semibold"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                1 - 5 KM
              </button>
              <button
                type="button"
                onClick={() => setDistanceFilter("long")}
                className={`text-xs px-2.5 py-1 rounded-md font-medium transition-all ${
                  distanceFilter === "long"
                    ? "bg-white text-gray-800 shadow-xs font-semibold"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                &gt; 5 KM
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Search plate, BSTID, origin/destination..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-lg text-gray-700 w-64 focus:outline-hidden focus:ring-1 focus:ring-orange-400"
              />
              {searchFilter && (
                <button
                  type="button"
                  onClick={() => setSearchFilter("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-bold"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Trips Table List */}
        <div className="flex-1 overflow-auto relative">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-64 gap-2 text-gray-400">
              <RotateCw size={24} className="animate-spin text-orange-500" />
              <span className="text-xs font-medium">Loading trip logs...</span>
            </div>
          ) : filteredTrips.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-3 text-gray-400 p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-orange-50 text-orange-400 flex items-center justify-center">
                <Route size={24} />
              </div>
              <div className="text-sm font-semibold text-gray-700">No Trips Found</div>
              <p className="text-xs text-gray-500 max-w-sm">
                No vehicle trips match the selected date range and filter criteria. Try choosing a different preset like "Last 7 Days" or "This Month".
              </p>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-20 text-gray-600 font-semibold uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="p-3 w-14 text-center">Trip #</th>
                  <th className="p-3">Vehicle</th>
                  <th className="p-3">Date & Time</th>
                  <th className="p-3 min-w-48">Origin & Destination</th>
                  <th className="p-3 text-right">Distance</th>
                  <th className="p-3 text-center">Duration</th>
                  <th className="p-3 text-center">Stoppage</th>
                  <th className="p-3 text-center">Speed</th>
                  <th className="p-3 text-right">Est. Fuel</th>
                  <th className="p-3 text-center">Score</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredTrips.map((trip) => {
                  const isExpanded = expandedTripId === trip.id;
                  return (
                    <React.Fragment key={trip.id}>
                      <tr
                        className={`hover:bg-orange-50/30 transition-colors group ${
                          isExpanded ? "bg-orange-50/20" : ""
                        }`}
                      >
                        <td className="p-3 text-center font-bold text-gray-500">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-xs">
                            #{trip.tripNumber}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-gray-800">{trip.vrn}</div>
                          <div className="text-[10px] text-gray-400 font-mono">
                            {trip.bstId} · {trip.category}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-gray-700 flex items-center gap-1.5">
                            <CalendarDays size={13} className="text-orange-500 shrink-0" />
                            <span>{trip.dateFormatted}</span>
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5">
                            {trip.startTimeFormatted} → {trip.endTimeFormatted}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5 text-xs text-gray-800 font-medium truncate max-w-xs">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span className="truncate" title={trip.startLocation?.address}>
                              {trip.startLocation?.address || "Start point"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-gray-600 mt-1 truncate max-w-xs">
                            <Flag size={11} className="text-rose-500 shrink-0" />
                            <span className="truncate" title={trip.endLocation?.address}>
                              {trip.endLocation?.address || "End point"}
                            </span>
                          </div>
                        </td>
                        <td className="p-3 text-right">
                          <span className="inline-block px-2.5 py-1 rounded-full font-extrabold bg-orange-100 text-orange-700 text-xs shadow-2xs">
                            {trip.distanceFormatted}
                          </span>
                        </td>
                        <td className="p-3 text-center font-semibold text-gray-700">
                          {trip.durationFormatted}
                        </td>
                        <td className="p-3 text-center text-gray-500">
                          {trip.stoppageFormatted || "0m"}
                        </td>
                        <td className="p-3 text-center">
                          <div className="font-bold text-gray-800">
                            {trip.maxSpeed} <span className="text-[10px] font-normal text-gray-500">max</span>
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {trip.avgSpeed} km/h avg
                          </div>
                        </td>
                        <td className="p-3 text-right font-medium text-gray-700">
                          ~{trip.estimatedFuel} L
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full font-bold text-[11px] ${
                              trip.score >= 90
                                ? "bg-emerald-100 text-emerald-700"
                                : trip.score >= 75
                                ? "bg-amber-100 text-amber-700"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {trip.score}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenPlayback(trip)}
                              className="px-2 py-1 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-semibold flex items-center gap-1 shadow-2xs transition-colors"
                              title="Replay Trip Route on Map"
                            >
                              <Play size={11} className="fill-white" />
                              <span>Playback</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedTripModal(trip)}
                              className="p-1 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-gray-900 transition-colors shadow-2xs"
                              title="View Detailed Trip Specification"
                            >
                              <ExternalLink size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot className="bg-gray-100 border-t-2 border-gray-200 text-gray-800 font-bold sticky bottom-0 z-20">
                <tr>
                  <td className="p-3 text-center">-</td>
                  <td className="p-3 font-extrabold uppercase">Total Summary</td>
                  <td className="p-3 font-semibold text-gray-600">
                    {filteredTrips.length} Trips
                  </td>
                  <td className="p-3">-</td>
                  <td className="p-3 text-right text-base text-orange-700 font-extrabold">
                    {summary.totalDistanceKm || 0} km
                  </td>
                  <td className="p-3 text-center">
                    {summary.totalDurationFormatted || "0m"}
                  </td>
                  <td className="p-3 text-center">
                    {summary.totalStoppageFormatted || "0m"}
                  </td>
                  <td className="p-3 text-center">
                    {summary.maxSpeed ? `${summary.maxSpeed} km/h` : "-"}
                  </td>
                  <td className="p-3 text-right font-extrabold">
                    ~{summary.estimatedFuelLiters || 0} L
                  </td>
                  <td className="p-3 text-center">-</td>
                  <td className="p-3 text-center">-</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>

      {/* Right Area: Vehicles Status Selector */}
      <div className="xl:col-span-1 bg-white border border-gray-200 rounded-2xl shadow-sm p-4 h-full flex flex-col">
        <h2 className="text-base font-bold mb-3 text-gray-700 flex items-center gap-2">
          <Car size={18} className="text-orange-500" />
          Vehicle Status
        </h2>
        <div className="flex-1 overflow-y-auto">
          <VehiclesStatusOption />
        </div>
      </div>

      {/* Trip Details Modal */}
      {selectedTripModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 bg-orange-500 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Route size={20} />
                <h3 className="font-bold text-base">
                  Trip #{selectedTripModal.tripNumber} Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTripModal(null)}
                className="p-1 rounded-lg hover:bg-orange-600 text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 text-xs">
              {/* Vehicle Title Card */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-orange-50/70 border border-orange-200/60">
                <div>
                  <div className="font-bold text-sm text-gray-900">
                    {selectedTripModal.vrn}
                  </div>
                  <div className="text-[11px] text-gray-500">
                    {selectedTripModal.category} · {selectedTripModal.bstId} · {selectedTripModal.imei}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-orange-500 text-white font-extrabold text-xs">
                  {selectedTripModal.distanceFormatted}
                </span>
              </div>

              {/* Origin & Destination */}
              <div className="space-y-3 bg-gray-50 p-3.5 rounded-xl border border-gray-200/70">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 uppercase tracking-wider mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>Origin / Start Point ({selectedTripModal.startTimeFormatted})</span>
                  </div>
                  <div className="font-semibold text-gray-800 text-xs pl-4">
                    {selectedTripModal.startLocation?.address}
                  </div>
                  <div className="text-[10px] text-gray-400 pl-4 font-mono">
                    Coordinates: {selectedTripModal.startLocation?.latitude?.toFixed(5)}°N, {selectedTripModal.startLocation?.longitude?.toFixed(5)}°E
                  </div>
                </div>

                <div className="border-t border-gray-200/70 pt-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 uppercase tracking-wider mb-1">
                    <Flag size={12} className="text-rose-500" />
                    <span>Destination / End Point ({selectedTripModal.endTimeFormatted})</span>
                  </div>
                  <div className="font-semibold text-gray-800 text-xs pl-4">
                    {selectedTripModal.endLocation?.address}
                  </div>
                  <div className="text-[10px] text-gray-400 pl-4 font-mono">
                    Coordinates: {selectedTripModal.endLocation?.latitude?.toFixed(5)}°N, {selectedTripModal.endLocation?.longitude?.toFixed(5)}°E
                  </div>
                </div>
              </div>

              {/* Trip Specifications Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-lg border border-gray-200 bg-white">
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Moving Duration</div>
                  <div className="text-sm font-bold text-gray-800">{selectedTripModal.durationFormatted}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-gray-200 bg-white">
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Stoppage Before</div>
                  <div className="text-sm font-bold text-gray-800">{selectedTripModal.stoppageFormatted || "0m"}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-gray-200 bg-white">
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Max Speed</div>
                  <div className="text-sm font-bold text-gray-800">{selectedTripModal.maxSpeed} km/h</div>
                </div>
                <div className="p-2.5 rounded-lg border border-gray-200 bg-white">
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Average Speed</div>
                  <div className="text-sm font-bold text-gray-800">{selectedTripModal.avgSpeed} km/h</div>
                </div>
                <div className="p-2.5 rounded-lg border border-gray-200 bg-white">
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Fuel Consumed</div>
                  <div className="text-sm font-bold text-gray-800">~{selectedTripModal.estimatedFuel} Liters</div>
                </div>
                <div className="p-2.5 rounded-lg border border-gray-200 bg-white">
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Driving Score</div>
                  <div className="text-sm font-bold text-emerald-600">{selectedTripModal.score} / 100</div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setSelectedTripModal(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-100 font-semibold transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const trip = selectedTripModal;
                    setSelectedTripModal(null);
                    handleOpenPlayback(trip);
                  }}
                  className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Play size={13} className="fill-white" />
                  <span>Open Route Playback</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TripReport;
