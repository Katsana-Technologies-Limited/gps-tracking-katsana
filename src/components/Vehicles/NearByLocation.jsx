import useReverseGeocode from "../../hooks/useReverseGeocode";
import { formatDate } from "../../utilits/formatDate";

const NearByLocation = ({ vehicleData }) => {
  const lat = vehicleData?.lat;
  const lng = vehicleData?.lng;
  const { place, loading } = useReverseGeocode(lat, lng, Boolean(lat && lng && lat !== "-" && lng !== "-"));

  const landmark = place?.name || place?.Address || (loading ? "Locating..." : "Nearby Location");
  const address = place?.Address && place?.Address !== place?.name ? place.Address : "";
  const rawExpireDate =
    vehicleData?.expire_date ||
    vehicleData?.vts_device?.expire_date ||
    vehicleData?.valid_till ||
    vehicleData?.vts_device?.valid_till ||
    "";
  const subscriptionEnds = rawExpireDate ? formatDate(rawExpireDate) : "-";

  return (
    <div className=" px-1 py-3 w-full max-w-70 flex flex-col justify-between relative ">
      <div className="z-10">
        <p className="text-[14px] leading-tight text-gray-800 font-medium">
          {landmark}
        </p>
        {address && (
          <p className="text-[12px] text-gray-500 line-clamp-2 mt-0.5">
            {address}
          </p>
        )}
        <a
          href={`https://www.google.com/maps?q=${lat},${lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="block mt-1"
        >
          <p className="text-[13px] text-gray-700 font-normal">
            {lat}, {lng}
          </p>
        </a>
        <p className="mt-3 text-[13px] text-gray-800">
          <span className="font-bold">Subscription Ends: </span>
          <span>{subscriptionEnds}</span>
        </p>
      </div>
      <div className="absolute -bottom-10 right-0 left-0 h-16 pointer-events-none opacity-90">
        <img
          src="https://bondste.in/_next/static/media/mapMarkers.f6892e17.png"
          alt="map-markers"
          className="w-full h-full object-contain object-bottom"
        />
      </div>
    </div>
  );
};

export default NearByLocation;
