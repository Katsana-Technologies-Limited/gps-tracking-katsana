/**
 * Resolves a vehicle's category (from CRM subscription or device telemetry)
 * to its matching top-down (0° North) category icon SVG.
 */
export function getVehicleCategoryIcon(vehicle) {
  const raw = String(
    vehicle?.category ||
      vehicle?.categorary ||
      vehicle?.vehicle_type ||
      vehicle?.vehicle_type_name ||
      vehicle?.vts_device?.category ||
      vehicle?.device_data?.category ||
      ""
  )
    .toLowerCase()
    .trim();

  if (raw.includes("ambulance") || raw.includes("emergency")) {
    return "/icons/vehicle/top-ambulance.svg";
  }
  if (
    raw.includes("cng") ||
    raw.includes("auto") ||
    raw.includes("rickshaw") ||
    raw.includes("three") ||
    raw.includes("easybike")
  ) {
    return "/icons/vehicle/top-cng.svg";
  }
  if (
    raw.includes("motorcycle") ||
    raw.includes("motorbike") ||
    raw.includes("bike") ||
    raw.includes("scooter") ||
    raw.includes("scooty")
  ) {
    return "/icons/vehicle/top-motorcycle.svg";
  }
  if (raw.includes("bus") || raw.includes("coach") || raw.includes("minibus")) {
    return "/icons/vehicle/top-bus.svg";
  }
  if (raw.includes("pickup") || raw.includes("pick-up") || raw.includes("pick up")) {
    return "/icons/vehicle/top-pickup.svg";
  }
  if (
    raw.includes("truck") ||
    raw.includes("lorry") ||
    raw.includes("cargo") ||
    raw.includes("covered") ||
    raw.includes("trailer") ||
    raw.includes("tanker") ||
    raw.includes("dumper")
  ) {
    return "/icons/vehicle/top-truck.svg";
  }
  if (
    raw.includes("suv") ||
    raw.includes("jeep") ||
    raw.includes("microbus") ||
    raw.includes("micro") ||
    raw.includes("hiace") ||
    raw.includes("noah") ||
    raw.includes("van") ||
    raw.includes("mpv")
  ) {
    return "/icons/vehicle/top-suv.svg";
  }
  return "/icons/vehicle/top-car.svg";
}

export default getVehicleCategoryIcon;
