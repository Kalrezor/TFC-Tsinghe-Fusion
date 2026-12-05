import React, { useEffect, useMemo, useState } from "react";
import chatbotService, { MAX_MESSAGE_LENGTH } from "../services/ChatbotService";
import { CONTACT_RESTAURANT } from "../services/reservationConstants";

// Mensajes que se guardan en pantalla y los que se usan como contexto
const MAX_VISIBLE_MESSAGES = 50;
const HISTORY_FOR_CONTEXT = 10;

const getWelcomeMessage = (role) => {
  if (normalizeRole(role) === "admin") {
    return "Hola. Puedo ayudarte con carta, reservas, mesas, usuarios y consultas internas del restaurante.";
  }

  return "Hola. Puedo ayudarte con la carta, alérgenos, reservas, ofertas y navegación por la web.";
};

const normalizeRole = (role) => {
  const normalized = (role || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (["admin", "administrador", "administrator"].includes(normalized)) {
    return "admin";
  }
  return "comensal";
};

const RestaurantChatbot = ({ user, role, enabled = true }) => {
  const effectiveRole = useMemo(() => normalizeRole(role), [role]);
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      sender: "bot",
      text: getWelcomeMessage(effectiveRole),
    },
  ]);

  useEffect(() => {
    setMessages((prev) => {
      const [firstMessage, ...rest] = prev;
      if (firstMessage?.id !== "welcome") return prev;
      return [
        {
          ...firstMessage,
          text: getWelcomeMessage(effectiveRole),
        },
        ...rest,
      ];
    });
  }, [effectiveRole]);

  if (!user || !role || !enabled) return null;

  const addMessage = (sender, text) => {
    setMessages((prev) => {
      const next = [
        ...prev,
        { id: `${sender}-${Date.now()}-${prev.length}`, sender, text },
      ];
      // Se conserva el saludo y los últimos mensajes
      return next.length > MAX_VISIBLE_MESSAGES
        ? [next[0], ...next.slice(-(MAX_VISIBLE_MESSAGES - 1))]
        : next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || loading) return;

    setInput("");
    addMessage("user", message);
    setLoading(true);

    try {
      const result = await chatbotService.sendMessage({
        message,
        user,
        role: effectiveRole,
        history: messages.slice(-HISTORY_FOR_CONTEXT),
      });
      addMessage("bot", result.answer);
    } catch (error) {
      addMessage(
        "bot",
        error.message ||
          `Ahora mismo no puedo completar la consulta. Si lo necesitas, ${CONTACT_RESTAURANT}.`,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="restaurant-chatbot">
      {isOpen && (
        <section className="chatbot-panel" aria-label="Chatbot Tsinghe">
          <header className="chatbot-header">
            <div>
              <p className="chatbot-kicker">
                {effectiveRole === "admin" ? "Asistente interno" : "Asistente"}
              </p>
              <h2>Tsinghe</h2>
            </div>
            <button
              type="button"
              className="chatbot-close"
              onClick={() => setIsOpen(false)}
              aria-label="Cerrar chatbot"
            >
              X
            </button>
          </header>

          <div className="chatbot-messages">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`chatbot-message ${
                  message.sender === "user" ? "is-user" : "is-bot"
                }`}
              >
                {message.text}
              </div>
            ))}
            {loading && (
              <div className="chatbot-message is-bot">
                Buscando la respuesta...
              </div>
            )}
          </div>

          <form noValidate className="chatbot-form" onSubmit={handleSubmit}>
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={
                effectiveRole === "admin"
                  ? "Reservas de hoy, mesas libres..."
                  : "Platos, alérgenos, reservas..."
              }
              aria-label="Mensaje para el chatbot"
              maxLength={MAX_MESSAGE_LENGTH}
            />
            <button type="submit" disabled={loading || !input.trim()}>
              Enviar
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="chatbot-toggle"
        onClick={() => setIsOpen((value) => !value)}
        aria-label={isOpen ? "Cerrar chatbot" : "Abrir chatbot"}
      >
        Chat
      </button>
    </div>
  );
};

export default RestaurantChatbot;
