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
} from "lucide-react";
import VehiclesStatusOption from "../AnalyticsSummary/VehiclesStatusOption";
import useDataQuery from "../../hooks/useDataQuery";

const MonthlyDistanceReport = () => {
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  // Month state (YYYY-MM format)
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  });

  const changeMonth = (delta) => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    const nextY = d.getFullYear();
    const nextM = String(d.getMonth() + 1).padStart(2, "0");
    setSelectedMonth(`${nextY}-${nextM}`);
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

  const queryKeyParam = selectedImeis && selectedImeis.length > 0
    ? selectedImeis.slice().sort().join(",")
    : (selectedLastImei || "all");

  const url = `/api/vts/reports/monthly-distance?month=${selectedMonth}${imeiQuery}`;

  const { data: responseData, isLoading, refetch } = useDataQuery(
    ["monthly-distance", selectedMonth, queryKeyParam],
    url,
    true,
    { refetchInterval: 30000 }
  );

  const monthName = responseData?.monthName || (() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  })();

  const dateHeaders = useMemo(() => {
    if (responseData?.dateHeaders && Array.isArray(responseData.dateHeaders)) {
      return responseData.dateHeaders;
    }
    const [y, m] = selectedMonth.split("-").map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const mShort = new Date(y, m - 1, 1).toLocaleDateString("en-GB", {
      month: "short",
    });
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dayPad = String(i + 1).padStart(2, "0");
      return `${dayPad} ${mShort}`;
    });
  }, [responseData, selectedMonth]);

  const reportRows = useMemo(() => {
    if (responseData?.report && Array.isArray(responseData.report)) {
      return responseData.report;
    }
    return [];
  }, [responseData]);

  const dailyTotals = useMemo(() => {
    if (responseData?.dailyTotals && Array.isArray(responseData.dailyTotals)) {
      return responseData.dailyTotals;
    }
    return Array(dateHeaders.length).fill(0);
  }, [responseData, dateHeaders]);

  const grandTotalDistance = responseData?.grandTotalDistance !== undefined
    ? responseData.grandTotalDistance
    : reportRows.reduce((sum, r) => sum + (Number(r.totalDistance) || 0), 0);

  // Today marker for highlighting
  const todayStr = useMemo(() => {
    const now = new Date();
    const dPad = String(now.getDate()).padStart(2, "0");
    const mShort = now.toLocaleDateString("en-GB", { month: "short" });
    return `${dPad} ${mShort}`;
  }, []);

  // Export to CSV function
  const handleExportCSV = () => {
    if (!reportRows || reportRows.length === 0) return;

    const headers = ["SI.", "BSTID", "VRN", ...dateHeaders, "Total (KM)"];
    const rows = reportRows.map((r) => [
      r.si,
      `"${r.bstId || ""}"`,
      `"${r.vrn || ""}"`,
      ...(r.numericDistances || r.distances.map((d) => parseFloat(d) || 0)),
      r.totalDistance || 0,
    ]);

    // Add Totals row
    rows.push(["", "TOTAL", "", ...dailyTotals, grandTotalDistance]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Monthly_Distance_Report_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-5 p-4 h-full">
      {/* Left Side: Monthly Distance Report Table */}
      <div className="xl:col-span-3 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-full">
        {/* Header Toolbar */}
        <div className="p-4 bg-orange-50/70 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              Monthly Distance Report
            </h1>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-100 text-orange-600 border border-orange-200 flex items-center gap-1">
              <TrendingUp size={13} />
              {grandTotalDistance} KM Total
            </span>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Month Navigator */}
            <div className="flex items-center bg-white border border-gray-200 rounded-lg shadow-2xs overflow-hidden">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                className="p-1.5 hover:bg-gray-100 text-gray-600 transition-colors"
                title="Previous Month"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-gray-700 min-w-30 justify-center">
                <Calendar size={13} className="text-orange-500" />
                <span>{monthName}</span>
              </div>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                className="p-1.5 hover:bg-gray-100 text-gray-600 transition-colors"
                title="Next Month"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Direct Month Picker */}
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 focus:outline-hidden focus:ring-1 focus:ring-orange-400"
            />

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => refetch()}
              className="p-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-orange-600 transition-colors"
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

        {/* Scrollable Table View */}
        <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-thin relative min-h-100">
          {isLoading && reportRows.length === 0 ? (
            <div className="h-64 flex flex-col justify-center items-center gap-3 text-gray-400">
              <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium">Calculating monthly distance records...</span>
            </div>
          ) : reportRows.length === 0 ? (
            <div className="h-64 flex flex-col justify-center items-center gap-2 text-gray-400">
              <span className="text-sm">No vehicle distance records found for {monthName}.</span>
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
                  {dateHeaders.map((date, index) => {
                    const isToday = date === todayStr;
                    return (
                      <th
                        key={index}
                        className={`p-3 text-center font-semibold min-w-20 ${
                          isToday ? "bg-orange-200/50 text-orange-800" : ""
                        }`}
                      >
                        {date}
                      </th>
                    );
                  })}
                  <th className="p-3 text-center font-bold text-orange-700 bg-orange-100 sticky right-0 z-30 shadow-[-3px_0_6px_rgba(0,0,0,0.08)] min-w-32">
                    Total (KM)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reportRows.map((row, rowIndex) => (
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
                      <div>{row.vrn}</div>
                      <div className="text-[10px] text-gray-400 font-normal">
                        {row.category} · {row.imei}
                      </div>
                    </td>
                    {row.distances.map((distance, colIndex) => {
                      const num = row.numericDistances
                        ? row.numericDistances[colIndex]
                        : parseFloat(distance) || 0;
                      const hasTravel = num > 0;
                      const isToday = dateHeaders[colIndex] === todayStr;

                      return (
                        <td
                          key={colIndex}
                          className={`p-3 text-center ${
                            isToday ? "bg-orange-50/20" : ""
                          }`}
                        >
                          {hasTravel ? (
                            <span className="inline-block px-2 py-0.5 rounded-full font-bold bg-orange-100 text-orange-700 text-xs">
                              {num} km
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
                  {dailyTotals.map((tot, colIndex) => (
                    <td
                      key={colIndex}
                      className="p-3 text-center text-xs font-semibold"
                    >
                      {tot > 0 ? (
                        <span className="text-orange-600 font-bold">{tot} km</span>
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

      {/* Right Side: Vehicles Status Option */}
      <div className="xl:col-span-1 bg-white border border-gray-200 rounded-2xl shadow-sm p-4 h-full flex flex-col">
        <h2 className="text-base font-bold mb-3 text-gray-700">Vehicle Status</h2>
        <div className="flex-1 overflow-y-auto">
          <VehiclesStatusOption />
        </div>
      </div>
    </div>
  );
};

export default MonthlyDistanceReport;
