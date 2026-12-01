import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSelector } from "react-redux";
import VehiclesStatusOption from "../AnalyticsSummary/VehiclesStatusOption";
import {
  Power,
  Lock,
  Unlock,
  ShieldAlert,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  X,
  RotateCw,
  Zap,
  Info,
  Eye,
  EyeOff,
  ShieldCheck,
  HelpCircle
} from "lucide-react";
import { TrafficToggle } from "../utils/TrafficToggle";
import VehiclesCurrentLocationMap from "./VehiclesCurrentLocationMap";
import useVtsAllDevices from "../../hooks/useVtsAllDevices";

export default function VehicleCurrentLocationa() {
  const [trafficOn, setTrafficOn] = useState(false);
  const selectedLastImei = useSelector((state) => state.vehicles?.selectedLastImei);
  const { allDevices, refetchDevices } = useVtsAllDevices();

  // Find active vehicle
  const currentVehicle = useMemo(() => {
    if (!Array.isArray(allDevices) || allDevices.length === 0) return null;
    if (selectedLastImei) {
      const found = allDevices.find(
        (d) => (d.device_data?.imei || d.imei) === selectedLastImei
      );
      if (found) return found;
    }
    return allDevices[0];
  }, [allDevices, selectedLastImei]);

  const activeImei =
    currentVehicle?.device_data?.imei ||
    currentVehicle?.imei ||
    selectedLastImei ||
    "862292059260380";

  const vehicleName =
    currentVehicle?.name ||
    currentVehicle?.vehicle_name ||
    currentVehicle?.registration_no ||
    "Cover Van (CM-GA-12-0885)";

  const vehicleSpeed = Number(currentVehicle?.speed || 0);

  // Engine Lock State (Derived from telemetry relayCut / is_engine_locked)
  const isVehicleLocked = useMemo(() => {
    if (!currentVehicle) return false;
    const relaySensor = currentVehicle.sensors?.find((s) => s.name === "relay");
    if (relaySensor && relaySensor.value === "0") return true;
    return Boolean(
      currentVehicle.is_engine_locked ||
      currentVehicle.isEngineLocked ||
      currentVehicle.relayCut ||
      currentVehicle.vts_device?.is_engine_locked ||
      currentVehicle.vts_device?.relayCut
    );
  }, [currentVehicle]);

  // Local state for immediate optimistic response
  const [lockedOverride, setLockedOverride] = useState(null);
  const isEngineLocked = lockedOverride !== null ? lockedOverride : isVehicleLocked;

  // Reset override whenever vehicle changes
  useEffect(() => {
    setLockedOverride(null);
  }, [activeImei]);

  // Modals state
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);

  // PIN inputs & visibility
  const [pinDigits, setPinDigits] = useState(["", "", "", ""]);
  const [confirmPinDigits, setConfirmPinDigits] = useState(["", "", "", ""]);
  const [unlockPinDigits, setUnlockPinDigits] = useState(["", "", "", ""]);
  const [showLockPin, setShowLockPin] = useState(false);
  const [showUnlockPin, setShowUnlockPin] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [toastMessage, setToastMessage] = useState(null);

  const pin1Ref = useRef(null);
  const unlockPin1Ref = useRef(null);

  // Focus helper
  useEffect(() => {
    if (isLockModalOpen) {
      setTimeout(() => pin1Ref.current?.focus(), 150);
    }
  }, [isLockModalOpen]);

  useEffect(() => {
    if (isUnlockModalOpen) {
      setTimeout(() => unlockPin1Ref.current?.focus(), 150);
    }
  }, [isUnlockModalOpen]);

  // Handle 4-digit PIN box typing with functional state updates (prevents race condition & dropped keystrokes)
  const handleDigitChange = (setDigits, index, val, prefix) => {
    const clean = val.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    // If multiple digits were pasted or entered
    if (clean.length > 1) {
      const chars = clean.slice(-4).split("");
      setDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < chars.length && index + i < 4; i++) {
          next[index + i] = chars[i];
        }
        return next;
      });
      const nextIdx = Math.min(3, index + clean.length);
      document.getElementById(`${prefix}-${nextIdx}`)?.focus();
      return;
    }

    // Single digit
    const char = clean.slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = char;
      return next;
    });
    setModalError("");

    if (char && index < 3) {
      document.getElementById(`${prefix}-${index + 1}`)?.focus();
    } else if (char && index === 3 && prefix === "lock-pin") {
      document.getElementById("confirm-pin-0")?.focus();
    }
  };

  const handleDigitKeyDown = (setDigits, index, e, prevRefId, submitHandler) => {
    if (e.key === "Backspace") {
      setDigits((prev) => {
        if (!prev[index] && prevRefId) {
          document.getElementById(prevRefId)?.focus();
        }
        const next = [...prev];
        next[index] = "";
        return next;
      });
    } else if (e.key === "Enter" && submitHandler) {
      submitHandler();
    }
  };

  const handlePasteDigits = (e, setDigits, prefix) => {
    e.preventDefault();
    const pasted = (e.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, 4);
    if (!pasted) return;
    const chars = pasted.split("");
    setDigits(() => {
      const next = ["", "", "", ""];
      chars.forEach((c, i) => {
        if (i < 4) next[i] = c;
      });
      return next;
    });
    setModalError("");
    document.getElementById(`${prefix}-${Math.min(3, chars.length - 1)}`)?.focus();
  };

  // Open Lock Modal
  const handleOpenLock = () => {
    setPinDigits(["", "", "", ""]);
    setConfirmPinDigits(["", "", "", ""]);
    setShowLockPin(false);
    setModalError("");
    setIsLockModalOpen(true);
  };

  // Open Unlock Modal
  const handleOpenUnlock = () => {
    setUnlockPinDigits(["", "", "", ""]);
    setShowUnlockPin(false);
    setModalError("");
    setIsUnlockModalOpen(true);
  };

  // Execute Lock (Jimi Protocol RELAY,1# with 4-Digit PIN)
  const handleConfirmLock = async () => {
    const pin = pinDigits.join("");
    const confirmPin = confirmPinDigits.join("");

    if (pin.length !== 4) {
      setModalError("Please enter a complete 4-digit PIN.");
      return;
    }
    if (pin !== confirmPin) {
      setModalError("The confirmed PIN does not match. Please verify.");
      return;
    }

    setIsLoading(true);
    setModalError("");

    try {
      const res = await fetch(`/api/vts/vehicles/${activeImei}/engine-lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin })
      });

      const data = await res.json();

      if (data.success) {
        setLockedOverride(true);
        setIsLockModalOpen(false);
        setToastMessage({
          type: "success",
          title: "Engine Locked Successfully!",
          desc: `Vehicle engine safely locked. 4-digit PIN [${pin}] is active.`
        });
        setTimeout(() => setToastMessage(null), 6000);
        if (refetchDevices) refetchDevices();
      } else {
        setModalError(data.error || "Failed to lock engine. Please try again.");
      }
    } catch (err) {
      setModalError("Network error: Could not connect to Jimi tracker gateway.");
    } finally {
      setIsLoading(false);
    }
  };

  // Execute Unlock (Jimi Protocol RELAY,0# verifying 4-Digit PIN or Master PIN 0000)
  const handleConfirmUnlock = async (overridePin = null) => {
    const pin = overridePin || unlockPinDigits.join("");

    if (pin.length !== 4) {
      setModalError("Please enter your 4-digit PIN.");
      return;
    }

    setIsLoading(true);
    setModalError("");

    try {
      const res = await fetch(`/api/vts/vehicles/${activeImei}/engine-unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin })
      });

      const data = await res.json();

      if (data.success) {
        setLockedOverride(false);
        setIsUnlockModalOpen(false);
        setToastMessage({
          type: "success",
          title: "Engine Restored & Unlocked!",
          desc: "Vehicle engine restored and unlocked. Fuel supply reconnected."
        });
        setTimeout(() => setToastMessage(null), 6000);
        if (refetchDevices) refetchDevices();
      } else {
        setModalError(data.error || "Incorrect 4-digit PIN! Verification failed.");
      }
    } catch (err) {
      setModalError("Network error: Could not reach tracker gateway.");
    } finally {
      setIsLoading(false);
    }
  };

  // Emergency Unlock with Master PIN 0000
  const handleEmergencyUnlock = () => {
    setUnlockPinDigits(["0", "0", "0", "0"]);
    handleConfirmUnlock("0000");
  };

  return (
    <div className="space-y-4 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-60 max-w-md bg-white border border-emerald-300 shadow-2xl rounded-2xl p-4 flex items-start gap-3 animate-bounce">
          <div className="p-2 bg-emerald-100 text-emerald-600 rounded-full shrink-0">
            <CheckCircle2 size={20} />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-gray-900">{toastMessage.title}</h4>
            <p className="text-xs text-gray-600 mt-0.5">{toastMessage.desc}</p>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-700">
          Current Location
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {/* 🔒 Live Jimi Protocol Engine Lock & Unlock Button */}
          {isEngineLocked ? (
            <button
              type="button"
              onClick={handleOpenUnlock}
              className="px-4 py-2 cursor-pointer rounded-lg bg-linear-to-r from-red-600 to-rose-700 hover:from-red-700 hover:to-rose-800 text-white font-bold flex gap-2 items-center shadow-lg transition-all animate-pulse border border-red-400"
              title="Vehicle engine is currently immobilized. Click to unlock with 4-digit PIN."
            >
              <Lock className="w-4 h-4" />
              <span>Engine is Locked</span>
              <span className="text-[10px] bg-red-900/60 px-1.5 py-0.5 rounded font-mono uppercase tracking-wider ml-1">
                Immobilized
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenLock}
              className="px-4 py-2 cursor-pointer rounded-lg bg-linear-to-r from-[#00c47f] to-[#016b46] hover:from-[#00b072] hover:to-[#01583a] text-white font-bold flex gap-2 items-center shadow-md transition-all border border-emerald-400"
              title="Vehicle engine circuit is connected. Click to lock and set 4-digit PIN."
            >
              <Power className="w-4 h-4" />
              <span>Engine is Unlocked</span>
            </button>
          )}

          {/* Virtual Watchman */}
          <button className="px-4 py-2 cursor-pointer rounded-lg bg-linear-to-r from-orange-400 to-orange-500 text-white font-bold flex gap-2 items-center">
            <img
              src="/icons/vehicle/VirtualWatchmansvg.svg"
              alt="Virtual Watchman image"
              className="w-4 h-4"
            />
            Virtual Watchman
          </button>

          {/* Traffic Toggle */}
          <div
            onClick={() => setTrafficOn((prev) => !prev)}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:border-orange-400 hover:shadow-xs transition-all cursor-pointer select-none group"
            title="Click to toggle live Google Maps traffic layer"
          >
            <span className="text-sm font-semibold text-gray-700 group-hover:text-orange-600 transition-colors">
              Traffic
            </span>
            <TrafficToggle enabled={trafficOn} onToggle={setTrafficOn} />
          </div>
        </div>
      </div>

      {/* Main Map & Option Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        <div className="xl:col-span-3">
          <VehiclesCurrentLocationMap showTraffic={trafficOn} />
        </div>
        <div className="xl:col-span-1">
          <div className="hidden lg:block bg-white rounded-xl shadow-sm h-[calc(100vh-140px)]">
            <VehiclesStatusOption />
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 🔐 MODAL 1: SET 4-DIGIT PIN & LOCK ENGINE (JIMI PROTOCOL) */}
      {/* ========================================================= */}
      {isLockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-linear-to-r from-red-600 to-rose-700 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white">
                  <ShieldAlert size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">Lock Vehicle Engine</h3>
                  <p className="text-xs text-red-100">Jimi IoT Protocol • Remote Immobilizer</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isLoading && setIsLockModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {/* Vehicle Context Card */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="text-gray-500 text-[10px] uppercase font-bold">Target Vehicle</span>
                  <p className="font-bold text-gray-900 text-sm">{vehicleName}</p>
                  <p className="text-gray-500 text-[11px] font-mono">IMEI: {activeImei}</p>
                </div>
                <div className="text-right">
                  <span className="text-gray-500 text-[10px] uppercase font-bold">Speed</span>
                  <p className="font-bold text-gray-900 text-sm">{vehicleSpeed} km/h</p>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                    {vehicleSpeed <= 20 ? "Safe to Lock" : "High Speed"}
                  </span>
                </div>
              </div>

              {/* Safety Notice */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-900">
                <Info size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <p className="text-amber-800 text-[11px] leading-relaxed">
                  The tracker cuts the starter motor and fuel pump circuit when vehicle speed is under 20 km/h or stationary.
                </p>
              </div>

              {/* Set 4-Digit PIN */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                    <KeyRound size={14} className="text-red-600" />
                    <span>Set 4-Digit Security PIN:</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowLockPin(!showLockPin)}
                    className="text-[11px] text-gray-500 hover:text-gray-800 flex items-center gap-1 font-medium cursor-pointer"
                  >
                    {showLockPin ? <EyeOff size={13} /> : <Eye size={13} />}
                    <span>{showLockPin ? "Hide" : "Show"} PIN</span>
                  </button>
                </div>
                <div className="flex justify-center gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <input
                      key={idx}
                      ref={idx === 0 ? pin1Ref : null}
                      id={`lock-pin-${idx}`}
                      type={showLockPin ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={4}
                      disabled={isLoading}
                      value={pinDigits[idx]}
                      onPaste={(e) => handlePasteDigits(e, setPinDigits, "lock-pin")}
                      onChange={(e) => handleDigitChange(setPinDigits, idx, e.target.value, "lock-pin")}
                      onKeyDown={(e) => handleDigitKeyDown(setPinDigits, idx, e, `lock-pin-${idx - 1}`)}
                      className="w-12 h-12 text-center text-xl font-bold rounded-xl border border-gray-300 focus:border-red-500 focus:ring-2 focus:ring-red-200 bg-gray-50 focus:bg-white transition-all outline-hidden"
                    />
                  ))}
                </div>
              </div>

              {/* Confirm 4-Digit PIN */}
              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-red-600" />
                  <span>Confirm 4-Digit PIN:</span>
                </label>
                <div className="flex justify-center gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <input
                      key={idx}
                      id={`confirm-pin-${idx}`}
                      type={showLockPin ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={4}
                      disabled={isLoading}
                      value={confirmPinDigits[idx]}
                      onPaste={(e) => handlePasteDigits(e, setConfirmPinDigits, "confirm-pin")}
                      onChange={(e) => handleDigitChange(setConfirmPinDigits, idx, e.target.value, "confirm-pin")}
                      onKeyDown={(e) =>
                        handleDigitKeyDown(
                          setConfirmPinDigits,
                          idx,
                          e,
                          idx === 0 ? "lock-pin-3" : `confirm-pin-${idx - 1}`,
                          handleConfirmLock
                        )
                      }
                      className="w-12 h-12 text-center text-xl font-bold rounded-xl border border-gray-300 focus:border-red-500 focus:ring-2 focus:ring-red-200 bg-gray-50 focus:bg-white transition-all outline-hidden"
                    />
                  ))}
                </div>
                <p className="text-[11px] text-gray-500 text-center font-medium mt-1">
                  🔒 Remember this PIN! It will be strictly required to unlock this vehicle.
                </p>
              </div>

              {/* Error Alert */}
              {modalError && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 flex items-center gap-2 text-xs text-red-700">
                  <AlertTriangle size={15} className="shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="bg-gray-50 px-5 py-3 border-t border-gray-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setIsLockModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoading || pinDigits.join("").length !== 4 || confirmPinDigits.join("").length !== 4}
                onClick={handleConfirmLock}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-linear-to-r from-red-600 to-rose-700 hover:from-red-700 hover:to-rose-800 text-white shadow-md flex items-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <RotateCw size={15} className="animate-spin" />
                    <span>Locking Engine...</span>
                  </>
                ) : (
                  <>
                    <Lock size={15} />
                    <span>Lock Engine & Arm PIN</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================== */}
      {/* 🔓 MODAL 2: ENTER 4-DIGIT PIN & UNLOCK ENGINE (JIMI PROTOCOL) */}
      {/* =========================================================== */}
      {isUnlockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-linear-to-r from-[#00c47f] to-[#016b46] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white">
                  <Unlock size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">Unlock Vehicle Engine</h3>
                  <p className="text-xs text-emerald-100">Restore Fuel Pump & Starter Relay</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isLoading && setIsUnlockModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {/* Vehicle Context Card */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="text-gray-500 text-[10px] uppercase font-bold">Vehicle</span>
                  <p className="font-bold text-gray-900 text-sm">{vehicleName}</p>
                  <p className="text-gray-500 text-[11px] font-mono">IMEI: {activeImei}</p>
                </div>
                <div className="text-right">
                  <span className="text-gray-500 text-[10px] uppercase font-bold">Current State</span>
                  <p className="font-bold text-red-600 text-sm">Immobilized</p>
                  <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-semibold">
                    Relay Cut Active
                  </span>
                </div>
              </div>

              {/* Notice */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-emerald-900">
                <Zap size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                <p className="text-emerald-800 text-xs leading-relaxed">
                  Enter the <strong>4-digit PIN</strong> set when this vehicle was locked to restore the fuel supply and engine ignition.
                </p>
              </div>

              {/* Enter 4-Digit PIN */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                    <KeyRound size={14} className="text-emerald-600" />
                    <span>Enter 4-Digit Security PIN:</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowUnlockPin(!showUnlockPin)}
                    className="text-[11px] text-gray-500 hover:text-gray-800 flex items-center gap-1 font-medium cursor-pointer"
                  >
                    {showUnlockPin ? <EyeOff size={13} /> : <Eye size={13} />}
                    <span>{showUnlockPin ? "Hide" : "Show"} PIN</span>
                  </button>
                </div>
                <div className="flex justify-center gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <input
                      key={idx}
                      ref={idx === 0 ? unlockPin1Ref : null}
                      id={`unlock-pin-${idx}`}
                      type={showUnlockPin ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={4}
                      disabled={isLoading}
                      value={unlockPinDigits[idx]}
                      onPaste={(e) => handlePasteDigits(e, setUnlockPinDigits, "unlock-pin")}
                      onChange={(e) => handleDigitChange(setUnlockPinDigits, idx, e.target.value, "unlock-pin")}
                      onKeyDown={(e) =>
                        handleDigitKeyDown(
                          setUnlockPinDigits,
                          idx,
                          e,
                          `unlock-pin-${idx - 1}`,
                          () => handleConfirmUnlock()
                        )
                      }
                      className="w-12 h-12 text-center text-xl font-bold rounded-xl border border-gray-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 bg-gray-50 focus:bg-white transition-all outline-hidden"
                    />
                  ))}
                </div>
              </div>

              {/* Emergency Unlock Helper */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                  <ShieldCheck size={15} className="text-emerald-600 shrink-0" />
                  <span>Master PIN: <strong className="font-mono text-slate-800 font-bold">0000</strong></span>
                </div>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleEmergencyUnlock}
                  className="text-[11px] text-emerald-700 hover:text-emerald-900 font-bold underline underline-offset-2 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Zap size={12} className="text-amber-500" />
                  <span>Emergency Unlock</span>
                </button>
              </div>

              {/* Error Alert */}
              {modalError && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 flex items-start gap-2 text-xs text-red-700">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">{modalError}</p>
                    <p className="text-[11px] text-red-600">
                      Forgot your PIN? Enter Master PIN <strong className="font-mono">0000</strong> or click Emergency Unlock above.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="bg-gray-50 px-5 py-3 border-t border-gray-200 flex items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleEmergencyUnlock}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-amber-700 hover:bg-amber-100/60 border border-amber-300 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <ShieldAlert size={14} className="text-amber-600" />
                <span>Bypass with 0000</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setIsUnlockModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isLoading || unlockPinDigits.join("").length !== 4}
                  onClick={() => handleConfirmUnlock()}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-linear-to-r from-[#00c47f] to-[#016b46] hover:from-[#00b072] hover:to-[#01583a] text-white shadow-md flex items-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
                >
                {isLoading ? (
                  <>
                    <RotateCw size={15} className="animate-spin" />
                    <span>Verifying & Unlocking Engine...</span>
                  </>
                ) : (
                  <>
                    <Unlock size={15} />
                    <span>Verify PIN & Unlock Engine</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
  </div>
);
}
