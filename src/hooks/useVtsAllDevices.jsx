import { useMemo, useEffect } from "react";
import useDataQuery from "./useDataQuery";
import useSelectedImeis from "./useSelectedImeis";

const useVtsAllDevices = () => {
  const {
    data: allSubsData,
    isLoading: isLoadingDevices,
    error: errorDevices,
    refetch: refetchDevices,
  } = useDataQuery(
    ["vts-subscriptions"],
    "/api/vts/customer/subscriptions",
    true,
    {
      refetchInterval: 5000,
      refetchIntervalInBackground: false,
      staleTime: 2000,
    },
  );

  const allDevices = useMemo(() => {
    if (!Array.isArray(allSubsData)) return [];
    // Suspended / expired vehicles are never plotted on maps or used as live telemetry
    return allSubsData
      .filter((sub) => sub && !sub.suspended && !sub.vts_device?.suspended)
      .map((sub) => sub.vts_device || sub)
      .filter((d) => d && typeof d === "object");
  }, [allSubsData]);

  const selectedImeisRaw = useSelectedImeis();
  const selectedImeis = useMemo(
    () => selectedImeisRaw || [],
    [selectedImeisRaw],
  );

  const filteredDevices = useMemo(() => {
    if (!allDevices.length) return [];
    if (Array.isArray(selectedImeis)) {
      if (selectedImeis.length === 0) return [];
      const imeiSet = new Set(selectedImeis);
      return allDevices.filter((device) => {
        const imei = device?.device_data?.imei ?? device?.imei ?? null;
        return imei && imeiSet.has(imei);
      });
    }
    return allDevices;
  }, [allDevices, selectedImeis]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refetchDevices();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refetchDevices]);

  return {
    isLoading: isLoadingDevices,
    error: errorDevices,
    allDevices,
    filteredDevices,
    refetch: refetchDevices,
  };
};

export default useVtsAllDevices;
