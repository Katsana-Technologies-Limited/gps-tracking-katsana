/* eslint-disable no-unused-vars */
import React, { useState, useMemo } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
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
  ShieldAlert,
  ChevronRight,
  Filter,
  CheckCircle2,
  X,
  ExternalLink,
  ChevronLeft,
  Volume2,
  BellRing,
  BellOff,
  ShieldCheck,
  Flame,
  ArrowUpRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import VehiclesStatusOption from "../../components/AnalyticsSummary/VehiclesStatusOption";
import useDataQuery from "../../hooks/useDataQuery";
import useAlertNotificationsSetting from "../../hooks/useAlertNotificationsSetting";
import { useAxios } from "../../hooks/useAxios";
import { toast } from "sonner";
import { playEmergencyAlertSound } from "../../components/common/AlertNotificationDropdown";

const HarshAccelerationAlert = () => {
  const axiosUrl = useAxios();
  const { alertsEnabled, toggleAlertsEnabled } = useAlertNotificationsSetting();
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  // Filters State (Rate threshold in km/h/s)
  const [threshold, setThreshold] = useState(10);
  const [customThreshold, setCustomThreshold] = useState("");
  const [period, setPeriod] = useState("7days"); // 'today' | 'yesterday' | '7days' | 'month'
  const [selectedIncident, setSelectedIncident] = useState(null);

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

  const url = `/api/vts/alerts/harsh-acceleration?threshold=${threshold}&period=${period}${imeiQuery}`;

  const {
    data: responseData,
    isLoading,
    refetch,
    isFetching,
  } = useDataQuery(
    ["harsh-acceleration-alerts", threshold, period, queryKeyParam],
    url,
    true,
    {
      refetchInterval: 5000,
      refetchIntervalInBackground: true,
      staleTime: 0,
    }
  );

  const summary = responseData?.summary || {
    totalIncidents: 0,
    maxAccelRate: 0,
    maxGForce: 0,
    vehiclesInvolved: 0,
    riskScore: 96,
    riskLevel: "Safe Driving",
    riskColor: "#10B981",
  };

  const incidents = useMemo(() => {
    if (responseData?.incidents && Array.isArray(responseData.incidents)) {
      return responseData.incidents;
    }
    return [];
  }, [responseData]);

  const chartData = useMemo(() => {
    if (responseData?.chartData && Array.isArray(responseData.chartData)) {
      return responseData.chartData;
    }
    return [];
  }, [responseData]);

  const handleCustomThresholdSubmit = (e) => {
    e.preventDefault();
    const val = parseFloat(customThreshold);
    if (!isNaN(val) && val >= 3 && val <= 50) {
      setThreshold(val);
      setCustomThreshold("");
    }
  };

  // CSV Export
  const exportCSV = () => {
    if (incidents.length === 0) return;
    const headers = [
      "Incident ID",
      "Vehicle",
      "IMEI",
      "Date & Time",
      "Initial Speed (km/h)",
      "Peak Speed (km/h)",
      "Speed Surge (km/h)",
      "Duration (s)",
      "Rate of Acceleration (km/h/s)",
      "Estimated G-Force (G)",
      "Severity",
      "Latitude",
      "Longitude",
    ];

    const rows = incidents.map((inc) => [
      inc.id,
      `"${inc.vehicleName || ""}"`,
      `"${inc.imei || ""}"`,
      `"${new Date(inc.startTime).toLocaleString("en-GB")}"`,
      inc.initialSpeed,
      inc.finalSpeed,
      `+${inc.speedDelta}`,
      inc.durationSec || inc.duration,
      inc.accelRate,
      inc.gForce,
      inc.severity,
      inc.latitude,
      inc.longitude,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Harsh_Acceleration_Alerts_${period}_threshold_${threshold}kmhs.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-5 p-4 font-hind min-h-screen">
      {/* Left 3 Columns: Main Content */}
      <div className="xl:col-span-3 space-y-4 flex flex-col">
        {/* Main Panel Card */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
          {/* Katsana Header Toolbar */}
          <div className="p-4 bg-orange-50/70 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
                <Link
                  to="/dashboard"
                  className="hover:text-primary-orange transition-colors"
                >
                  Dashboard
                </Link>
                <ChevronRight size={12} className="text-gray-400" />
                <Link
                  to="/dashboard/alert"
                  className="hover:text-primary-orange transition-colors"
                >
                  Alert
                </Link>
                <ChevronRight size={12} className="text-gray-400" />
                <span className="font-semibold text-gray-700">
                  Harsh Acceleration Alerts
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <Zap className="text-primary-orange" size={20} />
                  Harsh Acceleration Alerts
                </h1>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200 flex items-center gap-1">
                  <Flame size={12} className="text-primary-orange" />
                  {summary.totalIncidents} Events ({threshold} km/h/s sensitivity)
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5 shadow-2xs">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  LIVE EVALUATION
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Alert Notification ON / OFF Toggle */}
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-xs shadow-2xs">
                <span className="font-semibold text-gray-700 flex items-center gap-1">
                  {alertsEnabled ? (
                    <BellRing
                      size={13}
                      className="text-emerald-600 animate-pulse"
                    />
                  ) : (
                    <BellOff size={13} className="text-gray-400" />
                  )}
                  Notifications:
                </span>
                <button
                  type="button"
                  onClick={toggleAlertsEnabled}
                  className={`relative inline-flex h-4.5 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                    alertsEnabled ? "bg-emerald-500" : "bg-gray-300"
                  }`}
                  title={
                    alertsEnabled
                      ? "Alert Notifications are ON (Click to turn OFF)"
                      : "Alert Notifications are OFF (Click to turn ON)"
                  }
                >
                  <span
                    className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                      alertsEnabled ? "translate-x-3.5" : "translate-x-0"
                    }`}
                  />
                </button>
                <span
                  className={`font-bold text-[11px] ${
                    alertsEnabled ? "text-emerald-700" : "text-gray-500"
                  }`}
                >
                  {alertsEnabled ? "ON" : "OFF"}
                </span>
              </div>

              {/* Test Sound Alert Button */}
              <button
                type="button"
                onClick={async () => {
                  try {
                    localStorage.removeItem("vts_alert_sound_muted");
                    await playEmergencyAlertSound();
                    toast.success("Alert Siren Sound Playing 🔊", {
                      description: "Testing emergency alert sound. Check device volume if silent.",
                      duration: 4000,
                    });
                  } catch (e) {
                    console.error("[Test Sound Alert]", e);
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
                title="Preview alarm siren audio chime"
              >
                <Volume2 size={14} className="text-amber-600" />
                <span>Test Sound Alert</span>
              </button>

              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="p-2 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-300 transition-colors shadow-2xs cursor-pointer"
                title="Refresh Data"
              >
                <RotateCw
                  size={14}
                  className={isFetching ? "animate-spin text-primary-orange" : ""}
                />
              </button>

              <button
                type="button"
                onClick={exportCSV}
                disabled={incidents.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:border-orange-300 hover:bg-orange-50 text-gray-700 text-xs font-medium rounded-lg transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                <Download size={14} className="text-orange-500" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:border-orange-300 hover:bg-orange-50 text-gray-700 text-xs font-medium rounded-lg transition-colors shadow-2xs cursor-pointer"
              >
                <Printer size={14} className="text-orange-500" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Sub-Toolbar: Sensitivity & Period Filters */}
          <div className="p-3.5 bg-white border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Acceleration Sensitivity Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-gray-500 flex items-center gap-1 mr-1">
                <Zap size={13} className="text-orange-500" />
                Sensitivity:
              </span>
              {[
                { label: "8+ km/h/s (Light ~0.23G)", val: 8 },
                { label: "10+ km/h/s (Standard ~0.28G)", val: 10 },
                { label: "12+ km/h/s (Medium ~0.34G)", val: 12 },
                { label: "15+ km/h/s (Aggressive ~0.42G)", val: 15 },
              ].map((item) => (
                <button
                  key={item.val}
                  type="button"
                  onClick={() => setThreshold(item.val)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    threshold === item.val
                      ? "bg-linear-to-r from-orange-400 to-orange-500 text-white shadow-2xs font-semibold"
                      : "bg-gray-100 text-gray-600 hover:bg-orange-50 hover:text-orange-600"
                  }`}
                >
                  {item.label}
                </button>
              ))}

              {/* Custom Input */}
              <form
                onSubmit={handleCustomThresholdSubmit}
                className="flex items-center gap-1 ml-1"
              >
                <input
                  type="number"
                  step="0.5"
                  min="3"
                  max="50"
                  placeholder="Custom"
                  value={customThreshold}
                  onChange={(e) => setCustomThreshold(e.target.value)}
                  className="w-16 px-2 py-1 text-xs border border-gray-200 rounded-lg text-center bg-gray-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-orange-400"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 text-xs font-semibold bg-gray-100 hover:bg-orange-100 hover:text-orange-700 text-gray-700 rounded-lg transition-colors cursor-pointer"
                >
                  Set
                </button>
              </form>
            </div>

            {/* Period Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-gray-500 flex items-center gap-1 mr-1">
                <Calendar size={13} className="text-orange-500" />
                Period:
              </span>
              {[
                { label: "Today", val: "today" },
                { label: "Yesterday", val: "yesterday" },
                { label: "Last 7 Days", val: "7days" },
                { label: "This Month", val: "month" },
              ].map((p) => (
                <button
                  key={p.val}
                  type="button"
                  onClick={() => setPeriod(p.val)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    period === p.val
                      ? "bg-linear-to-r from-orange-400 to-orange-500 text-white shadow-2xs font-semibold"
                      : "bg-gray-100 text-gray-600 hover:bg-orange-50 hover:text-orange-600"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 KPI Summary Cards */}
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-gray-50/50">
            {/* Total Harsh Acceleration Events */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                  Acceleration Events
                </p>
                <h3 className="text-2xl font-bold text-gray-800 mt-0.5">
                  {summary.totalIncidents}
                </h3>
                <span className="text-[11px] text-orange-600 font-medium">
                  Rate &ge; {threshold} km/h/s
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-orange-50 text-primary-orange flex items-center justify-center border border-orange-100 shadow-2xs">
                <Zap size={22} />
              </div>
            </div>

            {/* Peak Acceleration Rate */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                  Peak Acceleration
                </p>
                <h3 className="text-2xl font-bold text-gray-800 mt-0.5">
                  {summary.maxAccelRate}{" "}
                  <span className="text-xs font-normal text-gray-400">km/h/s</span>
                </h3>
                <span className="text-[11px] text-gray-500 font-medium">
                  {summary.maxGForce > 0
                    ? `Estimated ~${summary.maxGForce} G-Force`
                    : "No extreme spikes"}
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center border border-orange-100 shadow-2xs">
                <Gauge size={22} />
              </div>
            </div>

            {/* Vehicles Involved */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                  Vehicles Involved
                </p>
                <h3 className="text-2xl font-bold text-gray-800 mt-0.5">
                  {summary.vehiclesInvolved}
                </h3>
                <span className="text-[11px] text-gray-500 font-medium">
                  Fleet vehicles recorded
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                <Car size={22} />
              </div>
            </div>

            {/* Driving Risk Score */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                  Driving Safety Score
                </p>
                <h3 className="text-2xl font-bold text-gray-800 mt-0.5">
                  {summary.riskScore}
                  <span className="text-xs font-normal text-gray-400">/100</span>
                </h3>
                <span
                  className="text-[11px] font-bold"
                  style={{ color: summary.riskColor || "#10B981" }}
                >
                  {summary.riskLevel}
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-2xs">
                <ShieldCheck size={22} />
              </div>
            </div>
          </div>

          {/* Trend Chart (Katsana Orange Theme) */}
          {chartData.length > 0 && (
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                  <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Harsh Acceleration Trend ({period})
                  </h2>
                </div>
                <span className="text-xs text-gray-400">
                  Surges &ge; {threshold} km/h/s
                </span>
              </div>
              <ResponsiveContainer width="100%" height={150}>
                <AreaChart
                  data={chartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="colorHarshAccelKatsana"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#fe8d1c"
                        stopOpacity={0.45}
                      />
                      <stop
                        offset="95%"
                        stopColor="#fe8d1c"
                        stopOpacity={0.03}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke="#f3f4f6"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#9ca3af" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#9ca3af" }}
                    tickLine={false}
                    axisLine={false}
                    width={30}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const p = payload[0].payload;
                        return (
                          <div className="bg-white p-2.5 rounded-lg shadow-md border border-orange-100 text-xs">
                            <p className="font-semibold text-gray-800">
                              {p.name}
                            </p>
                            <p className="text-orange-600 font-bold mt-0.5">
                              {p.count} Acceleration Surges
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#fe8d1c"
                    strokeWidth={2}
                    fill="url(#colorHarshAccelKatsana)"
                    dot={{
                      r: 3,
                      fill: "#fe8d1c",
                      strokeWidth: 1,
                      stroke: "#fff",
                    }}
                    activeDot={{ r: 5, fill: "#fe8d1c" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Incidents Table (Katsana Table Layout) */}
          <div className="border-t border-gray-200">
            <div className="p-3 bg-orange-50/50 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                  Harsh Acceleration Incidents Log
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold text-xs border border-orange-200">
                  {incidents.length} Records
                </span>
              </div>
              <span className="text-[11px] text-gray-500">
                Sorted by most recent incident
              </span>
            </div>

            {incidents.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-orange-50 text-primary-orange flex items-center justify-center mb-3 border border-orange-100">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="text-base font-bold text-gray-800">
                  No Harsh Acceleration Detected
                </h3>
                <p className="text-xs text-gray-500 max-w-md mt-1 mb-4">
                  Drivers demonstrated smooth throttle control without sudden acceleration spikes exceeding{" "}
                  <span className="font-semibold text-gray-700">
                    {threshold} km/h/s
                  </span>{" "}
                  during the selected time period.
                </p>
                {threshold > 8 && (
                  <button
                    type="button"
                    onClick={() => setThreshold(8)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-linear-to-r from-orange-400 to-orange-500 text-white shadow-2xs hover:from-orange-500 hover:to-orange-600 transition-all cursor-pointer"
                  >
                    Lower Threshold to 8 km/h/s
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50/90 text-gray-500 uppercase text-[10px] font-bold border-b border-gray-200 tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Date & Time</th>
                      <th className="py-2.5 px-3">Vehicle</th>
                      <th className="py-2.5 px-3">Speed Surge</th>
                      <th className="py-2.5 px-3">Duration</th>
                      <th className="py-2.5 px-3">Accel Rate</th>
                      <th className="py-2.5 px-3">G-Force</th>
                      <th className="py-2.5 px-3">Severity</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-700">
                    {incidents.map((inc) => (
                      <tr
                        key={inc.id}
                        className="hover:bg-orange-50/40 transition-colors group cursor-pointer"
                        onClick={() => setSelectedIncident(inc)}
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-gray-800 font-semibold">
                            <Clock size={12} className="text-orange-500" />
                            {new Date(inc.startTime).toLocaleTimeString(
                              "en-GB",
                              { hour: "2-digit", minute: "2-digit", second: "2-digit" }
                            )}
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {new Date(inc.startTime).toLocaleDateString(
                              "en-GB",
                              { day: "2-digit", month: "short", year: "numeric" }
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-bold text-gray-800 flex items-center gap-1.5">
                            <Car size={13} className="text-primary-orange" />
                            {inc.vehicleName}
                          </div>
                          <div className="text-[10px] text-gray-400 font-mono">
                            {inc.imei}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono text-gray-800 font-semibold flex items-center gap-1">
                            <span>{inc.initialSpeed}</span>
                            <span className="text-gray-400">➔</span>
                            <span className="font-bold text-orange-600">
                              {inc.finalSpeed} km/h
                            </span>
                          </div>
                          <div className="text-[10px] text-orange-600 font-bold">
                            +{inc.speedDelta} km/h surge
                          </div>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-gray-600 font-medium">
                          {inc.duration}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-mono font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-md text-[11px]">
                            {inc.accelRate} km/h/s
                          </span>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-gray-600 text-[11px]">
                          ~{inc.gForce} G
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase"
                            style={{
                              backgroundColor: `${inc.severityColor}18`,
                              color: inc.severityColor,
                              border: `1px solid ${inc.severityColor}35`,
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: inc.severityColor }}
                            />
                            {inc.severity}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedIncident(inc);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200 transition-colors shadow-2xs cursor-pointer"
                          >
                            <MapPin size={12} className="text-primary-orange" />
                            <span>Location</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right 1 Column: Vehicles Status Option Drawer */}
      <div className="xl:col-span-1">
        <VehiclesStatusOption />
      </div>

      {/* Incident Detail Modal with Map View */}
      {selectedIncident && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-200 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 bg-orange-50 border-b border-orange-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-orange-500 text-white flex items-center justify-center shadow-2xs">
                  <Zap size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-800">
                    Harsh Acceleration Incident
                  </h3>
                  <p className="text-[11px] text-gray-500 font-mono">
                    ID: {selectedIncident.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIncident(null)}
                className="w-7 h-7 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 space-y-3.5 text-xs">
              {/* Vehicle & Timing Card */}
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold">
                    Vehicle
                  </span>
                  <p className="font-bold text-gray-800 text-sm flex items-center gap-1 mt-0.5">
                    <Car size={14} className="text-primary-orange" />
                    {selectedIncident.vehicleName}
                  </p>
                  <p className="text-[10px] font-mono text-gray-500 mt-0.5">
                    IMEI: {selectedIncident.imei}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold">
                    Incident Time
                  </span>
                  <p className="font-semibold text-gray-800 text-xs mt-0.5">
                    {new Date(selectedIncident.startTime).toLocaleTimeString(
                      "en-GB",
                      { hour: "2-digit", minute: "2-digit", second: "2-digit" }
                    )}
                  </p>
                  <p className="text-[10px] text-gray-500">
                    {new Date(selectedIncident.startTime).toLocaleDateString(
                      "en-GB",
                      { day: "2-digit", month: "short", year: "numeric" }
                    )}
                  </p>
                </div>
              </div>

              {/* Surge Performance Metrics */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 bg-orange-50/70 border border-orange-100 rounded-xl text-center">
                  <span className="text-[10px] text-gray-500 font-medium">
                    Acceleration Rate
                  </span>
                  <h4 className="text-base font-extrabold text-orange-600 font-mono mt-0.5">
                    {selectedIncident.accelRate}
                    <span className="text-[10px] font-normal text-gray-500 ml-0.5">
                      km/h/s
                    </span>
                  </h4>
                  <span className="text-[10px] font-bold text-gray-600">
                    ~{selectedIncident.gForce} G
                  </span>
                </div>

                <div className="p-2.5 bg-red-50/70 border border-red-100 rounded-xl text-center">
                  <span className="text-[10px] text-gray-500 font-medium">
                    Surge Peak
                  </span>
                  <h4 className="text-base font-extrabold text-red-600 font-mono mt-0.5">
                    {selectedIncident.finalSpeed}
                    <span className="text-[10px] font-normal text-gray-500 ml-0.5">
                      km/h
                    </span>
                  </h4>
                  <span className="text-[10px] text-gray-500">
                    From {selectedIncident.initialSpeed} km/h
                  </span>
                </div>

                <div className="p-2.5 bg-blue-50/70 border border-blue-100 rounded-xl text-center">
                  <span className="text-[10px] text-gray-500 font-medium">
                    Duration
                  </span>
                  <h4 className="text-base font-extrabold text-blue-700 font-mono mt-0.5">
                    {selectedIncident.duration}
                  </h4>
                  <span className="text-[10px] text-gray-500">
                    Throttle burst
                  </span>
                </div>
              </div>

              {/* Map Preview Frame */}
              <div className="rounded-xl border border-gray-200 overflow-hidden bg-gray-100 relative">
                <div className="p-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-gray-700 flex items-center gap-1">
                    <MapPin size={12} className="text-orange-500" />
                    Coordinates: {selectedIncident.latitude.toFixed(5)},{" "}
                    {selectedIncident.longitude.toFixed(5)}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: `${selectedIncident.severityColor}18`,
                      color: selectedIncident.severityColor,
                    }}
                  >
                    {selectedIncident.severity}
                  </span>
                </div>

                {/* Leaflet/OSM Embed */}
                <iframe
                  title="Incident Map"
                  className="w-full h-44 border-0"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                    selectedIncident.longitude - 0.008
                  }%2C${selectedIncident.latitude - 0.005}%2C${
                    selectedIncident.longitude + 0.008
                  }%2C${
                    selectedIncident.latitude + 0.005
                  }&layer=mapnik&marker=${selectedIncident.latitude}%2C${
                    selectedIncident.longitude
                  }`}
                />
              </div>


            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HarshAccelerationAlert;
