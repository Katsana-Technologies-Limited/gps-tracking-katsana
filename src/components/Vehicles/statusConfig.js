export const STATUS_CONFIG = [
  {
    key: "moving",
    label: "Moving (> 5 km/h)",
    title: "Moving speed greater than 5 km/h",
    color: "#10B981", // Green
    condition: (v) => (v.online === "online" || v.online === "ack") && Number(v.speed) > 5,
  },
  {
    key: "slow",
    label: "Speed < 5 km/h",
    title: "Vehicle speed is less than 5 km/h (Engine On / Idle)",
    color: "#3B82F6", // Blue
    condition: (v) => {
      const engOn =
        v.engine_status === true ||
        v.engine_status === "true" ||
        v.engine_status === "on" ||
        v.engine_status === 1 ||
        v.is_engine_on === true ||
        v.is_engine_on === "true" ||
        v.is_engine_on === "on" ||
        v.engine === "on" ||
        v.vts_device?.engine_status === true ||
        v.vts_device?.engine_status === "true" ||
        v.vts_device?.engine_status === "on" ||
        v.vts_device?.is_engine_on === true;
      return (v.online === "online" || v.online === "ack") && Number(v.speed) <= 5 && Boolean(engOn);
    },
  },
  {
    key: "recent_off",
    label: "Engine Recently Off",
    title: "Engine Recently Off (turned off within 1 hour)",
    color: "#F97316", // Orange
    condition: (v) => {
      const engOn =
        v.engine_status === true ||
        v.engine_status === "true" ||
        v.engine_status === "on" ||
        v.engine_status === 1 ||
        v.is_engine_on === true ||
        v.is_engine_on === "true" ||
        v.is_engine_on === "on" ||
        v.engine === "on" ||
        v.vts_device?.engine_status === true ||
        v.vts_device?.engine_status === "true" ||
        v.vts_device?.engine_status === "on" ||
        v.vts_device?.is_engine_on === true;
      const isRecent = Boolean(v.is_recently_off || v.vts_device?.is_recently_off);
      return (v.online === "online" || v.online === "ack") && !engOn && isRecent;
    },
  },
  {
    key: "off",
    label: "Engine Off",
    title: "Device Online But Engine Off",
    color: "#EF4444", // Red
    condition: (v) => {
      const engOn =
        v.engine_status === true ||
        v.engine_status === "true" ||
        v.engine_status === "on" ||
        v.engine_status === 1 ||
        v.is_engine_on === true ||
        v.is_engine_on === "true" ||
        v.is_engine_on === "on" ||
        v.engine === "on" ||
        v.vts_device?.engine_status === true ||
        v.vts_device?.engine_status === "true" ||
        v.vts_device?.engine_status === "on" ||
        v.vts_device?.is_engine_on === true;
      const isRecent = Boolean(v.is_recently_off || v.vts_device?.is_recently_off);
      return (v.online === "online" || v.online === "ack") && !engOn && !isRecent;
    },
  },
  {
    key: "offline",
    label: "Device Offline",
    title: "Device Offline",
    color: "#9E9E9E", // Grey
    condition: (v) => v.online !== "online" && v.online !== "ack",
  },
];

export const getVehicleWaveColor = (vehicle) => {
  if (!vehicle) return "#9E9E9E";

  // If the backend already provided a canonical hex color, check it first
  if (vehicle.status_color && vehicle.status_color.startsWith("#")) {
    return vehicle.status_color;
  }
  if (vehicle.icon_color_hex && vehicle.icon_color_hex.startsWith("#")) {
    return vehicle.icon_color_hex;
  }
  if (vehicle.vts_device?.icon_color_hex && vehicle.vts_device.icon_color_hex.startsWith("#")) {
    return vehicle.vts_device.icon_color_hex;
  }

  const speed = Number(
    vehicle?.speed ??
    vehicle?.vts_device?.speed ??
    vehicle?.device_data?.speed ??
    0
  );

  const rawOnline = String(
    vehicle?.online ??
    vehicle?.vts_device?.online ??
    vehicle?.device_data?.online ??
    "offline"
  ).toLowerCase();

  const isOnline = rawOnline === "online" || rawOnline === "ack";

  // 1. Device Offline: Grey
  if (!isOnline) {
    return "#9E9E9E";
  }

  // 5. Moving speed greater than 5 km/h (Green)
  if (speed > 5) {
    return "#10B981";
  }

  // Determine engine state
  let isEngineOn = false;
  if (vehicle.engine_status !== undefined && vehicle.engine_status !== null) {
    isEngineOn =
      vehicle.engine_status === true ||
      vehicle.engine_status === "true" ||
      vehicle.engine_status === "on" ||
      vehicle.engine_status === 1 ||
      vehicle.engine_status === "1";
  } else if (
    vehicle.vts_device?.engine_status !== undefined &&
    vehicle.vts_device?.engine_status !== null
  ) {
    const es = vehicle.vts_device.engine_status;
    isEngineOn =
      es === true || es === "true" || es === "on" || es === 1 || es === "1";
  } else if (vehicle.engine !== undefined && vehicle.engine !== null) {
    isEngineOn =
      vehicle.engine === "on" ||
      vehicle.engine === true ||
      vehicle.engine === 1 ||
      vehicle.engine === "1";
  } else if (Array.isArray(vehicle.sensors)) {
    const accSensor = vehicle.sensors.find((s) => s.name === "acc");
    isEngineOn = accSensor
      ? accSensor.value === "1" || accSensor.value === 1 || accSensor.value === true
      : false;
  } else if (Array.isArray(vehicle.vts_device?.sensors)) {
    const accSensor = vehicle.vts_device.sensors.find((s) => s.name === "acc");
    isEngineOn = accSensor
      ? accSensor.value === "1" || accSensor.value === 1 || accSensor.value === true
      : false;
  } else {
    isEngineOn = speed > 5;
  }

  // 4. Vehicle speed is less than 5 km/h (Blue)
  // When vehicle engine is ON and speed <= 5 km/h
  if (isEngineOn && speed <= 5) {
    return "#3B82F6";
  }

  // Determine if engine was recently turned off
  const now = Date.now();
  let engineOffTime =
    vehicle.engine_off_time ||
    vehicle.engine_off_at ||
    vehicle.vts_device?.engine_off_time ||
    vehicle.vts_device?.engine_off_at;

  if (!engineOffTime) {
    const timeVal = vehicle.time || vehicle.vts_device?.time || vehicle.gpsTime;
    const ts = vehicle.timestamp || vehicle.vts_device?.timestamp;
    if (ts) {
      const ms = Number(ts) * (Number(ts) < 1e11 ? 1000 : 1);
      if (!isNaN(ms)) engineOffTime = ms;
    } else if (timeVal) {
      const parsed = new Date(timeVal).getTime();
      if (!isNaN(parsed)) engineOffTime = parsed;
    }
  }

  const isRecentlyOff = Boolean(
    vehicle.is_recently_off ||
    vehicle.recently_off ||
    vehicle.recent_off ||
    vehicle.vts_device?.is_recently_off ||
    vehicle.status === "recent_off" ||
    (engineOffTime &&
      now - new Date(engineOffTime).getTime() <= 60 * 60 * 1000 &&
      now - new Date(engineOffTime).getTime() >= 0)
  );

  // 3. Engine Recently Off: Orange
  if (isRecentlyOff) {
    return "#F97316";
  }

  // 2. Device Online But Engine Off (Red Colour)
  return "#EF4444";
};
