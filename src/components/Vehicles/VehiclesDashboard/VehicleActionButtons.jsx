import React from "react";
import { useNavigate } from "react-router-dom";

export function ActionIconPin({ className = "w-5 h-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M7.5 0C4.39359 0 1.875 2.51859 1.875 5.625C1.875 6.8482 2.27602 7.97062 2.94258 8.88984C2.95453 8.91187 2.95641 8.93648 2.97 8.95758L6.72 14.5826C6.89391 14.8434 7.18687 15 7.5 15C7.81313 15 8.10609 14.8434 8.28 14.5826L12.03 8.95758C12.0438 8.93648 12.0455 8.91187 12.0574 8.88984C12.724 7.97062 13.125 6.8482 13.125 5.625C13.125 2.51859 10.6064 0 7.5 0ZM7.5 7.5C6.46453 7.5 5.625 6.66047 5.625 5.625C5.625 4.58953 6.46453 3.75 7.5 3.75C8.53547 3.75 9.375 4.58953 9.375 5.625C9.375 6.66047 8.53547 7.5 7.5 7.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ActionIconDuration({ className = "w-5 h-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M0 7.5C0 6.49 0.2 5.52 0.6 4.59C1 3.66 1.53 2.86 2.19 2.19C2.85 1.52 3.65 0.99 4.59 0.6C5.53 0.21 6.5 0.01 7.5 0C8.52 0 9.495 0.2 10.425 0.6C11.355 1 12.15 1.53 12.81 2.19C13.47 2.85 14 3.65 14.4 4.59C14.8 5.53 15 6.5 15 7.5C15 8.52 14.8 9.49 14.4 10.41C14 11.33 13.47 12.13 12.81 12.81C12.15 13.49 11.35 14.025 10.41 14.415C9.47 14.805 8.5 15 7.5 15C6.5 15 5.53 14.805 4.59 14.415C3.65 14.025 2.85 13.49 2.19 12.81C1.53 12.13 1 11.33 0.6 10.41C0.2 9.49 0 8.52 0 7.5ZM1.875 7.5C1.875 8.52 2.125 9.465 2.625 10.335C3.125 11.205 3.81 11.885 4.68 12.375C5.55 12.865 6.49 13.115 7.5 13.125C8.51 13.135 9.45 12.885 10.32 12.375C11.19 11.865 11.875 11.185 12.375 10.335C12.875 9.485 13.125 8.54 13.125 7.5C13.125 6.46 12.875 5.52 12.375 4.68C11.875 3.84 11.19 3.16 10.32 2.64C9.45 2.12 8.51 1.865 7.5 1.875C6.49 1.885 5.55 2.14 4.68 2.64C3.81 3.14 3.125 3.82 2.625 4.68C2.125 5.54 1.875 6.48 1.875 7.5ZM6.57 7.5V4.695C6.57 4.435 6.66 4.215 6.84 4.035C7.02 3.855 7.24 3.76 7.5 3.75C7.76 3.74 7.98 3.835 8.16 4.035C8.34 4.235 8.435 4.455 8.445 4.695V6.57H10.32C10.57 6.57 10.79 6.66 10.98 6.84C11.17 7.02 11.26 7.24 11.25 7.5C11.24 7.76 11.15 7.985 10.98 8.175C10.81 8.365 10.59 8.455 10.32 8.445H7.5C7.24 8.445 7.02 8.355 6.84 8.175C6.66 7.995 6.57 7.77 6.57 7.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ActionIconCalendar({ className = "w-5 h-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M13.75 8.75V7.5C13.75 6.97563 13.75 6.50956 13.7419 6.09375H1.25806C1.25 6.50956 1.25 6.97563 1.25 7.5V8.75C1.25 11.107 1.25 12.2856 1.98223 13.0177C2.71447 13.75 3.89298 13.75 6.25 13.75H8.75C11.107 13.75 12.2856 13.75 13.0177 13.0177C13.75 12.2856 13.75 11.107 13.75 8.75Z"
        fill="currentColor"
      />
      <path
        d="M4.84402 1.5625C4.84402 1.30362 4.63415 1.09375 4.37527 1.09375C4.11639 1.09375 3.90652 1.30362 3.90652 1.5625V2.54954C3.00694 2.62157 2.41637 2.79836 1.9825 3.23223C1.54862 3.66611 1.37184 4.25667 1.2998 5.15625H13.7007C13.6287 4.25667 13.4519 3.66611 13.018 3.23223C12.5841 2.79836 11.9936 2.62157 11.094 2.54954V1.5625C11.094 1.30362 10.8841 1.09375 10.6253 1.09375C10.3664 1.09375 10.1565 1.30362 10.1565 1.5625V2.50806C9.74071 2.5 9.27464 2.5 8.75027 2.5H6.25027C5.72587 2.5 5.25981 2.5 4.84402 2.50806V1.5625Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ActionIconStopTimer({ className = "w-5 h-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M7.49982 2.90625C4.5123 2.90625 2.08105 5.3375 2.08105 8.32498C2.08105 11.3125 4.5123 13.75 7.49982 13.75C10.4873 13.75 12.9186 11.3187 12.9186 8.33123C12.9186 5.34375 10.4873 2.90625 7.49982 2.90625ZM7.96857 8.12498C7.96857 8.38123 7.75607 8.59373 7.49982 8.59373C7.24357 8.59373 7.03107 8.38123 7.03107 8.12498V5C7.03107 4.74375 7.24357 4.53125 7.49982 4.53125C7.75607 4.53125 7.96857 4.74375 7.96857 5V8.12498Z"
        fill="currentColor"
      />
      <path
        d="M9.30663 2.15625H5.69414C5.44414 2.15625 5.24414 1.95625 5.24414 1.70625C5.24414 1.45625 5.44414 1.25 5.69414 1.25H9.30663C9.55663 1.25 9.75663 1.45 9.75663 1.7C9.75663 1.95 9.55663 2.15625 9.30663 2.15625Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ActionIconRoute({ className = "w-5 h-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M4.79101 6.78251V3.67044C4.79101 3.39266 4.56919 3.11584 4.29813 3.05518L0.611162 2.23084C0.462727 2.19761 0.306919 2.23372 0.18803 2.32887C0.0691414 2.42407 0 2.56811 0 2.72039V13.0674C0 13.3023 0.16298 13.5057 0.392222 13.557L4.29818 14.4302C4.56924 14.4908 4.79106 14.3132 4.79106 14.0354V13.2777C4.6547 13.2314 4.52758 13.1591 4.41823 13.0621C4.21838 12.8851 2.46571 11.2803 2.46571 9.44877C2.46566 8.08508 3.48066 6.95594 4.79101 6.78251Z"
        fill="currentColor"
      />
      <path
        d="M12.5165 3.05689C12.5165 1.58987 11.3243 0.396484 9.85791 0.396484C8.39179 0.396484 7.19922 1.58987 7.19922 3.05689C7.19922 5.12739 9.41548 7.10527 9.50988 7.18845C9.60922 7.27603 9.73376 7.31997 9.85791 7.31997C9.98215 7.31997 10.1064 7.27608 10.2058 7.18845C10.3002 7.10532 12.5165 5.12739 12.5165 3.05689ZM9.85796 3.71643C9.4971 3.71643 9.20442 3.42118 9.20442 3.05689C9.20442 2.69249 9.4971 2.39744 9.85796 2.39744C10.219 2.39744 10.5117 2.69249 10.5117 3.05689C10.5117 3.42118 10.2189 3.71643 9.85796 3.71643Z"
        fill="currentColor"
      />
      <path
        d="M10.209 7.96929V13.1508C10.209 13.4286 10.4308 13.7054 10.7019 13.7661L14.3888 14.5904C14.425 14.5986 14.4617 14.6025 14.4982 14.6025C14.6112 14.6025 14.7221 14.5643 14.8119 14.4923C14.9308 14.3971 14.9999 14.2531 14.9999 14.1008V3.75378C14.9999 3.51893 14.8369 3.3155 14.6077 3.26424L13.2162 2.95312C13.2162 3.96934 12.7955 5.15868 11.9608 6.2852C11.3561 7.10146 10.7389 7.65398 10.67 7.71464C10.5355 7.83302 10.3778 7.91888 10.209 7.96929Z"
        fill="currentColor"
      />
      <path
        d="M9.01316 13.7669C9.28453 13.7076 9.5066 13.4319 9.5066 13.1541V7.96944C9.33756 7.91903 9.17988 7.83312 9.04544 7.71464C8.97715 7.65449 8.36069 7.10307 7.75478 6.2853C6.92003 5.15878 6.4968 3.95762 6.4968 2.94141L5.98655 3.05307C5.71518 3.11252 5.49316 3.38838 5.49316 3.66615V6.78141C6.80357 6.95484 7.81862 8.08398 7.81862 9.44772C7.81862 11.2791 6.06584 12.884 5.8668 13.0602C5.75705 13.1577 5.62963 13.2302 5.49316 13.2766V14.03C5.49316 14.3078 5.71518 14.4866 5.9866 14.4274L9.01316 13.7669Z"
        fill="currentColor"
      />
      <path
        d="M7.1164 9.44887C7.1164 8.35276 6.2308 7.46094 5.14216 7.46094C4.05347 7.46094 3.16797 8.35276 3.16797 9.44887C3.16797 10.9962 4.81363 12.4741 4.88378 12.5363C4.95756 12.6018 5.04999 12.6345 5.14216 12.6345C5.23448 12.6345 5.32681 12.6018 5.40054 12.5363C5.4707 12.4741 7.1164 10.9962 7.1164 9.44887ZM5.14216 9.9418C4.87418 9.9418 4.65696 9.72104 4.65696 9.44887C4.65696 9.17659 4.87423 8.95614 5.14216 8.95614C5.41019 8.95614 5.62751 9.17659 5.62751 9.44887C5.62756 9.72104 5.41019 9.9418 5.14216 9.9418Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ActionIconSensors({ className = "w-5 h-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M9 1v3" />
      <path d="M15 1v3" />
      <path d="M9 20v3" />
      <path d="M15 20v3" />
      <path d="M20 9h3" />
      <path d="M20 14h3" />
      <path d="M1 9h3" />
      <path d="M1 14h3" />
    </svg>
  );
}

export default function VehicleActionButtons({ vehicle }) {
  const navigate = useNavigate();
  const imei = vehicle?.imei || "";

  return (
    <div className="flex gap-2 justify-end items-center">
      {/* 1. Show Location */}
      <button
        type="button"
        onClick={() =>
          navigate(
            imei
              ? `/dashboard/vehicles/current-location?imei=${imei}`
              : "/dashboard/vehicles/current-location"
          )
        }
        aria-label="Show location"
        title="Show Current Location"
        className="p-1.5 rounded-lg text-[#B0C1CF] hover:text-[#FE8D1C] hover:bg-orange-50 transition-all duration-150 cursor-pointer flex items-center justify-center hover:scale-110 active:scale-95"
      >
        <ActionIconPin className="w-5 h-5 transition-colors duration-150" />
      </button>

      {/* 2. Show Duration / Hourly Distance */}
      <button
        type="button"
        onClick={() =>
          navigate(
            imei
              ? `/dashboard/reports/hourly-distance?imei=${imei}`
              : "/dashboard/reports/hourly-distance"
          )
        }
        aria-label="Show duration"
        title="Hourly Distance & Duration"
        className="p-1.5 rounded-lg text-[#B0C1CF] hover:text-[#FE8D1C] hover:bg-orange-50 transition-all duration-150 cursor-pointer flex items-center justify-center hover:scale-110 active:scale-95"
      >
        <ActionIconDuration className="w-5 h-5 transition-colors duration-150" />
      </button>

      {/* 3. Show Calendar / Daily Analytics */}
      <button
        type="button"
        onClick={() =>
          navigate(
            imei
              ? `/dashboard/drive-mark/daily-analytics?imei=${imei}`
              : "/dashboard/drive-mark/daily-analytics"
          )
        }
        aria-label="Show calendar"
        title="Daily Analytics & Calendar"
        className="p-1.5 rounded-lg text-[#B0C1CF] hover:text-[#FE8D1C] hover:bg-orange-50 transition-all duration-150 cursor-pointer flex items-center justify-center hover:scale-110 active:scale-95"
      >
        <ActionIconCalendar className="w-5 h-5 transition-colors duration-150" />
      </button>

      {/* 4. Stop Timer / Trip Report */}
      <button
        type="button"
        onClick={() =>
          navigate(
            imei
              ? `/dashboard/reports/trip?imei=${imei}`
              : "/dashboard/reports/trip"
          )
        }
        aria-label="Stop timer"
        title="Trip & Stop Report"
        className="p-1.5 rounded-lg text-[#B0C1CF] hover:text-[#FE8D1C] hover:bg-orange-50 transition-all duration-150 cursor-pointer flex items-center justify-center hover:scale-110 active:scale-95"
      >
        <ActionIconStopTimer className="w-5 h-5 transition-colors duration-150" />
      </button>

      {/* 5. Show Route Playback */}
      <button
        type="button"
        onClick={() =>
          navigate(
            imei
              ? `/dashboard/vehicles/vehicle-route?imei=${imei}`
              : "/dashboard/vehicles/vehicle-route"
          )
        }
        aria-label="Show route"
        title="Vehicle Route Playback"
        className="p-1.5 rounded-lg text-[#B0C1CF] hover:text-[#FE8D1C] hover:bg-orange-50 transition-all duration-150 cursor-pointer flex items-center justify-center hover:scale-110 active:scale-95"
      >
        <ActionIconRoute className="w-5 h-5 transition-colors duration-150" />
      </button>

      {/* 6. Vehicle Sensors (Jimi IoT) */}
      <button
        type="button"
        onClick={() =>
          navigate(
            imei
              ? `/dashboard/vehicles/sensors?imei=${imei}`
              : "/dashboard/vehicles/sensors"
          )
        }
        aria-label="Show sensors"
        title="Jimi IoT Sensors Telemetry"
        className="p-1.5 rounded-lg text-[#B0C1CF] hover:text-[#FE8D1C] hover:bg-orange-50 transition-all duration-150 cursor-pointer flex items-center justify-center hover:scale-110 active:scale-95"
      >
        <ActionIconSensors className="w-5 h-5 transition-colors duration-150" />
      </button>
    </div>
  );
}
