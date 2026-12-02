/* eslint-disable no-unused-vars */
import React, { useMemo } from "react";
import { useSelector } from "react-redux";
import useDataQuery from "../../hooks/useDataQuery";

const AlertsSummaryNumberChart = () => {
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  let imeiQuery = "";
  if (selectedImeis && selectedImeis.length === 1) {
    imeiQuery = `?imei=${selectedImeis[0]}`;
  } else if (selectedImeis && selectedImeis.length > 1) {
    imeiQuery = `?imei=${selectedImeis.join(",")}`;
  } else if (selectedLastImei) {
    imeiQuery = `?imei=${selectedLastImei}`;
  }

  const queryKeyParam = selectedImeis && selectedImeis.length > 0
    ? selectedImeis.slice().sort().join(",")
    : (selectedLastImei || "all");

  const url = `/api/vts/analytics/alerts-summary${imeiQuery}`;

  const { data: responseData, isLoading } = useDataQuery(
    ["alerts-summary", queryKeyParam],
    url,
    true,
    {
      refetchInterval: 60000,
      refetchIntervalInBackground: false,
      staleTime: 30000,
      placeholderData: (prev) => prev,
    }
  );

  const alertsTable = useMemo(() => {
    if (responseData?.days && Array.isArray(responseData.days) && responseData.days.length > 0) {
      return responseData.days;
    }

    // Dynamic rolling 7 days fallback
    const fallback = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const weekday = d.toLocaleDateString("en-GB", { weekday: "short" });
      const dayMonth = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
      fallback.push({
        date: `${weekday}, ${dayMonth}`,
        dateFormatted: `${weekday}, ${dayMonth}`,
        trips: 0,
        over: 0,
        out: 0,
        alerts: 0,
      });
    }
    return fallback;
  }, [responseData]);

  const totalTrips = responseData?.totalTrips !== undefined
    ? responseData.totalTrips
    : alertsTable.reduce((sum, r) => sum + (Number(r.trips) || 0), 0);

  const totalAlerts = responseData?.totalAlerts !== undefined
    ? responseData.totalAlerts
    : alertsTable.reduce((sum, r) => sum + (Number(r.alerts || (r.over + r.out)) || 0), 0);

  return (
    <div className="min-h-57.5 p-2">
      <div className="flex items-center justify-between mb-4">
        <div className="font-semibold text-base text-gray-600">
          Last 7 Days Alerts, Summary
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">
            {totalTrips} Trips
          </span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">
            {totalAlerts} Alerts
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="text-xs w-full mt-2">
          <thead>
            <tr className="text-gray-400 border-b border-gray-100 pb-2">
              <th className="text-left font-medium p-1 pb-2">Date</th>
              <th className="text-center font-medium p-2 pb-2">Trips</th>
              <th className="text-center font-medium p-2 pb-2">Over Speed</th>
              <th className="text-center font-medium p-2 pb-2">Fenced Out</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {alertsTable.map((row, index) => {
              const displayDate = row.dateFormatted || row.date;
              const hasAlerts = (Number(row.over) || 0) > 0 || (Number(row.out) || 0) > 0;
              return (
                <tr
                  key={row.date || index}
                  className={`transition-colors hover:bg-orange-50/40 ${
                    hasAlerts ? "bg-amber-50/20" : ""
                  }`}
                >
                  <td className="p-1.5 font-medium text-gray-700">{displayDate}</td>
                  <td className="text-center p-1.5 font-medium text-gray-600">
                    <span className={Number(row.trips) > 0 ? "text-blue-600 font-semibold" : "text-gray-400"}>
                      {row.trips}
                    </span>
                  </td>
                  <td className="text-center p-1.5">
                    <span className={Number(row.over) > 0 ? "px-1.5 py-0.5 rounded bg-red-100 text-red-600 font-semibold" : "text-gray-400"}>
                      {row.over}
                    </span>
                  </td>
                  <td className="text-center p-1.5">
                    <span className={Number(row.out) > 0 ? "px-1.5 py-0.5 rounded bg-orange-100 text-orange-600 font-semibold" : "text-gray-400"}>
                      {row.out}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AlertsSummaryNumberChart;
