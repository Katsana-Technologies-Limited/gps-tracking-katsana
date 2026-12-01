/* eslint-disable no-unused-vars */
import React, { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Car,
  ChevronDown,
  ExternalLink,
  PlusCircle,
  RotateCw,
  Send,
  Fuel,
  MapPin,
  Zap,
  Navigation,
  Lock,
  Unlock,
  CheckCircle2,
  Ticket,
  AlertTriangle
} from "lucide-react";
import useDataQuery from "../../hooks/useDataQuery";

// Lightweight Markdown Formatter
function FormattedMessageContent({ content, isUser }) {
  if (!content) return null;

  if (isUser) {
    return <div className="text-xs leading-relaxed whitespace-pre-wrap text-gray-900">{content}</div>;
  }

  const lines = content.split("\n");

  return (
    <div className="text-xs leading-relaxed text-gray-800 space-y-1">
      {lines.map((line, lIdx) => {
        if (!line.trim()) return <div key={lIdx} className="h-1.5" />;

        const isBullet = line.trim().startsWith("•") || line.trim().startsWith("-") || line.trim().startsWith("*");
        const textContent = isBullet ? line.trim().replace(/^[•\-\*]\s*/, "") : line;

        const tokens = textContent.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);

        const renderedTokens = tokens.map((token, tIdx) => {
          if (token.startsWith("**") && token.endsWith("**")) {
            return (
              <strong key={tIdx} className="font-bold text-gray-950">
                {token.slice(2, -2)}
              </strong>
            );
          }
          if (token.startsWith("`") && token.endsWith("`")) {
            return (
              <code key={tIdx} className="px-1.5 py-0.5 bg-amber-50 text-amber-800 rounded font-mono text-[10px] border border-amber-200">
                {token.slice(1, -1)}
              </code>
            );
          }
          return token;
        });

        if (isBullet) {
          return (
            <div key={lIdx} className="flex items-start gap-1.5 pl-1">
              <span className="text-amber-500 font-bold shrink-0 leading-tight">•</span>
              <span className="flex-1">{renderedTokens}</span>
            </div>
          );
        }

        return <div key={lIdx}>{renderedTokens}</div>;
      })}
    </div>
  );
}

