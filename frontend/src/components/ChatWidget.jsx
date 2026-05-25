import { useState, useRef, useEffect } from "react";
import Cal, { getCalApi } from "@calcom/embed-react";

const CAL_LINK = "agentvalley-team-discovery/30-min-discovery-call";

function BookingCard() {
  useEffect(() => {
    (async () => {
      const cal = await getCalApi();
      cal("ui", {
        theme: "dark",
        styles: { branding: { brandColor: "#FF6820" } },
        hideEventTypeDetails: false,
        layout: "month_view"
      });
    })();
  }, []);

  return (
    <div style={{
      marginTop: "12px",
      padding: "8px",
      background: "#121212",
      border: "1.5px solid rgba(255, 104, 32, 0.25)",
      borderRadius: "12px",
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.3)",
      overflow: "hidden"
    }}>
      <div style={{ height: "440px", width: "100%", overflow: "auto" }}>
        <Cal
          calLink={CAL_LINK}
          style={{ width: "100%", height: "100%", overflow: "scroll" }}
          config={{ layout: "month_view", theme: "dark" }}
        />
      </div>
    </div>
  );
}

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

function getSessionId() {
  try {
    const now = Date.now();
    const lastActivity = localStorage.getItem("av_last_activity");
    let sid = localStorage.getItem("av_session_id");
    
    // 30 minutes in milliseconds
    const TIMEOUT = 30 * 60 * 1000;

    if (!sid || (lastActivity && now - parseInt(lastActivity, 10) > TIMEOUT)) {
      sid =
        (crypto.randomUUID && crypto.randomUUID()) ||
        `sid-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem("av_session_id", sid);
      localStorage.removeItem("av_lead_submitted");
    }
    
    localStorage.setItem("av_last_activity", now.toString());
    return sid;
  } catch {
    return `sid-${Date.now()}`;
  }
}

const SESSION_ID = getSessionId();

function BookingButton({ url, label }) {
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "10px 18px",
        background:
          "linear-gradient(135deg, #FF8A4A 0%, #FF6820 45%, #E04E0A 100%)",
        color: "white",
        borderRadius: "8px",
        textDecoration: "none",
        fontSize: "13px",
        fontWeight: 600,
        fontFamily: "'Space Grotesk', sans-serif",
        boxShadow:
          "0 6px 18px rgba(224, 78, 10, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.2)",
      }}
    >
      {label} →
    </a>
  );
}

function detectCta(content) {
  const text = content.toLowerCase();
  if (text.includes("ai audit") || text.includes("free audit")) {
    return "Book a free AI audit";
  }
  if (
    text.includes("strategy call") ||
    text.includes("book a call") ||
    text.includes("book a free call") ||
    text.includes("free 30-minute call") ||
    text.includes("free 30 minute call")
  ) {
    return "Book a free strategy call";
  }
  return null;
}

const COUNTRY_CODES = [
  { code: "+91", label: "IN +91" },
  { code: "+1", label: "US +1" },
  { code: "+44", label: "UK +44" },
  { code: "+971", label: "AE +971" },
  { code: "+61", label: "AU +61" },
  { code: "+65", label: "SG +65" },
  { code: "+49", label: "DE +49" },
  { code: "+33", label: "FR +33" },
  { code: "+81", label: "JP +81" },
  { code: "+86", label: "CN +86" },
  { code: "+92", label: "PK +92" },
  { code: "+880", label: "BD +880" },
  { code: "+966", label: "SA +966" },
  { code: "+27", label: "ZA +27" },
  { code: "+55", label: "BR +55" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LeadFormCard({ onSubmit, isSubmitted }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState({ email: false, phone: false });
  const [submitting, setSubmitting] = useState(false);

  const emailValid = EMAIL_RE.test(email.trim());
  const phoneDigits = phone.replace(/\D/g, "");
  const phoneValid = phoneDigits.length >= 7 && phoneDigits.length <= 15;
  const formValid = name.trim() && emailValid && phoneValid;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ email: true, phone: true });
    if (!formValid || submitting) return;
    setSubmitting(true);
    await onSubmit({ name: name.trim(), email: email.trim(), phone: `${countryCode} ${phoneDigits}` });
    setSubmitting(false);
  };

  if (isSubmitted) {
    return (
      <div style={{
        marginTop: "12px",
        padding: "16px",
        background: "rgba(255, 104, 32, 0.1)",
        border: "1px solid rgba(255, 104, 32, 0.4)",
        borderRadius: "10px",
        textAlign: "center",
        color: "#FFF",
        fontFamily: "'Inter', sans-serif"
      }}>
        <div style={{ fontSize: "20px", marginBottom: "4px" }}>🎉</div>
        <div style={{ fontWeight: 600, fontSize: "14px", color: "#FF6820" }}>Thank You!</div>
        <div style={{ fontSize: "12px", opacity: 0.8, marginTop: "4px" }}>
          Our team will connect with you shortly.
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} style={{
      marginTop: "12px",
      padding: "16px",
      background: "#121212",
      border: "1.5px solid rgba(255, 104, 32, 0.25)",
      borderRadius: "12px",
      display: "flex",
      flexDirection: "column",
      gap: "10px",
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.3)"
    }}>
      <div style={{
        fontSize: "12px",
        color: "rgba(255, 255, 255, 0.5)",
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.05em",
        marginBottom: "4px",
        fontFamily: "'Inter', sans-serif"
      }}>
        Connect with our team
      </div>
      <input
        type="text"
        placeholder="Your Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        disabled={submitting}
        style={{
          background: "#1E1E1E",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "6px",
          padding: "8px 12px",
          color: "white",
          fontSize: "13px",
          fontFamily: "'Inter', sans-serif"
        }}
      />
      <div>
        <input
          type="email"
          placeholder="Your Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setTouched(t => ({ ...t, email: true }))}
          required
          disabled={submitting}
          style={{
            width: "100%",
            boxSizing: "border-box",
            background: "#1E1E1E",
            border: `1px solid ${touched.email && !emailValid ? "rgba(255,80,80,0.6)" : "rgba(255,255,255,0.1)"}`,
            borderRadius: "6px",
            padding: "8px 12px",
            color: "white",
            fontSize: "13px",
            fontFamily: "'Inter', sans-serif"
          }}
        />
        {touched.email && email && !emailValid && (
          <div style={{ color: "#FF8080", fontSize: "11px", marginTop: "4px", fontFamily: "'Inter', sans-serif" }}>
            Please enter a valid email address
          </div>
        )}
      </div>
      <div>
        <div style={{ display: "flex", gap: "6px" }}>
          <select
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
            disabled={submitting}
            style={{
              background: "#1E1E1E",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "6px",
              padding: "8px 8px",
              color: "white",
              fontSize: "13px",
              fontFamily: "'Inter', sans-serif",
              cursor: "pointer",
              flexShrink: 0
            }}
          >
            {COUNTRY_CODES.map(c => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>
          <input
            type="tel"
            inputMode="numeric"
            placeholder="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d\s-]/g, ""))}
            onBlur={() => setTouched(t => ({ ...t, phone: true }))}
            required
            disabled={submitting}
            style={{
              flex: 1,
              minWidth: 0,
              background: "#1E1E1E",
              border: `1px solid ${touched.phone && !phoneValid ? "rgba(255,80,80,0.6)" : "rgba(255,255,255,0.1)"}`,
              borderRadius: "6px",
              padding: "8px 12px",
              color: "white",
              fontSize: "13px",
              fontFamily: "'Inter', sans-serif"
            }}
          />
        </div>
        {touched.phone && phone && !phoneValid && (
          <div style={{ color: "#FF8080", fontSize: "11px", marginTop: "4px", fontFamily: "'Inter', sans-serif" }}>
            Please enter a valid phone number (7-15 digits)
          </div>
        )}
      </div>
      <button
        type="submit"
        disabled={submitting || !formValid}
        style={{
          background: "linear-gradient(135deg, #FF8A4A 0%, #FF6820 45%, #E04E0A 100%)",
          color: "white",
          border: "none",
          borderRadius: "6px",
          padding: "10px",
          fontSize: "13px",
          fontWeight: 600,
          cursor: submitting || !formValid ? "not-allowed" : "pointer",
          transition: "opacity 0.2s",
          opacity: submitting || !formValid ? 0.6 : 1,
          boxShadow: "0 4px 12px rgba(224, 78, 10, 0.3)"
        }}
      >
        {submitting ? "Submitting..." : "Submit details →"}
      </button>
    </form>
  );
}

function Message({ msg, bookingUrl, onSubmitLead, leadSubmitted }) {
  const isBot = msg.role === "assistant";
  const showLeadForm = isBot && msg.content.includes("[SHOW_LEAD_FORM]");
  const showBooking = isBot && msg.content.includes("[SHOW_BOOKING]");

  let cleanContent = msg.content
    .replace(/\[SHOW_LEAD_FORM\]/g, "")
    .replace(/\[SHOW_BOOKING\]/g, "")
    .replace(/https:\/\/cal\.com\/[^\s]*/g, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(^|\s)\*(?!\s)([^*\n]+?)\*(?!\w)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (isBot) {
    cleanContent = cleanContent
      .replace(/\s*[—–]\s*/g, ", ")
      .replace(/,\s*,/g, ",")
      .replace(/\s+\./g, ".")
      .replace(/\s+,/g, ",")
      .trim();
  }

  return (
    <div
      style={{
        display: "flex",
        justifyContent: isBot ? "flex-start" : "flex-end",
        marginBottom: "12px",
      }}
    >
      <div
        style={{
          maxWidth: "85%",
          padding: "12px 16px",
          borderRadius: isBot ? "4px 14px 14px 14px" : "14px 4px 14px 14px",
          background: isBot
            ? "#242424"
            : "linear-gradient(135deg, #FF8A4A 0%, #FF6820 45%, #E04E0A 100%)",
          color: "white",
          fontSize: "14px",
          lineHeight: 1.6,
          fontFamily: "'Inter', sans-serif",
          fontWeight: isBot ? 300 : 500,
          border: isBot ? "0.5px solid rgba(255,255,255,0.07)" : "none",
          whiteSpace: "pre-wrap",
          textAlign: "left",
          boxShadow: isBot
            ? "none"
            : "0 4px 14px rgba(224, 78, 10, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
        }}
      >
        <div>{cleanContent}</div>
        {showLeadForm && (
          <LeadFormCard onSubmit={onSubmitLead} isSubmitted={leadSubmitted} />
        )}
        {showBooking && <BookingCard />}
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: "12px" }}>
      <div
        style={{
          padding: "12px 16px",
          borderRadius: "4px 14px 14px 14px",
          background: "#242424",
          border: "0.5px solid rgba(255,255,255,0.07)",
          display: "flex",
          gap: "5px",
          alignItems: "center",
        }}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: "#FF6820",
              opacity: 0.6,
              animation: `avbounce 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "Hey! I'm Nova, AgentValley's AI assistant. How can I help you?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestedQuestions, setSuggestedQuestions] = useState([]);
  const [bookingUrl, setBookingUrl] = useState("");
  const [leadSubmitted, setLeadSubmitted] = useState(() => {
    try {
      return localStorage.getItem("av_lead_submitted") === "true";
    } catch {
      return false;
    }
  });
  const bottomRef = useRef(null);

  const handleLeadSubmit = async ({ name, email, phone }) => {
    try {
      const res = await fetch(`${API_URL}/api/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: SESSION_ID,
          name,
          email,
          phone,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      if (res.ok) {
        setLeadSubmitted(true);
        try {
          localStorage.setItem("av_lead_submitted", "true");
        } catch {}
      }
    } catch (err) {
      console.error("Failed to submit lead:", err);
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    fetch(`${API_URL}/api/config`)
      .then((r) => r.json())
      .then((cfg) => {
        setSuggestedQuestions(cfg.suggested_questions || []);
        setBookingUrl(cfg.booking_link || "");
      })
      .catch(() => {});
  }, []);

  const send = async (text) => {
    const userMessage = text || input.trim();
    if (!userMessage || loading) return;
    setInput("");

    try {
      localStorage.setItem("av_last_activity", Date.now().toString());
    } catch {}

    const newMessages = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: SESSION_ID,
          messages: newMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (res.status === 429) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "You have reached the message limit for today to prevent API abuse. Please try again tomorrow or contact our team directly.",
          },
        ]);
        return;
      }

      if (!res.ok) {
        throw new Error("HTTP error " + res.status);
      }

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "Sorry, something went wrong.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Sorry, I'm having trouble connecting. Please try again or book a call directly.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <>
      <style>{`
        @keyframes avbounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-6px); }
        }
        @keyframes avslideup {
          from { opacity: 0; transform: translateY(16px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .av-widget-window {
          animation: avslideup 0.2s ease;
        }
        .av-input:focus {
          outline: none;
          border-color: rgba(255,104,32,0.4) !important;
        }
        .av-suggestion:hover {
          border-color: #FF6820 !important;
          color: white !important;
        }
        .av-messages {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .av-messages::-webkit-scrollbar {
          width: 0;
          height: 0;
          display: none;
        }
        .av-launcher {
          background: #0D0D0D !important;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
          transition: box-shadow 0.25s ease, background 0.25s ease;
        }
        .av-launcher:hover {
          background: #111111 !important;
          box-shadow:
            0 8px 24px rgba(0, 0, 0, 0.55),
            0 0 90px 22px rgba(255, 138, 74, 0.28),
            0 0 50px 8px rgba(255, 104, 32, 0.32);
        }
        .av-launcher-icon {
          color: #FFFFFF;
        }
        @keyframes avlivepulse {
          0%   { box-shadow: 0 0 0 0   rgba(255, 104, 32, 0.6); }
          70%  { box-shadow: 0 0 0 8px rgba(255, 104, 32, 0);   }
          100% { box-shadow: 0 0 0 0   rgba(255, 104, 32, 0);   }
        }
        @keyframes avliveglow {
          0%, 100% { opacity: 0.85; }
          50%      { opacity: 1;    }
        }
        .av-live-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #FF6820;
          box-shadow: 0 0 6px rgba(255, 104, 32, 0.75);
          animation:
            avlivepulse 1.8s ease-out infinite,
            avliveglow  1.8s ease-in-out infinite;
          display: inline-block;
          flex-shrink: 0;
        }
        .av-live-label {
          font-size: 11px;
          color: rgba(255, 255, 255, 0.5);
          letter-spacing: 0.02em;
          font-family: 'Inter', sans-serif;
        }
      `}</style>

      {open && (
        <div
          className="av-widget-window"
          style={{
            position: "fixed",
            bottom: "88px",
            right: "24px",
            width: "380px",
            maxHeight: "560px",
            background: "#1A1A1A",
            border: "0.5px solid rgba(255,255,255,0.07)",
            borderRadius: "16px",
            display: "flex",
            flexDirection: "column",
            zIndex: 9999,
            overflow: "hidden",
            boxShadow: "0 24px 64px rgba(0,0,0,0.5)",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          {/* Header */}
          <div
            style={{
              position: "relative",
              padding: "14px 20px 10px",
              borderBottom: "0.5px solid rgba(255,255,255,0.07)",
              display: "flex",
              flexDirection: "column",
              alignItems: "stretch",
              background: "#0D0D0D",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  flexShrink: 0,
                }}
              >
                <img
                  src="/logo.png"
                  alt="AgentValley"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    display: "block",
                  }}
                />
              </div>
              <div>
                <div
                  style={{
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontWeight: 700,
                    fontSize: "15px",
                    color: "white",
                    letterSpacing: "-0.02em",
                  }}
                >
                  Agent<span style={{ color: "#FF6820" }}>Valley</span> AI
                </div>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-start",
                gap: "6px",
                marginTop: "8px",
              }}
            >
              <span className="av-live-dot" />
              <span className="av-live-label">Live now</span>
            </div>
            <button
              onClick={() => setOpen(false)}
              style={{
                position: "absolute",
                top: "12px",
                right: "16px",
                background: "none",
                border: "none",
                color: "rgba(255,255,255,0.4)",
                cursor: "pointer",
                fontSize: "20px",
                lineHeight: 1,
                padding: "4px",
              }}
            >
              ×
            </button>
          </div>

          {/* Messages */}
          <div
            className="av-messages"
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {messages.map((msg, i) => (
              <Message
                key={i}
                msg={msg}
                bookingUrl={bookingUrl}
                onSubmitLead={handleLeadSubmit}
                leadSubmitted={leadSubmitted}
              />
            ))}
            {loading && <TypingIndicator />}

            {messages.length === 1 && !loading && suggestedQuestions.length > 0 && (
              <div style={{ marginTop: "8px" }}>
                <div
                  style={{
                    fontSize: "11px",
                    color: "rgba(255,255,255,0.25)",
                    fontFamily: "'JetBrains Mono', monospace",
                    letterSpacing: "0.1em",
                    marginBottom: "10px",
                  }}
                >
                  QUICK QUESTIONS
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      className="av-suggestion"
                      onClick={() => send(q)}
                      style={{
                        padding: "7px 12px",
                        background: "transparent",
                        border: "0.5px solid rgba(255,255,255,0.12)",
                        borderRadius: "20px",
                        color: "rgba(255,255,255,0.5)",
                        fontSize: "12px",
                        cursor: "pointer",
                        fontFamily: "'Inter', sans-serif",
                        transition: "border-color 0.15s, color 0.15s",
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div
            style={{
              padding: "12px 16px",
              borderTop: "0.5px solid rgba(255,255,255,0.07)",
              display: "flex",
              gap: "8px",
              background: "#0D0D0D",
            }}
          >
            <input
              className="av-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Ask anything about AgentValley..."
              disabled={loading}
              style={{
                flex: 1,
                background: "#1A1A1A",
                border: "0.5px solid rgba(255,255,255,0.1)",
                borderRadius: "8px",
                padding: "10px 14px",
                color: "white",
                fontSize: "13px",
                fontFamily: "'Inter', sans-serif",
              }}
            />
            <button
              onClick={() => send()}
              disabled={loading || !input.trim()}
              style={{
                background:
                  input.trim() && !loading
                    ? "linear-gradient(135deg, #FF8A4A 0%, #FF6820 45%, #E04E0A 100%)"
                    : "rgba(255,104,32,0.18)",
                border: "none",
                borderRadius: "8px",
                width: "40px",
                height: "40px",
                cursor: input.trim() && !loading ? "pointer" : "default",
                color: "white",
                fontSize: "16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                boxShadow:
                  input.trim() && !loading
                    ? "0 4px 14px rgba(224, 78, 10, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.2)"
                    : "none",
                transition: "background 0.15s, box-shadow 0.15s",
              }}
            >
              →
            </button>
          </div>

          <div
            style={{
              padding: "8px 16px",
              textAlign: "center",
              fontSize: "10px",
              color: "rgba(255,255,255,0.2)",
              fontFamily: "'JetBrains Mono', monospace",
              letterSpacing: "0.08em",
              background: "#0D0D0D",
            }}
          >
            Powered by AgentValley AI
          </div>
        </div>
      )}

      {/* Floating button — only shown when chat is closed */}
      {!open && (
        <button
          className="av-launcher"
          onClick={() => setOpen(true)}
          aria-label="Open AgentValley chat"
          style={{
            position: "fixed",
            bottom: "30px",
            right: "24px",
            width: "62px",
            height: "62px",
            borderRadius: "50%",
            border: "none",
            cursor: "pointer",
            zIndex: 9999,
            padding: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "visible",
          }}
        >
          <svg
            className="av-launcher-icon"
            width="28"
            height="28"
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ pointerEvents: "none" }}
          >
            <path
              d="M6 5h20a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H13.5l-6.4 4.8A1 1 0 0 1 5.5 28V8a3 3 0 0 1 3-3z"
              fill="currentColor"
            />
            <circle cx="12.5" cy="16" r="1.6" fill="#0D0D0D" />
            <circle cx="17.5" cy="16" r="1.6" fill="#0D0D0D" />
            <circle cx="22.5" cy="16" r="1.6" fill="#0D0D0D" />
          </svg>
        </button>
      )}
    </>
  );
}
