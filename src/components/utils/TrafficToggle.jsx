export const TrafficToggle = ({ enabled, onToggle }) => {
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onToggle && onToggle(!enabled);
      }}
      role="switch"
      aria-checked={enabled}
      aria-label="Toggle Live Traffic Layer"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onToggle && onToggle(!enabled);
        }
      }}
      className="
          relative w-20 h-8 bg-gray-100 border border-gray-200 rounded-lg cursor-pointer
          flex items-center justify-between px-1
          text-xs font-semibold select-none shadow-xs hover:shadow transition-shadow
        "
    >
      {/* Sliding background */}
      <div
        className={`
            absolute top-1 bottom-1 left-1 w-[34px]
            rounded-md transition-all duration-300 ease-in-out
            bg-linear-to-r from-orange-400 to-orange-500 shadow-xs pointer-events-none
            ${enabled ? "translate-x-[38px]" : "translate-x-0"}
          `}
      />

      {/* OFF */}
      <span
        className={`z-10 w-1/2 text-center pointer-events-none transition-colors duration-300 ${
          !enabled ? "text-white font-bold" : "text-gray-500 font-medium"
        }`}
      >
        Off
      </span>

      {/* ON */}
      <span
        className={`z-10 w-1/2 text-center pointer-events-none transition-colors duration-300 ${
          enabled ? "text-white font-bold" : "text-gray-500 font-medium"
        }`}
      >
        On
      </span>
    </div>
  );
};
