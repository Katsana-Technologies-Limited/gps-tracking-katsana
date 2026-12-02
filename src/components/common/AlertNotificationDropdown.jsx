/* eslint-disable no-unused-vars */
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import useDataQuery from "../../hooks/useDataQuery";
import useAlertNotificationsSetting from "../../hooks/useAlertNotificationsSetting";
import useCustomerVehicle from "../../hooks/useCustomerVehicle";

// Pre-computed or generated 1.0s loud dual-tone emergency siren (WAV Data URI)
let cachedSirenUri = null;

function getSirenDataUri() {
  if (cachedSirenUri) return cachedSirenUri;
  try {
    const sampleRate = 16000;
    const duration = 1.0;
    const numSamples = Math.floor(sampleRate * duration);
    const totalLength = 44 + numSamples;
    const buffer = new ArrayBuffer(totalLength);
    const view = new DataView(buffer);

    const writeString = (offset, string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, "RIFF");
    view.setUint32(4, 36 + numSamples, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true); // 8-bit
    writeString(36, "data");
    view.setUint32(40, numSamples, true);

    const uint8 = new Uint8Array(buffer, 44);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      // 4 cycles of alternating European emergency siren (960Hz / 720Hz)
      const freq = Math.floor(t * 8) % 2 === 0 ? 960 : 720;
      const sample = 128 + Math.round(115 * Math.sin(2 * Math.PI * freq * t));
      uint8[i] = Math.max(0, Math.min(255, sample));
    }

    let binary = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    cachedSirenUri = "data:audio/wav;base64," + btoa(binary);
    return cachedSirenUri;
  } catch (e) {
    return null;
  }
}

// Shared persistent Web Audio Context
let sharedAudioContext = null;

function getSharedAudioContext() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!sharedAudioContext || sharedAudioContext.state === "closed") {
      sharedAudioContext = new AudioContextClass();
    }
    return sharedAudioContext;
  } catch (e) {
    return null;
  }
}

// Robust Dual-Engine Emergency Siren Player (HTML5 Audio + Web Audio API)
export async function playEmergencyAlertSound() {
  let playedAny = false;

  // 1. Engine A: Direct Native HTML5 Audio Element
  try {
    const uri = getSirenDataUri();
    if (uri) {
      const audio = new Audio(uri);
      audio.volume = 0.95;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            playedAny = true;
          })
          .catch((err) => {
            console.warn("[AlertSound Engine A Audio error]", err);
          });
      }
    }
  } catch (e) {
    console.warn("[AlertSound Engine A init error]", e);
  }

  // 2. Engine B: Web Audio API Oscillator Synthesizer (Rich multi-tone chimes)
  try {
    const ctx = getSharedAudioContext();
    if (ctx) {
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      // Schedule strictly AFTER context is running
      const now = ctx.currentTime + 0.05;

      const playTone = (freqStart, freqEnd, type, startTime, duration, volume = 0.6) => {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freqStart, startTime);
          if (freqEnd && freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(
              Math.max(20, freqEnd),
              startTime + duration
            );
          }
          gain.gain.setValueAtTime(volume, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startTime);
          osc.stop(startTime + duration);
        } catch (e) {}
      };

      // Pulse 1: Urgent Alert Warning (960Hz -> 720Hz)
      playTone(960, 720, "sawtooth", now, 0.18, 0.55);
      // Pulse 2: Second Warning
      playTone(960, 720, "sawtooth", now + 0.22, 0.18, 0.6);
      // Pulse 3: High Emergency Chime (1175Hz -> 600Hz)
      playTone(1175, 600, "sine", now + 0.44, 0.45, 0.65);
      playTone(1760, 880, "triangle", now + 0.44, 0.35, 0.4);
      // Pulse 4: Final Attention Beep
      playTone(1050, 1050, "sine", now + 0.75, 0.25, 0.5);

      playedAny = true;
    }
  } catch (err) {
    console.warn("[AlertSound Engine B failed]", err);
  }

  return playedAny;
}

