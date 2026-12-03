import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Clock, ExternalLink, Gauge, Power, ShieldAlert, Radio } from "lucide-react";
import useGoogleMaps from "../../hooks/useGoogleMaps";
import { getVehicleCategoryIcon } from "../../utilits/vehicleIcons";

function formatDhakaTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

const PublicLocationShare = () => {
  const { token } = useParams();
  const { isLoaded } = useGoogleMaps();
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);

  const mapDivRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/vts/public/share/${encodeURIComponent(token || "")}`);
        const data = await res.json();
        if (active) setPayload(data);
      } catch {
        if (active) setPayload({ active: false, reason: "error", message: "Unable to load live tracking link." });
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const id = window.setInterval(load, 5000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [token]);

  useEffect(() => {
    if (!isLoaded || !payload?.active || !payload?.vehicle || !mapDivRef.current || !window.google?.maps) return;
    const pos = { lat: Number(payload.vehicle.lat), lng: Number(payload.vehicle.lng) };
    if (Number.isNaN(pos.lat) || Number.isNaN(pos.lng)) return;

    if (!mapRef.current) {
      mapRef.current = new window.google.maps.Map(mapDivRef.current, {
        center: pos,
        zoom: 16,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });
    } else {
      mapRef.current.panTo(pos);
    }

    const iconUrl = getVehicleCategoryIcon({ category: payload.share?.category || "Car" });
    if (!markerRef.current) {
      markerRef.current = new window.google.maps.Marker({
        map: mapRef.current,
        position: pos,
        title: payload.share?.vehicleName || "Shared Vehicle",
        icon: {
          url: iconUrl,
          scaledSize: new window.google.maps.Size(42, 42),
          anchor: new window.google.maps.Point(21, 21),
        },
      });
    } else {
      markerRef.current.setPosition(pos);
    }
  }, [isLoaded, payload]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#eff2f8] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm p-6 text-sm text-gray-500">
          Loading live vehicle location...
        </div>
      </div>
    );
  }

  if (!payload?.active) {
    return (
      <div className="min-h-screen bg-[#eff2f8] flex items-center justify-center p-4 font-manrope">
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-8 max-w-md w-full text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 text-[#fe8e1c] flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#1e293b]">Location Share Unavailable</h1>
          <p className="text-sm text-gray-500">
            {payload?.message || "This live location share link has expired or been turned off."}
          </p>
          {payload?.share?.expiryTime && (
            <p className="text-xs text-gray-400">
              Expiry Time: {formatDhakaTime(payload.share.expiryTime)}
            </p>
          )}
        </div>
      </div>
    );
  }

  const { share, vehicle } = payload;
  const isOnline = vehicle?.online === "online";

  return (
    <div className="min-h-screen bg-[#eff2f8] flex flex-col font-manrope">
      {/* Top Info Bar */}
      <header className="bg-white border-b border-gray-100 px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Katsana" className="h-8 object-contain" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-[#1e293b]">{share.vehicleName}</h1>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF8E6] text-[#b45309]">
                {share.subscriptionId}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Live tracking valid until {formatDhakaTime(share.expiryTime)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold ${
              isOnline ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {isOnline ? "Online" : "Offline"}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 text-[#d97706] font-semibold">
            <Gauge className="w-3.5 h-3.5" />
            {Math.round(vehicle.speed || 0)} km/h
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold ${
              vehicle.engine_status ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            Engine {vehicle.engine_status ? "On" : "Off"}
          </span>
          <a
            href={`https://www.google.com/maps?q=${vehicle.lat},${vehicle.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fe8e1c] hover:bg-[#e57c0f] text-white font-semibold transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Google Maps
          </a>
        </div>
      </header>

      {/* Full-Height Live Map */}
      <div className="relative flex-1 min-h-[75vh]">
        <div ref={mapDivRef} className="absolute inset-0 w-full h-full" />
        <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur-xs rounded-xl shadow-md border border-gray-100 px-3.5 py-2 text-xs text-gray-600 flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-[#fe8e1c]" />
          <span>Last GPS update: {formatDhakaTime(vehicle.time)}</span>
        </div>
      </div>
    </div>
  );
};

export default PublicLocationShare;
