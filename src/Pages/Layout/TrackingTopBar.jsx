/* eslint-disable no-unused-vars */
import { useState, useRef, useEffect } from "react";
import {
  Archive,
  CarFront,
  Headset,
  Menu,
  Bell,
  BellOff,
  AlertTriangle,
  ArrowRight,
  User,
  Zap,
  Battery,
  ShieldAlert,
  Cpu,
} from "lucide-react";
import { Link } from "react-router-dom";
import LogoutButton from "./LogoutButton";
import useDataQuery from "../../hooks/useDataQuery";
import useAlertNotificationsSetting from "../../hooks/useAlertNotificationsSetting";
import { useAxios } from "../../hooks/useAxios";

const IconBell = () => (
  <svg
    className="h-7 w-7 text-orange-500"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
    />
  </svg>
);

const IconSearch = () => (
  <svg
    className="h-5 w-5 text-slate-400"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z"
    />
  </svg>
);

const TrackingTopBar = ({ onMenuClick }) => {
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const profileRef = useRef(null);
  const notificationsRef = useRef(null);
  const { alertsEnabled, toggleAlertsEnabled } = useAlertNotificationsSetting();
  const axiosUrl = useAxios();

  const { data: alarmData, refetch: refetchAlarms } = useDataQuery(
    ["topbar-alarms"],
    "/api/vts/customer/alarms",
    true,
    {
      refetchInterval: 10000,
      refetchIntervalInBackground: false,
      staleTime: 4000,
    }
  );

  const alarms = Array.isArray(alarmData?.alarms) ? alarmData.alarms : [];
  const activeAlertsCount = alarms.filter((a) => !a.resolved).length;

  const handleResolveAll = async () => {
    try {
      await axiosUrl.post("/api/vts/alarms/resolve-all");
      refetchAlarms();
    } catch (e) {
      console.warn("Resolve all alarms error:", e);
    }
  };

  useEffect(() => {
    function onDoc(e) {
      if (
        showProfile &&
        profileRef.current &&
        !profileRef.current.contains(e.target)
      ) {
        setShowProfile(false);
      }
      if (
        showNotifications &&
        notificationsRef.current &&
        !notificationsRef.current.contains(e.target)
      ) {
        setShowNotifications(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [showProfile, showNotifications]);

  return (
    <div className="bg-white rounded-xl px-2 sm:px-4 shadow-[0_2px_8px_0_rgba(16,30,54,0.08)] py-1.5 mb-4 w-full lg:w-2/3 ml-auto flex items-center justify-between">
      <div className="flex items-center">
        <button
          className="lg:hidden mr-2 p-2 rounded-md hover:bg-orange-50 text-orange-500 focus:outline-none"
          onClick={onMenuClick}
          aria-label="Open sidebar menu"
        >
          <Menu size={26} />
        </button>
        <div className="hidden md:flex items-center gap-2">
          <button className="flex cursor-pointer items-center gap-2 text-gray-600 border border-gray-200 py-1.5 px-3 rounded-lg bg-white transition text-sm font-medium mr-2">
            <CarFront size={19} className="text-orange-500" />
            Assign Vehicle
          </button>
          <button className="flex cursor-pointer items-center gap-2 text-gray-600 border border-gray-200 py-1.5 px-3 rounded-lg bg-white transition text-sm font-medium">
            <Archive size={19} className="text-orange-500" />
            My Favorites
          </button>
        </div>
      </div>
      <div className="flex-1 flex items-center mx-2">
        <div className="relative w-full max-w-xs hidden sm:block">
          <input
            type="search"
            placeholder="Search Here"
            className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-700 placeholder-slate-400 focus:outline-none focus:border-orange-400 text-sm"
          />
          <span className="absolute left-2 top-1/2 -translate-y-1/2">
            <IconSearch />
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 ml-auto">
        {/* Alert Notifications ON / OFF Toggle */}
        <button
          type="button"
          onClick={toggleAlertsEnabled}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer shadow-2xs ${
            alertsEnabled
              ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
              : "bg-gray-100 text-gray-500 border-gray-300 hover:bg-gray-200"
          }`}
          title={
            alertsEnabled
              ? "Alert Notifications: ON (Click to turn OFF)"
              : "Alert Notifications: OFF (Click to turn ON)"
          }
        >
          {alertsEnabled ? (
            <Bell size={13} className="text-emerald-600 animate-pulse" />
          ) : (
            <BellOff size={13} className="text-gray-400" />
          )}
          <span className="hidden sm:inline">Alerts:</span>
          <span className="font-bold">{alertsEnabled ? "ON" : "OFF"}</span>
        </button>

        {/* Notifications Dropdown & Bell */}
        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={() => setShowNotifications((v) => !v)}
            className="relative rounded-full cursor-pointer hover:bg-orange-50 text-orange-500 p-1.5 transition flex items-center justify-center focus:outline-none"
            title={
              activeAlertsCount > 0
                ? `${activeAlertsCount} Unresolved Alerts`
                : "Alert Notifications"
            }
          >
            <IconBell />
            {activeAlertsCount > 0 && (
              <span className="absolute top-0 right-0 flex h-4 min-w-[16px] items-center justify-center px-1 text-[10px] font-extrabold text-white bg-red-500 rounded-full border-2 border-white shadow-xs">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-60"></span>
                <span className="relative">
                  {activeAlertsCount > 99 ? "99+" : activeAlertsCount}
                </span>
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-gray-200 z-50 overflow-hidden font-hind animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="p-3 bg-linear-to-r from-orange-500 to-amber-500 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell size={16} />
                  <span className="font-bold text-sm">Alert Notifications</span>
                  {activeAlertsCount > 0 && (
                    <span className="bg-white text-orange-600 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                      {activeAlertsCount} Active
                    </span>
                  )}
                </div>
                {activeAlertsCount > 0 && (
                  <button
                    onClick={handleResolveAll}
                    className="text-[11px] bg-white/20 hover:bg-white/30 text-white px-2 py-0.5 rounded cursor-pointer transition font-medium"
                    title="Mark all active alerts as resolved"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 scrollbar-thin">
                {alarms.length === 0 ? (
                  <div className="p-6 text-center text-gray-400 text-xs">
                    No active notifications
                  </div>
                ) : (
                  alarms.slice(0, 6).map((a) => {
                    const code = String(a.alarm_code || a.type || "").toUpperCase();
                    const lbl = String(a.alarm_label || "").toLowerCase();
                    const isHarshBrake = code.includes("BRAK");
                    const isHarshAccel = code.includes("ACCEL");
                    const isSpeed = code.includes("SPEED");
                    const isSensor = ["ACC", "POWER", "BATTERY", "RELAY", "DOOR", "TOWING", "TAMPER", "PULL", "VIBRATION", "SOS", "TEMP", "FUEL"].some(k => code.includes(k) || lbl.includes(k.toLowerCase())) || Boolean(a.sensorType || a.sensorAlert);

                    const targetUrl = isHarshBrake
                      ? "/dashboard/alert/harsh-brake"
                      : isHarshAccel
                      ? "/dashboard/alert/harsh-acceleration"
                      : isSpeed
                      ? "/dashboard/alert/overspeed"
                      : isSensor
                      ? `/dashboard/vehicles/sensors?imei=${a.imei || a.device_id || ""}`
                      : "/dashboard/alert";

                    const getAlertIcon = () => {
                      if (code.includes("ACC") || code.includes("POWER") || code.includes("RELAY")) return <Zap size={15} />;
                      if (code.includes("BATTERY")) return <Battery size={15} />;
                      if (code.includes("TAMPER") || code.includes("PULL") || code.includes("TOWING") || code.includes("SOS")) return <ShieldAlert size={15} />;
                      if (isSensor) return <Cpu size={15} />;
                      return <AlertTriangle size={15} />;
                    };

                    return (
                      <Link
                        key={a.id}
                        to={targetUrl}
                        onClick={() => setShowNotifications(false)}
                        className={`p-3 flex items-start gap-2.5 hover:bg-orange-50/60 transition block ${
                          !a.resolved ? "bg-amber-50/30" : ""
                        }`}
                      >
                        <div
                          className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                            !a.resolved
                              ? isSensor
                                ? "bg-orange-100 text-[#FE8D1C]"
                                : "bg-red-100 text-red-600"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {getAlertIcon()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-xs text-gray-800 truncate">
                              {a.registration_no || a.device_id || "Vehicle"}
                            </span>
                            <div className="flex items-center gap-1">
                              {isSensor && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-orange-100 text-[#FE8D1C]">
                                  Sensor
                                </span>
                              )}
                              {a.speed > 0 && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-gray-100 text-gray-600 font-semibold">
                                  {Math.round(a.speed)} km/h
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-gray-600 truncate mt-0.5">
                            {a.alarm_label || "Vehicle Alert"}
                          </p>
                          <span className="text-[10px] text-gray-400">
                            {a.device_time
                              ? new Date(a.device_time).toLocaleTimeString(
                                  "en-GB",
                                  {
                                    timeZone: "Asia/Dhaka",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    hour12: true,
                                  }
                                )
                              : "-"}
                          </span>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>

              <div className="p-2.5 border-t border-gray-100 bg-gray-50 text-center">
                <Link
                  to="/dashboard/alert"
                  onClick={() => setShowNotifications(false)}
                  className="text-xs font-bold text-primary-orange hover:text-orange-600 flex items-center justify-center gap-1"
                >
                  <span>Open Full Alert Center</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          )}
        </div>

        <button className="rounded-full cursor-pointer hover:bg-orange-50 text-orange-500 p-1.5 transition">
          <Headset />
        </button>
        <div className="ml-1 relative" ref={profileRef}>
          <img
            src="/sddefault.jpg"
            alt="User Avatar"
            className="w-8 h-8 cursor-pointer rounded-full border border-slate-200 shadow-sm"
            onClick={() => setShowProfile((v) => !v)}
          />
          {showProfile && (
            <div className="absolute right-0 mt-2 w-36 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
              <Link
                to="/dashboard/user-management/your-profile"
                className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-orange-50 text-gray-700 font-medium"
                onClick={() => setShowProfile(false)}
              >
                <User size={18} className="text-orange-500" />
                Profile
              </Link>
              <div className="border-t border-gray-200">
                <LogoutButton collapsed={false} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TrackingTopBar;
