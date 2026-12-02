/* eslint-disable no-unused-vars */
import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Route as RouteIcon, ChevronRight, Navigation, Clock, Gauge, Car } from "lucide-react";
import useDataQuery from "../../hooks/useDataQuery";
import LoadingSpinner from "../utils/LoadingSpinner";

export default function TripsBox() {
  const selectedImeis = useSelector((state) => state.vehicles?.selectedImeis);
  const selectedLastImei = useSelector(
    (state) => state.vehicles?.selectedLastImei
  );

  let imeiQuery = "";
  if (selectedImeis && selectedImeis.length === 1) {
    imeiQuery = `?imei=${selectedImeis[0]}`;
  } else if (selectedImeis && selectedImeis.length > 1) {
    imeiQuery = `?imei=${selectedImeis.join(",")}`;
  } else if (selectedLastImei) {
    imeiQuery = `?imei=${selectedLastImei}`;
  }

  const queryKeyParam = selectedImeis && selectedImeis.length > 0
    ? selectedImeis.slice().sort().join(",")
    : (selectedLastImei || "all");

  const url = `/api/vts/analytics/recent-trips${imeiQuery}`;

  const { data: responseData, isLoading } = useDataQuery(
    ["recent-trips", queryKeyParam],
    url,
    true,
    {
      refetchInterval: 60000,
      refetchIntervalInBackground: false,
      staleTime: 30000,
      placeholderData: (prev) => prev,
    }
  );

  const trips = useMemo(() => {
    return Array.isArray(responseData?.trips) ? responseData.trips : [];
  }, [responseData]);

  const totalTrips = responseData?.totalTrips !== undefined ? responseData.totalTrips : trips.length;
  const totalDistanceKm = responseData?.totalDistanceKm !== undefined ? responseData.totalDistanceKm : 0;

  return (
    <div className="min-h-57.5 p-2 flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
              <RouteIcon size={16} />
            </div>
            <h2 className="font-semibold text-base text-gray-700">
              Trips Summary
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">
              {totalTrips} {totalTrips === 1 ? "Trip" : "Trips"}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-600 font-mono">
              {totalDistanceKm} KM
            </span>
            <Link
              to="/dashboard/vehicles/vehicle-route"
              className="text-xs font-semibold text-orange-600 hover:text-orange-700 hover:underline flex items-center ml-1"
              title="View full vehicle route and trips"
            >
              <span>View Route</span>
              <ChevronRight size={14} />
            </Link>
          </div>
        </div>

        {/* Content Body */}
        {isLoading && !responseData ? (
          <div className="h-44 flex justify-center items-center">
            <LoadingSpinner fullScreen={false} />
          </div>
        ) : trips.length === 0 ? (
          /* Clean Empty State */
          <div className="h-44 flex flex-col items-center justify-center text-center p-4 border border-dashed border-gray-100 rounded-xl bg-gray-50/50">
            <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center mb-2 shadow-xs">
              <Navigation size={18} />
            </div>
            <p className="text-xs font-semibold text-gray-700">
              No Trips Recorded (0 Trips)
            </p>
            <p className="text-[11px] text-gray-400 mt-1 max-w-xs">
              Trips and journey telematics will automatically appear here once your vehicles start driving.
            </p>
          </div>
        ) : (
          /* Trips Table */
          <div className="overflow-x-auto max-h-56 overflow-y-auto">
            <table className="text-xs w-full">
              <thead>
                <tr className="text-gray-400 border-b border-gray-100 pb-2">
                  <th className="text-left font-medium p-1 pb-2">Trip</th>
                  <th className="text-left font-medium p-2 pb-2">Vehicle</th>
                  <th className="text-center font-medium p-2 pb-2">Start Time</th>
                  <th className="text-center font-medium p-2 pb-2">Duration</th>
                  <th className="text-center font-medium p-2 pb-2">Distance</th>
                  <th className="text-center font-medium p-2 pb-2">Max Speed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {trips.slice(0, 7).map((t, idx) => (
                  <tr key={t.id || idx} className="hover:bg-orange-50/40 transition-colors">
                    <td className="p-1.5 font-bold text-gray-800 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center text-[10px] font-mono">
                        {idx + 1}
                      </span>
                      <span>#{idx + 1}</span>
                    </td>
                    <td className="p-2 font-medium text-gray-700 truncate max-w-28">
                      {t.vehicleName}
                    </td>
                    <td className="text-center p-2 text-gray-600 font-mono text-[11px]">
                      {new Date(t.startTime).toLocaleTimeString("en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="text-center p-2 text-gray-600 font-medium">
                      {t.duration || `${t.durationMinutes || 0}m`}
                    </td>
                    <td className="text-center p-2 font-semibold text-orange-600 font-mono">
                      {t.distanceKm} km
                    </td>
                    <td className="text-center p-2 text-gray-600 font-mono">
                      {t.maxSpeed || 0} km/h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400 mt-2">
        <span className="flex items-center gap-1">
          <Clock size={12} />
          Updates silently every 60s
        </span>
        <Link
          to="/dashboard/drive-mark/daily-analytics"
          className="text-orange-600 hover:text-orange-700 font-medium hover:underline"
        >
          Daily Analytics &rarr;
        </Link>
      </div>
    </div>
  );
}
