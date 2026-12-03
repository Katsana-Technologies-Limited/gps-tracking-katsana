import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Copy,
  Check,
  Trash2,
  Share2,
  Clock,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import useCustomerVehicle from "../../hooks/useCustomerVehicle";

const STORAGE_KEY = "katsana_location_share_list_v1";

// Format timestamp as: "03 Dec 2026 | 01:10 pm" in Asia/Dhaka (UTC+6)
function formatShareDateTime(isoOrMs) {
  if (!isoOrMs) return "-";
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return "-";
  const datePart = d.toLocaleDateString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = d
    .toLocaleTimeString("en-US", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toLowerCase();
  return `${datePart} | ${timePart}`;
}

// Convert Date/ISO to input[type="datetime-local"] value in Asia/Dhaka (UTC+6)
function toDhakaDateTimeLocal(isoOrMs) {
  const ms = isoOrMs ? new Date(isoOrMs).getTime() : Date.now();
  if (Number.isNaN(ms)) return "";
  const shifted = new Date(ms + 6 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

// Convert input[type="datetime-local"] (Asia/Dhaka) back to UTC ISO string
function fromDhakaDateTimeLocal(localStr) {
  if (!localStr) return new Date().toISOString();
  const parsed = new Date(`${localStr}:00+06:00`);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function loadStoredShares() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredShares(list) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

const DURATION_PRESETS = [
  { label: "1 Hour", minutes: 60 },
  { label: "3 Hours", minutes: 180 },
  { label: "6 Hours", minutes: 360 },
  { label: "12 Hours", minutes: 720 },
  { label: "24 Hours", minutes: 1440 },
];

const LocationShareList = () => {
  const { data: customerVehicles = [], isLoading: vehiclesLoading } = useCustomerVehicle();

  const [shares, setShares] = useState(() => loadStoredShares());
  const [searchTerm, setSearchTerm] = useState("");
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [currentPage, setCurrentPage] = useState(1);
  const [copiedId, setCopiedId] = useState(null);

  // Modal state (Create / Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingShare, setEditingShare] = useState(null);
  const [selectedImei, setSelectedImei] = useState("");
  const [startLocal, setStartLocal] = useState("");
  const [expiryLocal, setExpiryLocal] = useState("");
  const [isActiveForm, setIsActiveForm] = useState(true);

  // Keep vehicle names & subscription numbers fresh against latest live customerVehicles
  const vehicleByImei = useMemo(() => {
    const map = new Map();
    for (const v of customerVehicles || []) {
      const imei = String(v?.imei || v?.vts_device?.imei || "").trim();
      if (imei) map.set(imei, v);
    }
    return map;
  }, [customerVehicles]);

  useEffect(() => {
    saveStoredShares(shares);
  }, [shares]);

  // Enriched rows (strictly belonging to current user's vehicles when available)
  const enrichedShares = useMemo(() => {
    const hasVehicles = vehicleByImei.size > 0;
    return shares
      .filter((s) => !hasVehicles || !s.imei || vehicleByImei.has(String(s.imei).trim()))
      .map((s) => {
        const liveVeh = s.imei ? vehicleByImei.get(String(s.imei).trim()) : null;
        const subscriptionId =
          liveVeh?.subscription_number ||
          liveVeh?.subscription_id ||
          s.subscriptionId ||
          "-";
        const vehicleName =
          liveVeh?.vehicle_name ||
          liveVeh?.registration_no ||
          liveVeh?.name ||
          s.vehicleName ||
          "";
        const lat = liveVeh?.lat ?? liveVeh?.vts_device?.lat ?? s.lat ?? null;
        const lng = liveVeh?.lng ?? liveVeh?.vts_device?.lng ?? s.lng ?? null;
        const isExpired = s.expiryTime ? new Date(s.expiryTime).getTime() < Date.now() : false;
        return {
          ...s,
          subscriptionId,
          vehicleName,
          lat,
          lng,
          isExpired,
        };
      });
  }, [shares, vehicleByImei]);

  // Search filter
  const filteredShares = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return enrichedShares;
    return enrichedShares.filter((item) => {
      return (
        String(item.subscriptionId || "").toLowerCase().includes(q) ||
        String(item.vehicleName || "").toLowerCase().includes(q) ||
        String(item.imei || "").toLowerCase().includes(q) ||
        formatShareDateTime(item.startTime).toLowerCase().includes(q) ||
        formatShareDateTime(item.expiryTime).toLowerCase().includes(q)
      );
    });
  }, [enrichedShares, searchTerm]);

  // Pagination
  const totalItems = filteredShares.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedShares = useMemo(() => {
    const startIdx = (safePage - 1) * rowsPerPage;
    return filteredShares.slice(startIdx, startIdx + rowsPerPage);
  }, [filteredShares, safePage, rowsPerPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, rowsPerPage]);

  const buildShareUrl = (item) => {
    if (item.lat && item.lng) {
      return `https://www.google.com/maps?q=${item.lat},${item.lng}`;
    }
    return `${window.location.origin}/dashboard/vehicles/current-location?imei=${encodeURIComponent(item.imei || "")}`;
  };

  const handleToggleActive = (id) => {
    setShares((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextActive = !item.active;
        toast.success(nextActive ? "Location share activated" : "Location share paused");
        return { ...item, active: nextActive };
      })
    );
  };

  const handleCopyLink = async (item) => {
    const url = buildShareUrl(item);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(item.id);
      toast.success("Location share link copied!");
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const openCreateModal = () => {
    const defaultVeh = (customerVehicles || [])[0];
    const nowMs = Date.now();
    setEditingShare(null);
    setSelectedImei(String(defaultVeh?.imei || defaultVeh?.vts_device?.imei || ""));
    setStartLocal(toDhakaDateTimeLocal(nowMs));
    setExpiryLocal(toDhakaDateTimeLocal(nowMs + 60 * 60 * 1000));
    setIsActiveForm(true);
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingShare(item);
    setSelectedImei(String(item.imei || ""));
    setStartLocal(toDhakaDateTimeLocal(item.startTime));
    setExpiryLocal(toDhakaDateTimeLocal(item.expiryTime));
    setIsActiveForm(Boolean(item.active));
    setModalOpen(true);
  };

  const applyDurationPreset = (minutes) => {
    const baseMs = startLocal
      ? new Date(fromDhakaDateTimeLocal(startLocal)).getTime()
      : Date.now();
    setExpiryLocal(toDhakaDateTimeLocal(baseMs + minutes * 60 * 1000));
  };

  const handleSaveModal = (e) => {
    e.preventDefault();
    if (!selectedImei) {
      toast.error("Please select a vehicle");
      return;
    }
    const startIso = fromDhakaDateTimeLocal(startLocal);
    const expiryIso = fromDhakaDateTimeLocal(expiryLocal);
    if (new Date(expiryIso).getTime() <= new Date(startIso).getTime()) {
      toast.error("Expiry time must be after start time");
      return;
    }

    const veh = vehicleByImei.get(selectedImei);
    const subscriptionId =
      veh?.subscription_number || veh?.subscription_id || `KAT-${selectedImei.slice(-5)}`;
    const vehicleName =
      veh?.vehicle_name || veh?.registration_no || veh?.name || "";
    const lat = veh?.lat ?? veh?.vts_device?.lat ?? null;
    const lng = veh?.lng ?? veh?.vts_device?.lng ?? null;

    if (editingShare) {
      setShares((prev) =>
        prev.map((s) =>
          s.id === editingShare.id
            ? {
                ...s,
                imei: selectedImei,
                subscriptionId,
                vehicleName,
                lat,
                lng,
                startTime: startIso,
                expiryTime: expiryIso,
                active: isActiveForm,
              }
            : s
        )
      );
      toast.success("Location share updated");
    } else {
      const newEntry = {
        id: `loc_share_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        imei: selectedImei,
        subscriptionId,
        vehicleName,
        lat,
        lng,
        startTime: startIso,
        expiryTime: expiryIso,
        active: isActiveForm,
        createdAt: new Date().toISOString(),
      };
      setShares((prev) => [newEntry, ...prev]);
      toast.success("Location share created");
    }

    setModalOpen(false);
    setEditingShare(null);
  };

  const handleDeleteShare = (id) => {
    setShares((prev) => prev.filter((s) => s.id !== id));
    setModalOpen(false);
    setEditingShare(null);
    toast.success("Location share removed");
  };

  // Pagination numbers to display
  const pageNumbers = useMemo(() => {
    const pages = [];
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    let end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let p = start; p <= end; p++) pages.push(p);
    return pages;
  }, [safePage, totalPages]);

  const showingFrom = totalItems === 0 ? 0 : (safePage - 1) * rowsPerPage + 1;
  const showingTo = Math.min(safePage * rowsPerPage, totalItems);

  return (
    <div className="space-y-4 pb-6 font-manrope">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] sm:text-2xl font-bold text-[#1e293b] tracking-tight">
          Location Share List
        </h1>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#fe8e1c] hover:bg-[#e57c0f] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Share Location</span>
        </button>
      </div>

      {/* Search Bar (matching reference pill-rounded white search box) */}
      <div className="relative w-full sm:w-72 md:w-80">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search"
          className="w-full bg-white text-sm text-gray-700 placeholder:text-gray-400 rounded-xl pl-4 pr-10 py-2.5 border border-gray-100 shadow-[0_1px_3px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-[#fe8e1c]/30 focus:border-[#fe8e1c]/50 transition"
        />
        <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>

      {/* Main White Card Container */}
      <div className="bg-white rounded-2xl shadow-[0_2px_12px_rgba(15,23,42,0.05)] border border-gray-100/80 p-4 sm:p-5 flex flex-col justify-between min-h-[460px]">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[720px] border-separate border-spacing-y-1.5">
            <thead>
              <tr className="bg-[#FFF8E6] text-[#1e293b] text-[13px] font-semibold">
                <th className="py-3.5 pl-4 pr-3 text-left rounded-l-lg w-16 font-semibold">
                  Sl.
                </th>
                <th className="py-3.5 px-3 text-left font-semibold">
                  Subscription ID
                </th>
                <th className="py-3.5 px-3 text-left font-semibold">
                  Vehicle Name
                </th>
                <th className="py-3.5 px-3 text-left font-semibold">
                  Start Time
                </th>
                <th className="py-3.5 px-3 text-left font-semibold">
                  Expiry Time
                </th>
                <th className="py-3.5 pl-3 pr-5 text-right rounded-r-lg w-40 font-semibold">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {paginatedShares.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-20 text-center">
                    <div className="flex flex-col items-center justify-center gap-2.5 text-gray-400">
                      <div className="w-12 h-12 rounded-2xl bg-[#FFF8E6] text-[#fe8e1c] flex items-center justify-center">
                        <Share2 className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-medium text-gray-600">
                        {searchTerm
                          ? "No matching location shares found"
                          : "No active location shares yet"}
                      </p>
                      {!searchTerm && (
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FFF8E6] hover:bg-[#fe8e1c] text-[#d97706] hover:text-white text-xs font-semibold transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Create Location Share
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedShares.map((item, idx) => {
                  const sl = (safePage - 1) * rowsPerPage + idx + 1;
                  const isOn = Boolean(item.active) && !item.isExpired;
                  return (
                    <tr
                      key={item.id}
                      className="bg-[#F8FAFC]/80 hover:bg-[#FFFDF5] text-[13px] text-[#334155] transition-colors"
                    >
                      <td className="py-4 pl-4 pr-3 rounded-l-lg font-medium text-gray-600">
                        {sl}
                      </td>
                      <td className="py-4 px-3 font-medium text-[#1e293b]">
                        {item.subscriptionId}
                      </td>
                      <td className="py-4 px-3 font-medium text-[#334155]">
                        {item.vehicleName || "-"}
                      </td>
                      <td className="py-4 px-3 text-[#334155] whitespace-nowrap">
                        {formatShareDateTime(item.startTime)}
                      </td>
                      <td className="py-4 px-3 whitespace-nowrap">
                        <span
                          className={
                            item.isExpired
                              ? "text-rose-500 font-medium"
                              : "text-[#334155]"
                          }
                        >
                          {formatShareDateTime(item.expiryTime)}
                        </span>
                      </td>
                      <td className="py-4 pl-3 pr-5 rounded-r-lg">
                        <div className="flex items-center justify-end gap-4">
                          {/* Pill Toggle Switch (matching reference toggle) */}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isOn}
                            title={
                              item.isExpired
                                ? "Share expired — click edit to extend"
                                : isOn
                                ? "Active — click to pause"
                                : "Paused — click to activate"
                            }
                            onClick={() => handleToggleActive(item.id)}
                            className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                              isOn ? "bg-[#FEF0C7]" : "bg-gray-200"
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform shadow-xs ${
                                isOn
                                  ? "translate-x-5.5 bg-[#fe8e1c]"
                                  : "translate-x-1 bg-gray-400"
                              }`}
                            />
                          </button>

                          {/* Copy Share Link */}
                          <button
                            type="button"
                            title="Copy Share Link"
                            onClick={() => handleCopyLink(item)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-[#fe8e1c] hover:bg-orange-50 transition cursor-pointer"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>

                          {/* Edit Pencil Action (matching reference) */}
                          <button
                            type="button"
                            title="Edit Location Share"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-[#1e293b] hover:bg-gray-100 transition cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Warm Progress Accent Track (matching reference bottom yellow/amber bar) */}
        <div className="mt-6 pt-2">
          <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-[#facc15] to-[#fe8e1c] rounded-full transition-all duration-300"
              style={{
                width:
                  totalPages <= 1
                    ? "92%"
                    : `${Math.max(15, Math.round((safePage / totalPages) * 100))}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Footer Pagination Bar (exact layout matching reference screenshot) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 px-0.5">
        {/* Left: Rows visible + Showing X of Y */}
        <div className="flex items-center gap-3 text-xs sm:text-[13px] text-gray-600">
          <span>Rows visible</span>
          <select
            value={rowsPerPage}
            onChange={(e) => setRowsPerPage(Number(e.target.value))}
            className="bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs sm:text-[13px] font-medium text-gray-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#fe8e1c]/30 cursor-pointer"
          >
            {[10, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <span className="text-gray-500">
            {totalItems === 0
              ? "Showing 0 of 0"
              : showingFrom === showingTo
              ? `Showing ${showingTo} of ${totalItems}`
              : `Showing ${showingFrom}-${showingTo} of ${totalItems}`}
          </span>
        </div>

        {/* Right: Prev / Page Numbers / Next */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="w-8 h-8 rounded-lg bg-white border border-gray-100 shadow-2xs flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {pageNumbers.map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => setCurrentPage(pageNum)}
              className={`w-8 h-8 rounded-lg text-xs font-semibold flex items-center justify-center transition cursor-pointer ${
                pageNum === safePage
                  ? "bg-[#fe8e1c] text-white shadow-xs"
                  : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {pageNum}
            </button>
          ))}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="w-8 h-8 rounded-lg bg-white border border-gray-100 shadow-2xs flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Create / Edit Location Share Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-[#FFF8E6] border-b border-amber-100">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#fe8e1c]" />
                <h2 className="text-base font-bold text-[#1e293b]">
                  {editingShare ? "Edit Location Share" : "Share Vehicle Location"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-gray-500 hover:bg-amber-100/60 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 space-y-4">
              {/* Vehicle Select */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Vehicle
                </label>
                <select
                  value={selectedImei}
                  onChange={(e) => setSelectedImei(e.target.value)}
                  disabled={vehiclesLoading}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#fe8e1c]/40 focus:border-[#fe8e1c]"
                >
                  <option value="">Select a vehicle...</option>
                  {(customerVehicles || []).map((v) => {
                    const imei = String(v?.imei || v?.vts_device?.imei || "");
                    const subNo = v?.subscription_number || v?.subscription_id || "";
                    const vName = v?.vehicle_name || v?.registration_no || imei;
                    return (
                      <option key={imei} value={imei}>
                        {subNo ? `${subNo} — ${vName}` : vName}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Start Time */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Start Time (Bangladesh Time)
                </label>
                <input
                  type="datetime-local"
                  value={startLocal}
                  onChange={(e) => setStartLocal(e.target.value)}
                  required
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#fe8e1c]/40 focus:border-[#fe8e1c]"
                />
              </div>

              {/* Expiry Time + Quick Presets */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Expiry Time (Bangladesh Time)
                </label>
                <input
                  type="datetime-local"
                  value={expiryLocal}
                  onChange={(e) => setExpiryLocal(e.target.value)}
                  required
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#fe8e1c]/40 focus:border-[#fe8e1c]"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {DURATION_PRESETS.map((p) => (
                    <button
                      key={p.minutes}
                      type="button"
                      onClick={() => applyDurationPreset(p.minutes)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF8E6] hover:bg-[#fe8e1c] text-[#b45309] hover:text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      <Clock className="w-3 h-3" />
                      +{p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Toggle */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-semibold text-gray-600">
                  Share Active
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActiveForm}
                  onClick={() => setIsActiveForm((v) => !v)}
                  className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors cursor-pointer ${
                    isActiveForm ? "bg-[#FEF0C7]" : "bg-gray-200"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                      isActiveForm
                        ? "translate-x-5.5 bg-[#fe8e1c]"
                        : "translate-x-1 bg-gray-400"
                    }`}
                  />
                </button>
              </div>

              {/* Share Link Preview when editing */}
              {editingShare && (
                <div className="rounded-xl bg-gray-50 border border-gray-100 p-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-gray-500 truncate">
                    {buildShareUrl(editingShare)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(editingShare)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-[#fe8e1c] hover:bg-white transition cursor-pointer"
                      title="Copy Link"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={buildShareUrl(editingShare)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg text-gray-500 hover:text-[#fe8e1c] hover:bg-white transition"
                      title="Open Map Link"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                {editingShare ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteShare(editingShare.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#fe8e1c] hover:bg-[#e57c0f] shadow-xs transition cursor-pointer"
                  >
                    {editingShare ? "Save Changes" : "Create Share"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LocationShareList;
