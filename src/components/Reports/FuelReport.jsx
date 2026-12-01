/* eslint-disable no-unused-vars */
import React, { useState, useMemo, useEffect } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  Calendar,
  RotateCw,
  TrendingUp,
  Fuel,
  Gauge,
  Droplets,
  AlertTriangle,
  Car,
  Search,
  BarChart3,
  Coins,
  ShieldCheck,
  CheckCircle2,
  Filter,
  Eye,
  EyeOff,
  Zap,
  Sliders,
  Settings,
  Edit3,
  X,
  Play,
  ExternalLink,
  Check
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
  AreaChart,
  Area
} from "recharts";
import VehiclesStatusOption from "../AnalyticsSummary/VehiclesStatusOption";
import useDataQuery from "../../hooks/useDataQuery";

// Helper to get today's date formatted as YYYY-MM-DD in Bangladesh Standard Time (UTC+6)
function getTodayDateString() {
  const now = new Date();
  const bstNow = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  return bstNow.toISOString().slice(0, 10);
}

// Quick fuel price presets in Bangladesh (BDT per Liter)
const FUEL_PRICE_PRESETS = [
  { name: "Diesel", price: 105, color: "border-amber-300 text-amber-700 bg-amber-50" },
  { name: "Petrol", price: 120, color: "border-sky-300 text-sky-700 bg-sky-50" },
  { name: "Octane", price: 125, color: "border-emerald-300 text-emerald-700 bg-emerald-50" },
  { name: "CNG", price: 43, color: "border-purple-300 text-purple-700 bg-purple-50" }
];

