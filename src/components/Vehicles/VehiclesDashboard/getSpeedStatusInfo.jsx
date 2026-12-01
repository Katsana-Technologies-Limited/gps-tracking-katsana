export function getSpeedStatusInfo(vehicle) {
  const isOffline = vehicle.deviceStatus === "Offline";
  // Determine if the vehicle is explicitly Engine Off (set by upstream logic)
  const isEngineOff = vehicle.speed === "Engine Off";

  if (isOffline) {
    return {
      bgColorClass: "bg-gray-100",
      textColorClass: "text-gray-600",
      displayText: "Offline",
      isOffline: true,
      isEngineOff: true,
    };
  }

  if (isEngineOff) {
    return {
      bgColorClass: "bg-red-100",
      textColorClass: "text-red-600",
      displayText: "Engine Off",
      isOffline: false,
      isEngineOff: true,
    };
  }

  // When engine is ON:
  // Display speed in GREEN (e.g. "1 km/h", "45 km/h", or "0 km/h (Idle)")
  const speedVal = Number(vehicle.speedValue || 0);
  const displayText = vehicle.speed || `${speedVal} km/h`;

  return {
    bgColorClass: "bg-green-100",
    textColorClass: "text-green-700",
    displayText,
    isOffline: false,
    isEngineOff: false,
  };
}
