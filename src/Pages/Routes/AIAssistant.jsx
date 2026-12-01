/* eslint-disable no-unused-vars */
import React, { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Send,
  SquarePen,
  Car,
  Fuel,
  MapPin,
  RotateCw,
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
    return <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap text-gray-900">{content}</div>;
  }

  const lines = content.split("\n");

  return (
    <div className="text-xs sm:text-sm leading-relaxed text-gray-800 space-y-1">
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
              <code key={tIdx} className="px-1.5 py-0.5 bg-amber-50 text-amber-800 rounded font-mono text-[11px] border border-amber-200">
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

const AIAssistant = () => {
  const navigate = useNavigate();
  const selectedLastImei = useSelector((state) => state.vehicles?.selectedLastImei);

  // User profile
  const { data: authData } = useDataQuery(
    ["verifyAuthVts"],
    "/api/vts/verify-auth",
    true,
    { staleTime: 60000 }
  );

  const userName = authData?.user?.name || "Fleet Administrator";

  // Messages state
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Action execution state
  const [executingActionId, setExecutingActionId] = useState(null);
  const [actionStatusMap, setActionStatusMap] = useState({});
  const autoExecuteTimerRef = useRef(null);

  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (autoExecuteTimerRef.current) {
        clearTimeout(autoExecuteTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const handleNewChat = () => {
    setMessages([]);
    setInputMessage("");
    setActionStatusMap({});
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  // Execute Action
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
            alert(`Command error: ${data.error || "Execution failed"}`);
          }
        }
      } else {
        setActionStatusMap((prev) => ({ ...prev, [msgId]: "completed" }));
      }
    } catch (err) {
      console.error("[Action Error]", err);
      setActionStatusMap((prev) => ({ ...prev, [msgId]: "failed" }));
    } finally {
      setExecutingActionId(null);
    }
  };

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
        content: "⚠️ Network error: Could not reach Katsana AI Assistant. Please check your connection.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, errorMsgObj]);
    } finally {
      setIsSending(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex h-screen bg-[#FDFBF7] text-gray-800 font-sans overflow-hidden">
      {/* Main Container */}
      <div className="flex-1 flex flex-col h-full bg-[#FAF8F5] relative overflow-hidden">
        {/* Top Header Bar */}
        <div className="h-14 px-4 sm:px-6 bg-white border-b border-gray-200/70 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            {/* AI Assistant Avatar & Title */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#FACC15] flex items-center justify-center text-gray-900 shadow-xs">
                <Car size={16} />
              </div>
              <div>
                <div className="text-sm font-bold text-gray-800 leading-tight">AI Assistant</div>
                <div className="text-[11px] text-gray-400 font-medium leading-none mt-0.5">Powered By Katsana</div>
              </div>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2.5">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleNewChat}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                title="Start a new chat"
              >
                <SquarePen size={14} />
                <span className="hidden sm:inline">New Chat</span>
              </button>
            )}

            <div className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold text-emerald-800 flex items-center gap-1.5 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Active</span>
            </div>
          </div>
        </div>

        {/* Main Chat Stream */}
        <main className="flex-1 flex flex-col justify-between overflow-hidden relative">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center overflow-y-auto">
              <div className="max-w-2xl w-full">
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#E68A00] tracking-tight leading-snug">
                  🌸 স্বাগতম {userName}!
                  <br className="hidden sm:inline" /> আপনার দিনটি চমৎকার ও নিরাপদ কাটুক।
                </h1>
                <p className="mt-3 text-xs sm:text-sm text-[#8C827A] font-medium max-w-lg mx-auto">
                  কাৎসানা ফ্লিট ট্র্যাকিং ও আপনার গাড়ির যে কোনো তথ্যে আমি সাহায্য করতে প্রস্তুত। আপনার কি কোনো প্রশ্ন আছে?
                </p>

                {/* Quick Action Suggestion Pills */}
                <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => handleSendMessage("গাড়ির বর্তমান অবস্থান কোথায়?")}
                    className="px-5 py-2.5 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs sm:text-sm font-medium transition-all shadow-2xs hover:shadow-xs cursor-pointer"
                  >
                    📍 গাড়ির বর্তমান অবস্থান কোথায়?
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendMessage("লাইভ ম্যাপে নিয়ে যাও")}
                    className="px-5 py-2.5 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs sm:text-sm font-medium transition-all shadow-2xs hover:shadow-xs cursor-pointer"
                  >
                    🗺️ লাইভ ম্যাপে নিয়ে যাও
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendMessage("গাড়ির তেলের লেভেল কত?")}
                    className="px-5 py-2.5 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs sm:text-sm font-medium transition-all shadow-2xs hover:shadow-xs cursor-pointer"
                  >
                    ⛽ গাড়ির তেলের লেভেল কত?
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendMessage("গতকাল গাড়ি কত কিলোমিটার চলেছে?")}
                    className="px-5 py-2.5 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs sm:text-sm font-medium transition-all shadow-2xs hover:shadow-xs cursor-pointer"
                  >
                    🚗 গতকাল গাড়ি কত কিলোমিটার চলেছে?
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendMessage("আমার সাবস্ক্রিপশন ও বিলিং মেয়াদ কতদিন?")}
                    className="px-5 py-2.5 rounded-full bg-[#FEE38A] hover:bg-[#FCD34D] text-[#78350F] text-xs sm:text-sm font-medium transition-all shadow-2xs hover:shadow-xs cursor-pointer"
                  >
                    📅 সাবস্ক্রিপশন ও বিলিং মেয়াদ
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Active Chat Stream */
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="max-w-3xl mx-auto space-y-4">
                {messages.map((m) => {
                  const actionStatus = actionStatusMap[m.id];
                  return (
                    <div
                      key={m.id}
                      className={`flex gap-3 ${
                        m.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      {m.role === "assistant" && (
                        <div className="w-8 h-8 rounded-full bg-[#FACC15] text-gray-900 flex items-center justify-center shrink-0 shadow-2xs mt-1">
                          <Car size={16} />
                        </div>
                      )}

                      <div
                        className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 shadow-2xs ${
                          m.role === "user"
                            ? "bg-[#FFF9E6] border border-[#FDE68A] text-gray-900 rounded-br-xs"
                            : "bg-white border border-gray-200/90 text-gray-900 rounded-bl-xs shadow-2xs"
                        }`}
                      >
                        {/* Bubble Header */}
                        <div className="flex items-center justify-between gap-3 mb-1.5 text-[10px]">
                          <span className="font-bold text-gray-500">
                            {m.role === "user" ? "You" : "AI Assistant"}
                          </span>
                          <span className="text-gray-400">{m.timestamp}</span>
                        </div>

                        {/* Message Content */}
                        <FormattedMessageContent content={m.content} isUser={m.role === "user"} />

                        {/* Interactive Platform Action Card */}
                        {m.action && (
                          <div className="mt-3.5 pt-3 border-t border-amber-200/60">
                            <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3 flex flex-col gap-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                                  <Zap size={14} className="text-amber-600" />
                                  <span>ACTION: {m.action.title || "Platform Action"}</span>
                                </div>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  actionStatus === "completed"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : actionStatus === "failed"
                                    ? "bg-red-100 text-red-800"
                                    : actionStatus === "executing"
                                    ? "bg-amber-200 text-amber-900 animate-pulse"
                                    : "bg-amber-100 text-amber-800"
                                }`}>
                                  {actionStatus === "completed"
                                    ? "EXECUTED"
                                    : actionStatus === "failed"
                                    ? "FAILED"
                                    : actionStatus === "executing"
                                    ? "EXECUTING..."
                                    : actionStatus === "auto_pending"
                                    ? "AUTO-EXECUTING..."
                                    : "READY"}
                                </span>
                              </div>

                              <p className="text-[11px] text-amber-800 leading-snug">
                                {m.action.description}
                              </p>

                              {/* Action Buttons */}
                              <div className="flex items-center gap-2 pt-1">
                                {m.action.requiresConfirmation ? (
                                  <button
                                    type="button"
                                    onClick={() => handleExecuteAction(m.action, m.id)}
                                    disabled={executingActionId === m.id || actionStatus === "completed"}
                                    className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white text-xs font-bold rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Lock size={13} />
                                    <span>{actionStatus === "completed" ? "Command Sent" : `Confirm Engine Lock (${m.action.imei || "Vehicle"})`}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleExecuteAction(m.action, m.id)}
                                    disabled={executingActionId === m.id || actionStatus === "completed"}
                                    className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:bg-gray-300 text-white text-xs font-bold rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Navigation size={13} />
                                    <span>{m.action.buttonText || "Open Screen"}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Optional Interactive Vehicle Card */}
                        {m.vehicleCard && (
                          <div className="mt-3.5 pt-3 border-t border-gray-100 bg-[#FFFDF9] rounded-xl p-3 border border-amber-200/70">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="p-1.5 bg-[#FEE38A] text-[#78350F] rounded-lg">
                                  <Car size={15} />
                                </div>
                                <div>
                                  <span className="text-xs font-bold text-gray-900 block">
                                    {m.vehicleCard.vrn}
                                  </span>
                                  <span className="text-[10px] text-gray-500">
                                    {m.vehicleCard.category} • BST ID: {m.vehicleCard.bstId}
                                  </span>
                                </div>
                              </div>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-200 text-gray-700">
                                {m.vehicleCard.status}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 mt-2.5 text-[11px] bg-white p-2.5 rounded-lg border border-gray-100">
                              <div className="flex items-center justify-between text-gray-600">
                                <span>Speed:</span>
                                <strong className="text-gray-800">{m.vehicleCard.speedKmh} km/h</strong>
                              </div>
                              <div className="flex items-center justify-between text-gray-600">
                                <span>Fuel Level:</span>
                                <strong className="text-amber-700">
                                  {m.vehicleCard.fuelLiters} L ({m.vehicleCard.fuelPercent}%)
                                </strong>
                              </div>
                              <div className="col-span-2 text-gray-600 truncate">
                                <span>Location: </span>
                                <strong className="text-gray-800 font-medium">
                                  {m.vehicleCard.approximateLocation}
                                </strong>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-gray-200 text-[11px]">
                              <button
                                type="button"
                                onClick={() => navigate("/dashboard/reports/fuel")}
                                className="text-amber-700 hover:text-amber-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                              >
                                <Fuel size={12} /> Fuel Report →
                              </button>
                              <span className="text-gray-300">•</span>
                              <button
                                type="button"
                                onClick={() => navigate("/dashboard/vehicles/vehicle-route")}
                                className="text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                              >
                                <MapPin size={12} /> Route Playback →
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {m.role === "user" && (
                        <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-700 flex items-center justify-center shrink-0 shadow-2xs mt-1 font-bold text-xs">
                          {userName ? userName.charAt(0).toUpperCase() : "U"}
                        </div>
                      )}
                    </div>
                  );
                })}

                {isSending && (
                  <div className="flex gap-3 items-center text-gray-500 text-xs">
                    <div className="w-8 h-8 rounded-full bg-[#FACC15] text-gray-900 flex items-center justify-center shrink-0 shadow-2xs">
                      <Car size={16} />
                    </div>
                    <div className="bg-white border border-gray-200/90 rounded-2xl rounded-bl-xs p-3.5 shadow-2xs flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                      <span className="text-gray-500 text-xs font-medium">
                        Analyzing vehicle & account data...
                      </span>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            </div>
          )}

          {/* Bottom Floating Pill Input Bar */}
          <div className="p-4 w-full flex flex-col items-center bg-transparent shrink-0">
            <div className="w-full max-w-3xl relative flex items-center">
              <input
                ref={inputRef}
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isSending}
                placeholder="বাংলা বা ইংরেজিতে লিখুন... / Message Katsana..."
                className="w-full pl-6 pr-14 py-3.5 bg-white border border-gray-200/90 rounded-full text-xs sm:text-sm text-gray-800 placeholder-gray-400 focus:outline-hidden focus:ring-2 focus:ring-amber-300/60 focus:border-amber-400 shadow-sm transition-all"
              />
              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={!inputMessage.trim() || isSending}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full text-gray-400 hover:text-amber-600 disabled:opacity-30 transition-colors cursor-pointer"
                title="Send message"
              >
                {isSending ? (
                  <RotateCw size={18} className="animate-spin text-amber-600" />
                ) : (
                  <Send size={18} className={inputMessage.trim() ? "text-amber-600" : "text-gray-400"} />
                )}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-gray-400 text-center font-medium">
              AI can make mistakes. Check important info.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AIAssistant;
