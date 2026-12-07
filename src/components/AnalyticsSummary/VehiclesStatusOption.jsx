/* eslint-disable react-hooks/exhaustive-deps */
import { useMemo, useState, useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  setSelectedImeis,
  setSelectedLastImei,
} from "../../slices/vehiclesSlice";
import { Check, Loader2, Search } from "lucide-react";
import useCustomerVehicle from "../../hooks/useCustomerVehicle";
import useVtsAllDevices from "../../hooks/useVtsAllDevices";
import { getVehicleCategoryIcon } from "../../utilits/vehicleIcons";

const TABS = ["All", "Offline", "Online", "Suspended"];

const statusStyle = {
  Online: { border: "border-green-400", bg: "bg-white" },
  Offline: { border: "border-gray-200", bg: "bg-white" },
  Suspended: { border: "border-red-400", bg: "bg-white" },
};

const VehiclesStatusOption = ({ onStatsChange }) => {
  const dispatch = useDispatch();
  const reduxSelectedImeis = useSelector(
    (state) => state.vehicles.selectedImeis,
  );
  const selected = useMemo(
    () => (Array.isArray(reduxSelectedImeis) ? reduxSelectedImeis : []),
    [reduxSelectedImeis],
  );
  const selectedLastImei = useSelector(
    (state) => state.vehicles.selectedLastImei,
  );
  const [activeTab, setActiveTab] = useState("All");
  const [query, setQuery] = useState("");
  const isInitialMount = useRef(true);

  const { data: customerVehicles = [], isLoading } = useCustomerVehicle();
  const { allDevices } = useVtsAllDevices();

  const VEHICLES = useMemo(() => {
    return customerVehicles.map((v, index) => {
      const live = Array.isArray(allDevices)
        ? allDevices.find((d) => (d.device_data?.imei || d.imei) === v.imei)
        : null;

      const rawOnline = String(
        live?.online ?? v.vts_device?.online ?? v.online ?? ""
      ).toLowerCase();

      let status = "Unknown";
      if (v.suspended) status = "Suspended";
      else if (rawOnline === "online" || rawOnline === "ack") status = "Online";
      else if (rawOnline) status = "Offline";

      const vehicleImg = getVehicleCategoryIcon(v);

      const speedNum = Number(live?.speed ?? v?.speed ?? 0);
      let isEngineOn = Boolean(
        live?.is_engine_on ||
        live?.engine_status ||
        live?.engine === "on" ||
        v?.is_engine_on ||
        v?.engine_status ||
        v?.engine === "on" ||
        live?.acc ||
        speedNum > 0
      );
      if (!isEngineOn && Array.isArray(live?.sensors)) {
        const accSensor = live.sensors.find(
          (s) =>
            s.name?.toLowerCase() === "acc" ||
            s.name?.toLowerCase() === "ignition"
        );
        if (
          accSensor &&
          (accSensor.val === true ||
            String(accSensor.value) === "1" ||
            String(accSensor.value).toLowerCase() === "on")
        ) {
          isEngineOn = true;
        }
      }

      return {
        id: v.id ?? live?.id ?? index + 1,
        number: v.vehicle_name || v.name || v.plate_number || v.registration_no || v.subscription_number || v.imei || "-",
        reg: v.subscription_number || (v.imei ? `IMEI: ${v.imei}` : "-"),
        status,
        imei: v.imei,
        category: v.category || v.categorary || v.vehicle_type || "Car",
        vehicle_type_image: vehicleImg,
        speedNum,
        isEngineOn,
      };
    });
  }, [customerVehicles, allDevices]);

  const filteredVehicles = useMemo(() => {
    let list = VEHICLES;

    if (activeTab !== "All") {
      list = list.filter((v) => v.status === activeTab);
    }

    if (query) {
      list = list.filter(
        (v) =>
          v.number.toLowerCase().includes(query.toLowerCase()) ||
          v.reg.toLowerCase().includes(query.toLowerCase()),
      );
    }

    return list;
  }, [VEHICLES, activeTab, query]);

  // Initial selection: select all active (non-suspended) vehicles once on initial load,
  // and prune any stale or suspended IMEIs so maps/reports only query active vehicles.
  useEffect(() => {
    if (VEHICLES.length === 0) return;
    const validSet = new Set(
      VEHICLES.filter((v) => v.status !== "Suspended").map((v) => v.imei).filter(Boolean)
    );
    if (isInitialMount.current) {
      isInitialMount.current = false;
      if (selected.length === 0) {
        dispatch(setSelectedImeis(Array.from(validSet)));
        return;
      }
    }
    const pruned = selected.filter((im) => validSet.has(im));
    if (pruned.length !== selected.length) {
      dispatch(setSelectedImeis(pruned));
      if (selectedLastImei && !validSet.has(selectedLastImei)) {
        dispatch(setSelectedLastImei(pruned[pruned.length - 1] || null));
      }
    }
  }, [VEHICLES, selected, selectedLastImei, dispatch]);

  const allFilteredImeis = useMemo(() => {
    return filteredVehicles
      .filter((v) => v.status !== "Suspended")
      .map((v) => v.imei)
      .filter(Boolean);
  }, [filteredVehicles]);

  const isAllSelected = useMemo(() => {
    if (!allFilteredImeis.length) return false;
    return allFilteredImeis.every((im) => selected.includes(im));
  }, [allFilteredImeis, selected]);

  useEffect(() => {
    if (typeof onStatsChange === "function") {
      onStatsChange({
        selectedCount: selected.length,
        totalCount: VEHICLES.length,
      });
    }
  }, [selected.length, VEHICLES.length]);

  const toggleVehicle = (imei) => {
    if (!imei) return;
    const target = VEHICLES.find((v) => v.imei === imei);
    if (target?.status === "Suspended") return;
    const isCurrentlySelected = selected.includes(imei);
    const next = isCurrentlySelected
      ? selected.filter((item) => item !== imei)
      : [...selected, imei];
    dispatch(setSelectedImeis(next));
    if (!isCurrentlySelected) {
      dispatch(setSelectedLastImei(imei));
    } else if (selectedLastImei === imei) {
      dispatch(setSelectedLastImei(next[next.length - 1] || null));
    }
  };

  const toggleAll = () => {
    if (isAllSelected) {
      // Uncheck all currently visible / filtered vehicles
      const filteredSet = new Set(allFilteredImeis);
      const next = selected.filter((im) => !filteredSet.has(im));
      dispatch(setSelectedImeis(next));
      dispatch(setSelectedLastImei(null));
    } else {
      // Check all currently visible / filtered vehicles
      const next = Array.from(new Set([...selected, ...allFilteredImeis]));
      dispatch(setSelectedImeis(next));
      if (allFilteredImeis.length > 0) {
        dispatch(setSelectedLastImei(allFilteredImeis[0]));
      }
    }
  };

  return (
    <div className="h-full flex flex-col gap-3 p-3">
      <div className="flex gap-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 cursor-pointer text-xs rounded-lg font-medium transition ${
              activeTab === tab
                ? "bg-linear-to-r from-orange-400 to-orange-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-500">
          <img src="/icons/vehicle-car-svgrepo-com.png" alt="vehicle-car" />
        </span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Vehicle"
          className="w-full pl-9 pr-9 py-2 text-sm rounded-xl border border-gray-400 bg-white focus:outline-none focus:ring-1 focus:ring-orange-400"
        />
        <Search
          size={16}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
      </div>
      <div className="flex items-center justify-between text-sm text-gray-600">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isAllSelected}
            onChange={toggleAll}
            className="w-4 h-4 rounded text-orange-500 focus:ring-orange-400 cursor-pointer accent-orange-500"
          />
          <span className="font-medium">Select All</span>
        </label>
        <span className="text-xs text-gray-500">
          Selected: {selected.length} / {VEHICLES.length}
        </span>
      </div>
      <div className="text-xs text-gray-500">Group</div>
      <div className="flex flex-col gap-2 max-h-125 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent">
        {isLoading && customerVehicles.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-gray-500">
            <Loader2 size={16} className="animate-spin text-orange-500" />
            Loading vehicles...
          </div>
        ) : filteredVehicles.length === 0 ? (
          <div className="text-center py-8 text-xs text-gray-400">No vehicles available</div>
        ) : (
          filteredVehicles.map((v) => {
            const isSuspended = v.status === "Suspended";
            const isSelected = !isSuspended && selected.includes(v.imei);
            const style = statusStyle[v.status] || {
              border: "border-gray-200",
              bg: "bg-white",
            };

            return (
              <div
                key={v.id || v.imei}
                onClick={() => !isSuspended && toggleVehicle(v.imei)}
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border select-none transition ${
                  isSuspended
                    ? "bg-red-50/40 border-red-200 opacity-75 cursor-not-allowed"
                    : `${style.bg} cursor-pointer ${isSelected ? "border-orange-400 ring-1 ring-orange-400/30 shadow-xs" : "border-gray-200 hover:border-gray-300"}`
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={isSuspended}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => !isSuspended && toggleVehicle(v.imei)}
                    className="w-4 h-4 rounded text-orange-500 focus:ring-orange-400 cursor-pointer disabled:cursor-not-allowed accent-orange-500 shrink-0"
                  />
                  <div className="w-10 h-10 rounded bg-gray-100 flex items-center justify-center p-1 shrink-0">
                    <img
                      src={v?.vehicle_type_image || "/icons/vehicle/top-car.svg"}
                      alt={v.category || "vehicle"}
                      className="max-w-full max-h-full object-contain"
                      onError={(e) => {
                        e.target.src = "/icons/vehicle/top-car.svg";
                      }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-gray-800 truncate">
                        {v.number}
                      </span>
                      {v.status === "Suspended" ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-600">
                          Suspended
                        </span>
                      ) : v.status === "Offline" ? (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-400">
                          Offline
                        </span>
                      ) : v.isEngineOn ? (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                          {v.speedNum > 0 ? `${v.speedNum} km/h` : "0 km/h (Idle)"}
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-600">
                          Engine Off
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 truncate">{v.reg}</div>
                  </div>
                </div>
                {isSelected && <Check className="text-orange-500 shrink-0" size={18} />}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default VehiclesStatusOption;
