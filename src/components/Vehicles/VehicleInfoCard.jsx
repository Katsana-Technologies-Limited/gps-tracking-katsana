import { useState } from "react";
import { Link } from "react-router-dom";
import Vehiclespeed from "./Vehiclespeed";
import NearByLocation from "./NearByLocation";
import { MdFlashOn } from "react-icons/md";
import { LuClock } from "react-icons/lu";
import { IoCloseCircle } from "react-icons/io5";
import { HiOutlineCpuChip } from "react-icons/hi2";
import { IoChevronDown, IoChevronUp } from "react-icons/io5";
import VehicleActions from "./VehicleActions";
import { getVehicleCategoryIcon } from "../../utilits/vehicleIcons";

const VehicleInfoCard = ({ vehicle, onClose }) => {
  const [showSensors, setShowSensors] = useState(false);
  if (!vehicle) return null;
  const formatTime = (timeString) => {
    if (!timeString) return { formatted: "-", ago: "-" };
    const date = new Date(timeString);

    const formatted = date.toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    const ago = diffInSeconds < 0 ? 0 : diffInSeconds;

    return { formatted, ago };
  };

  const { formatted, ago } = formatTime(vehicle.time);

  const isOnline =
    vehicle.online === "online" ||
    vehicle.online === "ack" ||
    vehicle.vts_device?.online === "online";

  const isEngineActive = (() => {
    if (!isOnline) return false;
    if (vehicle.engine_status !== null && vehicle.engine_status !== undefined) {
      return (
        vehicle.engine_status === true ||
        vehicle.engine_status === "true" ||
        vehicle.engine_status === "on" ||
        vehicle.engine_status === 1 ||
        vehicle.engine_status === "1"
      );
    }
    if (vehicle.vts_device?.engine_status !== null && vehicle.vts_device?.engine_status !== undefined) {
      const es = vehicle.vts_device.engine_status;
      return es === true || es === "true" || es === "on" || es === 1 || es === "1";
    }
    if (vehicle.is_engine_on !== null && vehicle.is_engine_on !== undefined) {
      return (
        vehicle.is_engine_on === true ||
        vehicle.is_engine_on === "true" ||
        vehicle.is_engine_on === "on" ||
        vehicle.is_engine_on === 1
      );
    }
    if (vehicle.engine !== null && vehicle.engine !== undefined) {
      return vehicle.engine === "on" || vehicle.engine === true;
    }
    if (Array.isArray(vehicle.sensors)) {
      const accSensor = vehicle.sensors.find((s) => s.name === "acc");
      if (accSensor) {
        return accSensor.value === "1" || accSensor.value === 1 || accSensor.value === true;
      }
    }
    return Number(vehicle.speed || 0) > Number(vehicle.device_data?.min_moving_speed || 5);
  })();

  return (
    <div className="relative w-84 sm:w-96 max-w-[calc(100vw-36px)] max-h-full flex flex-col rounded-2xl shadow-2xl px-2.5 pt-6 pb-2 bg-white overflow-y-auto z-30 pointer-events-auto cursor-default">
      {/* ❌ Close Button (Red marked icon style) */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-1.5 right-0.5 z-50 bg-white rounded-full text-gray-400 hover:text-red-500 shadow-lg cursor-pointer transition-colors"
      >
        <IoCloseCircle size={32} />
      </button>

      {/* 🟡 Header */}
      <div className="bg-[#fe8d1ce1] text-white px-4 py-2 flex items-center justify-evenly rounded-sm mb-1">
        <div>
          <p className="text-sm font-semibold">{vehicle.vehicle_name || vehicle.name || "Vehicle"}</p>
          <p className="text-xs text-orange-100">{vehicle.imei ? `IMEI: ${vehicle.imei}` : ""}</p>
        </div>
        <img
          src={getVehicleCategoryIcon(vehicle)}
          className="w-8 h-8 object-contain"
          alt={vehicle?.category || vehicle?.vehicle_type_name || "vehicle icon"}
          onError={(e) => {
            e.target.src = "/icons/vehicle/top-car.svg";
          }}
        />
        <div>
          <p className="text-xs">{vehicle.company ?? "Katsana"}</p>
        </div>
      </div>
      <div className="px-1 py-1">
        <div className=" grid grid-cols-2 gap-1 mb-2">
          <div className="col-span-1">
            <Vehiclespeed speed={Math.round(isOnline ? (vehicle.speed ?? 0) : 0)} />
          </div>
          <div className=" col-span-1 flex flex-col items-start  bg-[#FFF9F4] rounded-sm w-full shadow-sm">
            <NearByLocation vehicleData={vehicle} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mb-2">
          <div
            className={`flex items-center gap-2 border ${
              isEngineActive
                ? "bg-[#F0F9F6]  border-[#E0F2EB]"
                : "bg-[#f3e2defa] border-[#dfcfccfa]"
            }  rounded-lg px-3 py-2 `}
          >
            <div
              className={`${
                isEngineActive
                  ? "bg-[#10B981]"
                  : "bg-[#b64f35fa]"
              } p-1 rounded-full text-white`}
            >
              <MdFlashOn size={16} />
            </div>
            <span className="text-sm font-semibold text-[#1F2937]">
              Engine Status:{" "}
              {isEngineActive ? "On" : "Off"}
            </span>
          </div>
          <div className="flex items-start gap-2 bg-[#FFFCEB] border border-[#FDF2D0] rounded-lg px-3 py-2">
            <div className="text-[#F59E0B] mt-0.5">
              <LuClock size={18} fill="#F59E0B" className="text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] font-bold text-[#1F2937] leading-tight">
                {formatted}
              </span>
              <span className="text-[11px] text-[#4B5563]">
                ({ago} seconds ago)
              </span>
            </div>
          </div>
        </div>

        {/* 📟 Jimi IoT Sensors Toggle & Quick Panel */}
        <div className="mt-2 mb-1">
          <button
            type="button"
            onClick={() => setShowSensors(!showSensors)}
            className="w-full flex items-center justify-between px-3 py-1.5 bg-orange-50/70 hover:bg-orange-100/70 border border-orange-200/80 rounded-lg text-xs font-semibold text-[#FE8D1C] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <HiOutlineCpuChip className="w-4 h-4 text-[#FE8D1C]" />
              <span>Jimi IoT Device Sensors ({Array.isArray(vehicle.sensors) ? vehicle.sensors.length : 23})</span>
            </div>
            {showSensors ? <IoChevronUp size={16} /> : <IoChevronDown size={16} />}
          </button>

          {showSensors && (
            <div className="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-2 max-h-52 overflow-y-auto">
              <div className="grid grid-cols-2 gap-1.5">
                {(Array.isArray(vehicle.sensors) ? vehicle.sensors : []).slice(0, 10).map((s) => (
                  <div key={s.name || s.id} className="bg-white border border-gray-100 rounded p-1.5 flex flex-col justify-between">
                    <span className="text-[10px] text-gray-500 font-medium truncate">{s.label || s.name}</span>
                    <div className="flex items-center justify-between mt-0.5">
                      <strong className={`text-xs font-bold truncate ${s.installed === false ? 'text-gray-400 font-normal text-[11px]' : 'text-gray-900'}`}>
                        {s.text || s.value}
                      </strong>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ml-1 ${
                        s.installed === false
                          ? 'bg-gray-300'
                          : s.status === 'alert'
                          ? 'bg-rose-500'
                          : s.status === 'warning'
                          ? 'bg-amber-500'
                          : s.status === 'active' || s.status === 'ok'
                          ? 'bg-emerald-500'
                          : 'bg-gray-400'
                      }`}></span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 pt-1.5 border-t border-gray-200 flex justify-between items-center text-[10px]">
                <span className="text-gray-400">Jimi IoT Protocol V3.2</span>
                <Link
                  to={`/dashboard/vehicles/sensors?imei=${vehicle.imei || ''}`}
                  className="font-bold text-[#FE8D1C] hover:underline"
                >
                  View All Sensors →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
      <VehicleActions vehicle={vehicle} />
    </div>
  );
};
export default VehicleInfoCard;