export default function AlertNotificationDropdown() {
  const navigate = useNavigate();
  const { alertsEnabled } = useAlertNotificationsSetting();
  const { data: userVehicles = [], isSuccess: isVehiclesLoaded } = useCustomerVehicle();
  const [isMuted, setIsMuted] = useState(() => {
    return localStorage.getItem("vts_alert_sound_muted") === "true";
  });

  const seenAlarmIdsRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);

  const cachedAuth = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("vts_auth") || "{}");
    } catch {
      return {};
    }
  }, []);

  // Set of authorized IMEIs belonging to this user
  const userImeisSet = useMemo(() => {
    const set = new Set();
    if (Array.isArray(userVehicles)) {
      userVehicles.forEach((v) => {
        const imei = String(v.device_data?.imei || v.imei || v.device_id || "").trim();
        if (imei) set.add(imei);
      });
    }
    // If logged in as nidalchy, prefill Nidal's vehicle IMEI
    if (cachedAuth?.username === "nidalchy") {
      set.add("862292059260380");
    }
    return set;
  }, [userVehicles, cachedAuth]);

  // Strict ownership & foreign device barrier
  const isAlarmAllowedForUser = (alarmImei) => {
    const imei = String(alarmImei || "").trim();
    // 1. Explicitly block foreign device
    if (!imei || imei === "869727073514273") return false;

    // 2. Strict Nidal scope
    if (cachedAuth?.username === "nidalchy" && imei !== "862292059260380") {
      return false;
    }

    // 3. User vehicle list validation
    if (userImeisSet.size > 0 && !userImeisSet.has(imei)) {
      return false;
    }

    // 4. If user vehicles loaded and user has 0 vehicles, reject
    if (isVehiclesLoaded && userVehicles.length === 0) {
      return false;
    }

    return true;
  };

  // Resume AudioContext and request notification permission on user gesture
  useEffect(() => {
    const handleGesture = () => {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          const dummyCtx = new AudioContextClass();
          if (dummyCtx.state === "suspended") dummyCtx.resume();
        }
      } catch (e) {}

      try {
        if ("Notification" in window && Notification.permission === "default") {
          Notification.requestPermission().catch(() => {});
        }
      } catch (e) {}
    };

    window.addEventListener("click", handleGesture, { once: true });
    window.addEventListener("keydown", handleGesture, { once: true });
    return () => {
      window.removeEventListener("click", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };
  }, []);

  // Main Alert Trigger Handler - delivers the small toast notification & audio chime
  const triggerAlertNotification = (alertData) => {
    if (!alertData) return;
    if (alertData.resolved) return; // Never notify for resolved alarms
    if (!alertsEnabled) return; // Silent when user has turned Alerts OFF

    const targetImei = String(alertData.imei || alertData.device_id || "").trim();
    if (!isAlarmAllowedForUser(targetImei)) {
      return;
    }

    // 1. Play Emergency Audio Siren
    if (!isMuted) {
      playEmergencyAlertSound();
    }

    // 2. Trigger Small Notification (Sonner Toast with vehicle and metric info)
    try {
      const details = [];
      if (alertData.vehicleName) details.push(alertData.vehicleName);
      if (alertData.speed !== null && alertData.speed !== undefined) {
        details.push(`${alertData.speed} km/h${alertData.speedLimit ? ` (Limit ${alertData.speedLimit} km/h)` : ""}`);
      }
      if (alertData.decelRate !== null && alertData.decelRate !== undefined) {
        details.push(`🛑 Decel: ${alertData.decelRate} km/h/s`);
      }
      if (alertData.accelRate !== null && alertData.accelRate !== undefined) {
        details.push(`⚡ Accel: ${alertData.accelRate} km/h/s`);
      }
      if (alertData.label && !details.includes(alertData.label)) {
        details.push(alertData.label);
      }

      toast.error(alertData.title || "Critical Vehicle Alert!", {
        description: details.join(" • ") || "Alert Triggered",
        duration: 8000,
        action: alertData.targetUrl
          ? {
              label: alertData.isSensorAlert ? "View Sensors" : "View Alert",
              onClick: () => {
                navigate(alertData.targetUrl);
              },
            }
          : undefined,
      });
    } catch (e) {}

    // 3. Trigger Browser Native Desktop Notification
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(alertData.title || "Emergency Vehicle Alert!", {
          body: `${alertData.vehicleName}: ${alertData.label}`,
          icon: "/favicon.ico",
        });
      }
    } catch (e) {}
  };

  // Helper to parse alarm record into standard alert payload
  const formatAlarmPayload = (alm) => {
    const code = String(alm.alarm_code || alm.type || "").toUpperCase();
    const lbl = String(alm.alarm_label || alm.label || "").toLowerCase();

    const isSpeed = code.includes("SPEED") || lbl.includes("speed");
    const isHarshAccel = code.includes("ACCEL") || lbl.includes("acceleration");
    const isHarshBrake = code.includes("BRAK") || lbl.includes("brak");
    const isSos = code.includes("SOS") || lbl.includes("sos");
    const isTamper = code.includes("TAMPER") || code.includes("PULL") || code.includes("DISASSEMBLE") || lbl.includes("tamper") || lbl.includes("base detached");
    const isVibration = code.includes("VIBRATION") || code.includes("SHOCK") || lbl.includes("vibration") || lbl.includes("shock");
    const isTowing = code.includes("TOWING") || code.includes("DISPLACEMENT") || lbl.includes("towing");
    const isPowerCut = code.includes("POWER_CUT") || code.includes("POWER_OFF") || lbl.includes("power cut") || lbl.includes("power disconnected");
    const isPowerRestored = code.includes("POWER_RESTORED") || lbl.includes("power restored");
    const isLowBattery = code.includes("LOW_BATTERY") || lbl.includes("low battery");
    const isAccOn = code === "ACC_ON" || code === "IGNITION_ON" || lbl.includes("ignition on") || lbl.includes("acc on");
    const isAccOff = code === "ACC_OFF" || code === "IGNITION_OFF" || lbl.includes("ignition off") || lbl.includes("acc off");
    const isRelayCut = code.includes("RELAY_CUT") || lbl.includes("immobilizer cut") || lbl.includes("fuel supply cut");
    const isRelayRestored = code.includes("RELAY_RESTORED") || lbl.includes("relay connected");
    const isDoor = code.includes("DOOR") || lbl.includes("door");
    const isHighTemp = code.includes("TEMP") || lbl.includes("temperature");
    const isFuelDrop = code.includes("FUEL") || lbl.includes("fuel");

    const isSensorAlert = isAccOn || isAccOff || isPowerCut || isPowerRestored || isLowBattery || isRelayCut || isRelayRestored || isDoor || isTamper || isVibration || isTowing || isSos || isHighTemp || isFuelDrop || Boolean(alm.sensorAlert);

    let targetUrl = "/dashboard/alert";
    if (isHarshBrake) targetUrl = "/dashboard/alert/harsh-brake";
    else if (isHarshAccel) targetUrl = "/dashboard/alert/harsh-acceleration";
    else if (isSpeed) targetUrl = "/dashboard/alert/overspeed";
    else if (isSensorAlert) {
      targetUrl = `/dashboard/vehicles/sensors?imei=${alm.imei || alm.device_id || ""}`;
    }

    let title = "Vehicle Alert Triggered!";
    let label = alm.alarm_label || alm.label || "Vehicle Alarm";

    if (isAccOn) {
      title = "Ignition ON Detected!";
      label = "Vehicle Engine Started (ACC ON)";
    } else if (isAccOff) {
      title = "Ignition OFF Detected";
      label = "Vehicle Engine Stopped (ACC OFF)";
    } else if (isPowerCut) {
      title = "External Power Cut Alert!";
      label = "Main Power Disconnected (Running on Internal Battery)";
    } else if (isPowerRestored) {
      title = "External Power Restored";
      label = "Main Power Connected (Charging)";
    } else if (isLowBattery) {
      title = "Low Backup Battery Warning!";
      label = "Device Internal Battery Low (< 20%)";
    } else if (isRelayCut) {
      title = "Engine Immobilizer Cut Off!";
      label = "Relay Activated - Fuel Supply Cut";
    } else if (isRelayRestored) {
      title = "Engine Relay Connected";
      label = "Relay Connected - Normal Fuel Supply";
    } else if (isTamper) {
      title = "Anti-Tamper Device Removal Alert!";
      label = "Device Removed / Base Sensor Detached";
    } else if (isVibration) {
      title = "Vibration / Shock Detected!";
      label = "G-Sensor Motion Shock Alert";
    } else if (isTowing) {
      title = "Unauthorized Towing Alert!";
      label = "Vehicle Moving with Ignition OFF";
    } else if (isDoor) {
      title = "Door Sensor Alert!";
      label = "Vehicle Door Opened (DI1 Wire)";
    } else if (isHighTemp) {
      title = "High Temperature Alert!";
      label = alm.alarm_label || "Temperature Exceeded Safety Limit";
    } else if (isFuelDrop) {
      title = "Rapid Fuel Drop Alert!";
      label = alm.alarm_label || "Sudden Fuel Drop Detected";
    } else if (isSos) {
      title = "Emergency SOS Panic Alert!";
      label = "Driver SOS Panic Button Triggered";
    } else if (isSpeed) {
      title = "Overspeed Alarm Detected!";
      label = alm.alarm_label || "Vehicle Speed Exceeded Limit";
    } else if (isHarshBrake) {
      title = "Harsh Braking Detected!";
      label = "Severe Deceleration Event";
    } else if (isHarshAccel) {
      title = "Harsh Acceleration Detected!";
      label = "Rapid Acceleration Event";
    }

    return {
      id: alm.id,
      title,
      label,
      vehicleName: alm.registration_no || alm.vehicleName || alm.device_id || alm.imei || "Vehicle",
      imei: alm.imei || alm.device_id,
      speed: alm.speed !== undefined ? Math.round(alm.speed) : null,
      speedLimit: alm.speedLimit || (isSpeed ? 65 : null),
      accelRate: alm.accelerationRate || null,
      decelRate: alm.brakeRate || null,
      severity: (isSos || isPowerCut || isTamper || isTowing) ? "CRITICAL" : "HIGH",
      time: alm.device_time || alm.timestamp || new Date().toISOString(),
      latitude: alm.latitude,
      longitude: alm.longitude,
      targetUrl,
      isSensorAlert,
    };
  };

  // 1. REAL-TIME SERVER-SENT EVENTS (SSE) STREAM
  useEffect(() => {
    let es = null;
    let reconnectTimeout = null;

    const connectSse = () => {
      try {
        es = new EventSource("/api/vts/stream/alarms");

        es.addEventListener("alarm", (e) => {
          try {
            const raw = JSON.parse(e.data);
            if (raw.isTest || raw.resolved) return; // Skip test or resolved alarms
            const almId = String(raw.id || `alm_sse_${Date.now()}`);
            const alarmImei = String(raw.imei || raw.device_id || "").trim();

            if (!isAlarmAllowedForUser(alarmImei)) return;

            // Check dismissed IDs
            const dismissedIds = new Set(
              JSON.parse(localStorage.getItem("vts_dismissed_alarm_ids") || "[]")
            );

            if (!seenAlarmIdsRef.current.has(almId) && !dismissedIds.has(almId)) {
              seenAlarmIdsRef.current.add(almId);
              const payload = formatAlarmPayload(raw);
              triggerAlertNotification(payload);
            }
          } catch (err) {
            console.warn("[SSE Alarm Parse Error]", err);
          }
        });

        es.onerror = () => {
          if (es) {
            es.close();
            es = null;
          }
          reconnectTimeout = setTimeout(connectSse, 4000);
        };
      } catch (e) {
        reconnectTimeout = setTimeout(connectSse, 4000);
      }
    };

    connectSse();

    return () => {
      if (es) es.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, [alertsEnabled, isMuted]);

  // 2. WEBSOCKET REAL-TIME STREAM
  useEffect(() => {
    let ws = null;
    let reconnectTimeout = null;

    const connectWs = () => {
      try {
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${protocol}//${window.location.host}/ws`;
        ws = new WebSocket(wsUrl);

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === "ALARM_TRIGGERED") {
              const alm = msg.alarm || msg;
              if (alm.isTest || alm.resolved) return; // Skip test or resolved alarms
              const almId = String(alm.id || `alm_ws_${Date.now()}`);
              const alarmImei = String(msg.imei || alm.imei || alm.device_id || "").trim();

              if (!isAlarmAllowedForUser(alarmImei)) return;

              const dismissedIds = new Set(
                JSON.parse(localStorage.getItem("vts_dismissed_alarm_ids") || "[]")
              );

              if (!seenAlarmIdsRef.current.has(almId) && !dismissedIds.has(almId)) {
                seenAlarmIdsRef.current.add(almId);
                const payload = formatAlarmPayload({ ...alm, speed: msg.speed || alm.speed });
                triggerAlertNotification(payload);
              }
            }
          } catch (e) {}
        };

        ws.onclose = () => {
          reconnectTimeout = setTimeout(connectWs, 5000);
        };

        ws.onerror = () => {
          if (ws) ws.close();
        };
      } catch (e) {
        reconnectTimeout = setTimeout(connectWs, 5000);
      }
    };

    connectWs();

    return () => {
      if (ws) ws.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, [alertsEnabled, isMuted]);

  // 3. HTTP POLLING FALLBACK (Every 4 seconds, ONLY when user has vehicles)
  const { data: alarmResponse } = useDataQuery(
    ["global-alert-listener"],
    "/api/vts/customer/alarms",
    Boolean(userVehicles && userVehicles.length > 0),
    {
      refetchInterval: 10000,
      refetchIntervalInBackground: false,
      staleTime: 4000,
    }
  );

  useEffect(() => {
    // If user vehicles not loaded yet, or user has 0 vehicles, never process polling alarms
    if (!isVehiclesLoaded || userVehicles.length === 0) return;

    const alarms = Array.isArray(alarmResponse?.alarms) ? alarmResponse.alarms : [];
    if (alarms.length === 0) return;

    const dismissedIds = new Set(
      JSON.parse(localStorage.getItem("vts_dismissed_alarm_ids") || "[]")
    );

    // Initial mount check: Mark ALL existing alarms as seen so historical alarms NEVER trigger toasts on page load/refresh
    if (!initialLoadDoneRef.current) {
      alarms.forEach((a) => {
        if (a && a.id) {
          seenAlarmIdsRef.current.add(String(a.id));
        }
      });
      initialLoadDoneRef.current = true;
      return;
    }

    const now = Date.now();
    // Identify unnotified, unresolved, undismissed alarms that occurred very recently (< 60s)
    const newAlarms = alarms.filter((a) => {
      if (!a || !a.id) return false;
      const almId = String(a.id);
      if (seenAlarmIdsRef.current.has(almId)) return false;
      if (dismissedIds.has(almId)) return false;
      if (a.resolved) return false;

      const alarmImei = String(a.imei || a.device_id || "").trim();
      if (!isAlarmAllowedForUser(alarmImei)) return false;

      // Only popup toast if alarm occurred in the last 60 seconds (live event)
      const alarmTime = a.device_time ? new Date(a.device_time).getTime() : 0;
      if (alarmTime > 0 && (now - alarmTime) > 60000) {
        seenAlarmIdsRef.current.add(almId);
        return false;
      }

      return true;
    });

    if (newAlarms.length > 0) {
      newAlarms.forEach((a) => seenAlarmIdsRef.current.add(String(a.id)));
      const latest = newAlarms[0];
      const payload = formatAlarmPayload(latest);
      triggerAlertNotification(payload);
    }
  }, [alarmResponse, alertsEnabled, isMuted, userVehicles, isVehiclesLoaded, userImeisSet]);

  // Expose global test trigger (plays audio chime only)
  useEffect(() => {
    window.__triggerTestAlert = () => {
      localStorage.removeItem("vts_alert_sound_muted");
      playEmergencyAlertSound();
      toast.success("Alert Siren Sound Playing 🔊", {
        description: "Testing emergency alert sound. Check device volume if silent.",
        duration: 4000,
      });
    };
    window.testAlertSound = window.__triggerTestAlert;

    return () => {
      delete window.__triggerTestAlert;
      delete window.testAlertSound;
    };
  }, []);

  // Big box banner is removed per user request: only small toast notification is rendered
  return null;
}