const AIAssistantWidget = () => {
  const navigate = useNavigate();
  const selectedLastImei = useSelector((state) => state.vehicles?.selectedLastImei);

  // User profile
  const { data: authData } = useDataQuery(
    ["verifyAuthVts"],
    "/api/vts/verify-auth",
    true,
    { staleTime: 60000 }
  );

  const userName = authData?.user?.name || "Md. Nidal Nabi";

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Action execution state
  const [executingActionId, setExecutingActionId] = useState(null);
  const [actionStatusMap, setActionStatusMap] = useState({});
  const autoExecuteTimerRef = useRef(null);

  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (autoExecuteTimerRef.current) {
        clearTimeout(autoExecuteTimerRef.current);
      }
    };
  }, []);

  // Auto-scroll
  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isSending, isOpen]);

  // Reset conversation
  const handleReset = () => {
    setMessages([]);
    setInputMessage("");
    setActionStatusMap({});
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  // Execute Action (Navigation, Command, URL)
  const handleExecuteAction = async (action, msgId) => {
    if (!action) return;

    if (autoExecuteTimerRef.current) {
      clearTimeout(autoExecuteTimerRef.current);
    }

    setActionStatusMap((prev) => ({ ...prev, [msgId]: "executing" }));
    setExecutingActionId(msgId);

    try {
      if (action.type === "NAVIGATE") {
        setActionStatusMap((prev) => ({ ...prev, [msgId]: "completed" }));
        navigate(action.target);
      } else if (action.type === "OPEN_URL") {
        setActionStatusMap((prev) => ({ ...prev, [msgId]: "completed" }));
        window.open(action.target, "_blank", "noopener,noreferrer");
      } else if (action.type === "DEVICE_COMMAND") {
        const targetImei = action.imei || selectedLastImei || "";
        if (action.command === "RELAY,1" || action.command?.startsWith("RELAY,1")) {
          const pin = window.prompt("🔒 Set 4-Digit Security PIN to lock vehicle engine via Jimi Protocol (e.g. 1234):", "");
          if (!pin || !/^\d{4}$/.test(pin.trim())) {
            alert("Action cancelled: A 4-digit numeric PIN is strictly required to lock the engine.");
            setActionStatusMap((prev) => ({ ...prev, [msgId]: "ready" }));
            setExecutingActionId(null);
            return;
          }
          const res = await fetch(`/api/vts/vehicles/${targetImei}/engine-lock`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pin: pin.trim() })
          });
          const data = await res.json();
          if (data.success) {
            setActionStatusMap((prev) => ({ ...prev, [msgId]: "completed" }));
            alert(`🔒 Engine locked successfully via Jimi Protocol!\n\nSecurity PIN: [${pin.trim()}]\nSave this PIN to unlock the vehicle.`);
          } else {
            setActionStatusMap((prev) => ({ ...prev, [msgId]: "failed" }));
            alert(`Command error: ${data.error || "Execution failed"}`);
          }
        } else if (action.command === "RELAY,0" || action.command?.startsWith("RELAY,0")) {
          const pin = window.prompt("🔓 Enter the 4-Digit Security PIN to unlock the engine via Jimi Protocol:", "");
          if (!pin) {
            alert("Action cancelled: PIN is required to unlock engine.");
            setActionStatusMap((prev) => ({ ...prev, [msgId]: "ready" }));
            setExecutingActionId(null);
            return;
          }
          const res = await fetch(`/api/vts/vehicles/${targetImei}/engine-unlock`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pin: pin.trim() })
          });
          const data = await res.json();
          if (data.success) {
            setActionStatusMap((prev) => ({ ...prev, [msgId]: "completed" }));
            alert("🔓 Engine unlocked and fuel pump circuit restored successfully via Jimi Protocol!");
          } else {
            setActionStatusMap((prev) => ({ ...prev, [msgId]: "failed" }));
            alert(`Verification error: ${data.error || "Execution failed"}`);
          }
        } else {
          const res = await fetch(`/api/devices/${targetImei}/command`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ command: action.command })
          });
          const data = await res.json();
          if (data.success) {
            setActionStatusMap((prev) => ({ ...prev, [msgId]: "completed" }));
          } else {
            setActionStatusMap((prev) => ({ ...prev, [msgId]: "failed" }));
          }
        }
      } else if (action.type === "CREATE_TICKET") {
        setActionStatusMap((prev) => ({ ...prev, [msgId]: "completed" }));
        navigate("/dashboard/support/support-ticket");
      }
    } catch (err) {
      console.error("[Action Error]", err);
      setActionStatusMap((prev) => ({ ...prev, [msgId]: "failed" }));
    } finally {
      setExecutingActionId(null);
    }
  };

  // Send message
  const handleSendMessage = async (customText) => {
    const text = (customText || inputMessage).trim();
    if (!text || isSending) return;

    const userMsgObj = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages((prev) => [...prev, userMsgObj]);
    setInputMessage("");
    setIsSending(true);

    try {
      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content
      }));

      const res = await fetch("/api/vts/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          vehicleImei: selectedLastImei || "",
          conversationHistory: historyPayload
        })
      });

      const data = await res.json();

      if (data.success && data.reply) {
        const botMsgId = `bot-${Date.now()}`;
        const botMsgObj = {
          id: botMsgId,
          role: "assistant",
          content: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          vehicleCard: data.vehicleCard || null,
          action: data.action || null
        };

        setMessages((prev) => [...prev, botMsgObj]);

        // If action is configured for automatic navigation, trigger after brief grace period
        if (data.action && data.action.autoExecute && data.action.type === "NAVIGATE") {
          setActionStatusMap((prev) => ({ ...prev, [botMsgId]: "auto_pending" }));
          autoExecuteTimerRef.current = setTimeout(() => {
            handleExecuteAction(data.action, botMsgId);
          }, 1800);
        }
      } else {
        const errorMsgObj = {
          id: `bot-err-${Date.now()}`,
          role: "assistant",
          content: `⚠️ Sorry, I could not complete your request: ${data.error || "Please try again."}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        };
        setMessages((prev) => [...prev, errorMsgObj]);
      }
    } catch (err) {
      const errorMsgObj = {
        id: `bot-err-${Date.now()}`,
        role: "assistant",
        content: "⚠️ Network error: Could not reach Katsana AI Assistant. Please check connection.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, errorMsgObj]);
    } finally {
      setIsSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Collapsed Bubble
  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-xs rounded-full shadow-xl transition-all transform hover:scale-105 cursor-pointer border border-amber-300"
        >
          <div className="w-5 h-5 rounded-full bg-white/90 flex items-center justify-center">
            <Car size={13} className="text-amber-600" />
          </div>
          <span>AI Assistant</span>
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
        </button>
      </div>
    );
  }

  // Floating Popup Widget
  return (
    <div
      className="fixed bottom-6 right-6 z-50 w-[350px] sm:w-[380px] bg-white rounded-2xl shadow-2xl border border-gray-200/90 flex flex-col overflow-hidden transition-all duration-200"
      style={{ height: "480px" }}
    >
      {/* Widget Header */}
      <div className="bg-amber-500 px-3.5 py-2.5 flex items-center justify-between text-slate-900 shrink-0">
        <div className="flex items-center gap-2 font-bold text-xs tracking-wide">
          <div className="w-5 h-5 rounded-full bg-white/90 flex items-center justify-center text-amber-600">
            <Car size={13} />
          </div>
          <span>AI Assistant</span>
        </div>

        <div className="flex items-center gap-1">
          {/* Expand to full page */}
          <button
            type="button"
            onClick={() => navigate("/dashboard/ai-assistant")}
            className="p-1 hover:bg-amber-400 rounded-full transition-colors cursor-pointer text-slate-900"
            title="Open Full Screen AI Assistant"
          >
            <ExternalLink size={15} />
          </button>

          {/* Minimize */}
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-1 hover:bg-amber-400 rounded-full transition-colors cursor-pointer text-slate-900"
            title="Minimize"
          >
            <ChevronDown size={17} />
          </button>
        </div>
      </div>

      {/* Widget Messages Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FDFBF7]/60">
        {messages.length === 0 ? (
          <div className="space-y-3 pt-1">
            {/* Greeting Speech Bubble */}
            <div>
              <div className="text-[10px] text-gray-500 font-medium mb-1">AI Assistant</div>
              <div className="bg-white border border-gray-200/90 text-gray-800 text-xs rounded-2xl rounded-tl-xs p-3 shadow-2xs leading-relaxed max-w-[90%]">
                🌸 স্বাগতম {userName}! আশা করি আপনার দিনটি চমৎকার কাটছে।
              </div>
            </div>

            {/* Prompt select bubble */}
            <div>
              <div className="text-[10px] text-gray-500 font-medium mb-1">AI Assistant</div>
              <div className="bg-white border border-gray-200/90 text-gray-800 text-xs rounded-2xl rounded-tl-xs p-3 shadow-2xs leading-relaxed max-w-[90%]">
                কাৎসানা ফ্লিট ট্র্যাকিং ও আপনার গাড়ির যে কোনো তথ্যে আমি সাহায্য করতে প্রস্তুত। আপনার কি কোনো প্রশ্ন আছে?
              </div>
            </div>

            {/* Quick Action Pills */}
            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                onClick={() => handleSendMessage("গাড়ির বর্তমান অবস্থান কোথায়?")}
                className="w-full text-left px-3.5 py-2 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs font-medium transition-all shadow-2xs cursor-pointer flex items-center justify-between"
              >
                <span>📍 গাড়ির বর্তমান অবস্থান কোথায়?</span>
                <span className="text-[10px] opacity-70">অবস্থান</span>
              </button>
              <button
                type="button"
                onClick={() => handleSendMessage("লাইভ ম্যাপে নিয়ে যাও")}
                className="w-full text-left px-3.5 py-2 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs font-medium transition-all shadow-2xs cursor-pointer flex items-center justify-between"
              >
                <span>🗺️ লাইভ ম্যাপে নিয়ে যাও</span>
                <span className="text-[10px] opacity-70">ম্যাপ</span>
              </button>
              <button
                type="button"
                onClick={() => handleSendMessage("গাড়ির তেলের লেভেল কত?")}
                className="w-full text-left px-3.5 py-2 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs font-medium transition-all shadow-2xs cursor-pointer"
              >
                ⛽ গাড়ির জ্বালানি ও তেলের লেভেল কত?
              </button>
              <button
                type="button"
                onClick={() => handleSendMessage("গতকাল গাড়ি কত কিলোমিটার চলেছে?")}
                className="w-full text-left px-3.5 py-2 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs font-medium transition-all shadow-2xs cursor-pointer"
              >
                🚗 গতকাল গাড়িটি কত কিলোমিটার চলেছে?
              </button>
              <button
                type="button"
                onClick={() => handleSendMessage("আমার সাবস্ক্রিপশন ও বিলিংয়ের মেয়াদ কতদিন?")}
                className="w-full text-left px-3.5 py-2 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs font-medium transition-all shadow-2xs cursor-pointer"
              >
                📅 আমার সাবস্ক্রিপশন ও বিলিং মেয়াদ কতদিন?
              </button>
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id}>
              <div
                className={`text-[10px] font-medium mb-1 ${
                  m.role === "user" ? "text-right text-gray-400" : "text-gray-500"
                }`}
              >
                {m.role === "user" ? "You" : "AI Assistant"}
              </div>

              <div
                className={`text-xs p-3 rounded-2xl shadow-2xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#FFF9E6] border border-[#FDE68A] text-gray-900 rounded-tr-xs ml-auto max-w-[85%]"
                    : "bg-white border border-gray-200/90 text-gray-800 rounded-tl-xs max-w-[92%]"
                }`}
              >
                <FormattedMessageContent content={m.content} isUser={m.role === "user"} />

                {/* Interactive Platform Action Card */}
                {m.action && (
                  <div className="mt-2.5 pt-2 border-t border-amber-200/80 bg-linear-to-r from-amber-50 to-orange-50/50 rounded-xl p-2.5 border border-amber-200">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5 font-bold text-[11px] text-amber-900">
                        <Zap size={12} className="text-amber-600 fill-amber-500" />
                        <span>ACTION: {m.action.title}</span>
                      </div>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-200/70 text-amber-900 uppercase">
                        {actionStatusMap[m.id] === "completed"
                          ? "✓ Executed"
                          : actionStatusMap[m.id] === "executing"
                          ? "Running..."
                          : actionStatusMap[m.id] === "auto_pending"
                          ? "Auto-Opening..."
                          : "Ready"}
                      </span>
                    </div>

                    <div className="text-[10px] text-amber-950/80 mb-2">{m.action.description}</div>

                    <button
                      type="button"
                      disabled={executingActionId === m.id || actionStatusMap[m.id] === "completed"}
                      onClick={() => handleExecuteAction(m.action, m.id)}
                      className={`w-full py-1.5 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                        actionStatusMap[m.id] === "completed"
                          ? "bg-emerald-600 text-white"
                          : m.action.type === "DEVICE_COMMAND"
                          ? "bg-red-600 hover:bg-red-700 text-white"
                          : "bg-amber-500 hover:bg-amber-600 text-slate-900"
                      }`}
                    >
                      {actionStatusMap[m.id] === "completed" ? (
                        <>
                          <CheckCircle2 size={13} />
                          <span>Action Completed</span>
                        </>
                      ) : executingActionId === m.id ? (
                        <>
                          <RotateCw size={13} className="animate-spin" />
                          <span>Executing...</span>
                        </>
                      ) : m.action.type === "DEVICE_COMMAND" ? (
                        <>
                          <Lock size={13} />
                          <span>{m.action.buttonText || "Execute Command"}</span>
                        </>
                      ) : (
                        <>
                          <Navigation size={13} />
                          <span>{m.action.buttonText || "Open View"}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Optional Telematics Card in Widget */}
                {m.vehicleCard && (
                  <div className="mt-2.5 pt-2 border-t border-gray-100 bg-[#FFFDF9] rounded-xl p-2 border border-amber-200/70 text-[11px]">
                    <div className="flex items-center justify-between">
                      <strong className="text-gray-900">{m.vehicleCard.vrn}</strong>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-200 text-gray-600">
                        {m.vehicleCard.status}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-500 mt-0.5">
                      Speed: <strong>{m.vehicleCard.speedKmh} km/h</strong> • Fuel:{" "}
                      <strong className="text-amber-700">
                        {m.vehicleCard.fuelLiters} L ({m.vehicleCard.fuelPercent}%)
                      </strong>
                    </div>
                    <div className="text-[10px] text-gray-600 truncate mt-0.5">
                      {m.vehicleCard.approximateLocation}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5 pt-1 border-t border-gray-200 text-[10px]">
                      <button
                        type="button"
                        onClick={() => navigate("/dashboard/reports/fuel")}
                        className="text-amber-700 hover:underline font-semibold flex items-center gap-0.5 cursor-pointer"
                      >
                        <Fuel size={10} /> Fuel Report →
                      </button>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => navigate("/dashboard/vehicles/vehicle-route")}
                        className="text-blue-600 hover:underline font-semibold flex items-center gap-0.5 cursor-pointer"
                      >
                        <MapPin size={10} /> Route Playback →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isSending && (
          <div>
            <div className="text-[11px] text-gray-500 font-medium mb-1">AI Assistant</div>
            <div className="bg-white border border-gray-200/90 text-gray-500 text-xs rounded-2xl rounded-tl-xs p-2.5 shadow-2xs flex items-center gap-2 w-max">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: "300ms" }} />
              <span className="text-[11px] text-gray-400">Processing instruction...</span>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Widget Bottom Input Bar */}
      <div className="p-2.5 bg-white border-t border-gray-100 flex items-center gap-2 shrink-0">
        {/* Reset / New Chat */}
        <button
          type="button"
          onClick={handleReset}
          className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-full transition-colors cursor-pointer"
          title="Reset conversation"
        >
          <PlusCircle size={18} />
        </button>

        {/* Text Input */}
        <input
          ref={inputRef}
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isSending}
          placeholder="বাংলা বা ইংরেজিতে লিখুন... / Message Katsana..."
          className="flex-1 bg-transparent border-none text-xs text-gray-800 placeholder-gray-400 focus:outline-hidden"
        />

        {/* Send Button */}
        <button
          type="button"
          onClick={() => handleSendMessage()}
          disabled={!inputMessage.trim() || isSending}
          className="p-1.5 text-amber-500 hover:text-amber-600 disabled:opacity-30 transition-colors cursor-pointer"
          title="Send"
        >
          {isSending ? (
            <RotateCw size={17} className="animate-spin text-amber-500" />
          ) : (
            <Send size={17} />
          )}
        </button>
      </div>
    </div>
  );
};

export default AIAssistantWidget;
