import React, { useState } from "react";
import { Key, ShieldCheck, ArrowRight } from "lucide-react";

export default function GoogleMapsKeyNotice({ onSetKey, onSaveKey, apiKey = "", loadError, isMissing }) {
  const [inputKey, setInputKey] = useState("");
  const [showInput, setShowInput] = useState(false);

  const handleKeySave = onSetKey || onSaveKey;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputKey.trim() && handleKeySave) {
      handleKeySave(inputKey.trim());
      setShowInput(false);
    }
  };

  return (
    <div className="w-full h-full min-h-[400px] flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100 p-6 rounded-2xl border border-slate-200">
      <div className="max-w-md w-full bg-white p-7 rounded-2xl shadow-xl border border-slate-100 flex flex-col items-center text-center">
        {/* Google Maps Icon */}
        <div className="w-14 h-14 rounded-2xl bg-white shadow-md border border-slate-100 flex items-center justify-center mb-4">
          <svg viewBox="0 0 48 48" className="w-8 h-8" xmlns="http://www.w3.org/2000/svg">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
          </svg>
        </div>

        <h3 className="text-lg font-bold text-slate-800">
          Google Maps JavaScript API Integration Ready
        </h3>
        <p className="text-xs text-slate-500 mt-1.5 mb-5 leading-relaxed">
          Barikoi maps have been completely removed. The system is ready to render full Google Maps JavaScript API with real-time fleet tracking, heading rotation, and route playback.
        </p>

        {loadError && loadError !== "KEY_MISSING" && (
          <div className="w-full mb-4 px-3 py-2 bg-red-50 border border-red-200 text-red-600 rounded-lg text-xs text-left">
            Error loading Google Maps: {String(loadError)}
          </div>
        )}

        {showInput ? (
          <form onSubmit={handleSubmit} className="w-full space-y-3">
            <div className="relative">
              <input
                type="text"
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                placeholder="Paste AIzaSy... API key here"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                autoFocus
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!inputKey.trim()}
                className="flex-1 py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold cursor-pointer transition shadow-sm flex items-center justify-center gap-1.5"
              >
                <span>Activate Google Maps Key</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowInput(false)}
                className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-medium cursor-pointer transition"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-2.5 w-full">
            <button
              onClick={() => setShowInput(true)}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold cursor-pointer transition shadow-sm flex items-center justify-center gap-2"
            >
              <Key className="w-4 h-4 text-amber-400" />
              <span>{apiKey ? "Update Google Maps API Key" : "Enter Google Maps API Key"}</span>
            </button>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Key is stored securely and activates live maps immediately</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