const FuelReport = () => {
  const navigate = useNavigate();
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector((state) => state.vehicles?.selectedLastImei);

  // Selected date state (defaults to today)
  const [selectedDate, setSelectedDate] = useState(getTodayDateString);
  const [searchFilter, setSearchFilter] = useState("");
  const [sensorFilter, setSensorFilter] = useState("all"); // 'all' | 'sensor' | 'telematics'
  const [showChart, setShowChart] = useState(true);
  const [activeChartMetric, setActiveChartMetric] = useState("fuel"); // 'fuel' | 'cost' | 'distance'

  // Dynamic Fuel Price State
  const [fuelPrice, setFuelPrice] = useState(() => {
    const saved = localStorage.getItem("katsana_fuel_price");
    return saved && !isNaN(Number(saved)) && Number(saved) > 0 ? Number(saved) : 130;
  });
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [tempPrice, setTempPrice] = useState(fuelPrice);
  const [saveAsDefault, setSaveAsDefault] = useState(true);
  const [isSavingPrice, setIsSavingPrice] = useState(false);

  // Modal details state for single vehicle fuel specs
  const [selectedVehicleModal, setSelectedVehicleModal] = useState(null);

  // Day navigation helper (-1 for yesterday, +1 for tomorrow)
  const changeDate = (delta) => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d + delta);
    const nextY = dateObj.getFullYear();
    const nextM = String(dateObj.getMonth() + 1).padStart(2, "0");
    const nextD = String(dateObj.getDate()).padStart(2, "0");
    setSelectedDate(`${nextY}-${nextM}-${nextD}`);
  };

  const isToday = selectedDate === getTodayDateString();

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

  // URL with dynamic fuel price query param
  const url = `/api/vts/reports/fuel?date=${selectedDate}&fuelPrice=${fuelPrice}${imeiQuery}`;

  const {
    data: responseData,
    isLoading,
    refetch,
    isFetching
  } = useDataQuery(
    ["fuel-report", selectedDate, fuelPrice, queryKeyParam],
    url,
    true,
    { refetchInterval: 30000 }
  );

  // Sync server fuel price if loaded and no local override set
  useEffect(() => {
    if (responseData?.fuelPricePerLiter && !localStorage.getItem("katsana_fuel_price")) {
      setFuelPrice(responseData.fuelPricePerLiter);
      setTempPrice(responseData.fuelPricePerLiter);
    }
  }, [responseData]);

  // Handle saving fuel price
  const handleApplyFuelPrice = async () => {
    const val = Number(tempPrice);
    if (!val || isNaN(val) || val <= 0) return;

    setFuelPrice(val);
    localStorage.setItem("katsana_fuel_price", String(val));

    if (saveAsDefault) {
      try {
        setIsSavingPrice(true);
        await fetch("/api/vts/fuel/price", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ price: val })
        });
      } catch (e) {
        console.warn("Could not persist fuel price to server", e);
      } finally {
        setIsSavingPrice(false);
      }
    }

    setIsPriceModalOpen(false);
    refetch();
  };

  const reportRows = useMemo(() => {
    if (responseData?.report && Array.isArray(responseData.report)) {
      return responseData.report;
    }
    return [];
  }, [responseData]);

  // Filtered rows by search and sensor type
  const filteredReportRows = useMemo(() => {
    return reportRows.filter((r) => {
      // Sensor filter
      if (sensorFilter === "sensor" && !r.sensorInstalled) return false;
      if (sensorFilter === "telematics" && r.sensorInstalled) return false;

      // Text search
      if (!searchFilter.trim()) return true;
      const q = searchFilter.toLowerCase().trim();
      return (
        (r.vrn && r.vrn.toLowerCase().includes(q)) ||
        (r.bstId && r.bstId.toLowerCase().includes(q)) ||
        (r.imei && String(r.imei).includes(q)) ||
        (r.category && r.category.toLowerCase().includes(q))
      );
    });
  }, [reportRows, searchFilter, sensorFilter]);

  // Fleet summary values
  const grandTotalDistance = responseData?.grandTotalDistance || 0;
  const grandTotalDistanceFormatted = responseData?.grandTotalDistanceFormatted || `${grandTotalDistance} km`;
  const grandTotalFuelConsumed = responseData?.grandTotalFuelConsumed || 0;
  const grandTotalFuelConsumedFormatted = responseData?.grandTotalFuelConsumedFormatted || `${grandTotalFuelConsumed} L`;
  const grandTotalCost = responseData?.grandTotalCost || 0;
  const grandTotalCostFormatted = responseData?.grandTotalCostFormatted || `৳ ${grandTotalCost.toLocaleString()}`;
  const fleetAvgMileage = responseData?.fleetAvgMileageKpl || 0;
  const fleetAvgMileageFormatted = responseData?.fleetAvgMileageFormatted || `${fleetAvgMileage} km/L`;
  const grandTotalRefuelLiters = responseData?.grandTotalRefuelLiters || 0;
  const grandTotalRefuelCount = responseData?.grandTotalRefuelCount || 0;
  const grandTotalDrainLiters = responseData?.grandTotalDrainLiters || 0;
  const grandTotalDrainCount = responseData?.grandTotalDrainCount || 0;
  const activeVehiclesCount = responseData?.activeVehiclesCount || 0;
  const totalVehiclesCount = responseData?.totalVehiclesCount || reportRows.length;
  const peakFuelHour = responseData?.peakFuelHour || "-";
  const peakFuelAmount = responseData?.peakFuelAmount || 0;

  // Chart data
  const chartData = useMemo(() => {
    if (responseData?.hourlyChartData && Array.isArray(responseData.hourlyChartData)) {
      return responseData.hourlyChartData;
    }
    return [];
  }, [responseData]);

  // Date formatted display
  const formattedDate = useMemo(() => {
    if (responseData?.dateFormatted && responseData?.dayName) {
      return `${responseData.dateFormatted}, ${responseData.dayName}`;
    }
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-GB", {
      weekday: "long",
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }, [responseData, selectedDate]);

  // Export CSV
  const handleExportCSV = () => {
    if (!filteredReportRows || filteredReportRows.length === 0) return;

    const headers = [
      "SI",
      "BSTID",
      "VRN",
      "Category",
      "Sensor Type",
      "Start Fuel (L)",
      "End Fuel (L)",
      "Distance (km)",
      "Fuel Consumed (L)",
      "Mileage (km/L)",
      "Refuel (L)",
      "Refuel Count",
      "Drain (L)",
      "Drain Count",
      `Estimated Cost @ ৳${fuelPrice}/L (BDT)`
    ];

    const rows = filteredReportRows.map((r, i) => [
      i + 1,
      `"${r.bstId || ""}"`,
      `"${r.vrn || ""}"`,
      `"${r.category || ""}"`,
      `"${r.sensorType || ""}"`,
      r.startFuelLiters ?? 0,
      r.endFuelLiters ?? 0,
      r.distanceKm ?? 0,
      r.fuelConsumedLiters ?? 0,
      r.mileageKpl ?? 0,
      r.refuelLiters ?? 0,
      r.refuelCount ?? 0,
      r.drainLiters ?? 0,
      r.drainCount ?? 0,
      r.estimatedCostBdt ?? 0
    ]);

    // Footer summary row
    rows.push([
      "TOTAL",
      "-",
      `"Total Vehicles: ${filteredReportRows.length}"`,
      "-",
      "-",
      "-",
      "-",
      grandTotalDistance,
      grandTotalFuelConsumed,
      fleetAvgMileage,
      grandTotalRefuelLiters,
      grandTotalRefuelCount,
      grandTotalDrainLiters,
      grandTotalDrainCount,
      grandTotalCost
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Fuel_Report_${selectedDate}_Tariff_${fuelPrice}BDT.csv`);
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
        <div className="bg-gray-900 text-white p-3 rounded-xl shadow-2xl text-xs space-y-1.5 border border-gray-700 min-w-48">
          <div className="font-bold text-amber-400 border-b border-gray-800 pb-1 flex items-center justify-between">
            <span>{data.hourRange}</span>
            {data.isPeak && (
              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-semibold uppercase">
                Peak Burn
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-4 text-gray-200">
            <span className="flex items-center gap-1.5 text-amber-400">
              <Fuel size={13} /> Fuel Burn:
            </span>
            <span className="font-bold text-white text-sm">{data.fuel} L</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-gray-200">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <Coins size={13} /> Fuel Cost:
            </span>
            <span className="font-semibold text-emerald-300">৳ {data.cost}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-gray-200">
            <span className="flex items-center gap-1.5 text-blue-400">
              <Gauge size={13} /> Distance:
            </span>
            <span className="font-semibold text-blue-200">{data.distance} km</span>
          </div>
          {data.refuels > 0 && (
            <div className="flex items-center justify-between gap-4 text-teal-300 font-semibold pt-1 border-t border-gray-800">
              <span className="flex items-center gap-1">
                <Droplets size={12} /> Refuel:
              </span>
              <span>+{data.refuels} L</span>
            </div>
          )}
          {data.drains > 0 && (
            <div className="flex items-center justify-between gap-4 text-rose-400 font-semibold pt-1 border-t border-gray-800">
              <span className="flex items-center gap-1">
                <AlertTriangle size={12} /> Drain Alert:
              </span>
              <span>-{data.drains} L</span>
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
            <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-500 text-white rounded-xl shadow-sm">
              <Fuel size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-gray-800">
                  Fuel Consumption Report
                </h1>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200 flex items-center gap-1">
                  <TrendingUp size={12} />
                  {grandTotalFuelConsumedFormatted} · {grandTotalCostFormatted}
                </span>
              </div>
              <p className="text-xs text-gray-500 font-medium">
                Fuel telemetry, consumption, mileage, refuel events & theft monitoring
              </p>
            </div>
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Configure Fuel Price Button */}
            <button
              type="button"
              onClick={() => {
                setTempPrice(fuelPrice);
                setIsPriceModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-300 shadow-2xs hover:border-emerald-400 transition-all cursor-pointer group"
              title="Configure Fleet Fuel Price Tariff"
            >
              <Coins size={14} className="text-emerald-600 group-hover:scale-110 transition-transform" />
              <span>Tariff: <strong className="text-emerald-700">৳{fuelPrice}</strong> / L</span>
              <Sliders size={13} className="text-emerald-500 ml-0.5" />
            </button>

            {/* Date Navigator */}
            <div className="flex items-center bg-white border border-gray-300 rounded-xl shadow-2xs p-1">
              <button
                type="button"
                onClick={() => changeDate(-1)}
                className="p-1.5 hover:bg-orange-50 hover:text-orange-600 rounded-lg text-gray-600 transition-colors cursor-pointer"
                title="Previous Day"
              >
                <ChevronLeft size={16} />
              </button>

              <div className="flex items-center gap-1.5 px-2 text-xs font-semibold text-gray-700">
                <Calendar size={14} className="text-orange-500" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  className="bg-transparent border-none text-xs font-semibold text-gray-700 focus:outline-hidden cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => changeDate(1)}
                className="p-1.5 hover:bg-orange-50 hover:text-orange-600 rounded-lg text-gray-600 transition-colors cursor-pointer"
                title="Next Day"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Quick Date Jump Pills */}
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedDate(getTodayDateString())}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer border ${
                  isToday
                    ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                    : "bg-white text-gray-600 hover:bg-orange-50 hover:text-orange-700 border-gray-300"
                }`}
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const yDate = new Date(now.getTime() + 6 * 3600 * 1000 - 86400000);
                  setSelectedDate(yDate.toISOString().slice(0, 10));
                }}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer border ${
                  selectedDate === new Date(Date.now() + 6 * 3600 * 1000 - 86400000).toISOString().slice(0, 10)
                    ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                    : "bg-white text-gray-600 hover:bg-orange-50 hover:text-orange-700 border-gray-300"
                }`}
              >
                Yesterday
              </button>

              {/* 19 Nov Telemetry Shortcut */}
              <button
                type="button"
                onClick={() => setSelectedDate("2026-11-19")}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer border flex items-center gap-1 ${
                  selectedDate === "2026-11-19"
                    ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                    : "bg-white text-amber-700 hover:bg-amber-50 border-amber-300"
                }`}
                title="View active vehicle telemetry recorded on 19 Nov"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>19 Nov</span>
              </button>
            </div>

            {/* Chart View Toggle */}
            <button
              type="button"
              onClick={() => setShowChart(!showChart)}
              className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                showChart
                  ? "bg-amber-50 text-amber-700 border-amber-300"
                  : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
              }`}
              title={showChart ? "Hide Fuel Chart" : "Show Fuel Chart"}
            >
              {showChart ? <EyeOff size={15} /> : <Eye size={15} />}
              <span className="hidden sm:inline">Chart</span>
            </button>

            {/* Refresh */}
            <button
              type="button"
              onClick={() => refetch()}
              className="p-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl transition-colors shadow-2xs cursor-pointer"
              title="Refresh Telemetry"
            >
              <RotateCw
                size={16}
                className={isLoading || isFetching ? "animate-spin text-orange-500" : ""}
              />
            </button>

            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredReportRows.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
              title="Export Fuel Data to CSV"
            >
              <Download size={14} />
              <span className="hidden md:inline">Export CSV</span>
            </button>

            {/* Print */}
            <button
              type="button"
              onClick={handlePrint}
              className="p-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl transition-colors shadow-2xs cursor-pointer"
              title="Print Fuel Report"
            >
              <Printer size={16} />
            </button>
          </div>
        </div>

        {/* Date & Tariff Banner */}
        <div className="bg-amber-50/50 border-b border-amber-100 px-4 py-2 flex items-center justify-between text-xs text-gray-600">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-gray-800">{formattedDate}</span>
            <span className="text-gray-400">•</span>
            <button
              type="button"
              onClick={() => {
                setTempPrice(fuelPrice);
                setIsPriceModalOpen(true);
              }}
              className="hover:underline flex items-center gap-1 text-emerald-800 font-semibold cursor-pointer"
            >
              <span>Tariff: <strong className="text-emerald-700">৳{fuelPrice} / L</strong></span>
              <Edit3 size={11} className="text-emerald-600" />
            </button>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span>
              Active: <strong className="text-gray-800">{activeVehiclesCount}</strong> of{" "}
              {totalVehiclesCount} Vehicles
            </span>
          </div>
        </div>

        {/* 5 KPI Summary Cards */}
        <div className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 bg-gray-50/50 border-b border-gray-200">
          {/* Card 1: Fuel Consumed */}
          <div className="bg-white border border-amber-200/80 rounded-xl p-3 shadow-2xs hover:shadow-xs transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                Total Fuel Burn
              </span>
              <div className="p-1.5 bg-amber-100 text-amber-700 rounded-lg">
                <Fuel size={16} />
              </div>
            </div>
            <div className="mt-1">
              <span className="text-xl font-extrabold text-amber-600">
                {grandTotalFuelConsumedFormatted}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-gray-500 flex items-center gap-1">
              <span>{activeVehiclesCount} vehicle{activeVehiclesCount === 1 ? '' : 's'} running</span>
            </div>
          </div>

          {/* Card 2: Estimated Cost */}
          <div className="bg-white border border-emerald-200/80 rounded-xl p-3 shadow-2xs hover:shadow-xs transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                Estimated Cost
              </span>
              <div className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg">
                <Coins size={16} />
              </div>
            </div>
            <div className="mt-1">
              <span className="text-xl font-extrabold text-emerald-600">
                {grandTotalCostFormatted}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-emerald-700 font-medium flex items-center justify-between">
              <span>@ ৳{fuelPrice} / Liter</span>
              <button
                type="button"
                onClick={() => {
                  setTempPrice(fuelPrice);
                  setIsPriceModalOpen(true);
                }}
                className="text-[10px] text-emerald-600 hover:underline font-bold"
              >
                Edit
              </button>
            </div>
          </div>

          {/* Card 3: Fleet Mileage */}
          <div className="bg-white border border-blue-200/80 rounded-xl p-3 shadow-2xs hover:shadow-xs transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                Fleet Mileage
              </span>
              <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                <Gauge size={16} />
              </div>
            </div>
            <div className="mt-1">
              <span className="text-xl font-extrabold text-blue-600">
                {fleetAvgMileageFormatted}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-gray-500 truncate">
              Traveled: <strong className="text-gray-700">{grandTotalDistanceFormatted}</strong>
            </div>
          </div>

          {/* Card 4: Refuel Events */}
          <div className="bg-white border border-teal-200/80 rounded-xl p-3 shadow-2xs hover:shadow-xs transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                Refuel Events
              </span>
              <div className="p-1.5 bg-teal-100 text-teal-700 rounded-lg">
                <Droplets size={16} />
              </div>
            </div>
            <div className="mt-1">
              <span className="text-xl font-extrabold text-teal-600">
                {grandTotalRefuelLiters} L
              </span>
            </div>
            <div className="mt-1 text-[11px] text-teal-700 font-medium">
              {grandTotalRefuelCount} Refuel event{grandTotalRefuelCount === 1 ? '' : 's'}
            </div>
          </div>

          {/* Card 5: Fuel Drain Alerts */}
          <div className="bg-white border border-rose-200/80 rounded-xl p-3 shadow-2xs hover:shadow-xs transition-shadow col-span-2 md:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                Drain / Theft Alert
              </span>
              <div className="p-1.5 bg-rose-100 text-rose-700 rounded-lg">
                <AlertTriangle size={16} />
              </div>
            </div>
            <div className="mt-1">
              <span className={`text-xl font-extrabold ${grandTotalDrainLiters > 0 ? "text-rose-600" : "text-gray-600"}`}>
                {grandTotalDrainLiters} L
              </span>
            </div>
            <div className="mt-1 text-[11px] flex items-center gap-1">
              {grandTotalDrainCount > 0 ? (
                <span className="text-rose-600 font-bold">⚠️ {grandTotalDrainCount} suspicious drops!</span>
              ) : (
                <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                  <CheckCircle2 size={12} /> No fuel loss
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 24-Hour Visual Chart Section */}
        {showChart && chartData.length > 0 && (
          <div className="p-4 bg-white border-b border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <BarChart3 size={17} className="text-amber-500" />
                <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  24-Hour Fleet Fuel Timeline
                </h3>
                {peakFuelAmount > 0 && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    🔥 Peak Burn: {peakFuelHour} ({peakFuelAmount} L · ৳ {Math.round(peakFuelAmount * fuelPrice)})
                  </span>
                )}
              </div>

              {/* Chart Metric Selectors */}
              <div className="flex items-center bg-gray-100 p-0.5 rounded-lg text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveChartMetric("fuel")}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    activeChartMetric === "fuel"
                      ? "bg-white text-amber-700 shadow-2xs font-bold"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Fuel (L)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveChartMetric("cost")}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    activeChartMetric === "cost"
                      ? "bg-white text-emerald-700 shadow-2xs font-bold"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Cost (৳)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveChartMetric("distance")}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    activeChartMetric === "distance"
                      ? "bg-white text-blue-700 shadow-2xs font-bold"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Distance (km)
                </button>
              </div>
            </div>

            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#6B7280" }} interval={1} />
                  <YAxis tick={{ fontSize: 10, fill: "#6B7280" }} />
                  <Tooltip content={<CustomChartTooltip />} />
                  <Bar
                    dataKey={activeChartMetric}
                    radius={[4, 4, 0, 0]}
                    animationDuration={600}
                  >
                    {chartData.map((entry, index) => {
                      if (activeChartMetric === "cost") {
                        return (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.cost > 0 ? "#10B981" : "#D1FAE5"}
                          />
                        );
                      }
                      if (activeChartMetric === "distance") {
                        return (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.distance > 0 ? "#3B82F6" : "#DBEAFE"}
                          />
                        );
                      }
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.isPeak ? "#F59E0B" : entry.fuel > 0 ? "#FBBF24" : "#FEF3C7"}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Filter and Search Bar */}
        <div className="p-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Search VRN, BSTID..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs focus:outline-hidden focus:border-orange-500 w-52 shadow-2xs"
              />
              {searchFilter && (
                <button
                  type="button"
                  onClick={() => setSearchFilter("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Sensor Status Filter Pills */}
            <div className="flex items-center bg-gray-200/70 p-0.5 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSensorFilter("all")}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  sensorFilter === "all"
                    ? "bg-white text-gray-800 shadow-2xs font-bold"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                All Vehicles
              </button>
              <button
                type="button"
                onClick={() => setSensorFilter("sensor")}
                className={`px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer ${
                  sensorFilter === "sensor"
                    ? "bg-emerald-600 text-white shadow-2xs font-bold"
                    : "text-emerald-700 hover:bg-emerald-100/50"
                }`}
              >
                <ShieldCheck size={12} /> Hardware Sensor
              </button>
              <button
                type="button"
                onClick={() => setSensorFilter("telematics")}
                className={`px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer ${
                  sensorFilter === "telematics"
                    ? "bg-blue-600 text-white shadow-2xs font-bold"
                    : "text-blue-700 hover:bg-blue-100/50"
                }`}
              >
                <Zap size={12} /> Telematics (OBD)
              </button>
            </div>
          </div>

          <div className="text-xs text-gray-500 font-medium">
            Showing <strong className="text-gray-700">{filteredReportRows.length}</strong> of{" "}
            {reportRows.length} vehicles · Tariff: <strong className="text-emerald-700">৳{fuelPrice}</strong>/L
          </div>
        </div>

        {/* Detailed Vehicle Fuel Table */}
        <div className="flex-1 overflow-auto bg-white min-h-[350px]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-500 gap-3">
              <RotateCw className="w-8 h-8 animate-spin text-orange-500" />
              <p className="text-sm font-semibold">Loading Fuel Telemetry...</p>
            </div>
          ) : filteredReportRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400 gap-2">
              <Fuel className="w-10 h-10 text-gray-300 stroke-[1.5]" />
              <p className="text-sm font-medium">No fuel telemetry records found for this date.</p>
              <div className="flex items-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setSelectedDate("2026-11-19")}
                  className="px-3 py-1.5 text-xs bg-orange-500 text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors shadow-2xs cursor-pointer"
                >
                  View 19 Nov Active Data
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchFilter("");
                    setSensorFilter("all");
                  }}
                  className="text-xs text-orange-600 hover:underline font-semibold cursor-pointer"
                >
                  Clear all filters
                </button>
              </div>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-gray-100/90 text-gray-700 font-bold sticky top-0 z-20 border-b border-gray-200 shadow-2xs">
                <tr>
                  <th className="p-3 text-center w-12">#</th>
                  <th className="p-3">BST ID</th>
                  <th className="p-3 min-w-40">Vehicle / Reg. No.</th>
                  <th className="p-3 text-center min-w-32">Sensor Type</th>
                  <th className="p-3 text-right">Start Fuel</th>
                  <th className="p-3 text-right">End Fuel</th>
                  <th className="p-3 text-right">Distance</th>
                  <th className="p-3 text-right font-extrabold text-amber-700 bg-amber-50/50">Consumed (L)</th>
                  <th className="p-3 text-right font-semibold text-blue-700">Mileage</th>
                  <th className="p-3 text-right text-teal-700">Refuel (L)</th>
                  <th className="p-3 text-right text-rose-700">Drain (L)</th>
                  <th className="p-3 text-right font-bold text-emerald-700 bg-emerald-50/40 min-w-28">
                    Est. Cost (@ ৳{fuelPrice}/L)
                  </th>
                  <th className="p-3 text-center min-w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredReportRows.map((r, idx) => (
                  <tr
                    key={r.imei || idx}
                    className="hover:bg-orange-50/40 transition-colors group text-gray-800"
                  >
                    <td className="p-3 text-center text-gray-400 font-medium">
                      {idx + 1}
                    </td>
                    <td className="p-3 font-semibold text-gray-600">
                      {r.bstId}
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-gray-900 group-hover:text-orange-600 transition-colors">
                        {r.vrn}
                      </div>
                      <div className="text-[10px] text-gray-400 flex items-center gap-1 font-medium">
                        <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                          {r.category}
                        </span>
                        <span>•</span>
                        <span>Tank: {r.tankCapacityLiters || 60}L</span>
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      {r.sensorInstalled ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <ShieldCheck size={11} /> Hardware Probe
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          <Zap size={11} /> Telematics (OBD)
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right text-gray-600">
                      <div className="font-semibold">{r.startFuelLiters} L</div>
                      <div className="text-[10px] text-gray-400">{r.startFuelPercent}%</div>
                    </td>
                    <td className="p-3 text-right text-gray-600">
                      <div className="font-semibold">{r.endFuelLiters} L</div>
                      <div className="text-[10px] text-gray-400">{r.endFuelPercent}%</div>
                    </td>
                    <td className="p-3 text-right font-semibold text-gray-700">
                      {r.distanceKm} km
                    </td>
                    <td className="p-3 text-right font-extrabold text-amber-700 bg-amber-50/40">
                      <div className="flex items-center justify-end gap-1">
                        <Fuel size={13} className="text-amber-500" />
                        <span>{r.fuelConsumedLiters} L</span>
                      </div>
                    </td>
                    <td className="p-3 text-right font-bold text-blue-700">
                      {r.mileageKpl} km/L
                    </td>
                    <td className="p-3 text-right">
                      {r.refuelLiters > 0 ? (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">
                          +{r.refuelLiters} L
                        </span>
                      ) : (
                        <span className="text-gray-400 font-normal">0 L</span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      {r.drainLiters > 0 ? (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 animate-pulse">
                          ⚠️ -{r.drainLiters} L
                        </span>
                      ) : (
                        <span className="text-gray-400 font-normal">0 L</span>
                      )}
                    </td>
                    <td className="p-3 text-right font-bold text-emerald-700 bg-emerald-50/30">
                      ৳ {r.estimatedCostBdt.toLocaleString()}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedVehicleModal(r)}
                          className="p-1.5 hover:bg-orange-100 text-orange-600 rounded-lg transition-colors cursor-pointer"
                          title="View Fuel Specification & Breakdown"
                        >
                          <ExternalLink size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate("/dashboard/vehicles/vehicle-route")}
                          className="p-1.5 hover:bg-emerald-100 text-emerald-600 rounded-lg transition-colors cursor-pointer"
                          title="Open Route Playback"
                        >
                          <Play size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-orange-50/80 font-bold text-gray-800 sticky bottom-0 z-20 border-t-2 border-orange-200">
                <tr>
                  <td className="p-3 text-center text-xs" colSpan={3}>
                    <div className="flex items-center justify-center gap-2">
                      <Car size={15} className="text-orange-600" />
                      <span className="uppercase tracking-wider font-extrabold text-orange-800">
                        Fleet Total ({filteredReportRows.length} Vehicles)
                      </span>
                    </div>
                  </td>
                  <td className="p-3 text-center text-gray-500 text-[11px]">
                    —
                  </td>
                  <td className="p-3 text-right text-gray-500 text-[11px]">
                    —
                  </td>
                  <td className="p-3 text-right text-gray-500 text-[11px]">
                    —
                  </td>
                  <td className="p-3 text-right font-bold text-gray-900">
                    {grandTotalDistance} km
                  </td>
                  <td className="p-3 text-right font-extrabold text-amber-800 bg-amber-100/70">
                    <div className="flex items-center justify-end gap-1">
                      <Fuel size={14} className="text-amber-600" />
                      <span>{grandTotalFuelConsumed} L</span>
                    </div>
                  </td>
                  <td className="p-3 text-right font-extrabold text-blue-800">
                    {fleetAvgMileage} km/L
                  </td>
                  <td className="p-3 text-right font-bold text-teal-800">
                    {grandTotalRefuelLiters > 0 ? `+${grandTotalRefuelLiters} L` : "0 L"}
                  </td>
                  <td className="p-3 text-right font-bold text-rose-800">
                    {grandTotalDrainLiters > 0 ? `-${grandTotalDrainLiters} L` : "0 L"}
                  </td>
                  <td className="p-3 text-right font-extrabold text-emerald-800 bg-emerald-100/70">
                    ৳ {grandTotalCost.toLocaleString()}
                  </td>
                  <td className="p-3 text-center">
                    —
                  </td>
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

      {/* MODAL 1: Configure Fuel Price / Tariff Modal */}
      {isPriceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-150">
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/20 rounded-xl">
                  <Coins size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base">Configure Fuel Price Tariff</h3>
                  <p className="text-xs text-emerald-100">Adjust tariff rate to calculate consumption costs</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPriceModalOpen(false)}
                className="p-1 hover:bg-white/20 rounded-lg transition-colors cursor-pointer text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {/* Quick Fuel Presets */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Standard Bangladesh Fuel Presets
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {FUEL_PRICE_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setTempPrice(preset.price)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                        Number(tempPrice) === preset.price
                          ? `${preset.color} border-2 font-bold shadow-2xs`
                          : "border-gray-200 hover:bg-gray-50 text-gray-700"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{preset.name}</div>
                        <div className="text-[11px] opacity-75">৳ {preset.price} / L</div>
                      </div>
                      {Number(tempPrice) === preset.price && (
                        <Check size={16} className="text-emerald-600" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Input */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Custom Tariff Price (BDT per Liter)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-500">
                    ৳
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="1000"
                    value={tempPrice}
                    onChange={(e) => setTempPrice(e.target.value)}
                    className="w-full pl-9 pr-16 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-base font-extrabold text-gray-900 focus:bg-white focus:outline-hidden focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all"
                    placeholder="e.g. 130"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400">
                    / Liter
                  </span>
                </div>
              </div>

              {/* Fleet Total Preview */}
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs">
                <div className="flex items-center justify-between text-gray-600">
                  <span>Current Fleet Burn ({selectedDate}):</span>
                  <span className="font-bold text-gray-800">{grandTotalFuelConsumed} Liters</span>
                </div>
                <div className="flex items-center justify-between text-emerald-800 font-bold text-sm mt-1 pt-1 border-t border-emerald-200">
                  <span>Estimated Total Cost:</span>
                  <span className="text-base text-emerald-700">৳ {Math.round(grandTotalFuelConsumed * (Number(tempPrice) || 0)).toLocaleString()}</span>
                </div>
              </div>

              {/* Save as default checkbox */}
              <label className="flex items-center gap-2.5 text-xs text-gray-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveAsDefault}
                  onChange={(e) => setSaveAsDefault(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded-md border-gray-300 focus:ring-emerald-500 cursor-pointer"
                />
                <span>Save this tariff as default for all fleet reports</span>
              </label>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPriceModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyFuelPrice}
                disabled={isSavingPrice || !Number(tempPrice)}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
              >
                {isSavingPrice && <RotateCw size={13} className="animate-spin" />}
                <span>Apply & Recalculate</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Vehicle Fuel Telemetry Details Modal */}
      {selectedVehicleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-150">
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/20 rounded-xl">
                  <Fuel size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base">{selectedVehicleModal.vrn}</h3>
                  <p className="text-xs text-amber-100">
                    {selectedVehicleModal.category} · {selectedVehicleModal.bstId} · Tank: {selectedVehicleModal.tankCapacityLiters || 60}L
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVehicleModal(null)}
                className="p-1 hover:bg-white/20 rounded-lg transition-colors cursor-pointer text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {/* Visual Tank Gauge */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-gray-700">
                  <span className="flex items-center gap-1.5">
                    <Gauge size={14} className="text-amber-500" /> Fuel Level Status ({selectedDate})
                  </span>
                  <span className="text-amber-700 font-extrabold">{selectedVehicleModal.endFuelPercent}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-emerald-500 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, selectedVehicleModal.endFuelPercent || 0))}%` }}
                  ></div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-gray-500">
                  <span>Start: <strong>{selectedVehicleModal.startFuelLiters} L</strong> ({selectedVehicleModal.startFuelPercent}%)</span>
                  <span>End: <strong>{selectedVehicleModal.endFuelLiters} L</strong> ({selectedVehicleModal.endFuelPercent}%)</span>
                </div>
              </div>

              {/* Spec Grid */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  <div className="text-gray-400 font-medium">Distance Traveled</div>
                  <div className="text-base font-extrabold text-gray-800 mt-0.5">{selectedVehicleModal.distanceKm} km</div>
                </div>
                <div className="bg-amber-50/50 p-2.5 rounded-xl border border-amber-100">
                  <div className="text-amber-700 font-medium">Fuel Consumed</div>
                  <div className="text-base font-extrabold text-amber-700 mt-0.5">{selectedVehicleModal.fuelConsumedLiters} Liters</div>
                </div>
                <div className="bg-blue-50/50 p-2.5 rounded-xl border border-blue-100">
                  <div className="text-blue-700 font-medium">Vehicle Mileage</div>
                  <div className="text-base font-extrabold text-blue-700 mt-0.5">{selectedVehicleModal.mileageKpl} km/L</div>
                </div>
                <div className="bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100">
                  <div className="text-emerald-700 font-medium">Est. Cost (@ ৳{fuelPrice}/L)</div>
                  <div className="text-base font-extrabold text-emerald-700 mt-0.5">৳ {selectedVehicleModal.estimatedCostBdt.toLocaleString()}</div>
                </div>
              </div>

              {/* Sensor & Theft Info */}
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 font-medium">Telemetry Source:</span>
                  <span className="font-bold text-gray-800">{selectedVehicleModal.sensorType}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 font-medium">Refuels Recorded:</span>
                  <span className="font-bold text-teal-700">+{selectedVehicleModal.refuelLiters} L ({selectedVehicleModal.refuelCount} events)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 font-medium">Fuel Drain / Theft:</span>
                  <span className="font-bold text-emerald-600">✓ No suspicious loss detected</span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedVehicleModal(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-200 rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedVehicleModal(null);
                  navigate("/dashboard/vehicles/vehicle-route");
                }}
                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Play size={13} />
                <span>Open Route Playback</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FuelReport;
