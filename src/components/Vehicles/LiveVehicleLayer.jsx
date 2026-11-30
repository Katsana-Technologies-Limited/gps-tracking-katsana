import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMap } from "react-bkoi-gl";
import maplibregl from "maplibre-gl";
import { useDispatch, useSelector } from "react-redux";
import { useAxios } from "../../hooks/useAxios";
import { subscribePositions } from "../../services/vtsSocket";
import { setSelectedLastImei } from "../../slices/vehiclesSlice";
import { VehicleMotion, distanceM } from "../../utilits/vehicleMotion";
import VehicleInfoCard from "./VehicleInfoCard";
import { getVehicleWaveColor } from "./statusConfig";

const MAP_MATCH = import.meta.env.VITE_MAP_MATCH === "true";
const MAX_TRAIL_POINTS = 2000;

const imeiOf = (device) => String(device?.device_data?.imei ?? device?.imei);

const toFix = (d) => {
  const seconds = Number(d.timestamp);
  const parsed = Date.parse(d.gpsTime ?? d.time);
  const time =
    Number.isFinite(seconds) && seconds > 1e9 && seconds < 1e11
      ? seconds * 1000
      : parsed;
  return {
    lat: Number(d.lat ?? d.latitude),
    lng: Number(d.lng ?? d.longitude),
    speed: Number(d.speed) || 0,
    course: Number(d.course) || 0,
    time: Number.isFinite(time) ? time : Date.now(),
  };
};

const MovingMarker = ({ device, zIndex, onMove, children }) => {
  const { current: mapRef } = useMap();
  const axiosUrl = useAxios();
  const [element] = useState(() => document.createElement("div"));
  const markerRef = useRef(null);
  const motionRef = useRef(null);
  const onMoveRef = useRef(onMove);
  const imei = imeiOf(device);

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map) return;
    const marker = new maplibregl.Marker({
      element,
      anchor: "center",
      subpixelPositioning: true, // whole-pixel steps look jerky at zoom 16
    });
    markerRef.current = marker;
    let added = false;

    const matchPath = async (from, to) => {
      const point = (p) => ({
        lat: p.lat,
        lng: p.lng,
        heading: p.course,
        speed: p.speed,
      });
      const res = await axiosUrl.post("/api/vts/maps/match", {
        imei,
        origin: point(from),
        destination: point(to),
      });
      return res.data?.path;
    };

    const motion = new VehicleMotion({
      matchPath: MAP_MATCH ? matchPath : undefined,
      onFrame: (position) => {
        marker.setLngLat([position.lng, position.lat]);
        if (!added) {
          marker.addTo(map);
          added = true;
        }
        onMoveRef.current?.(imei, position);
      },
    });
    motionRef.current = motion;
    const unsubscribe = subscribePositions((fix) => {
      if (fix.imei === imei) motion.push(toFix(fix));
    });

    return () => {
      unsubscribe();
      motion.destroy();
      marker.remove();
      markerRef.current = null;
      motionRef.current = null;
    };
  }, [mapRef, element, imei, axiosUrl]);

  useEffect(() => {
    motionRef.current?.push(toFix(device));
  }, [device]);

  useEffect(() => {
    const el = markerRef.current?.getElement();
    if (el) el.style.zIndex = zIndex;
  }, [zIndex]);

  return createPortal(children, element);
};

