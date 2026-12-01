/* eslint-disable no-unused-vars */
import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useSelector } from "react-redux";
import useDataQuery from "../../hooks/useDataQuery";

const AlertsSummaryBarChart = () => {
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
    { refetchInterval: 15000 }
  );

  const areaData = useMemo(() => {
    if (responseData?.days && Array.isArray(responseData.days) && responseData.days.length > 0) {
      return responseData.days.map((d) => ({
        name: d.name,
        dateFormatted: d.dateFormatted,
        value: Number(d.value !== undefined ? d.value : (d.alerts || 0)),
        over: Number(d.over || 0),
        out: Number(d.out || 0),
        trips: Number(d.trips || 0),
        reasonText: d.reasonText || (d.other > 0 ? "Hardware Alert" : "-"),
      }));
    }

    // Dynamic rolling 7 days fallback
    const fallback = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayMonth = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
      const weekday = d.toLocaleDateString("en-GB", { weekday: "short" });
      fallback.push({
        name: dayMonth,
        dateFormatted: `${weekday}, ${dayMonth}`,
        value: 0,
        over: 0,
        out: 0,
        trips: 0,
        reasonText: "-",
      });
    }
    return fallback;
  }, [responseData]);

  const totalAlerts = responseData?.totalAlerts !== undefined
    ? responseData.totalAlerts
    : areaData.reduce((sum, d) => sum + (Number(d.value) || 0), 0);

  const maxVal = Math.max(...areaData.map((d) => d.value), 0);

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const p = payload[0].payload;
      return (
        <div className="bg-white p-2.5 rounded-lg shadow-md border border-gray-100 text-xs">
          <p className="font-semibold text-gray-800">{p.dateFormatted || p.name}</p>
          <div className="mt-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#fd9642] inline-block" />
            <span className="text-[#fd9642] font-bold">Total Alerts: {p.value}</span>
          </div>
          <div className="mt-1 text-gray-500 space-y-0.5">
            <p>Over Speed: <span className="font-medium text-gray-700">{p.over}</span></p>
            <p>Fenced Out: <span className="font-medium text-gray-700">{p.out}</span></p>
            <p>Trips: <span className="font-medium text-gray-700">{p.trips}</span></p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-57.5 p-2">
      <div className="flex items-center justify-between mb-2">
        <div className="font-semibold text-base text-gray-600">
          Last 7 Days Alerts, Summary
        </div>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">
          {totalAlerts} Alerts
        </span>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={areaData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="colorAlert" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#fd9642" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#fd9642" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="#e5e7eb"
            strokeDasharray="3 3"
            vertical={false}
          />
          <XAxis
            dataKey="name"
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
            tick={{ fill: "#9ca3af", fontSize: 11 }}
          />
          <YAxis
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
            tick={{ fill: "#9ca3af", fontSize: 11 }}
            width={35}
            allowDecimals={false}
            domain={[0, maxVal > 4 ? "auto" : 4]}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#fd9642"
            fill="url(#colorAlert)"
            strokeWidth={2}
            dot={{ r: 3, strokeWidth: 2, fill: "#fd9642" }}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default AlertsSummaryBarChart;
