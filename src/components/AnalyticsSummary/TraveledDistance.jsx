/* eslint-disable no-unused-vars */
import React, { useState, useMemo } from "react";
import { Switch } from "@headlessui/react";
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip } from "recharts";
import { useSelector } from "react-redux";
import useDataQuery from "../../hooks/useDataQuery";
import useCustomerVehicle from "../../hooks/useCustomerVehicle";
import LoadingSpinner from "../utils/LoadingSpinner";

const TraveledDistance = () => {
  const [chartMode, setChartMode] = useState(false);
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );
  const { data: customerVehicles = [] } = useCustomerVehicle();
  const totalAccountVehicles = customerVehicles.length;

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

  const url = `/api/vts/analytics/traveled-distance${imeiQuery}`;

  const { data: responseData, isLoading } = useDataQuery(
    ["traveled-distance", queryKeyParam],
    url,
    true,
    {
      refetchInterval: 60000,
      refetchIntervalInBackground: false,
      staleTime: 30000,
      placeholderData: (prev) => prev,
    }
  );

  const days = useMemo(() => {
    if (responseData?.days && Array.isArray(responseData.days) && responseData.days.length > 0) {
      return responseData.days;
    }
    // Dynamic rolling 7 days in Bangladesh Standard Time (Asia/Dhaka, UTC+6) if data not yet arrived
    const fallbackDays = [];
    const nowMs = Date.now();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowMs - i * 86400000);
      fallbackDays.push({
        name: d.toLocaleDateString("en-US", { timeZone: "Asia/Dhaka", weekday: "short" }),
        label: d.toLocaleDateString("en-US", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short" }),
        date: d.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }),
        value: 0,
        distance: 0,
        vehicles: responseData?.vehicleCount || totalAccountVehicles || 1,
      });
    }
    return fallbackDays;
  }, [responseData, totalAccountVehicles]);

  const totalDistance = responseData?.totalDistance !== undefined
    ? responseData.totalDistance
    : Math.round(days.reduce((sum, d) => sum + (Number(d.value) || 0), 0) * 10) / 10;

  const isDeselected = Boolean(
    selectedImeis && selectedImeis.length === 0 && totalAccountVehicles > 0
  );

  const hasVehicles = Boolean(
    totalAccountVehicles > 0 ||
    (responseData?.vehicleCount && responseData.vehicleCount > 0) ||
    totalDistance > 0
  );

  const displayVehicleCount = responseData?.vehicleCount !== undefined
    ? responseData.vehicleCount
    : (selectedImeis && selectedImeis.length > 0 ? selectedImeis.length : (totalAccountVehicles || 1));

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const p = payload[0].payload;
      return (
        <div className="bg-white p-2 rounded-lg shadow-md border border-gray-100 text-xs">
          <p className="font-semibold text-gray-800">{p.name} ({p.label || p.date})</p>
          <p className="text-orange-500 font-bold mt-1">Distance: {p.value} KM</p>
          <p className="text-gray-500">Vehicles: {p.vehicles}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-65 p-2">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium text-gray-700">
            Last 7 Days Traveled Distance
          </h2>
          {hasVehicles && !isDeselected ? (
            <>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">
                {totalDistance} KM
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">
                {displayVehicleCount} {displayVehicleCount === 1 ? "Vehicle" : "Vehicles"}
              </span>
            </>
          ) : isDeselected ? (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200">
              0 Selected
            </span>
          ) : (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
              No vehicles
            </span>
          )}
        </div>
        {hasVehicles && !isDeselected && (
          <Switch
            checked={chartMode}
            onChange={setChartMode}
            className={`relative inline-flex cursor-pointer h-6 w-11 items-center rounded-full transition
              ${
                chartMode
                  ? "bg-linear-to-r from-orange-400 to-orange-500"
                  : "bg-gray-200"
              }
            `}
          >
            <span
              className={`inline-block cursor-pointer h-4 w-4 transform rounded-full bg-white transition
                ${chartMode ? "translate-x-6" : "translate-x-1"}
              `}
            />
          </Switch>
        )}
      </div>

      {isLoading && !responseData ? (
        <div className="h-48 flex justify-center items-center">
          <LoadingSpinner fullScreen={false} />
        </div>
      ) : isDeselected ? (
        <div className="h-48 flex flex-col justify-center items-center text-center p-4">
          <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center mb-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-700">No vehicles selected</p>
          <p className="text-xs text-gray-400 mt-1 max-w-xs">
            Please select at least one vehicle from the fleet status list on the right to view its distance report.
          </p>
        </div>
      ) : !hasVehicles ? (
        <div className="h-48 flex flex-col justify-center items-center text-center p-4">
          <div className="w-10 h-10 rounded-full bg-orange-50 text-orange-500 flex items-center justify-center mb-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-700">No vehicles available</p>
          <p className="text-xs text-gray-400 mt-1 max-w-xs">
            There are currently no vehicles assigned to this account to track distance.
          </p>
        </div>
      ) : (
        <div className="flex justify-center items-center">
          {!chartMode ? (
            <table className="w-full text-sm text-gray-600 mt-2">
              <thead>
                <tr className="text-gray-400 border-b border-gray-100">
                  <th className="text-left pb-2 font-medium">Date</th>
                  <th className="text-center pb-2 font-medium">Distance (KM)</th>
                  <th className="text-center pb-2 font-medium">Vehicles</th>
                </tr>
              </thead>
              <tbody>
                {days.map((d) => (
                  <tr key={d.date || d.name} className="hover:bg-gray-50/50 transition">
                    <td className="py-1.5 text-left font-medium text-gray-700">
                      {d.label ? `${d.name}, ${d.label}` : d.name}
                    </td>
                    <td className="text-center py-1.5 font-semibold text-orange-600">
                      {d.value}
                    </td>
                    <td className="text-center py-1.5 text-gray-600 font-medium">
                      {d.vehicles !== undefined ? d.vehicles : (responseData?.vehicleCount ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={days}>
                <defs>
                  <linearGradient id="barOrange" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ff9f43" />
                    <stop offset="100%" stopColor="#fd9642" />
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="value"
                  radius={[8, 8, 0, 0]}
                  fill="url(#barOrange)"
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  );
};

export default TraveledDistance;
