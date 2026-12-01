import { useMemo } from "react";
import { useAxios } from "../hooks/useAxios";
import { VehicleMotion } from "../utilits/vehicleMotion";
import { subscribePositions } from "./vtsSocket";

export const toFix = (d) => {
  const seconds = Number(d.timestamp);
  const parsed = Date.parse(d.gpsTime ?? d.time ?? d.device_time);
  return {
    lat: Number(d.lat ?? d.latitude ?? d.vts_device?.lat),
    lng: Number(d.lng ?? d.longitude ?? d.vts_device?.lng),
    speed: Number(d.speed ?? d.spd) || 0,
    course: Number(d.course ?? d.bearing ?? d.heading) || 0,
    time:
      Number.isFinite(seconds) && seconds > 1e9 && seconds < 1e11
        ? seconds * 1000
        : parsed,
  };
};

// Returns start(imei, onFrame) => { push(device), stop() }: road-matched, smooth
// motion fed by both polling (push) and the live socket.
const useLiveVehicle = () => {
  const axiosUrl = useAxios();

  return useMemo(() => {
    const point = (p) => ({
      lat: p.lat,
      lng: p.lng,
      heading: p.course,
      speed: p.speed,
    });

    return (imei, onFrame) => {
      const motion = new VehicleMotion({
        onFrame,
        matchPath: async (from, to) => {
          const res = await axiosUrl.post("/api/vts/maps/match", {
            imei,
            origin: point(from),
            destination: point(to),
          });
          return res.data?.matched === false ? null : res.data?.path;
        },
      });
      const unsubscribe = subscribePositions((fix) => {
        if (fix.imei === imei) motion.push(toFix(fix));
      });
      return {
        push: (device) => motion.push(toFix(device)),
        stop: () => {
          unsubscribe();
          motion.destroy();
        },
      };
    };
  }, [axiosUrl]);
};

export default useLiveVehicle;
