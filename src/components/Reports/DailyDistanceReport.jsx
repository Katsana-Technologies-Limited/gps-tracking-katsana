/* eslint-disable no-unused-vars */
import React, { useState, useMemo } from "react";
import { useSelector } from "react-redux";
import {
  CalendarRange,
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
  CalendarDays,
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

const DailyDistanceReport = () => {
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  // Date Range States
  const [rangePreset, setRangePreset] = useState("7days");
  const [startDate, setStartDate] = useState(() => getDaysAgoDateString(6));
  const [endDate, setEndDate] = useState(getTodayDateString);

  // View States
  const [activeTab, setActiveTab] = useState("by-day"); // 'by-day' | 'by-vehicle' | 'matrix'
  const [searchFilter, setSearchFilter] = useState("");
  const [showChart, setShowChart] = useState(true);
  const [expandedDateRows, setExpandedDateRows] = useState(new Set());
  const [chartType, setChartType] = useState("bar"); // 'bar' | 'area'

  // Switch presets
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

  // Navigate Period (-1 for previous period, +1 for next)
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

  // Toggle Accordion
  const toggleDateRow = (dateStr) => {
    setExpandedDateRows((prev) => {
      const next = new Set(prev);
      if (next.has(dateStr)) {
        next.delete(dateStr);
      } else {
        next.add(dateStr);
      }
      return next;
    });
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

  const url = `/api/vts/reports/daily-distance?startDate=${startDate}&endDate=${endDate}&range=${rangePreset}${imeiQuery}`;

  const {
    data: responseData,
    isLoading,
    refetch,
  } = useDataQuery(
    ["daily-distance", startDate, endDate, rangePreset, queryKeyParam],
    url,
    true,
    { refetchInterval: 30000 }
  );

  // Safe data extraction
  const summary = responseData?.summary || {};
  const reportRows = useMemo(() => {
    if (responseData?.report && Array.isArray(responseData.report)) {
      return responseData.report;
    }
    return [];
  }, [responseData]);

  const dailyChartData = useMemo(() => {
    if (
      responseData?.dailyChartData &&
      Array.isArray(responseData.dailyChartData)
    ) {
      return responseData.dailyChartData;
    }
    return [];
  }, [responseData]);

  const dateHeaders = useMemo(() => {
    if (responseData?.dateHeaders && Array.isArray(responseData.dateHeaders)) {
      return responseData.dateHeaders;
    }
    return [];
  }, [responseData]);

  const dates = useMemo(() => {
    if (responseData?.dates && Array.isArray(responseData.dates)) {
      return responseData.dates;
    }
    return [];
  }, [responseData]);

  const dailyFleetTotals = useMemo(() => {
    if (
      responseData?.dailyFleetTotals &&
      Array.isArray(responseData.dailyFleetTotals)
    ) {
      return responseData.dailyFleetTotals;
    }
    return [];
  }, [responseData]);

  const grandTotalDistance = summary.grandTotalDistance || 0;
  const activeVehiclesCount = summary.activeVehiclesCount || 0;
  const totalVehiclesCount = summary.totalVehiclesCount || reportRows.length;
  const avgFleetDailyDistance = summary.avgFleetDailyDistance || 0;
  const grandTotalMovingHours = summary.grandTotalMovingHours || 0;
  const grandTotalIdleHours = summary.grandTotalIdleHours || 0;
  const estimatedFuelLiters = summary.estimatedFuelLiters || 0;
  const fleetPeakDay = summary.fleetPeakDay || "-";
  const fleetPeakDist = summary.fleetPeakDist || 0;
  const topVehicle = summary.topVehicle || null;

  // Search filter for vehicles
  const filteredReportRows = useMemo(() => {
    if (!searchFilter.trim()) return reportRows;
    const q = searchFilter.toLowerCase().trim();
    return reportRows.filter(
      (r) =>
        (r.vrn && r.vrn.toLowerCase().includes(q)) ||
        (r.bstId && r.bstId.toLowerCase().includes(q)) ||
        (r.imei && String(r.imei).includes(q)) ||
        (r.category && r.category.toLowerCase().includes(q))
    );
  }, [reportRows, searchFilter]);

  // Search filter for daily timeline
  const filteredDailyTotals = useMemo(() => {
    if (!searchFilter.trim()) return dailyFleetTotals;
    const q = searchFilter.toLowerCase().trim();
    return dailyFleetTotals.filter(
      (d) =>
        (d.date && d.date.toLowerCase().includes(q)) ||
        d.vehicleRows?.some(
          (vr) =>
            (vr.vrn && vr.vrn.toLowerCase().includes(q)) ||
            (vr.bstId && vr.bstId.toLowerCase().includes(q)) ||
            (vr.imei && String(vr.imei).includes(q))
        )
    );
  }, [dailyFleetTotals, searchFilter]);

  // Export to CSV
  const handleExportCSV = () => {
    if (activeTab === "by-day") {
      const headers = [
        "Date",
        "Active Vehicles",
        "Distance (KM)",
        "Moving (Minutes)",
        "Idle (Minutes)",
        "Max Speed (KM/H)",
      ];
      const rows = dailyFleetTotals.map((d) => [
        `"${d.date}"`,
        d.activeVehicles,
        d.distance,
        d.movingMinutes,
        d.idleMinutes,
        d.maxSpeed,
      ]);
      rows.push([
        "TOTAL",
        activeVehiclesCount,
        grandTotalDistance,
        summary.grandTotalMovingMinutes || 0,
        summary.grandTotalIdleMinutes || 0,
        summary.grandMaxSpeed || 0,
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `Daily_Distance_Summary_${startDate}_to_${endDate}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else if (activeTab === "by-vehicle") {
      const headers = [
        "SI.",
        "BSTID",
        "VRN",
        "Category",
        "IMEI",
        "Total Distance (KM)",
        "Active Days",
        "Avg Daily KM",
        "Drive Hours",
        "Idle Hours",
        "Max Speed (KM/H)",
        "Avg Speed (KM/H)",
        "Est. Fuel (L)",
        "Peak Day",
      ];
      const rows = reportRows.map((r) => [
        r.si,
        `"${r.bstId || ""}"`,
        `"${r.vrn || ""}"`,
        `"${r.category || ""}"`,
        `"${r.imei || ""}"`,
        r.totalDistance,
        r.activeDays,
        r.avgDailyDistance,
        r.totalMovingHours,
        r.totalIdleHours,
        r.maxSpeed,
        r.avgSpeed,
        r.estimatedFuel,
        `"${r.peakDay || ""}"`,
      ]);
      rows.push([
        "",
        "TOTAL",
        "Fleet Total",
        "",
        "",
        grandTotalDistance,
        "",
        avgFleetDailyDistance,
        grandTotalMovingHours,
        grandTotalIdleHours,
        summary.grandMaxSpeed || 0,
        "",
        estimatedFuelLiters,
        `"${fleetPeakDay}"`,
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `Vehicle_Daily_Distance_${startDate}_to_${endDate}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      // Matrix view export
      const headers = [
        "SI.",
        "BSTID",
        "VRN",
        "Category",
        "IMEI",
        ...dateHeaders,
        "Total (KM)",
      ];
      const rows = reportRows.map((r) => {
        const dayDistances = r.dailyBreakdown.map((b) => b.distance || 0);
        return [
          r.si,
          `"${r.bstId || ""}"`,
          `"${r.vrn || ""}"`,
          `"${r.category || ""}"`,
          `"${r.imei || ""}"`,
          ...dayDistances,
          r.totalDistance,
        ];
      });
      const fleetDailyDistances = dailyFleetTotals.map((d) => d.distance);
      rows.push([
        "",
        "TOTAL",
        "Fleet Total",
        "",
        "",
        ...fleetDailyDistances,
        grandTotalDistance,
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `Daily_Distance_Matrix_${startDate}_to_${endDate}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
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
            <span className="font-bold text-orange-400">{data.dateFormatted || data.displayDate}</span>
            <span className="text-[10px] text-gray-400 font-medium">{data.fullDayName || data.dayName}</span>
          </div>
          <div className="flex items-center justify-between text-gray-200">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
              <span>Distance:</span>
            </span>
            <span className="font-extrabold text-white text-sm">{data.distance} km</span>
          </div>
          <div className="flex items-center justify-between text-gray-300">
            <span className="text-gray-400">Moving Time:</span>
            <span className="font-medium text-white">
              {Math.floor(data.movingMinutes / 60)}h {data.movingMinutes % 60}m
            </span>
          </div>
          <div className="flex items-center justify-between text-gray-300">
            <span className="text-gray-400">Active Vehicles:</span>
            <span className="font-medium text-white">{data.activeVehicles}</span>
          </div>
          {data.maxSpeed > 0 && (
            <div className="flex items-center justify-between text-gray-300">
              <span className="text-gray-400">Max Speed:</span>
              <span className="font-medium text-emerald-400">{data.maxSpeed} km/h</span>
            </div>
          )}
          {data.isPeak && (
            <div className="text-[10px] text-amber-300 font-semibold uppercase tracking-wider pt-1 flex items-center gap-1">
              <span>⭐</span> Peak Fleet Mileage Day
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-5 p-4 h-full">
      {/* Left Area: Main Report Dashboard */}
      <div className="xl:col-span-3 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-full">
        {/* Header Toolbar */}
        <div className="p-4 bg-orange-50/70 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-orange-500 text-white rounded-xl shadow-xs">
              <CalendarRange size={22} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                Daily Distance Report
              </h1>
              <p className="text-xs text-gray-500 font-medium">
                Day-by-day fleet distance analysis, moving duration & fuel tracking
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 border border-orange-200 flex items-center gap-1.5 ml-1">
              <TrendingUp size={13} />
              {grandTotalDistance} KM Total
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

        {/* Fleet KPI Metric Badges */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 p-4 bg-gray-50/70 border-b border-gray-200">
          {/* Card 1: Total Distance */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold shrink-0">
              <TrendingUp size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Total Distance
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {grandTotalDistance} <span className="text-xs font-normal text-gray-500">KM</span>
              </div>
            </div>
          </div>

          {/* Card 2: Active Fleet */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold shrink-0">
              <Car size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Active Fleet
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {activeVehiclesCount}{" "}
                <span className="text-xs font-normal text-gray-500">
                  / {totalVehiclesCount}
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: Daily Average */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold shrink-0">
              <Activity size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Fleet Daily Avg
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {avgFleetDailyDistance}{" "}
                <span className="text-xs font-normal text-gray-500">KM/Day</span>
              </div>
            </div>
          </div>

          {/* Card 4: Drive Duration */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold shrink-0">
              <Clock size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Drive Time
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {grandTotalMovingHours}{" "}
                <span className="text-xs font-normal text-gray-500">Hours</span>
              </div>
            </div>
          </div>

          {/* Card 5: Peak Day */}
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center font-bold shrink-0">
              <Zap size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                Peak Day
              </div>
              <div className="text-base font-extrabold text-gray-800 truncate">
                {fleetPeakDist > 0 ? (
                  <>
                    {fleetPeakDist} <span className="text-xs font-normal text-gray-500">({fleetPeakDay})</span>
                  </>
                ) : (
                  "-"
                )}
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
                ~{estimatedFuelLiters}{" "}
                <span className="text-xs font-normal text-gray-500">Liters</span>
              </div>
            </div>
          </div>
        </div>

        {/* Visual Chart View */}
        {showChart && dailyChartData.length > 0 && (
          <div className="p-4 border-b border-gray-200 bg-white">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BarChart3 size={16} className="text-orange-500" />
                <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Daily Fleet Distance Trend ({startDate} to {endDate})
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setChartType("bar")}
                  className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                    chartType === "bar"
                      ? "bg-orange-500 text-white font-semibold"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Bar
                </button>
                <button
                  type="button"
                  onClick={() => setChartType("area")}
                  className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                    chartType === "area"
                      ? "bg-orange-500 text-white font-semibold"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Area
                </button>
              </div>
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === "bar" ? (
                  <BarChart
                    data={dailyChartData}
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
                      dataKey="distance"
                      name="Distance (km)"
                      radius={[6, 6, 0, 0]}
                    >
                      {dailyChartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={
                            entry.isPeak
                              ? "#f59e0b"
                              : entry.distance > 0
                              ? "#f97316"
                              : "#e2e8f0"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                ) : (
                  <AreaChart
                    data={dailyChartData}
                    margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="dailyDistGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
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
                    <Area
                      type="monotone"
                      dataKey="distance"
                      stroke="#f97316"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#dailyDistGrad)"
                      dot={{ r: 3, fill: "#ea580c" }}
                      activeDot={{ r: 6, fill: "#f97316" }}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Tab & Search Filter Sub-Header */}
        <div className="p-3 bg-gray-50/90 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center bg-gray-200/80 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab("by-day")}
              className={`text-xs px-3 py-1.5 rounded-md font-semibold transition-all ${
                activeTab === "by-day"
                  ? "bg-white text-gray-800 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Timeline by Day
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("by-vehicle")}
              className={`text-xs px-3 py-1.5 rounded-md font-semibold transition-all ${
                activeTab === "by-vehicle"
                  ? "bg-white text-gray-800 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Summary by Vehicle
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("matrix")}
              className={`text-xs px-3 py-1.5 rounded-md font-semibold transition-all ${
                activeTab === "matrix"
                  ? "bg-white text-gray-800 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Matrix Grid
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder={
                  activeTab === "by-day"
                    ? "Filter by date or plate..."
                    : "Search plate, BSTID, IMEI..."
                }
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-lg text-gray-700 w-56 focus:outline-hidden focus:ring-1 focus:ring-orange-400"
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

        {/* Content Area */}
        <div className="flex-1 overflow-auto relative">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-64 gap-2 text-gray-400">
              <RotateCw size={24} className="animate-spin text-orange-500" />
              <span className="text-xs font-medium">Calculating daily distances...</span>
            </div>
          ) : activeTab === "by-day" ? (
            /* TAB 1: Day-by-Day Timeline */
            <div className="min-w-full">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-20 text-gray-600 font-semibold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="p-3 w-10 text-center"></th>
                    <th className="p-3">Date</th>
                    <th className="p-3 text-center">Active Vehicles</th>
                    <th className="p-3 text-right">Distance (KM)</th>
                    <th className="p-3 text-center">Moving Time</th>
                    <th className="p-3 text-center">Idle Time</th>
                    <th className="p-3 text-center">Peak Speed</th>
                    <th className="p-3 text-right">Fuel Est.</th>
                    <th className="p-3 text-center">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredDailyTotals.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-gray-400">
                        No distance records found for this date range.
                      </td>
                    </tr>
                  ) : (
                    filteredDailyTotals.map((d) => {
                      const isExpanded = expandedDateRows.has(d.date);
                      const hasTravel = d.distance > 0;
                      return (
                        <React.Fragment key={d.date}>
                          <tr
                            onClick={() => toggleDateRow(d.date)}
                            className={`hover:bg-orange-50/40 transition-colors cursor-pointer group ${
                              isExpanded ? "bg-orange-50/30" : ""
                            }`}
                          >
                            <td className="p-3 text-center text-gray-400">
                              {isExpanded ? (
                                <ChevronUp size={16} className="text-orange-600 mx-auto" />
                              ) : (
                                <ChevronDown size={16} className="group-hover:text-orange-500 mx-auto" />
                              )}
                            </td>
                            <td className="p-3 font-semibold text-gray-800">
                              <div className="flex items-center gap-2">
                                <CalendarDays size={14} className="text-orange-500" />
                                <span>{d.date}</span>
                              </div>
                            </td>
                            <td className="p-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full font-bold text-xs ${
                                  d.activeVehicles > 0
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-gray-100 text-gray-400"
                                }`}
                              >
                                {d.activeVehicles} / {totalVehiclesCount}
                              </span>
                            </td>
                            <td className="p-3 text-right font-extrabold text-sm">
                              {hasTravel ? (
                                <span className="text-orange-600">{d.distance} km</span>
                              ) : (
                                <span className="text-gray-300">0.0 km</span>
                              )}
                            </td>
                            <td className="p-3 text-center text-gray-600">
                              {d.movingMinutes > 0 ? (
                                <span>
                                  {Math.floor(d.movingMinutes / 60)}h {d.movingMinutes % 60}m
                                </span>
                              ) : (
                                <span className="text-gray-300">0m</span>
                              )}
                            </td>
                            <td className="p-3 text-center text-gray-500">
                              {d.idleMinutes > 0 ? (
                                <span>
                                  {Math.floor(d.idleMinutes / 60)}h {d.idleMinutes % 60}m
                                </span>
                              ) : (
                                <span className="text-gray-300">0m</span>
                              )}
                            </td>
                            <td className="p-3 text-center font-medium">
                              {d.maxSpeed > 0 ? (
                                <span className="text-gray-700">{d.maxSpeed} km/h</span>
                              ) : (
                                <span className="text-gray-300">-</span>
                              )}
                            </td>
                            <td className="p-3 text-right text-gray-600 font-medium">
                              ~{Math.round(d.distance * 0.09 * 10) / 10} L
                            </td>
                            <td className="p-3 text-center">
                              <button
                                type="button"
                                className="text-xs text-orange-600 hover:text-orange-700 font-semibold inline-flex items-center gap-1"
                              >
                                {isExpanded ? "Hide" : "Expand"}
                              </button>
                            </td>
                          </tr>

                          {/* Expanded Nested Vehicle Table */}
                          {isExpanded && (
                            <tr className="bg-gray-50/80">
                              <td colSpan={9} className="p-3 pl-12 pr-6">
                                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs">
                                  <div className="px-3 py-2 bg-gray-100/70 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wider flex items-center justify-between">
                                    <span>Vehicle Activity Breakdown for {d.date}</span>
                                    <span>{d.vehicleRows?.length || 0} Vehicles Reported</span>
                                  </div>
                                  <table className="w-full text-xs">
                                    <thead className="bg-gray-50/60 border-b border-gray-100 text-gray-500 font-medium">
                                      <tr>
                                        <th className="p-2 text-left">BSTID</th>
                                        <th className="p-2 text-left">Vehicle / Plate</th>
                                        <th className="p-2 text-left">Category</th>
                                        <th className="p-2 text-right">Distance</th>
                                        <th className="p-2 text-center">Drive Duration</th>
                                        <th className="p-2 text-center">Peak Speed</th>
                                        <th className="p-2 text-center">Trips</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                      {d.vehicleRows?.map((vr, vIdx) => (
                                        <tr key={vr.imei || vIdx} className="hover:bg-orange-50/20">
                                          <td className="p-2 font-mono text-gray-600 font-medium">
                                            {vr.bstId}
                                          </td>
                                          <td className="p-2 font-bold text-gray-800">
                                            {vr.vrn}
                                          </td>
                                          <td className="p-2 text-gray-500">
                                            {vr.category}
                                          </td>
                                          <td className="p-2 text-right font-bold text-orange-600">
                                            {vr.distance > 0 ? `${vr.distance} km` : <span className="text-gray-300 font-normal">0 km</span>}
                                          </td>
                                          <td className="p-2 text-center text-gray-600">
                                            {vr.movingMinutes > 0
                                              ? `${Math.floor(vr.movingMinutes / 60)}h ${vr.movingMinutes % 60}m`
                                              : "-"}
                                          </td>
                                          <td className="p-2 text-center text-gray-600">
                                            {vr.maxSpeed > 0 ? `${vr.maxSpeed} km/h` : "-"}
                                          </td>
                                          <td className="p-2 text-center text-gray-600 font-medium">
                                            {vr.trips > 0 ? (
                                              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[10px]">
                                                {vr.trips} trip{vr.trips > 1 ? "s" : ""}
                                              </span>
                                            ) : (
                                              "-"
                                            )}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
                <tfoot className="bg-gray-100 border-t-2 border-gray-200 text-gray-800 font-bold sticky bottom-0 z-20">
                  <tr>
                    <td className="p-3 text-center">-</td>
                    <td className="p-3 font-extrabold uppercase">Total Fleet Summary</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        {activeVehiclesCount} Active
                      </span>
                    </td>
                    <td className="p-3 text-right text-base text-orange-700 font-extrabold">
                      {grandTotalDistance} km
                    </td>
                    <td className="p-3 text-center">
                      {grandTotalMovingHours} hrs
                    </td>
                    <td className="p-3 text-center">
                      {grandTotalIdleHours} hrs
                    </td>
                    <td className="p-3 text-center">
                      {summary.grandMaxSpeed ? `${summary.grandMaxSpeed} km/h` : "-"}
                    </td>
                    <td className="p-3 text-right font-extrabold">
                      ~{estimatedFuelLiters} L
                    </td>
                    <td className="p-3 text-center">-</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : activeTab === "by-vehicle" ? (
            /* TAB 2: Summary by Vehicle */
            <div className="min-w-full">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-20 text-gray-600 font-semibold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="p-3 w-10 text-center">SI.</th>
                    <th className="p-3">BSTID</th>
                    <th className="p-3">Vehicle / Plate</th>
                    <th className="p-3">Category</th>
                    <th className="p-3 text-right">Total Distance</th>
                    <th className="p-3 text-center">Active Days</th>
                    <th className="p-3 text-right">Daily Avg</th>
                    <th className="p-3 text-center">Drive Duration</th>
                    <th className="p-3 text-center">Peak Speed</th>
                    <th className="p-3 text-center">Avg Speed</th>
                    <th className="p-3 text-right">Est. Fuel</th>
                    <th className="p-3 text-center">Peak Day</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredReportRows.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="p-8 text-center text-gray-400">
                        No vehicle distance records found.
                      </td>
                    </tr>
                  ) : (
                    filteredReportRows.map((r) => (
                      <tr
                        key={r.imei}
                        className="hover:bg-orange-50/30 transition-colors group"
                      >
                        <td className="p-3 text-center text-gray-400 font-medium">
                          {r.si}
                        </td>
                        <td className="p-3 font-mono font-medium text-gray-600">
                          {r.bstId}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-gray-800">{r.vrn}</div>
                          <div className="text-[10px] text-gray-400 font-mono">
                            {r.imei}
                          </div>
                        </td>
                        <td className="p-3 text-gray-500">{r.category}</td>
                        <td className="p-3 text-right font-extrabold text-sm text-orange-600">
                          {r.totalDistance > 0 ? (
                            <span>{r.totalDistance} km</span>
                          ) : (
                            <span className="text-gray-300 font-normal">0 km</span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                              r.activeDays > 0
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-gray-100 text-gray-400"
                            }`}
                          >
                            {r.activeDays} of {dates.length} days
                          </span>
                        </td>
                        <td className="p-3 text-right font-semibold text-gray-700">
                          {r.avgDailyDistance} km
                        </td>
                        <td className="p-3 text-center text-gray-600">
                          {r.totalMovingHours > 0 ? `${r.totalMovingHours} hrs` : "-"}
                        </td>
                        <td className="p-3 text-center text-gray-700 font-medium">
                          {r.maxSpeed > 0 ? `${r.maxSpeed} km/h` : "-"}
                        </td>
                        <td className="p-3 text-center text-gray-600">
                          {r.avgSpeed > 0 ? `${r.avgSpeed} km/h` : "-"}
                        </td>
                        <td className="p-3 text-right font-medium text-gray-700">
                          ~{r.estimatedFuel} L
                        </td>
                        <td className="p-3 text-center">
                          {r.peakDistance > 0 ? (
                            <span className="text-xs font-semibold text-gray-700">
                              {r.peakDay}{" "}
                              <span className="text-[10px] text-orange-600">
                                ({r.peakDistance} km)
                              </span>
                            </span>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-gray-100 border-t-2 border-gray-200 text-gray-800 font-bold sticky bottom-0 z-20">
                  <tr>
                    <td className="p-3 text-center">-</td>
                    <td className="p-3">TOTAL</td>
                    <td className="p-3 font-extrabold uppercase">Fleet Total</td>
                    <td className="p-3">-</td>
                    <td className="p-3 text-right text-base text-orange-700 font-extrabold">
                      {grandTotalDistance} km
                    </td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        {activeVehiclesCount} Active
                      </span>
                    </td>
                    <td className="p-3 text-right text-orange-700 font-bold">
                      {avgFleetDailyDistance} km
                    </td>
                    <td className="p-3 text-center">
                      {grandTotalMovingHours} hrs
                    </td>
                    <td className="p-3 text-center">
                      {summary.grandMaxSpeed ? `${summary.grandMaxSpeed} km/h` : "-"}
                    </td>
                    <td className="p-3 text-center">-</td>
                    <td className="p-3 text-right font-extrabold">
                      ~{estimatedFuelLiters} L
                    </td>
                    <td className="p-3 text-center">{fleetPeakDay}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            /* TAB 3: Matrix Grid View */
            <div className="min-w-full overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-20 text-gray-600 font-semibold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="p-3 w-10 text-center sticky left-0 bg-gray-50 z-30 shadow-[1px_0_0_#e5e7eb]">
                      SI.
                    </th>
                    <th className="p-3 sticky left-10 bg-gray-50 z-30 shadow-[1px_0_0_#e5e7eb]">
                      BSTID
                    </th>
                    <th className="p-3 sticky left-28 bg-gray-50 z-30 shadow-[2px_0_4px_rgba(0,0,0,0.06)] min-w-40">
                      Vehicle
                    </th>
                    {dateHeaders.map((dh, colIdx) => (
                      <th
                        key={colIdx}
                        className="p-2.5 text-center min-w-20 font-semibold"
                      >
                        {dh}
                      </th>
                    ))}
                    <th className="p-3 text-center font-bold text-orange-700 sticky right-0 bg-orange-50 z-30 shadow-[-2px_0_4px_rgba(0,0,0,0.06)] min-w-28">
                      Total (KM)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredReportRows.map((r, rIdx) => (
                    <tr
                      key={r.imei || rIdx}
                      className="hover:bg-orange-50/30 transition-colors group"
                    >
                      <td className="p-3 text-center text-gray-400 font-medium sticky left-0 bg-white group-hover:bg-orange-50/40 z-10 shadow-[1px_0_0_#e5e7eb]">
                        {r.si}
                      </td>
                      <td className="p-3 font-mono font-medium text-gray-600 sticky left-10 bg-white group-hover:bg-orange-50/40 z-10 shadow-[1px_0_0_#e5e7eb]">
                        {r.bstId}
                      </td>
                      <td className="p-3 font-bold text-gray-800 sticky left-28 bg-white group-hover:bg-orange-50/40 z-10 shadow-[2px_0_4px_rgba(0,0,0,0.06)]">
                        <div>{r.vrn}</div>
                        <div className="text-[10px] text-gray-400 font-normal">
                          {r.category}
                        </div>
                      </td>
                      {r.dailyBreakdown.map((b, bIdx) => (
                        <td key={bIdx} className="p-2.5 text-center text-xs">
                          {b.distance > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded-full font-bold bg-orange-100 text-orange-700 text-xs shadow-2xs">
                              {b.distance} km
                            </span>
                          ) : (
                            <span className="text-gray-300">0</span>
                          )}
                        </td>
                      ))}
                      <td className="p-3 text-center font-extrabold text-orange-700 bg-white group-hover:bg-orange-50/90 sticky right-0 z-10 shadow-[-2px_0_4px_rgba(0,0,0,0.06)]">
                        <span className="px-2.5 py-1 rounded-full bg-orange-500 text-white text-xs font-bold shadow-2xs">
                          {r.totalDistance} km
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-100 border-t-2 border-gray-200 text-gray-800 font-bold sticky bottom-0 z-20">
                  <tr>
                    <td className="p-3 text-center sticky left-0 bg-gray-100 z-30 shadow-[1px_0_0_#e5e7eb]">
                      -
                    </td>
                    <td className="p-3 sticky left-10 bg-gray-100 z-30 shadow-[1px_0_0_#e5e7eb]">
                      TOTAL
                    </td>
                    <td className="p-3 font-extrabold uppercase sticky left-28 bg-gray-100 z-30 shadow-[2px_0_4px_rgba(0,0,0,0.06)]">
                      Fleet Total
                    </td>
                    {dailyFleetTotals.map((tot, tIdx) => (
                      <td
                        key={tIdx}
                        className="p-2.5 text-center text-xs font-bold"
                      >
                        {tot.distance > 0 ? (
                          <span className="text-orange-600">{tot.distance} km</span>
                        ) : (
                          <span className="text-gray-400">0</span>
                        )}
                      </td>
                    ))}
                    <td className="p-3 text-center font-extrabold text-orange-800 bg-orange-100 sticky right-0 z-30 shadow-[-2px_0_4px_rgba(0,0,0,0.06)]">
                      {grandTotalDistance} km
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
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
    </div>
  );
};

export default DailyDistanceReport;
