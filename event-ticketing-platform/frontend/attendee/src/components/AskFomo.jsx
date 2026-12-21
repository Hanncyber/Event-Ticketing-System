import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Bot,
  ChevronDown,
  LoaderCircle,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import EventCard from "./EventCard";
import { askAI } from "../services/aiService";
import { getErrorMessage } from "../services/api";
import "../styles/events.css";
import "../styles/ai-assistant.css";

const INITIAL_MESSAGE = {
  id: "fomo-intro",
  role: "assistant",
  content:
    "Hey! I'm FOMO AI. Tell me what you're in the mood for and I'll help you discover events.",
  isIntro: true,
};

const SUGGESTIONS = [
  "Find tech events in Cairo",
  "Show me events under 300 EGP",
  "What's happening this weekend?",
];

const REVIEW_SUMMARY_SUGGESTION = "Summarise this event's attendee reviews";

const looksLikeReviewSummary = (text) =>
  /\b(review|reviews|feedback|rating|ratings|comment|comments)\b/i.test(text) &&
  /\b(summary|summar|summaris|summariz|recap|overview)\b/i.test(text) ||
  /(لخص|تلخيص|ملخص|الخلاصة).{0,45}(التقييمات|المراجعات|التعليقات|آراء الحضور)/i.test(text);

const makeId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export default function AskFomo() {
  const location = useLocation();
  const eventDetailsMatch = location.pathname.match(/^\/events\/([a-f0-9]{24})\/?$/i);
  const currentEventId = eventDetailsMatch?.[1] || null;
  const suggestions = currentEventId
    ? [REVIEW_SUMMARY_SUGGESTION, ...SUGGESTIONS.slice(0, 2)]
    : SUGGESTIONS;

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("Finding events...");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const hasConversation = messages.some((message) => !message.isIntro);

  useEffect(() => {
    if (!isOpen) return;

    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    inputRef.current?.focus();
  }, [isOpen, messages, isLoading]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleNewConversation = () => {
    if (isLoading) return;
    setMessages([INITIAL_MESSAGE]);
    setInput("");
  };

  const sendMessage = async (text) => {
    const message = text.trim();
    if (!message || isLoading) return;

    // Send only actual conversation turns; the welcome message is UI-only.
    const history = messages
      .filter(
        (item) =>
          !item.isIntro &&
          !item.excludeFromHistory &&
          ["user", "assistant"].includes(item.role)
      )
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));

    const userMessage = {
      id: makeId(),
      role: "user",
      content: message,
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setIsLoading(true);
    setLoadingLabel(looksLikeReviewSummary(message) ? "Summarising attendee reviews..." : "Finding events...");

    try {
      const result = await askAI({ message, history, eventId: currentEventId });

      setMessages((current) => [
        ...current,
        {
          id: makeId(),
          role: "assistant",
          content:
            typeof result?.reply === "string" && result.reply.trim()
              ? result.reply
              : "I couldn't prepare an answer. Please try asking another way.",
          events: Array.isArray(result?.events) ? result.events : [],
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: makeId(),
          role: "assistant",
          content: getErrorMessage(
            error,
            "I couldn't connect right now. Please try again in a moment."
          ),
          isError: true,
          excludeFromHistory: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="fomo-ai-root">
      {isOpen && (
        <section
          id="fomo-ai-panel"
          className="fomo-ai-panel"
          role="dialog"
          aria-modal="false"
          aria-label="FOMO AI event assistant"
        >
          <header className="fomo-ai-header">
            <div className="fomo-ai-brand">
              <div className="fomo-ai-avatar" aria-hidden="true">
                <Sparkles size={19} />
              </div>
              <div className="fomo-ai-heading">
                <strong>FOMO AI</strong>
                <span>YOUR EVENT SIDEKICK</span>
              </div>
            </div>

            <div className="fomo-ai-header-actions">
              <button
                type="button"
                className="fomo-ai-icon-button"
                onClick={handleNewConversation}
                disabled={isLoading || !hasConversation}
                aria-label="Start a new conversation"
                title="New conversation"
              >
                <RotateCcw size={16} />
              </button>
              <button
                type="button"
                className="fomo-ai-icon-button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimize FOMO AI"
                title="Minimize"
              >
                <ChevronDown size={19} />
              </button>
            </div>
          </header>

          <div className="fomo-ai-subheader">
            <span className="fomo-ai-status-dot" />
            Discover events using the FOMO event catalogue
          </div>

          <div className="fomo-ai-messages" aria-live="polite" aria-relevant="additions">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`fomo-ai-message-row ${message.role === "user" ? "is-user" : "is-assistant"}`}
              >
                {message.role === "assistant" && (
                  <div className="fomo-ai-message-avatar" aria-hidden="true">
                    <Bot size={15} />
                  </div>
                )}

                <div className="fomo-ai-message-content">
                  <div
                    className={`fomo-ai-bubble ${message.role === "user" ? "user-bubble" : "assistant-bubble"} ${message.isError ? "error-bubble" : ""}`}
                  >
                    {message.content}
                  </div>

                  {message.events?.length > 0 && (
                    <div className="fomo-ai-event-results">
                      <div className="fomo-ai-results-heading">
                        <span>EVENTS FOR YOU</span>
                        <span>{message.events.length} FOUND</span>
                      </div>
                      <div className="fomo-ai-event-list">
                        {message.events.map((event) => (
                          <EventCard key={event._id} event={event} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {!hasConversation && (
              <div className="fomo-ai-suggestions">
                <span className="fomo-ai-suggestions-label">TRY ASKING</span>
                {suggestions.map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    className="fomo-ai-suggestion"
                    onClick={() => sendMessage(suggestion)}
                    disabled={isLoading}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            {isLoading && (
              <div className="fomo-ai-message-row is-assistant">
                <div className="fomo-ai-message-avatar" aria-hidden="true">
                  <Bot size={15} />
                </div>
                <div className="fomo-ai-typing" aria-label="FOMO AI is thinking">
                  <LoaderCircle size={15} className="fomo-ai-spinner" />
                  <span>{loadingLabel}</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="fomo-ai-composer" onSubmit={handleSubmit}>
            <label className="fomo-ai-sr-only" htmlFor="fomo-ai-message">
              Ask FOMO AI about events and attendee reviews
            </label>
            <textarea
              id="fomo-ai-message"
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  handleSubmit(event);
                }
              }}
              placeholder="Ask about events, places, or ticket prices..."
              rows={1}
              maxLength={1200}
              disabled={isLoading}
            />
            <button
              type="submit"
              className="fomo-ai-send-button"
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
              title="Send message"
            >
              {isLoading ? <LoaderCircle size={17} className="fomo-ai-spinner" /> : <Send size={17} />}
            </button>
          </form>
          <div className="fomo-ai-disclaimer">
            AI suggestions are based on event data and may not reflect live ticket changes.
          </div>
        </section>
      )}

      <button
        type="button"
        className={`fomo-ai-launcher ${isOpen ? "is-open" : ""}`}
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        aria-controls="fomo-ai-panel"
        aria-label={isOpen ? "Close FOMO AI assistant" : "Open FOMO AI assistant"}
      >
        {isOpen ? <X size={21} /> : <MessageCircle size={21} />}
        <span>{isOpen ? "Close" : "Ask FOMO"}</span>
      </button>
    </div>
  );
}
