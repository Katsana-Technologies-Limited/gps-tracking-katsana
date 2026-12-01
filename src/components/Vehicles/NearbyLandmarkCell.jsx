import useReverseGeocode from "../../hooks/useReverseGeocode";

export default function NearbyLandmarkCell({
  lat,
  lng,
  suspended,
  enabled = true,
}) {
  const { place, loading } = useReverseGeocode(lat, lng, enabled);

  if (suspended) {
    return (
      <span className="inline-block px-2 py-1 bg-[#FFF5F5] text-[#e75a72] text-xs rounded border border-[#FFD6D6]">
        Renew Subscription
      </span>
    );
  }
  if (!lat || !lng || lat === "-" || lng === "-") {
    return (
      <span className="text-xs text-gray-400">Location not available</span>
    );
  }

  const landmark = place?.name || (loading ? "Locating nearby landmark..." : "Nearby Location");
  const address = place?.Address && place?.Address !== place?.name ? place.Address : "";

  return (
    <div>
      <div className="text-sm text-gray-800 font-semibold truncate" title={landmark}>
        {landmark}
      </div>
      {address && (
        <div className="text-xs text-gray-500 truncate" title={address}>
          {address}
        </div>
      )}
      <span className="inline-flex items-center gap-1 text-[11px] text-gray-500 font-medium mt-0.5">
        <span>📍 {Number(lat).toFixed(4)}, {Number(lng).toFixed(4)}</span>
      </span>
    </div>
  );
}
