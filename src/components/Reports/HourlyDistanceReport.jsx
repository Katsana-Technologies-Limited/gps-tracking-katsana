/* eslint-disable no-unused-vars */
import React, { useState, useMemo } from "react";
import { useSelector } from "react-redux";
import {
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  Calendar,
  RotateCw,
  TrendingUp,
  Clock,
  Car,
  Activity,
  Zap,
  Search,
  LayoutGrid,
  BarChart3,
  CalendarDays,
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
} from "recharts";
import VehiclesStatusOption from "../AnalyticsSummary/VehiclesStatusOption";
import useDataQuery from "../../hooks/useDataQuery";

// Helper to get today's date formatted as YYYY-MM-DD
function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const HourlyDistanceReport = () => {
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  // Selected date state (defaults to today)
  const [selectedDate, setSelectedDate] = useState(getTodayDateString);
  const [searchFilter, setSearchFilter] = useState("");
  const [showChart, setShowChart] = useState(true);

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

  const url = `/api/vts/reports/hourly-distance?date=${selectedDate}${imeiQuery}`;

  const {
    data: responseData,
    isLoading,
    refetch,
  } = useDataQuery(
    ["hourly-distance", selectedDate, queryKeyParam],
    url,
    true,
    { refetchInterval: 30000 }
  );

  const hourHeaders = useMemo(() => {
    if (responseData?.hourHeaders && Array.isArray(responseData.hourHeaders)) {
      return responseData.hourHeaders;
    }
    return Array.from({ length: 24 }, (_, h) => {
      const hStart = String(h).padStart(2, "0");
      const hEnd = String((h + 1) % 24).padStart(2, "0");
      return `${hStart}:00 - ${hEnd}:00`;
    });
  }, [responseData]);

  const hour12Labels = useMemo(() => {
    if (responseData?.hour12Labels && Array.isArray(responseData.hour12Labels)) {
      return responseData.hour12Labels;
    }
    return Array.from({ length: 24 }, (_, h) => {
      const ampm = h >= 12 ? "PM" : "AM";
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${h12} ${ampm}`;
    });
  }, [responseData]);

  const reportRows = useMemo(() => {
    if (responseData?.report && Array.isArray(responseData.report)) {
      return responseData.report;
    }
    return [];
  }, [responseData]);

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

  const fleetHourlyTotals = useMemo(() => {
    if (
      responseData?.fleetHourlyTotals &&
      Array.isArray(responseData.fleetHourlyTotals)
    ) {
      return responseData.fleetHourlyTotals;
    }
    return Array(24).fill(0);
  }, [responseData]);

  const grandTotalDistance =
    responseData?.grandTotalDistance !== undefined
      ? responseData.grandTotalDistance
      : reportRows.reduce((sum, r) => sum + (Number(r.totalDistance) || 0), 0);

  const grandTotalMovingMinutes = responseData?.grandTotalMovingMinutes || 0;
  const activeVehiclesCount =
    responseData?.activeVehiclesCount !== undefined
      ? responseData.activeVehiclesCount
      : reportRows.filter((r) => Number(r.totalDistance) > 0).length;

  const totalVehiclesCount = reportRows.length;
  const fleetPeakHour = responseData?.fleetPeakHour || "-";
  const fleetPeakDistance = responseData?.fleetPeakDistance || 0;

  // Chart data for 24-hour visual activity
  const chartData = useMemo(() => {
    if (
      responseData?.hourlyChartData &&
      Array.isArray(responseData.hourlyChartData)
    ) {
      return responseData.hourlyChartData;
    }
    return Array.from({ length: 24 }, (_, h) => ({
      hourIndex: h,
      hour: hour12Labels[h],
      hourRange: hourHeaders[h],
      distance: fleetHourlyTotals[h] || 0,
      distanceFormatted: `${fleetHourlyTotals[h] || 0} km`,
      isPeak:
        (fleetHourlyTotals[h] || 0) > 0 &&
        (fleetHourlyTotals[h] || 0) === fleetPeakDistance,
    }));
  }, [responseData, hour12Labels, hourHeaders, fleetHourlyTotals, fleetPeakDistance]);

  const formattedDate = useMemo(() => {
    if (responseData?.dateFormatted) {
      return `${responseData.dateFormatted} (${responseData.dayName || ""})`;
    }
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    return dateObj.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      weekday: "long",
    });
  }, [responseData, selectedDate]);

  // Export to CSV function
  const handleExportCSV = () => {
    if (!reportRows || reportRows.length === 0) return;

    const headers = [
      "SI.",
      "BSTID",
      "VRN",
      "Category",
      "IMEI",
      ...hourHeaders,
      "Total Distance (KM)",
      "Moving Time (Mins)",
      "Peak Hour",
    ];

    const rows = reportRows.map((r) => [
      r.si,
      `"${r.bstId || ""}"`,
      `"${r.vrn || ""}"`,
      `"${r.category || ""}"`,
      `"${r.imei || ""}"`,
      ...(r.hourlyDistances || Array(24).fill(0)),
      r.totalDistance || 0,
      r.totalMovingMinutes || 0,
      `"${r.peakHour || ""}"`,
    ]);

    // Add Totals row
    rows.push([
      "",
      "TOTAL",
      "Fleet Total",
      "",
      "",
      ...fleetHourlyTotals,
      grandTotalDistance,
      grandTotalMovingMinutes,
      `"${fleetPeakHour}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Hourly_Distance_Report_${selectedDate}.csv`);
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
        <div className="bg-gray-900 text-white p-2.5 rounded-lg shadow-xl text-xs space-y-1 border border-gray-700">
          <div className="font-bold text-orange-400">{data.hourRange}</div>
          <div className="flex items-center gap-1.5 text-gray-200">
            <span className="w-2 h-2 rounded-full bg-orange-500" />
            <span>Distance:</span>
            <span className="font-bold text-white">{data.distance} km</span>
          </div>
          {data.maxSpeed > 0 && (
            <div className="text-gray-300">
              Max Speed: <span className="font-semibold text-white">{data.maxSpeed} km/h</span>
            </div>
          )}
          {data.isPeak && (
            <div className="text-[10px] text-amber-300 font-semibold uppercase tracking-wider">
              ⭐ Peak Fleet Activity Hour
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
            <div className="p-2 bg-orange-500 text-white rounded-xl shadow-xs">
              <Clock size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                Hourly Distance Report
              </h1>
              <p className="text-xs text-gray-500 font-medium">
                24-Hour granular fleet movement and distance breakdown
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-100 text-orange-600 border border-orange-200 flex items-center gap-1 ml-2">
              <TrendingUp size={13} />
              {grandTotalDistance} KM Total
            </span>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Date Navigator */}
            <div className="flex items-center bg-white border border-gray-200 rounded-lg shadow-2xs overflow-hidden">
              <button
                type="button"
                onClick={() => changeDate(-1)}
                className="p-1.5 hover:bg-gray-100 text-gray-600 transition-colors"
                title="Previous Day"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-gray-700 min-w-36 justify-center">
                <Calendar size={13} className="text-orange-500" />
                <span>{formattedDate}</span>
              </div>
              <button
                type="button"
                onClick={() => changeDate(1)}
                className="p-1.5 hover:bg-gray-100 text-gray-600 transition-colors"
                title="Next Day"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Quick Today Button */}
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(getTodayDateString())}
                className="text-xs font-semibold px-2.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors shadow-2xs"
              >
                Today
              </button>
            )}

            {/* Direct Date Picker */}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 focus:outline-hidden focus:ring-1 focus:ring-orange-400"
            />

            {/* Toggle Chart View */}
            <button
              type="button"
              onClick={() => setShowChart((prev) => !prev)}
              className={`p-1.5 border rounded-lg transition-colors shadow-2xs flex items-center gap-1 text-xs font-medium px-2.5 ${
                showChart
                  ? "bg-orange-100 border-orange-300 text-orange-700"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
              title="Toggle Hourly Chart"
            >
              <BarChart3 size={14} className="text-orange-600" />
              <span>Chart</span>
            </button>

            {/* Refresh Button */}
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

            {/* Print Button */}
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
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-gray-50/60 border-b border-gray-200">
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
              <TrendingUp size={20} />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                Total Distance
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {grandTotalDistance} <span className="text-xs font-normal text-gray-500">KM</span>
              </div>
            </div>
          </div>

          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
              <Car size={20} />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                Active Fleet
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {activeVehiclesCount}{" "}
                <span className="text-xs font-normal text-gray-500">
                  / {totalVehiclesCount} Moving
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
              <Activity size={20} />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                Drive Time
              </div>
              <div className="text-base font-extrabold text-gray-800">
                {Math.floor(grandTotalMovingMinutes / 60)}h{" "}
                {grandTotalMovingMinutes % 60}m
              </div>
            </div>
          </div>

          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center font-bold">
              <Zap size={20} />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                Peak Activity
              </div>
              <div className="text-xs font-extrabold text-gray-800 truncate max-w-36">
                {fleetPeakDistance > 0 ? (
                  <span>
                    {fleetPeakHour.split(" - ")[0]} ({fleetPeakDistance} km)
                  </span>
                ) : (
                  <span className="text-gray-400 font-normal">No movement</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Optional: 24-Hour Fleet Hourly Trend Chart */}
        {showChart && (
          <div className="p-4 border-b border-gray-200 bg-white">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-gray-700 flex items-center gap-1.5 uppercase tracking-wide">
                <BarChart3 size={14} className="text-orange-500" />
                24-Hour Fleet Hourly Travel Trend
              </h3>
              <div className="text-[11px] text-gray-500 flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-orange-400 inline-block" />
                  Hourly Distance
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-orange-600 inline-block" />
                  Peak Hour
                </span>
              </div>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f3f4f6"
                  />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 10, fill: "#6b7280" }}
                    interval={1}
                    tickLine={false}
                    axisLine={{ stroke: "#e5e7eb" }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#6b7280" }}
                    tickLine={false}
                    axisLine={{ stroke: "#e5e7eb" }}
                    unit=" km"
                  />
                  <Tooltip content={<CustomChartTooltip />} />
                  <Bar dataKey="distance" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          entry.isPeak
                            ? "#ea580c"
                            : entry.distance > 0
                            ? "#fb923c"
                            : "#f3f4f6"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Quick Search Toolbar for Table */}
        <div className="px-4 py-2.5 bg-white border-b border-gray-100 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search
              size={14}
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              placeholder="Search by VRN, BSTID or category..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-hidden focus:border-orange-400 text-gray-700 bg-gray-50/50"
            />
          </div>
          <div className="text-xs text-gray-500 font-medium">
            Showing <span className="font-bold text-gray-800">{filteredReportRows.length}</span>{" "}
            of {reportRows.length} vehicles
          </div>
        </div>

        {/* Scrollable 24-Hour Matrix Table */}
        <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-thin relative min-h-100">
          {isLoading && reportRows.length === 0 ? (
            <div className="h-64 flex flex-col justify-center items-center gap-3 text-gray-400">
              <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium">
                Calculating 24-hour distance records...
              </span>
            </div>
          ) : filteredReportRows.length === 0 ? (
            <div className="h-64 flex flex-col justify-center items-center gap-2 text-gray-400">
              <Clock size={36} className="text-gray-300 mb-1" />
              <span className="text-sm font-medium text-gray-600">
                No hourly vehicle distance records found for {formattedDate}.
              </span>
              <span className="text-xs text-gray-400">
                Try selecting a different date or clearing vehicle filters.
              </span>
            </div>
          ) : (
            <table className="min-w-max w-full text-xs whitespace-nowrap table-auto border-collapse">
              <thead className="bg-orange-50/80 text-gray-600 sticky top-0 z-20 border-b border-gray-200 backdrop-blur-xs">
                <tr>
                  <th className="p-3 text-left font-semibold sticky left-0 bg-orange-50 z-30 shadow-[1px_0_0_#e5e7eb] w-12">
                    SI.
                  </th>
                  <th className="p-3 text-left font-semibold sticky left-12 bg-orange-50 z-30 shadow-[1px_0_0_#e5e7eb] min-w-28">
                    BSTID
                  </th>
                  <th className="p-3 text-left font-semibold sticky left-40 bg-orange-50 z-30 shadow-[2px_0_4px_rgba(0,0,0,0.06)] min-w-44">
                    VRN
                  </th>
                  {hourHeaders.map((header, index) => {
                    const shortLabel = hour12Labels[index];
                    return (
                      <th
                        key={index}
                        className="p-2.5 text-center font-semibold min-w-20 hover:bg-orange-100/50 transition-colors cursor-default"
                        title={header}
                      >
                        <div className="text-gray-700 font-bold">{shortLabel}</div>
                        <div className="text-[10px] text-gray-400 font-normal">
                          {header.split(" - ")[0]}
                        </div>
                      </th>
                    );
                  })}
                  <th className="p-3 text-center font-bold text-orange-700 bg-orange-100 sticky right-0 z-30 shadow-[-3px_0_6px_rgba(0,0,0,0.08)] min-w-32">
                    Total (KM)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredReportRows.map((row, rowIndex) => (
                  <tr
                    key={row.imei || rowIndex}
                    className="hover:bg-orange-50/30 transition-colors group"
                  >
                    <td className="p-3 text-left font-medium text-gray-500 sticky left-0 bg-white group-hover:bg-orange-50/40 z-10 shadow-[1px_0_0_#e5e7eb]">
                      {row.si}
                    </td>
                    <td className="p-3 text-left font-mono text-gray-600 sticky left-12 bg-white group-hover:bg-orange-50/40 z-10 shadow-[1px_0_0_#e5e7eb]">
                      {row.bstId}
                    </td>
                    <td className="p-3 text-left font-semibold text-gray-800 sticky left-40 bg-white group-hover:bg-orange-50/40 z-10 shadow-[2px_0_4px_rgba(0,0,0,0.06)]">
                      <div className="text-gray-800 font-bold">{row.vrn}</div>
                      <div className="text-[10px] text-gray-400 font-normal">
                        {row.category} · {row.imei}
                      </div>
                    </td>
                    {row.hourlyDistances.map((distVal, colIndex) => {
                      const hasTravel = distVal > 0;
                      const maxSpd = row.hourlyMaxSpeeds ? row.hourlyMaxSpeeds[colIndex] : 0;
                      const movingMin = row.hourlyMovingMinutes ? row.hourlyMovingMinutes[colIndex] : 0;

                      return (
                        <td
                          key={colIndex}
                          className="p-2.5 text-center text-xs"
                          title={
                            hasTravel
                              ? `${hourHeaders[colIndex]}: ${distVal} km | Speed: ${maxSpd} km/h | Time: ${movingMin} mins`
                              : `${hourHeaders[colIndex]}: Parked`
                          }
                        >
                          {hasTravel ? (
                            <span className="inline-block px-2 py-0.5 rounded-full font-bold bg-orange-100 text-orange-700 text-xs shadow-2xs hover:scale-105 transition-transform cursor-pointer">
                              {distVal} km
                            </span>
                          ) : (
                            <span className="text-gray-300">0</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="p-3 text-center font-bold text-orange-600 bg-white group-hover:bg-orange-50/90 sticky right-0 z-10 shadow-[-3px_0_6px_rgba(0,0,0,0.08)] min-w-32">
                      <span className="px-2.5 py-1 rounded-full bg-orange-500 text-white text-xs font-bold shadow-2xs">
                        {row.totalDistanceFormatted || `${row.totalDistance} km`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t-2 border-gray-200 text-gray-700 font-bold sticky bottom-0 z-20">
                <tr>
                  <td className="p-3 text-left sticky left-0 bg-gray-50 z-30 shadow-[1px_0_0_#e5e7eb]">
                    -
                  </td>
                  <td className="p-3 text-left sticky left-12 bg-gray-50 z-30 shadow-[1px_0_0_#e5e7eb]">
                    TOTAL
                  </td>
                  <td className="p-3 text-left sticky left-40 bg-gray-50 z-30 shadow-[2px_0_4px_rgba(0,0,0,0.06)]">
                    Fleet Total
                  </td>
                  {fleetHourlyTotals.map((tot, colIndex) => (
                    <td
                      key={colIndex}
                      className="p-2.5 text-center text-xs font-semibold"
                    >
                      {tot > 0 ? (
                        <span className="text-orange-600 font-bold">
                          {tot} km
                        </span>
                      ) : (
                        <span className="text-gray-400">0</span>
                      )}
                    </td>
                  ))}
                  <td className="p-3 text-center font-bold text-orange-700 bg-orange-100 sticky right-0 z-30 shadow-[-3px_0_6px_rgba(0,0,0,0.08)] min-w-32">
                    <span className="text-sm font-extrabold text-orange-700">
                      {grandTotalDistance} km
                    </span>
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
    </div>
  );
};

export default HourlyDistanceReport;
