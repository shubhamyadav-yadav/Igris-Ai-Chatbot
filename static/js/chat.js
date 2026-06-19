/**
 * IGRIS AI — Chat Frontend Logic
 * Author: SHUBHAM YADAV
 */

(function () {
  "use strict";

  // ── DOM References ──────────────────────────────────
  const form        = document.getElementById("chatForm");
  const input       = document.getElementById("messageInput");
  const sendBtn     = document.getElementById("sendBtn");
  const sendIcon    = document.getElementById("sendIcon");
  const sendSpinner = document.getElementById("sendSpinner");
  const messagesArea = document.getElementById("messagesArea");
  const typingIndicator = document.getElementById("typingIndicator");

  // ── State ───────────────────────────────────────────
  let conversationHistory = [];
  let isLoading = false;

  // ── Emoji Enhancement ───────────────────────────────
  function enhanceWithEmojis(text) {
    return text
      .replace(/\b(AI|artificial intelligence)\b/gi, "🤖 $1")
      .replace(/\b(code|coding|programming)\b/gi, "💻 $1")
      .replace(/\b(data|database)\b/gi, "📊 $1")
      .replace(/\b(security|secure)\b/gi, "🔒 $1")
      .replace(/\b(network|internet)\b/gi, "🌐 $1")
      .replace(/\b(machine learning|ML)\b/gi, "🧠 $1")
      .replace(/\b(cloud|server)\b/gi, "☁️ $1")
      .replace(/\b(API)\b/gi, "🔌 $1")
      .replace(/\b(bug|error)\b/gi, "🐛 $1")
      .replace(/\b(success|successful)\b/gi, "✅ $1")
      .replace(/\b(warning|caution)\b/gi, "⚠️ $1")
      .replace(/\b(tip|tips)\b/gi, "💡 $1")
      .replace(/\b(search|find)\b/gi, "🔍 $1")
      .replace(/\b(download)\b/gi, "⬇️ $1")
      .replace(/\b(upload)\b/gi, "⬆️ $1")
      .replace(/\b(settings|config)\b/gi, "⚙️ $1")
      .replace(/\b(fast|speed|quick)\b/gi, "⚡ $1")
      .replace(/\b(update|upgrade)\b/gi, "🔄 $1")
      .replace(/\b(help|support)\b/gi, "🆘 $1")
      .replace(/\b(video|youtube)\b/gi, "🎥 $1")
      .replace(/\b(music|audio)\b/gi, "🎵 $1")
      .replace(/\b(image|photo|picture)\b/gi, "🖼️ $1")
      .replace(/\b(game|gaming)\b/gi, "🎮 $1")
      .replace(/\b(book|read)\b/gi, "📚 $1")
      .replace(/\b(news|article)\b/gi, "📰 $1")
      .replace(/\b(weather)\b/gi, "🌤️ $1")
      .replace(/\b(fire|hot)\b/gi, "🔥 $1")
      .replace(/\b(cool|awesome)\b/gi, "😎 $1")
      .replace(/\b(rocket|launch)\b/gi, "🚀 $1")
      .replace(/\b(target|goal)\b/gi, "🎯 $1")
      .replace(/\b(key|password)\b/gi, "🔑 $1")
      .replace(/\b(shield|protect)\b/gi, "🛡️ $1")
      .replace(/\b(work|office)\b/gi, "💼 $1")
      .replace(/\b(school|education)\b/gi, "🎓 $1");
  }

  // ── Markdown Renderer ───────────────────────────────
  function renderMarkdown(text) {
    return text
      // Escape HTML first
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      // Bold
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      // Italic
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      // Inline code
      .replace(/`(.*?)`/g, '<code>$1</code>')
      // Bullet points
      .replace(/^[\*\-] (.+)$/gm, '<li>$1</li>')
      // Numbered list
      .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
      // Wrap consecutive <li> in <ul>
      .replace(/(<li>.*<\/li>\n?)+/g, '<ul style="margin:.4rem 0 .4rem 1.2rem;list-style:disc">$&</ul>')
      // Paragraphs (double newline)
      .replace(/\n\n/g, '</p><p class="mb-p">')
      // Single newline → <br>
      .replace(/\n/g, '<br>');
  }

  // ── Typewriter Effect ────────────────────────────────
  function typeWriter(bubbleBody, fullText, onDone) {
    let i = 0;
    const speed = 18; // ms per character

    // Show plain text first (invisible), then type
    bubbleBody.innerHTML = "";
    const cursor = document.createElement("span");
    cursor.style.cssText = "display:inline-block;width:2px;height:1em;background:var(--green);margin-left:2px;vertical-align:middle;animation:blink 1s infinite";
    bubbleBody.appendChild(cursor);

    const timer = setInterval(() => {
      if (i < fullText.length) {
        cursor.before(document.createTextNode(fullText[i]));
        i++;
        // Auto-scroll
        messagesArea.scrollTop = messagesArea.scrollHeight;
      } else {
        clearInterval(timer);
        // Replace plain text with rendered markdown
        bubbleBody.innerHTML = renderMarkdown(fullText);
        messagesArea.scrollTop = messagesArea.scrollHeight;
        if (onDone) onDone();
      }
    }, speed);
  }

  // ── Create Message Element ───────────────────────────
  function createUserMessage(text) {
    const wrapper = document.createElement("div");
    wrapper.className = "message message--user";
    const bubble = document.createElement("div");
    bubble.className = "message-bubble bubble--user";
    bubble.textContent = text;
    wrapper.appendChild(bubble);
    return wrapper;
  }

  function createAssistantMessage() {
    const wrapper = document.createElement("div");
    wrapper.className = "message message--assistant";
    const bubble = document.createElement("div");
    bubble.className = "message-bubble bubble--assistant";

    const header = document.createElement("div");
    header.className = "bubble-header";
    header.innerHTML = `<div class="dot dot-green pulse-anim"></div><span class="bubble-name">IGRIS</span>`;

    const body = document.createElement("div");
    body.className = "bubble-body";

    bubble.appendChild(header);
    bubble.appendChild(body);
    wrapper.appendChild(bubble);
    return { wrapper, body };
  }

  // ── Set Loading State ────────────────────────────────
  function setLoading(loading) {
    isLoading = loading;
    input.disabled = loading;
    sendBtn.disabled = loading;
    sendIcon.style.display  = loading ? "none" : "block";
    sendSpinner.style.display = loading ? "block" : "none";
    typingIndicator.style.display = loading ? "block" : "none";
    if (!loading) input.focus();
  }

  // ── Send Message ─────────────────────────────────────
  async function sendMessage(userText) {
    if (!userText.trim() || isLoading) return;

    // Add user message to UI
    const userEl = createUserMessage(userText);
    messagesArea.appendChild(userEl);
    messagesArea.scrollTop = messagesArea.scrollHeight;

    // Update history
    conversationHistory.push({ role: "user", content: userText });

    // Show loading
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          history: conversationHistory.slice(-12), // last 12 messages
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const rawText  = data.message || "⚠️ No response received.";
      const enhanced = enhanceWithEmojis(rawText);

      // Hide typing indicator, show response
      setLoading(false);

      // Create assistant message element
      const { wrapper, body } = createAssistantMessage();
      messagesArea.appendChild(wrapper);
      messagesArea.scrollTop = messagesArea.scrollHeight;

      // Typewriter effect
      typeWriter(body, enhanced, () => {
        // Save to history after typing completes
        conversationHistory.push({ role: "assistant", content: rawText });
        // Keep history to last 20 messages
        if (conversationHistory.length > 20) {
          conversationHistory = conversationHistory.slice(-20);
        }
      });

    } catch (err) {
      console.error("IGRIS chat error:", err);
      setLoading(false);

      const { wrapper, body } = createAssistantMessage();
      messagesArea.appendChild(wrapper);
      body.innerHTML = renderMarkdown("⚠️ I encountered an error connecting to the server. Please check your internet connection or try again.\n\n*If this persists, verify your GEMINI_API_KEY is set correctly.*");
      messagesArea.scrollTop = messagesArea.scrollHeight;
    }
  }

  // ── Form Submit ──────────────────────────────────────
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    sendMessage(text);
  });

  // ── Enter key (already handled by form submit) ───────
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      // Handled by form submit
    }
  });

  // ── Focus input on load ──────────────────────────────
  input.focus();

})();
