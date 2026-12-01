/* eslint-disable no-unused-vars */
import React, { useState, useMemo } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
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

const OverspeedAlert = () => {
  const axiosUrl = useAxios();
  const { alertsEnabled, toggleAlertsEnabled } = useAlertNotificationsSetting();
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  // Filters State
  const [threshold, setThreshold] = useState(60);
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

  const url = `/api/vts/alerts/overspeed?threshold=${threshold}&period=${period}${imeiQuery}`;

  const {
    data: responseData,
    isLoading,
    refetch,
    isFetching,
  } = useDataQuery(
    ["overspeed-alerts", threshold, period, queryKeyParam],
    url,
    true,
    {
      refetchInterval: 5000,
      refetchIntervalInBackground: true,
      staleTime: 0,
    }
  );

  const [savingSuccess, setSavingSuccess] = useState(false);
  const [isSavingLimit, setIsSavingLimit] = useState(false);

  const handleSaveTrackerLimit = async () => {
    const imeiToUpdate = selectedLastImei || (selectedImeis && selectedImeis[0]);
    if (!imeiToUpdate) {
      alert("Please select a specific vehicle from the Vehicle Status drawer on the right to configure its speed limit.");
      return;
    }
    setIsSavingLimit(true);
    try {
      const res = await fetch(`/api/vts/vehicles/${imeiToUpdate}/speed-limit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speedLimit: threshold })
      });
      const data = await res.json();
      if (data.success) {
        setSavingSuccess(true);
        setTimeout(() => setSavingSuccess(false), 3500);
        refetch();
      } else {
        alert(data.error || "Failed to update speed limit");
      }
    } catch (err) {
      alert("Error saving speed limit: " + err.message);
    } finally {
      setIsSavingLimit(false);
    }
  };

  const summary = responseData?.summary || {
    totalIncidents: 0,
    maxSpeedRecorded: 0,
    vehiclesSpeeding: 0,
    avgExcessSpeed: 0,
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
    const val = parseInt(customThreshold, 10);
    if (!isNaN(val) && val >= 10 && val <= 200) {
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
      "Top Speed (km/h)",
      "Speed Limit (km/h)",
      "Excess Speed (km/h)",
      "Severity",
      "Duration",
      "Latitude",
      "Longitude",
    ];

    const rows = incidents.map((inc) => [
      inc.id,
      `"${inc.vehicleName || ""}"`,
      `"${inc.imei || ""}"`,
      `"${new Date(inc.startTime).toLocaleString("en-GB")}"`,
      inc.maxSpeed,
      inc.speedLimit,
      `+${inc.excessSpeed}`,
      inc.severity,
      inc.duration,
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
      `Overspeed_Alerts_${period}_limit_${threshold}kmh.csv`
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
                <Link to="/dashboard" className="hover:text-primary-orange transition-colors">
                  Dashboard
                </Link>
                <ChevronRight size={12} className="text-gray-400" />
                <Link to="/dashboard/alert" className="hover:text-primary-orange transition-colors">
                  Alert
                </Link>
                <ChevronRight size={12} className="text-gray-400" />
                <span className="font-semibold text-gray-700">Overspeed Alerts</span>
              </div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <Gauge className="text-primary-orange" size={20} />
                  Overspeed Alerts
                </h1>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200 flex items-center gap-1">
                  <AlertTriangle size={12} className="text-primary-orange" />
                  {summary.totalIncidents} Violations ({threshold} km/h limit)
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
                    <BellRing size={13} className="text-emerald-600 animate-pulse" />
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
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
                title="Preview alarm siren audio chime"
              >
                <Volume2 size={14} className="text-red-600" />
                <span>Test Sound Alert</span>
              </button>

              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="p-2 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-300 transition-colors shadow-2xs cursor-pointer"
                title="Refresh Data"
              >
                <RotateCw size={14} className={isFetching ? "animate-spin text-primary-orange" : ""} />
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

          {/* Sub-Toolbar: Speed Limit & Period Filters */}
          <div className="p-3.5 bg-white border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Speed Limit Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-gray-500 flex items-center gap-1 mr-1">
                <Gauge size={13} className="text-orange-500" />
                Speed Limit:
              </span>
              {[
                { label: "30+ km/h (Slow / Test)", val: 30 },
                { label: "50+ km/h (City)", val: 50 },
                { label: "60+ km/h (Standard)", val: 60 },
                { label: "80+ km/h (Highway)", val: 80 },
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
              <form onSubmit={handleCustomThresholdSubmit} className="flex items-center gap-1 ml-1">
                <input
                  type="number"
                  min="10"
                  max="200"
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

              <button
                type="button"
                onClick={handleSaveTrackerLimit}
                disabled={isSavingLimit}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ml-1"
                title="Save current threshold as tracker real-time speed limit"
              >
                {savingSuccess ? (
                  <>
                    <CheckCircle2 size={13} className="text-emerald-600" />
                    <span className="text-emerald-700 font-bold">Saved {threshold} km/h!</span>
                  </>
                ) : (
                  <>
                    <Gauge size={13} className="text-orange-500" />
                    <span>{isSavingLimit ? "Saving..." : `Set ${threshold} km/h to Vehicle`}</span>
                  </>
                )}
              </button>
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
            {/* Total Speed Violations */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                  Total Violations
                </p>
                <h3 className="text-2xl font-bold text-gray-800 mt-0.5">
                  {summary.totalIncidents}
                </h3>
                <span className="text-[11px] text-orange-600 font-medium">
                  Above {threshold} km/h threshold
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-orange-50 text-primary-orange flex items-center justify-center border border-orange-100 shadow-2xs">
                <AlertTriangle size={22} />
              </div>
            </div>

            {/* Peak Speed Recorded */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                  Peak Speed Recorded
                </p>
                <h3 className="text-2xl font-bold text-gray-800 mt-0.5">
                  {summary.maxSpeedRecorded}{" "}
                  <span className="text-xs font-normal text-gray-400">km/h</span>
                </h3>
                <span className="text-[11px] text-gray-500 font-medium">
                  {summary.maxSpeedRecorded > threshold
                    ? `+${summary.maxSpeedRecorded - threshold} km/h over limit`
                    : "Within limit"}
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
                  {summary.vehiclesSpeeding}
                </h3>
                <span className="text-[11px] text-gray-500 font-medium">
                  Exceeded configured limit
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                <Car size={22} />
              </div>
            </div>

            {/* Average Over Limit */}
            <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                  Avg. Over Limit
                </p>
                <h3 className="text-2xl font-bold text-gray-800 mt-0.5">
                  +{summary.avgExcessSpeed}{" "}
                  <span className="text-xs font-normal text-gray-400">km/h</span>
                </h3>
                <span className="text-[11px] text-emerald-600 font-medium">
                  Across speeding events
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-2xs">
                <TrendingUp size={22} />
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
                    Speed Violation Trend ({period})
                  </h2>
                </div>
                <span className="text-xs text-gray-400">
                  Violations over {threshold} km/h
                </span>
              </div>
              <ResponsiveContainer width="100%" height={150}>
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorOverspeedKatsana" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#fe8d1c" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#fe8d1c" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#f3f4f6" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#9ca3af" }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#9ca3af" }} tickLine={false} axisLine={false} width={30} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const p = payload[0].payload;
                        return (
                          <div className="bg-white p-2.5 rounded-lg shadow-md border border-orange-100 text-xs">
                            <p className="font-semibold text-gray-800">{p.name}</p>
                            <p className="text-orange-600 font-bold mt-0.5">
                              {p.count} Speed Violations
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
                    fill="url(#colorOverspeedKatsana)"
                    dot={{ r: 3, fill: "#fe8d1c", strokeWidth: 1, stroke: "#fff" }}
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
                  Overspeed Incidents Log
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
                  No Speed Violations Detected
                </h3>
                <p className="text-xs text-gray-500 max-w-md mt-1 mb-4">
                  All vehicles maintained safe driving speeds under the current threshold of{" "}
                  <span className="font-semibold text-gray-700">{threshold} km/h</span> during the selected time period.
                </p>
                {threshold > 30 && (
                  <button
                    type="button"
                    onClick={() => setThreshold(30)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-linear-to-r from-orange-400 to-orange-500 text-white shadow-2xs hover:from-orange-500 hover:to-orange-600 transition-all cursor-pointer"
                  >
                    Lower threshold to 30 km/h to inspect driving data
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full text-xs text-left min-w-max">
                  <thead className="bg-orange-50 text-gray-600 border-b border-gray-200 text-xs font-semibold">
                    <tr>
                      <th className="p-3 pl-4">Vehicle</th>
                      <th className="p-3">Date & Time</th>
                      <th className="p-3 text-center">Peak Speed</th>
                      <th className="p-3 text-center">Limit</th>
                      <th className="p-3 text-center">Excess</th>
                      <th className="p-3 text-center">Severity</th>
                      <th className="p-3 text-center">Duration</th>
                      <th className="p-3">Coordinates</th>
                      <th className="p-3 text-center pr-4">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {incidents.map((inc) => {
                      const startTime = new Date(inc.startTime);
                      const formattedTime = startTime.toLocaleString("en-GB", {
                        timeZone: "Asia/Dhaka",
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                        hour12: true,
                      });

                      return (
                        <tr
                          key={inc.id}
                          className="hover:bg-orange-50/30 transition-colors"
                        >
                          {/* Vehicle */}
                          <td className="p-3 pl-4">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold text-xs border border-orange-200 shrink-0">
                                <Car size={15} />
                              </div>
                              <div>
                                <p className="font-bold text-gray-800 leading-tight">
                                  {inc.vehicleName}
                                </p>
                                <p className="text-[10px] text-gray-400">
                                  IMEI: {inc.imei}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Time */}
                          <td className="p-3 text-gray-600 font-medium whitespace-nowrap">
                            {formattedTime}
                          </td>

                          {/* Peak Speed */}
                          <td className="p-3 text-center">
                            <span className="font-extrabold text-sm text-orange-600">
                              {inc.maxSpeed}
                            </span>{" "}
                            <span className="text-[10px] text-gray-400">km/h</span>
                          </td>

                          {/* Limit */}
                          <td className="p-3 text-center text-gray-500 font-medium">
                            {inc.speedLimit} km/h
                          </td>

                          {/* Excess */}
                          <td className="p-3 text-center">
                            <span className="px-2 py-0.5 rounded-full font-bold text-xs bg-orange-100 text-orange-700 border border-orange-200">
                              +{inc.excessSpeed} km/h
                            </span>
                          </td>

                          {/* Severity */}
                          <td className="p-3 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                                inc.severity === "Critical"
                                  ? "bg-red-500 text-white shadow-2xs"
                                  : inc.severity === "High"
                                  ? "bg-orange-500 text-white shadow-2xs"
                                  : "bg-yellow-100 text-yellow-800 border border-yellow-200"
                              }`}
                            >
                              <span className="w-1 h-1 rounded-full bg-white" />
                              {inc.severity}
                            </span>
                          </td>

                          {/* Duration */}
                          <td className="p-3 text-center text-gray-600 font-medium">
                            {inc.duration}
                          </td>

                          {/* Coordinates */}
                          <td className="p-3 text-gray-500 font-mono text-[11px]">
                            {Number(inc.latitude).toFixed(5)}, {Number(inc.longitude).toFixed(5)}
                          </td>

                          {/* Action */}
                          <td className="p-3 pr-4 text-center">
                            <button
                              type="button"
                              onClick={() => setSelectedIncident(inc)}
                              className="px-3 py-1 text-xs rounded-lg font-medium bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <MapPin size={12} />
                              <span>View Map</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Vehicle Status Drawer */}
      <div className="xl:col-span-1 bg-white border border-gray-200 rounded-2xl shadow-sm p-4 h-full flex flex-col">
        <h2 className="text-base font-bold mb-3 text-gray-700 flex items-center gap-1.5">
          <Car size={16} className="text-primary-orange" />
          Vehicle Status
        </h2>
        <div className="flex-1 overflow-y-auto">
          <VehiclesStatusOption />
        </div>
      </div>

      {/* Map Pinpoint Modal */}
      {selectedIncident && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header (Katsana Orange Theme) */}
            <div className="bg-linear-to-r from-orange-400 to-orange-500 text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gauge size={20} />
                <div>
                  <h3 className="font-bold text-sm">
                    Speed Violation: {selectedIncident.vehicleName}
                  </h3>
                  <p className="text-[11px] text-orange-100">
                    Peak: {selectedIncident.maxSpeed} km/h (Limit: {selectedIncident.speedLimit} km/h)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIncident(null)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Map Embed & Details */}
            <div className="p-4 space-y-3">
              <div className="w-full h-64 rounded-xl overflow-hidden border border-gray-200 bg-gray-100 relative">
                <iframe
                  title="Incident Map"
                  width="100%"
                  height="100%"
                  frameBorder="0"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                    Number(selectedIncident.longitude) - 0.008
                  }%2C${Number(selectedIncident.latitude) - 0.008}%2C${
                    Number(selectedIncident.longitude) + 0.008
                  }%2C${
                    Number(selectedIncident.latitude) + 0.008
                  }&layer=mapnik&marker=${selectedIncident.latitude}%2C${
                    selectedIncident.longitude
                  }`}
                />
              </div>

              {/* Details Grid */}
              <div className="bg-orange-50/50 rounded-xl p-3 grid grid-cols-2 gap-2 text-xs border border-orange-100">
                <div>
                  <span className="text-gray-400 block text-[10px]">Speed Recorded</span>
                  <span className="font-bold text-orange-600 text-sm">
                    {selectedIncident.maxSpeed} km/h
                  </span>{" "}
                  <span className="text-orange-500 font-semibold text-[11px]">
                    (+{selectedIncident.excessSpeed})
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Severity</span>
                  <span className="font-bold text-gray-800">
                    {selectedIncident.severity}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Time</span>
                  <span className="text-gray-700 font-medium">
                    {new Date(selectedIncident.startTime).toLocaleTimeString("en-GB", {
                      timeZone: "Asia/Dhaka",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                      hour12: true,
                    })}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Coordinates</span>
                  <span className="text-gray-700 font-mono text-[11px]">
                    {Number(selectedIncident.latitude).toFixed(5)},{" "}
                    {Number(selectedIncident.longitude).toFixed(5)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedIncident(null)}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-linear-to-r from-orange-400 to-orange-500 text-white hover:from-orange-500 hover:to-orange-600 transition-colors cursor-pointer shadow-2xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OverspeedAlert;
