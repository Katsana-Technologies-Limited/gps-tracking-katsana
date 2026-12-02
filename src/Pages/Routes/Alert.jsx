/* eslint-disable no-unused-vars */
import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Gauge,
  ShieldAlert,
  ChevronRight,
  Filter,
  CheckCircle2,
  Clock,
  Car,
  RotateCw,
  Volume2,
  BellRing,
  BellOff,
  Zap,
  OctagonAlert,
} from "lucide-react";
import useDataQuery from "../../hooks/useDataQuery";
import useAlertNotificationsSetting from "../../hooks/useAlertNotificationsSetting";
import { useAxios } from "../../hooks/useAxios";
import { toast } from "sonner";
import { playEmergencyAlertSound } from "../../components/common/AlertNotificationDropdown";

const RED_CODES = new Set([0x01, 0x03, 0x13, 0x3c, "SOS", "VIBRATION", "DISASSEMBLE", "CAR_THEFT"]);
const AMBER_CODES = new Set([0x04, 0x05, 0x06, 0x32, "PULL_ALARM", "FENCE_IN", "FENCE_OUT", "OVERSPEED"]);

function severityDotClass(alarmCode) {
  if (RED_CODES.has(alarmCode)) return "bg-red-500";
  if (AMBER_CODES.has(alarmCode)) return "bg-amber-500";
  const str = String(alarmCode || "").toUpperCase();
  if (str.includes("PULL") || str.includes("FENCE") || str.includes("SPEED")) return "bg-amber-500";
  if (str.includes("SOS") || str.includes("VIBRATION") || str.includes("SHOCK")) return "bg-red-500";
  return "bg-gray-400";
}

