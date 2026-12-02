import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Zap,
  Battery,
  Radio,
  Satellite,
  Gauge,
  Compass,
  Milestone,
  Activity,
  Flame,
  Thermometer,
  DoorClosed,
  Shield,
  ShieldAlert,
  AlertTriangle,
  BellRing,
  BellOff,
  RotateCw,
  Search,
  Cpu,
  Layers,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Volume2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { toast } from "sonner";
import useAlertNotificationsSetting from "../../hooks/useAlertNotificationsSetting";
import { playEmergencyAlertSound } from "../common/AlertNotificationDropdown";

export default function VehicleSensors() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const paramImei = searchParams.get("imei") || "";

  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());
  const [loading, setLoading] = useState(true);

  // Sensor Notifications settings & interactive testing state
  const { alertsEnabled, toggleAlertsEnabled } = useAlertNotificationsSetting();
  const [showTestMenu, setShowTestMenu] = useState(false);
  const [showEventsLog, setShowEventsLog] = useState(false);
  const [vehicleAlarms, setVehicleAlarms] = useState([]);

  // Fetch all subscribed vehicles and their sensors
  const fetchTelemetry = async () => {
    try {
      const res = await fetch("/api/vts/customer/subscriptions", {
        headers: { "Cache-Control": "no-cache" }
      });
      if (!res.ok) throw new Error("Failed to fetch vehicle subscriptions");
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setVehicles(list);

      if (list.length > 0) {
        if (paramImei) {
          const match = list.find((v) => String(v.imei).trim() === String(paramImei).trim());
          setSelectedVehicle(match || list[0]);
        } else if (!selectedVehicle) {
          setSelectedVehicle(list[0]);
        } else {
          // Refresh current vehicle
          const updated = list.find((v) => String(v.imei).trim() === String(selectedVehicle.imei).trim());
          if (updated) setSelectedVehicle(updated);
        }
      }
      setLastRefreshed(new Date());

      // Also fetch alarms/notifications history for this vehicle
      try {
        const alarmsRes = await fetch("/api/vts/customer/alarms", {
          headers: { "Cache-Control": "no-cache" }
        });
        if (alarmsRes.ok) {
          const alarmsData = await alarmsRes.json();
          const allAlarms = Array.isArray(alarmsData.alarms) ? alarmsData.alarms : [];
          setVehicleAlarms(allAlarms);
        }
      } catch (e) {}
    } catch (err) {
      console.error("[VehicleSensors] Error loading telematics:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerTestSensor = async (type, title, label) => {
    setShowTestMenu(false);
    try {
      localStorage.removeItem("vts_alert_sound_muted");
      await playEmergencyAlertSound();

      toast.error(title, {
        description: `${selectedVehicle?.vehicle_name || selectedVehicle?.name || "Vehicle"}: ${label}`,
        duration: 8000,
        action: {
          label: "View Sensors",
          onClick: () => {
            navigate(`/dashboard/vehicles/sensors?imei=${selectedVehicle?.imei || ""}`);
          }
        }
      });

      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, {
          body: `${selectedVehicle?.vehicle_name || selectedVehicle?.name || "Vehicle"}: ${label}`,
          icon: "/favicon.ico"
        });
      }
    } catch (e) {
      console.warn("[Test Sensor Alert error]", e);
    }
  };

  useEffect(() => {
    fetchTelemetry();
  }, [paramImei]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchTelemetry();
    }, 5000);
    return () => clearInterval(interval);
  }, [autoRefresh, selectedVehicle?.imei]);

  const rawSensors = selectedVehicle?.sensors || selectedVehicle?.vts_device?.sensors || [];

  // Group categories
  const categories = [
    "All",
    "Installed & Active",
    "Engine & Power",
    "Connectivity & GPS",
    "Motion & Telematics",
    "Security & Safety",
    "Peripherals & Accessories"
  ];

  const filteredSensors = rawSensors.filter((s) => {
    const matchesCat =
      selectedCategory === "All" ||
      (selectedCategory === "Installed & Active" && s.installed !== false) ||
      (selectedCategory === "Peripherals & Accessories" && (s.category === "Peripherals & Diagnostics" || s.installed === false)) ||
      s.category === selectedCategory ||
      (selectedCategory === "Engine & Power" && ["acc", "ignition", "voltage", "battery", "charging", "relay"].includes(s.name)) ||
      (selectedCategory === "Connectivity & GPS" && ["gsm", "satellites", "gps_fix"].includes(s.name)) ||
      (selectedCategory === "Motion & Telematics" && ["speed", "course", "odometer", "motion", "idling"].includes(s.name)) ||
      (selectedCategory === "Security & Safety" && ["defense", "tamper", "sos", "vibration", "towing"].includes(s.name));

    const matchesSearch =
      searchQuery === "" ||
      (s.label && s.label.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.name && s.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.text && s.text.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.source_protocol && s.source_protocol.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesCat && matchesSearch;
  });

  const getSensorIcon = (sensor) => {
    const name = sensor.name || sensor.id;
    switch (name) {
      case "acc":
      case "ignition":
        return <Zap className="w-5 h-5" />;
      case "voltage":
        return <Cpu className="w-5 h-5" />;
      case "battery":
        return <Battery className="w-5 h-5" />;
      case "charging":
        return <Zap className="w-5 h-5" />;
      case "relay":
        return <Layers className="w-5 h-5" />;
      case "gsm":
        return <Radio className="w-5 h-5" />;
      case "satellites":
      case "gps_fix":
        return <Satellite className="w-5 h-5" />;
      case "speed":
        return <Gauge className="w-5 h-5" />;
      case "course":
        return <Compass className="w-5 h-5" />;
      case "odometer":
        return <Milestone className="w-5 h-5" />;
      case "motion":
      case "idling":
        return <Activity className="w-5 h-5" />;
      case "fuel":
        return <Flame className="w-5 h-5" />;
      case "temperature":
        return <Thermometer className="w-5 h-5" />;
      case "door":
        return <DoorClosed className="w-5 h-5" />;
      case "defense":
        return <Shield className="w-5 h-5" />;
      case "tamper":
        return <ShieldAlert className="w-5 h-5" />;
      case "sos":
        return <BellRing className="w-5 h-5" />;
      case "vibration":
      case "towing":
      case "harsh_driving":
        return <AlertTriangle className="w-5 h-5" />;
      default:
        return <Cpu className="w-5 h-5" />;
    }
  };

  const getStatusBadge = (sensor) => {
    if (sensor.installed === false) {
      return (
        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-gray-100 text-gray-500 border border-gray-200">
          Not Installed
        </span>
      );
    }
    switch (sensor.status) {
      case "active":
      case "ok":
        return <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700">Normal</span>;
      case "warning":
        return <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-700">Warning</span>;
      case "alert":
        return <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-rose-100 text-rose-700">Alert</span>;
      case "inactive":
      default:
        return <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-600">Inactive</span>;
    }
  };

  const isOnline = selectedVehicle?.online === "online";

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-screen">
      {/* Top Navigation & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors cursor-pointer"
            title="Go Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">Jimi IoT Device Sensors</h1>
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-orange-100 text-[#FE8D1C] border border-orange-200">
                Protocol V3.2 / GT06
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Live hardware sensor telemetry, digital IO wire states, and peripheral readings
            </p>
          </div>
        </div>

        {/* Vehicle Selection & Live Status */}
        <div className="flex flex-wrap items-center gap-3">
          {vehicles.length > 1 && (
            <select
              value={selectedVehicle?.imei || ""}
              onChange={(e) => {
                const target = vehicles.find((v) => String(v.imei) === e.target.value);
                if (target) setSelectedVehicle(target);
              }}
              className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 font-medium focus:outline-none focus:border-[#FE8D1C]"
            >
              {vehicles.map((v) => (
                <option key={v.imei} value={v.imei}>
                  {v.vehicle_name || v.name || v.imei} ({v.imei})
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => fetchTelemetry()}
            className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-orange-50 hover:text-[#FE8D1C] text-gray-600 transition-colors flex items-center gap-1.5 text-sm font-medium cursor-pointer"
            title="Refresh now"
          >
            <RotateCw className="w-4 h-4" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
              autoRefresh
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-gray-100 text-gray-600 border border-gray-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${autoRefresh ? "bg-emerald-500 animate-pulse" : "bg-gray-400"}`}></span>
            {autoRefresh ? "Live (5s)" : "Paused"}
          </button>
        </div>
      </div>

      {/* Selected Vehicle Banner Card */}
      {selectedVehicle && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 md:p-5 shadow-sm mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-[#FE8D1C]">
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-gray-900">
                    {selectedVehicle.vehicle_name || selectedVehicle.name || "Vehicle"}
                  </h2>
                  <span
                    className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                      isOnline ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {isOnline ? "Connected (Online)" : "Disconnected (Offline)"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 mt-1">
                  <span>IMEI: <strong className="text-gray-700">{selectedVehicle.imei}</strong></span>
                  <span>•</span>
                  <span>Model: <strong className="text-gray-700">{selectedVehicle.model || "Jimi IoT Tracker"}</strong></span>
                  <span>•</span>
                  <span>Speed: <strong className="text-gray-700">{Math.round(selectedVehicle.speed || 0)} km/h</strong></span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    Updated: {lastRefreshed.toLocaleTimeString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-gray-100">
              <div className="bg-gray-50 rounded-lg p-2.5 text-center border border-gray-100">
                <span className="text-[10px] uppercase font-bold text-gray-400">Ignition (ACC)</span>
                <p className={`text-sm font-bold ${
                  rawSensors.find((s) => s.name === "acc")?.value === "1"
                    ? "text-emerald-600"
                    : "text-gray-700"
                }`}>
                  {rawSensors.find((s) => s.name === "acc")?.text || "OFF"}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-2.5 text-center border border-gray-100">
                <span className="text-[10px] uppercase font-bold text-gray-400">Backup Batt</span>
                <p className="text-sm font-bold text-gray-800">
                  {rawSensors.find((s) => s.name === "battery")?.text || "100%"}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-2.5 text-center border border-gray-100">
                <span className="text-[10px] uppercase font-bold text-gray-400">Satellites</span>
                <p className="text-sm font-bold text-gray-800">
                  {rawSensors.find((s) => s.name === "satellites")?.text || (isOnline ? "Active" : "0 Sats (Offline)")}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-2.5 text-center border border-gray-100">
                <span className="text-[10px] uppercase font-bold text-gray-400">Engine Relay</span>
                <p className={`text-sm font-bold ${
                  rawSensors.find((s) => s.name === "relay")?.value === "0"
                    ? "text-rose-600"
                    : "text-emerald-700"
                }`}>
                  {rawSensors.find((s) => s.name === "relay")?.text || "Connected (Normal)"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🔔 Sensor Notifications Bar */}
      {selectedVehicle && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs mb-6 font-hind">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`p-2.5 rounded-xl border ${
                  alertsEnabled
                    ? "bg-orange-50 border-orange-200 text-[#FE8D1C]"
                    : "bg-gray-100 border-gray-200 text-gray-400"
                }`}
              >
                <BellRing className={`w-5 h-5 ${alertsEnabled ? "animate-pulse" : ""}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900">Sensor Notifications</h3>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                      alertsEnabled ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {alertsEnabled ? "Active & Sound Enabled" : "Notifications Disabled"}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Receives audible siren chimes, desktop alerts, and instant toast notifications for Ignition ON/OFF, Power Cut, Towing, Tamper, and Shock.
                </p>
              </div>
            </div>

            {/* Notification Control Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleAlertsEnabled}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  alertsEnabled
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                    : "bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200"
                }`}
                title="Toggle Sensor Notifications"
              >
                {alertsEnabled ? <BellRing className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                <span>{alertsEnabled ? "Notifications: ON" : "Notifications: OFF"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEventsLog(!showEventsLog)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  showEventsLog
                    ? "bg-orange-50 text-[#FE8D1C] border-orange-300"
                    : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Sensor Log ({vehicleAlarms.filter(a => String(a.imei || "").trim() === String(selectedVehicle?.imei || "").trim()).length})</span>
                {showEventsLog ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {/* Test Sensor Alert Trigger Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowTestMenu(!showTestMenu)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FE8D1C] hover:bg-orange-600 text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  title="Simulate a sensor notification event"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Test Sensor Alert</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {showTestMenu && (
                  <div className="absolute right-0 mt-1 w-64 bg-white border border-gray-200 rounded-xl shadow-xl z-30 p-1.5 text-xs animate-in fade-in slide-in-from-top-1 duration-150">
                    <span className="px-2.5 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                      Simulate Sensor Event:
                    </span>
                    <button
                      onClick={() => handleTriggerTestSensor("ACC_ON", "Ignition ON Detected!", "Vehicle Engine Started (ACC Wire ON)")}
                      className="w-full text-left px-2.5 py-2 hover:bg-orange-50 rounded-lg text-gray-700 font-medium flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Ignition ON Notification</span>
                    </button>
                    <button
                      onClick={() => handleTriggerTestSensor("POWER_CUT", "External Power Cut Alert!", "Main Power Disconnected (Running on Internal Battery)")}
                      className="w-full text-left px-2.5 py-2 hover:bg-orange-50 rounded-lg text-gray-700 font-medium flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Zap className="w-3.5 h-3.5 text-rose-500" />
                      <span>Power Cut Notification</span>
                    </button>
                    <button
                      onClick={() => handleTriggerTestSensor("TAMPER", "Anti-Tamper Device Removal Alert!", "Base Sensor Detached / Device Removed")}
                      className="w-full text-left px-2.5 py-2 hover:bg-orange-50 rounded-lg text-gray-700 font-medium flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                      <span>Tamper Removal Alert</span>
                    </button>
                    <button
                      onClick={() => handleTriggerTestSensor("TOWING", "Unauthorized Towing Alert!", "Vehicle Moving with Ignition OFF")}
                      className="w-full text-left px-2.5 py-2 hover:bg-orange-50 rounded-lg text-gray-700 font-medium flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      <span>Unauthorized Towing Alert</span>
                    </button>
                    <button
                      onClick={() => handleTriggerTestSensor("VIBRATION", "Vibration / Shock Detected!", "Internal G-Sensor Motion Alert")}
                      className="w-full text-left px-2.5 py-2 hover:bg-orange-50 rounded-lg text-gray-700 font-medium flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Activity className="w-3.5 h-3.5 text-rose-500" />
                      <span>Shock / Vibration Alert</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Collapsible Sensor Event Notifications Log */}
          {showEventsLog && (
            <div className="mt-4 pt-3 border-t border-gray-100">
              <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Recent Sensor Notification Events
              </h4>
              {vehicleAlarms.filter(a => String(a.imei || "").trim() === String(selectedVehicle?.imei || "").trim()).length === 0 ? (
                <p className="text-xs text-gray-400 py-3 text-center">
                  No sensor alert events recorded yet for this vehicle.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {vehicleAlarms
                    .filter(a => String(a.imei || "").trim() === String(selectedVehicle?.imei || "").trim())
                    .slice(0, 10)
                    .map((ev, idx) => (
                      <div
                        key={ev.id || idx}
                        className="flex items-center justify-between p-2 rounded-lg bg-gray-50 border border-gray-100 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${ev.resolved ? "bg-gray-400" : "bg-rose-500"}`}></span>
                          <span className="font-bold text-gray-800">{ev.label || ev.alarm_label || "Sensor Event"}</span>
                          <span className="text-[10px] font-mono px-1 rounded bg-white text-gray-600 border border-gray-200">
                            {ev.type || ev.alarm_code || "SENSOR"}
                          </span>
                        </div>
                        <span className="text-[11px] text-gray-500">
                          {ev.timestamp || ev.device_time
                            ? new Date(ev.timestamp || ev.device_time).toLocaleTimeString("en-GB", {
                                timeZone: "Asia/Dhaka",
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                                hour12: true,
                              })
                            : "-"}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-6">
        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? "bg-[#FE8D1C] text-white shadow-sm"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sensor or packet..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-[#FE8D1C]"
          />
        </div>
      </div>

      {/* Sensors Grid */}
      {filteredSensors.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <Cpu className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-gray-800">No sensors match your filter</h3>
          <p className="text-xs text-gray-500 mt-1">Try selecting 'All' or clearing your search keywords.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredSensors.map((sensor) => {
            const isInstalled = sensor.installed !== false;
            const isAlert = isInstalled && sensor.status === "alert";
            const isWarn = isInstalled && sensor.status === "warning";
            const isActive = isInstalled && (sensor.status === "active" || sensor.status === "ok");

            return (
              <div
                key={sensor.id || sensor.name}
                className={`bg-white rounded-xl border p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between ${
                  !isInstalled
                    ? "border-gray-200 bg-gray-50/60"
                    : isAlert
                    ? "border-rose-300 ring-1 ring-rose-200"
                    : isWarn
                    ? "border-amber-300"
                    : "border-gray-200"
                }`}
              >
                <div>
                  {/* Card Header: Icon + Category + Status */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`p-2 rounded-lg ${
                          !isInstalled
                            ? "bg-gray-100 text-gray-400"
                            : isAlert
                            ? "bg-rose-50 text-rose-600"
                            : isWarn
                            ? "bg-amber-50 text-amber-600"
                            : isActive
                            ? "bg-orange-50 text-[#FE8D1C]"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {getSensorIcon(sensor)}
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
                          {sensor.category || "Jimi Sensor"}
                        </span>
                        <h4 className="text-sm font-bold text-gray-800 leading-snug">
                          {sensor.label || sensor.name}
                        </h4>
                      </div>
                    </div>
                    {getStatusBadge(sensor)}
                  </div>

                  {/* Main Value Display */}
                  <div className="my-2">
                    <span className={`text-xl font-black tracking-tight ${
                      !isInstalled ? "text-gray-400 text-base font-semibold" : "text-gray-900"
                    }`}>
                      {sensor.text || sensor.value}
                    </span>
                    {isInstalled && sensor.unit && (
                      <span className="text-xs font-semibold text-gray-500 ml-1.5">{sensor.unit}</span>
                    )}
                    {!isInstalled && (
                      <p className="text-[11px] text-gray-400 mt-1">
                        Optional peripheral not physically attached
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer: Protocol Source & Technical Type */}
                <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                  <span className="font-mono bg-gray-50 px-1.5 py-0.5 rounded text-[10px] text-gray-600">
                    {sensor.source_protocol || "0x13 / 0x22"}
                  </span>
                  <span className="capitalize text-gray-400 text-[10px]">
                    {sensor.type || "telematics"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
