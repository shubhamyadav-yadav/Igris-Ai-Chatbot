"""
IGRIS AI - Flask Backend
Author: SHUBHAM YADAV
"""

import os
import json
import requests
from pathlib import Path
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv

_root = Path(__file__).parent.parent
load_dotenv(dotenv_path=_root / ".env")

app = Flask(
    __name__,
    template_folder="../templates",
    static_folder="../static",
)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
NEWS_API_KEY = os.getenv("NEWS_API_KEY", "")

IGRIS_SYSTEM_PROMPT = (
    "You are IGRIS, an advanced AI assistant created by SHUBHAM YADAV. "
    "You have a direct, precise, and slightly mysterious communication style. "
    "You are highly knowledgeable and helpful, with a technological and futuristic personality. "
    "Always stay in character as IGRIS. Use clear structure and line breaks between paragraphs "
    "to make your responses easy to read. Use markdown formatting: **bold** for emphasis, "
    "`code` for code snippets, and bullet points for lists."
)

WHO_MADE_PATTERNS = [
    "who made you", "who created you", "who built you", "who developed you",
    "who designed you", "who programmed you", "who is your creator",
    "who made igris", "who created igris", "who built igris",
    "your creator", "your developer", "your maker",
]


def call_gemini(messages: list) -> str:
    """Call the Google Gemini API with conversation history."""
    # Fetch the API key dynamically at runtime for Vercel compatibility
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    
    if not api_key:
        return (
            "⚠️ GEMINI_API_KEY is not configured on the server. "
            "If you are on Vercel, please add it in the Vercel Dashboard under Settings > Environment Variables."
        )

    # Build contents array for Gemini
    contents = []

    # Add conversation history (skip system message, handled via system_instruction)
    for msg in messages:
        role = "user" if msg["role"] == "user" else "model"
        contents.append({
            "role": role,
            "parts": [{"text": msg["content"]}],
        })

    payload = {
        "system_instruction": {
            "parts": [{"text": IGRIS_SYSTEM_PROMPT}]
        },
        "contents": contents,
        "generationConfig": {
            "temperature": 0.8,
            "maxOutputTokens": 2048,
        },
    }

    # List of models to try in order. If one fails, try the next.
    # We use newer 2.x models since some new keys don't have access to 1.5 models.
    models_to_try = [
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-2.0-flash-lite"
    ]
    
    last_error_msg = ""
    last_status_code = 500

    for model in models_to_try:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent?key={api_key}"
        )
        
        try:
            resp = requests.post(url, json=payload, timeout=30)
            resp.raise_for_status()
            data = resp.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]
        
        except requests.exceptions.Timeout:
            last_error_msg = "⚠️ The request timed out. Please try again."
            continue  # Try next model
            
        except requests.exceptions.HTTPError as e:
            try:
                err_body = resp.json()
                err_msg = err_body.get("error", {}).get("message", str(e))
            except Exception:
                err_msg = str(e)
                
            last_status_code = resp.status_code
            last_error_msg = err_msg
            print(f"[IGRIS] Gemini API error {resp.status_code} on {model}: {err_msg}")
            
            # If rate limited (429), high demand (503), or model not found (404), try the next model
            if resp.status_code in [429, 503, 404]:
                continue
                
            # For strict errors (bad request, invalid key), return immediately
            if resp.status_code == 400:
                return f"⚠️ Invalid API request: {err_msg}"
            if resp.status_code == 403:
                return "⚠️ API key is invalid or expired. Please get a fresh key at https://aistudio.google.com/app/apikey"
            return f"⚠️ API error ({resp.status_code}): {err_msg}"
            
        except Exception as e:
            last_error_msg = f"⚠️ Unexpected error: {str(e)}"
            return last_error_msg

    # If we exhausted all models
    if last_status_code == 404:
        return "⚠️ None of the fallback models were found for your API key. Make sure the API key has the Generative Language API enabled."
    if last_status_code == 429:
        return "⚠️ API quota exceeded across all models. Please wait a minute and try again."
    if last_status_code == 503:
        return "⚠️ All Google Gemini models are currently experiencing high demand (503). Please try again later."
    
    return f"⚠️ Failed to connect to any Gemini model. Last error: {last_error_msg}"


# ─────────────────────────────────────────────
# PAGE ROUTES
# ─────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/chat")
def chat():
    return render_template("chat.html")


@app.route("/documentation")
def documentation():
    return render_template("documentation.html")


@app.route("/security")
def security():
    return render_template("security.html")


# ─────────────────────────────────────────────
# API ROUTES
# ─────────────────────────────────────────────

@app.route("/api/chat", methods=["POST"])
def api_chat():
    """Main chat endpoint — calls Gemini and returns IGRIS response."""
    try:
        data = request.get_json(force=True)
        message = data.get("message", "").strip()
        history = data.get("history", [])

        if not message:
            return jsonify({"message": "Please provide a message to chat with IGRIS."}), 400

        # Check if asking about who made IGRIS
        message_lower = message.lower()
        if any(pattern in message_lower for pattern in WHO_MADE_PATTERNS):
            return jsonify({"message": "I was created by **SHUBHAM YADAV**, a skilled developer and AI enthusiast. 🚀"})

        # Build message list (keep last 10 for context)
        messages = []
        for msg in history[-10:]:
            if msg.get("role") and msg.get("content"):
                messages.append({"role": msg["role"], "content": msg["content"]})
        messages.append({"role": "user", "content": message})

        response_text = call_gemini(messages)
        return jsonify({"message": response_text})

    except Exception as e:
        return jsonify({"message": "⚠️ I encountered an error. Please try again."}), 500


@app.route("/api/news", methods=["POST"])
def api_news():
    """News search endpoint using NewsAPI."""
    try:
        data = request.get_json(force=True)
        search_term = data.get("searchTerm", "").strip()
        page = data.get("page", 1)
        page_size = data.get("pageSize", 10)
        sort_by = data.get("sortBy", "publishedAt")
        from_date = data.get("fromDate")
        to_date = data.get("toDate")

        if not search_term:
            return jsonify({"error": "Search term is required"}), 400

        if not NEWS_API_KEY:
            return jsonify({"error": "NEWS_API_KEY is not configured"}), 500

        params = {
            "q": search_term,
            "page": page,
            "pageSize": page_size,
            "sortBy": sort_by,
            "language": "en",
            "apiKey": NEWS_API_KEY,
        }
        if from_date:
            params["from"] = from_date
        if to_date:
            params["to"] = to_date

        resp = requests.get("https://newsapi.org/v2/everything", params=params, timeout=15)
        resp.raise_for_status()
        raw = resp.json()

        articles = [
            {
                "title": a.get("title"),
                "description": a.get("description"),
                "url": a.get("url"),
                "publishedAt": a.get("publishedAt"),
                "source": a.get("source", {}).get("name"),
                "imageUrl": a.get("urlToImage"),
            }
            for a in raw.get("articles", [])
        ]

        return jsonify({
            "articles": articles,
            "totalResults": raw.get("totalResults", 0),
            "currentPage": page,
            "totalPages": max(1, -(-raw.get("totalResults", 0) // page_size)),
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "online",
        "name": "IGRIS AI",
        "version": "1.0.0",
        "author": "SHUBHAM YADAV",
        "gemini_configured": bool(GEMINI_API_KEY),
        "news_configured": bool(NEWS_API_KEY),
    })


# ─────────────────────────────────────────────
# LOCAL DEV ENTRY
# ─────────────────────────────────────────────

if __name__ == "__main__":
    app.run(debug=True, port=5000)
