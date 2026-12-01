import { useQuery } from "@tanstack/react-query";
import axios from "axios";

/**
 * Reverse geocodes (lat, lng) to a human-readable address.
 * Priority:
 * 1. Backend cached reverse geocoder (/api/geocode/reverse)
 * 2. Google Maps JavaScript Geocoder (window.google.maps.Geocoder)
 * 3. OpenStreetMap Nominatim
 * 4. BigDataCloud client API
 */
export async function reverseGeocodeLatLng(lat, lng) {
  const latitude = Number(lat);
  const longitude = Number(lng);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || (latitude === 0 && longitude === 0)) {
    return { name: "Location Point", Address: `${lat}, ${lng}` };
  }

  // 1. Try backend cached reverse geocoder endpoint
  try {
    const res = await axios.get(`/api/geocode/reverse?lat=${latitude}&lng=${longitude}`, {
      timeout: 3500,
    });
    if (res.data?.place) return res.data.place;
  } catch (e) {
    // Proceed to client-side geocoding
  }

  // 2. Try Google Maps Geocoder if Google Maps JS is loaded
  if (typeof window !== "undefined" && window.google?.maps?.Geocoder) {
    try {
      const geocoder = new window.google.maps.Geocoder();
      const response = await geocoder.geocode({
        location: { lat: latitude, lng: longitude },
      });
      if (response && response.results && response.results.length > 0) {
        const topResult = response.results[0];
        const comps = topResult.address_components || [];
        const neighborhood = comps.find((c) =>
          c.types.some((t) => ["sublocality", "neighborhood", "point_of_interest"].includes(t))
        )?.long_name;
        const city = comps.find((c) =>
          c.types.some((t) => ["locality", "administrative_area_level_2"].includes(t))
        )?.long_name;

        return {
          name: neighborhood || topResult.formatted_address.split(",")[0] || "Location",
          Address: topResult.formatted_address,
          city: city || "",
        };
      }
    } catch (e) {
      // Ignore Google geocoder error (e.g. quota or offline) and fallback
    }
  }

  // 3. Try OpenStreetMap Nominatim
  try {
    const res = await axios.get(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
      { timeout: 3500 }
    );
    if (res.data) {
      const addr = res.data.address || {};
      const landmark =
        res.data.name ||
        addr.road ||
        addr.suburb ||
        addr.neighbourhood ||
        addr.city ||
        "Nearby Location";
      return {
        name: landmark,
        Address: res.data.display_name || `${latitude}, ${longitude}`,
        city: addr.city || addr.state_district || "",
      };
    }
  } catch (e) {}

  // 4. Try BigDataCloud
  try {
    const res = await axios.get(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
      { timeout: 3500 }
    );
    if (res.data) {
      const full = [res.data.locality, res.data.city, res.data.countryName]
        .filter(Boolean)
        .join(", ");
      return {
        name: res.data.locality || res.data.city || "Nearby Area",
        Address: full || `${latitude}, ${longitude}`,
        city: res.data.city || "",
      };
    }
  } catch (e) {}

  return {
    name: "Location Point",
    Address: `${latitude}, ${longitude}`,
  };
}

export default function useReverseGeocode(lat, lng, enabled = true) {
  const query = useQuery({
    queryKey: ["reverse-geocode", lat, lng],
    queryFn: () => reverseGeocodeLatLng(lat, lng),
    enabled: !!lat && !!lng && lat !== "-" && lng !== "-" && enabled,
    staleTime: 10 * 60 * 1000,
  });

  return {
    place: query.data,
    loading: query.isLoading,
    error: query.error,
  };
}