function formatAlarmTime(deviceTime) {
  if (!deviceTime) return "-";
  const raw = String(deviceTime).trim();
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const normalized = hasTz ? raw : raw.replace(" ", "T") + "Z";
  const utcDate = new Date(normalized);
  if (Number.isNaN(utcDate.getTime())) return deviceTime;
  return utcDate.toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default function Alert() {
  const { alertsEnabled, toggleAlertsEnabled } = useAlertNotificationsSetting();
  const [filterType, setFilterType] = useState("ALL");
  const axiosUrl = useAxios();

  const { data, isLoading, error, refetch, isFetching } = useDataQuery(
    ["vts-alarms"],
    "/api/vts/customer/alarms",
    true,
    {
      refetchInterval: 10000,
      refetchIntervalInBackground: true,
      staleTime: 0,
    }
  );

  const alarms = Array.isArray(data?.alarms) ? data.alarms : [];

  const filteredAlarms = useMemo(() => {
    if (filterType === "ALL") return alarms;
    return alarms.filter((a) => {
      const code = String(a.alarm_code || a.type || "").toUpperCase();
      const label = String(a.alarm_label || a.label || "").toUpperCase();
      if (filterType === "SENSORS") {
        return ["ACC", "POWER", "BATTERY", "RELAY", "DOOR", "TOWING", "TAMPER", "PULL", "VIBRATION", "SOS", "TEMP", "FUEL"].some(k => code.includes(k) || label.includes(k)) || Boolean(a.sensorType || a.sensorAlert);
      }
      if (filterType === "PULL") return code.includes("PULL") || label.includes("PULL") || code.includes("TAMPER") || label.includes("TAMPER");
      if (filterType === "SPEED") return code.includes("SPEED") || label.includes("SPEED");
      if (filterType === "SOS") return code.includes("SOS") || label.includes("SOS");
      if (filterType === "VIBRATION") return code.includes("VIBRATION") || label.includes("VIBRATION");
      return true;
    });
  }, [alarms, filterType]);

  return (
    <div className="space-y-4 font-hind pb-10">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded-xl shadow-xs border border-gray-100">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <Link to="/dashboard" className="hover:text-primary-orange transition-colors">
              Dashboard
            </Link>
            <ChevronRight size={12} />
            <span className="font-semibold text-gray-700">Alert Center</span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-orange-50 text-primary-orange border border-orange-100">
              <ShieldAlert size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-800 leading-tight">
                Alert Center
              </h1>
              <p className="text-xs text-gray-500">
                Live security notifications, hardware alerts, and sensor events
              </p>
            </div>
          </div>
        </div>

        {/* Header Action Controls */}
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
            onClick={() => refetch()}
            disabled={isFetching}
            className="p-2 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors shadow-xs"
            title="Refresh"
          >
            <RotateCw size={16} className={isFetching ? "animate-spin text-primary-orange" : ""} />
          </button>
        </div>
      </div>

      {/* Filter Chips Bar */}
      <div className="bg-white p-3 rounded-xl shadow-xs border border-gray-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-gray-400 mr-1 flex items-center gap-1">
            <Filter size={13} />
            Filter:
          </span>
          {[
            { label: "All Alerts", key: "ALL" },
            { label: "Sensor Alerts", key: "SENSORS" },
            { label: "Pull Alarm (Tamper)", key: "PULL" },
            { label: "Over Speed", key: "SPEED" },
            { label: "SOS Alert", key: "SOS" },
            { label: "Vibration / Shock", key: "VIBRATION" },
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => setFilterType(item.key)}
              className={`px-3 py-1 text-xs rounded-lg font-medium transition-all ${
                filterType === item.key
                  ? "bg-primary-orange text-white shadow-xs font-semibold"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Overspeed Banner Button */}
        <Link
          to="/dashboard/alert/overspeed"
          className="text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1 rounded-lg border border-red-200 transition-colors flex items-center gap-1"
        >
          <Gauge size={13} />
          <span>Open Overspeed Analytics &rarr;</span>
        </Link>
      </div>

      {/* Alerts Content */}
      {isLoading ? (
        <div className="bg-white p-12 rounded-xl text-center text-gray-400 text-xs">
          Loading alerts...
        </div>
      ) : error ? (
        <div className="bg-white p-12 rounded-xl text-center flex flex-col items-center">
          <AlertTriangle size={36} className="text-primary-orange mb-2" />
          <h3 className="font-bold text-gray-800 text-sm">Unable to load alerts</h3>
          <p className="text-xs text-gray-400 mt-1">Please try refreshing the page.</p>
        </div>
      ) : filteredAlarms.length === 0 ? (
        <div className="bg-white p-12 rounded-xl text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mb-2">
            <CheckCircle2 size={28} />
          </div>
          <h3 className="text-sm font-bold text-gray-800">No Alerts Found</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {filterType === "ALL"
              ? "No alerts recorded for your vehicles yet."
              : `No ${filterType} alerts match your current filter.`}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-xs border border-gray-100 divide-y divide-gray-100 overflow-hidden">
          {filteredAlarms.map((alarm, idx) => (
            <div
              key={`${alarm.device_id}-${alarm.device_time}-${idx}`}
              className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-gray-50/60 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`h-3 w-3 rounded-full shrink-0 ${severityDotClass(
                    alarm.alarm_code
                  )} shadow-xs`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-gray-800 truncate">
                      {alarm.alarm_label}
                    </p>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-gray-100 text-gray-600">
                      {alarm.alarm_code}
                    </span>
                    {["ACC", "POWER", "BATTERY", "RELAY", "DOOR", "TOWING", "TAMPER", "PULL", "VIBRATION", "SOS", "TEMP", "FUEL"].some(k => String(alarm.alarm_code || alarm.type || "").toUpperCase().includes(k) || String(alarm.alarm_label || "").toUpperCase().includes(k)) && (
                      <Link
                        to={`/dashboard/vehicles/sensors?imei=${alarm.imei || alarm.device_id || ""}`}
                        className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-orange-100 text-[#FE8D1C] hover:underline"
                        title="View Live Sensor Telemetry"
                      >
                        Sensors →
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-400 mt-0.5">
                    <span className="font-medium text-gray-600">
                      {alarm.registration_no || alarm.imei}
                    </span>
                    <span>&bull;</span>
                    <span>IMEI: {alarm.imei}</span>
                    {alarm.speed > 0 && (
                      <>
                        <span>&bull;</span>
                        <span className="text-red-500 font-semibold">{alarm.speed} km/h</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-xs font-medium text-gray-600 block">
                  {formatAlarmTime(alarm.device_time)}
                </span>
                <span className="text-[10px] text-gray-400 uppercase tracking-wider">
                  GPS Fixed
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
