/* ============================================================
   ChaskiBot · Asistente virtual de Bondly
   Requiere: supabase-js (CDN) + chatbot.css
   ============================================================ */
(() => {
  "use strict";

  /* ------------------------- CONFIGURACIÓN ------------------------- */
  const CONFIG = {
    supabaseUrl: "https://wndcobimcqgocedmbsvu.supabase.co",
    supabaseKey:
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InduZGNvYmltY3Fnb2NlZG1ic3Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NjIxNTQsImV4cCI6MjA4MjUzODE1NH0.ETlzKGkUDWAkuY4dlNLsLDERj_dmRxdj6XiRZjDkPlQ", // clave pública "anon" (la misma de perfil.js)
    webhookUrl:
      "https://maximo12345.app.n8n.cloud/webhook/79a5efae-c634-49f6-bbff-f9089ca89e02/chat",
    defaultName: "Vallejiano",
    botName: "ChaskiBot",
    botLogo: "images/logo bondly.png",
    timeoutMs: 30000,
    nameTimeoutMs: 1500,
    maxHistory: 60,
    storage: { history: "ucv_chat_history", session: "ucv_chat_session" },

    loadingPhrases: [
      "Pensando…",
      "Buscando la mejor respuesta…",
      "Consultando mis apuntes 📚",
      "Casi listo…",
    ],
    //helouda
  };

  /* ------------------------- UTILIDADES ------------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);

  const formatTime = (d = new Date()) =>
    d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

  const safeStorage = {
    get(store, key) {
      try { return JSON.parse(store.getItem(key)); } catch { return null; }
    },
    set(store, key, value) {
      try { store.setItem(key, JSON.stringify(value)); } catch { /* sin espacio / modo privado */ }
    },
  };

  const sessionId = (() => {
    let id = safeStorage.get(sessionStorage, CONFIG.storage.session);
    if (!id) {
      id = `session_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
      safeStorage.set(sessionStorage, CONFIG.storage.session, id);
    }
    return id;
  })();

  /* ------------------------- MARKDOWN SEGURO ------------------------- */
  const escapeHTML = (s) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function inlineMarkdown(raw) {
    return escapeHTML(raw)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
      );
  }

  /** Devuelve un array de bloques HTML (párrafos y listas). */
  function renderMarkdown(text) {
    const blocks = [];
    let list = null;

    const flushList = () => {
      if (!list) return;
      const items = list.items.map((i) => `<li>${i}</li>`).join("");
      blocks.push(`<${list.tag}>${items}</${list.tag}>`);
      list = null;
    };

    for (const line of text.split("\n")) {
      const ul = line.match(/^\s*[-*•]\s+(.*)/);
      const ol = line.match(/^\s*\d+[.)]\s+(.*)/);

      if (ul || ol) {
        const tag = ul ? "ul" : "ol";
        if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
        list.items.push(inlineMarkdown((ul || ol)[1]));
      } else {
        flushList();
        if (line.trim()) blocks.push(`<p>${inlineMarkdown(line)}</p>`);
      }
    }
    flushList();
    return blocks;
  }

  /* ------------------------- INTERFAZ ------------------------- */
  function buildUI() {
    document.body.insertAdjacentHTML(
      "beforeend",
      `
      <div id="chatbot-overlay"></div>

      <section id="chatbot-container" role="dialog" aria-label="${CONFIG.botName}" aria-modal="true">
        <header id="chatbot-header">
          <div id="chatbot-header-content">
            <div id="chatbot-header-icon"><img src="${CONFIG.botLogo}" alt="${CONFIG.botName}" /></div>
            <div id="chatbot-header-text">
              <h3>${CONFIG.botName}</h3>
              <p><span class="status-dot"></span>En línea · responde al instante</p>
            </div>
          </div>
          <div class="header-actions">
            <button id="chatbot-clear" type="button" title="Nueva conversación" aria-label="Nueva conversación">↺</button>
            <button id="chatbot-close" type="button" title="Cerrar" aria-label="Cerrar">×</button>
          </div>
        </header>

        <div id="chatbot-messages" aria-live="polite"></div>

        <div id="chatbot-input-container">
          <input id="chatbot-input" type="text" placeholder="Escribe tu pregunta…" autocomplete="off" maxlength="500" />
          <button id="chatbot-send" type="button" aria-label="Enviar">➤</button>
        </div>
      </section>

      <button id="chatbot-toggle" type="button" aria-label="Abrir asistente">💬</button>
      `
    );

    return {
      container: $("#chatbot-container"),
      overlay: $("#chatbot-overlay"),
      toggle: $("#chatbot-toggle"),
      close: $("#chatbot-close"),
      clear: $("#chatbot-clear"),
      messages: $("#chatbot-messages"),
      input: $("#chatbot-input"),
      send: $("#chatbot-send"),
    };
  }

  /* ------------------------- APP ------------------------- */
  async function init() {
    const ui = buildUI();
    let history = safeStorage.get(sessionStorage, CONFIG.storage.history) || [];
    let busy = false;

    /* ---- abrir / cerrar ---- */
    const setOpen = (open) => {
      ui.container.classList.toggle("is-open", open);
      ui.overlay.classList.toggle("is-open", open);
      ui.toggle.classList.toggle("is-hidden", open);
      if (open) ui.input.focus();
    };
    ui.toggle.addEventListener("click", () => setOpen(true));
    ui.close.addEventListener("click", () => setOpen(false));
    ui.overlay.addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });

    /* ---- mensajes ---- */
    const scrollDown = () => ui.messages.scrollTo({ top: ui.messages.scrollHeight, behavior: "smooth" });

    function persist() {
      history = history.slice(-CONFIG.maxHistory);
      safeStorage.set(sessionStorage, CONFIG.storage.history, history);
    }

    function createMessage(sender, time = formatTime()) {
      const el = document.createElement("div");
      el.className = `message ${sender === "user" ? "user-message" : "bot-message"}`;
      el.innerHTML = `<div class="message-body"></div><span class="message-time">${time}</span>`;
      ui.messages.appendChild(el);
      return el;
    }

    /** Muestra un mensaje; los bloques del bot aparecen escalonados (rápido y fluido). */
    function addMessage(sender, text, { animate = true, save = true, time } = {}) {
      const el = createMessage(sender, time);
      const body = $(".message-body", el);

      if (sender === "user") {
        body.textContent = text;
      } else {
        renderMarkdown(text).forEach((html, i) => {
          body.insertAdjacentHTML("beforeend", html);
          const block = body.lastElementChild;
          if (animate) {
            block.classList.add("reveal");
            block.style.animationDelay = `${i * 90}ms`;
          }
        });
        addCopyButton(el, text);
      }

      if (save) { history.push({ sender, text, time: formatTime() }); persist(); }
      scrollDown();
      return el;
    }

    function addCopyButton(messageEl, text) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-btn";
      btn.textContent = "📋 Copiar";
      btn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = "✅ Copiado";
          setTimeout(() => (btn.textContent = "📋 Copiar"), 1500);
        } catch { btn.textContent = "No se pudo copiar"; }
      });
      messageEl.appendChild(btn);
    }

    function addTyping() {
      const el = document.createElement("div");
      el.className = "typing-indicator";
      el.innerHTML = `<span class="dots"><i></i><i></i><i></i></span><em></em>`;
      const label = $("em", el);
      let n = 0;
      label.textContent = CONFIG.loadingPhrases[0];
      el._timer = setInterval(() => {
        n = (n + 1) % CONFIG.loadingPhrases.length;
        label.textContent = CONFIG.loadingPhrases[n];
      }, 2500);
      ui.messages.appendChild(el);
      scrollDown();
      return el;
    }

    const removeTyping = (el) => { clearInterval(el._timer); el.remove(); };

    function addRetry(text) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "retry-btn";
      btn.textContent = "🔄 Reintentar";
      btn.addEventListener("click", () => { btn.remove(); sendMessage(text, { echo: false }); });
      ui.messages.appendChild(btn);
      scrollDown();
    }

    /* ---- comunicación con n8n ---- */
    async function askBot(text) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), CONFIG.timeoutMs);
      try {
        const res = await fetch(CONFIG.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "sendMessage", sessionId, chatInput: text }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        return data.output ?? data.text ?? data.message ?? "Lo siento, no pude procesar tu mensaje.";
      } finally {
        clearTimeout(timer);
      }
    }

    function setBusy(state) {
      busy = state;
      ui.send.disabled = state;
      ui.input.disabled = state;
      if (!state) ui.input.focus();
    }

    async function sendMessage(rawText, { echo = true } = {}) {
      const text = rawText.trim();
      if (!text || busy) return;

      setBusy(true);
      if (echo) addMessage("user", text);
      ui.input.value = "";

      const typing = addTyping();
      try {
        const answer = await askBot(text);
        removeTyping(typing);
        addMessage("bot", answer);
      } catch (err) {
        console.error("Error del chatbot:", err);
        removeTyping(typing);
        const timedOut = err.name === "AbortError";
        addMessage(
          "bot",
          timedOut
            ? "Tardé demasiado en responder ⏳. ¿Lo intentamos otra vez?"
            : "Ups, algo salió mal al conectarme 😅. Revisa tu conexión e inténtalo de nuevo.",
          { save: false }
        );
        addRetry(text);
      } finally {
        setBusy(false);
      }
    }

    /* ---- eventos de envío ---- */
    ui.send.addEventListener("click", () => sendMessage(ui.input.value));
    ui.input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(ui.input.value); }
    });

    /* ---- saludo / historial ---- */
    async function getUserName() {
      if (!window.supabase) return CONFIG.defaultName;

      try {
        const client = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
        const lookup = (async () => {
          const { data: { session } } = await client.auth.getSession();
          if (!session) return CONFIG.defaultName;
          const { data } = await client
            .from("perfil")
            .select("nombre")
            .eq("id", session.user.id)
            .single();
          return data?.nombre?.split(" ")[0] || CONFIG.defaultName;
        })();
        const timeout = new Promise((_, rej) => setTimeout(rej, CONFIG.nameTimeoutMs));
        return await Promise.race([lookup, timeout]);
      } catch {
        return CONFIG.defaultName;
      }
    }

    async function showWelcome() {
      const name = await getUserName();
      addMessage(
        "bot",
        `¡Hola **${name}**! 👋\n\nSoy tu asistente virtual y estoy aquí para escucharte y orientarte.\n\nCuéntame, ¿cómo te sientes hoy? 💬`,
        { save: false }
      );
    }

    function restoreHistory() {
      history.forEach(({ sender, text, time }) =>
        addMessage(sender, text, { animate: false, save: false, time })
      );
    }

    ui.clear.addEventListener("click", () => {
      history = [];
      persist();
      ui.messages.innerHTML = "";
      showWelcome();
    });

    history.length ? restoreHistory() : showWelcome();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