// Rendered inside <Map>. Owns markers, selection, trail and camera follow.
const LiveVehicleLayer = ({
  devices,
  vehicles,
  imageMap,
  focusOffline = true,
}) => {
  const { current: mapRef } = useMap();
  const dispatch = useDispatch();
  const lastImei = useSelector((s) => s.vehicles.selectedLastImei);
  const [clickedImei, setClickedImei] = useState(null);
  const [closedImei, setClosedImei] = useState(null);
  const trailRef = useRef({ imei: null, points: [] });
  const lineRef = useRef(null);
  const followRef = useRef(true);

  const selected = devices.find((d) => imeiOf(d) === String(lastImei));
  const isOnline = selected?.online === "online" || selected?.online === "ack";
  const canOpen = focusOffline || isOnline || clickedImei === lastImei;
  const activeImei = selected && canOpen ? imeiOf(selected) : null;
  const openImei = activeImei === closedImei ? null : activeImei;

  // Trackers drop to "offline" for a few seconds when they reconnect. Once
  // opened, keep the vehicle open instead of closing and re-focusing it.
  if (selected && isOnline && clickedImei !== lastImei) setClickedImei(lastImei);
  if (closedImei && activeImei && closedImei !== activeImei)
    setClosedImei(null);

  const cardVehicle = useMemo(() => {
    if (!selected) return null;
    const vehicle = vehicles.find((v) => String(v?.imei) === imeiOf(selected));
    return { ...vehicle, ...selected };
  }, [selected, vehicles]);

  // Move the camera when the selection changes, never on a position update.
  const selectedRef = useRef(null);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);
  useEffect(() => {
    if (!activeImei || !selectedRef.current) return;
    const { lat, lng } = toFix(selectedRef.current);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (!lat && !lng))
      return;
    followRef.current = true;
    mapRef
      ?.getMap()
      .flyTo({ center: [lng, lat], zoom: 16, speed: 1.4, curve: 1.4 });
  }, [activeImei, mapRef]);

  // Dragging the map hands camera control to the user.
  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map) return;
    const stop = () => {
      followRef.current = false;
    };
    map.on("dragstart", stop);
    return () => map.off("dragstart", stop);
  }, [mapRef]);

  // The trail is SVG, not a map layer: updating a layer repaints the whole
  // WebGL map and drops to a few fps on devices without a good GPU.
  const drawTrail = useCallback(() => {
    const map = mapRef?.getMap();
    if (!map || !lineRef.current) return;
    const { imei, points } = trailRef.current;
    const visible = imei && imei === activeImei ? points : [];
    lineRef.current.setAttribute(
      "points",
      visible
        .map((p) => {
          const { x, y } = map.project(p);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" "),
    );
  }, [activeImei, mapRef]);

  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map) return;
    drawTrail();
    map.on("move", drawTrail);
    map.on("resize", drawTrail);
    return () => {
      map.off("move", drawTrail);
      map.off("resize", drawTrail);
    };
  }, [mapRef, drawTrail]);

  const handleMove = useCallback(
    (imei, { lat, lng }) => {
      if (imei !== activeImei) return;
      const trail = trailRef.current;
      const end = trail.points[trail.points.length - 1];
      const meters = end
        ? distanceM({ lng: end[0], lat: end[1] }, { lat, lng })
        : 0;
      // A new vehicle, or a relocation after lost signal, starts a new trail.
      if (trail.imei !== imei || meters > 500) {
        trailRef.current = { imei, points: [[lng, lat]] };
        drawTrail();
      } else if (!end || meters >= 4) {
        trail.points.push([lng, lat]);
        if (trail.points.length > MAX_TRAIL_POINTS) trail.points.shift();
        drawTrail();
      }

      const map = mapRef?.getMap();
      if (!map || !followRef.current || map.isMoving()) return;
      const { clientWidth: w, clientHeight: h } = map.getContainer();
      const { x, y } = map.project([lng, lat]);
      const inside =
        x > w * 0.15 && x < w * 0.85 && y > h * 0.15 && y < h * 0.85;
      if (!inside) map.easeTo({ center: [lng, lat], duration: 800 });
    },
    [activeImei, mapRef, drawTrail],
  );

  const select = (imei) => {
    followRef.current = true;
    setClosedImei(null);
    setClickedImei(imei);
    dispatch(setSelectedLastImei(imei));
  };

  const canvasContainer = mapRef?.getMap().getCanvasContainer();

  return (
    <>
      {canvasContainer &&
        createPortal(
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <polyline
              ref={lineRef}
              fill="none"
              stroke="#ef4444"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>,
          canvasContainer,
        )}

      {devices.map((device) => {
        const imei = imeiOf(device);
        const waveColor = getVehicleWaveColor(device);
        const isOpen = openImei === imei && cardVehicle;
        return (
          <MovingMarker
            key={imei}
            device={device}
            zIndex={isOpen ? 10 : 1}
            onMove={handleMove}
          >
            <div
              className="relative flex items-center justify-center"
              onClick={(e) => {
                e.stopPropagation();
                select(imei);
              }}
            >
              <div
                className="car-status-circle"
                style={{ backgroundColor: waveColor }}
              />
              <div className="car-wave-container">
                {["", "wave-2", "wave-3"].map((wave) => (
                  <div
                    key={wave}
                    className={`car-wave-ring ${wave}`}
                    style={{ backgroundColor: waveColor }}
                  />
                ))}
              </div>
              <img
                src={`${import.meta.env.VITE_API_URL ?? ""}${imageMap[imei] || "/car-icon.svg"}`}
                alt={`Vehicle ${imei}`}
                className="w-9 h-9 z-10 cursor-pointer hover:scale-110 object-contain"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/car-icon.svg";
                }}
              />
              {isOpen && (
                <div
                  className="absolute bottom-11.25 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative shadow-2xl">
                    <VehicleInfoCard
                      vehicle={cardVehicle}
                      onClose={() => setClosedImei(imei)}
                    />
                  </div>
                  <div className="w-0 h-0 border-l-12 border-l-transparent border-r-12 border-r-transparent border-t-15 border-t-white drop-shadow-lg"></div>
                </div>
              )}
            </div>
          </MovingMarker>
        );
      })}
    </>
  );
};

export default LiveVehicleLayer;
