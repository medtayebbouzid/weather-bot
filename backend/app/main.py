import json
import os
import re
from typing import Any, Dict, List

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from groq import Groq

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
WEATHER_API_KEY = os.getenv("WEATHER_API_KEY")
MODEL = os.getenv("MODEL", "llama-3.3-70b-versatile")

if not GROQ_API_KEY:
    raise RuntimeError("Missing GROQ_API_KEY in environment variables.")

if not WEATHER_API_KEY:
    raise RuntimeError("Missing WEATHER_API_KEY in environment variables.")

client = Groq(api_key=GROQ_API_KEY)

app = FastAPI(title="AI Weather Bot API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(default_factory=list)


class ChatResponse(BaseModel):
    reply: str


WEATHER_KEYWORDS = (
    "meteo",
    "météo",
    "temperature",
    "température",
    "degre",
    "degré",
    "pluie",
    "vent",
    "neige",
    "climat",
    "temps",
    "prevision",
    "prévision",
)

CITY_HINT_PATTERNS = (
    r"\b(?:a|à|de|pour|sur)\s+[a-zA-ZÀ-ÿ][a-zA-ZÀ-ÿ\-\s']{1,}",
    r"\b(?:paris|london|londres|tunis|sousse|lyon|marseille|nice|berlin|rome|madrid)\b",
)


def get_weather(city: str) -> str:
    url = (
        "http://api.openweathermap.org/data/2.5/weather"
        f"?q={city}&appid={WEATHER_API_KEY}&units=metric&lang=fr"
    )
    try:
        result = requests.get(url, timeout=10)
        data = result.json()
        if data.get("cod") != 200:
            return f"Ville non trouvee : {city}."
        temp = data["main"]["temp"]
        description = data["weather"][0]["description"]
        return f"{temp} degres C a {city} ({description})."
    except requests.RequestException:
        return "Erreur de connexion a l'API meteo."


def should_enable_weather_tools(messages: List[Dict[str, Any]]) -> bool:
    user_messages = [m for m in messages if m.get("role") == "user"]
    if not user_messages:
        return False

    last_user_content = user_messages[-1].get("content", "")
    normalized = last_user_content.lower()

    has_weather_keyword = any(keyword in normalized for keyword in WEATHER_KEYWORDS)
    has_city_hint = any(re.search(pattern, normalized) for pattern in CITY_HINT_PATTERNS)
    return has_weather_keyword and has_city_hint


@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.post("/api/chat", response_model=ChatResponse)
def chat(payload: ChatRequest) -> ChatResponse:
    messages: List[Dict[str, Any]] = [
        {
            "role": "system",
            "content": (
                "Tu es un assistant meteo amical. Reponds en francais. "
                "N'utilise l'outil meteo que si l'utilisateur demande explicitement la meteo "
                "d'une ville precise. Si la ville n'est pas specifiee, pose une question de clarification."
            ),
        }
    ]
    messages.extend([m.model_dump() for m in payload.messages])

    tools = [
        {
            "type": "function",
            "function": {
                "name": "get_weather",
                "description": "Donne la meteo actuelle d'une ville",
                "parameters": {
                    "type": "object",
                    "properties": {"city": {"type": "string"}},
                    "required": ["city"],
                },
            },
        }
    ]

    try:
        completion_params: Dict[str, Any] = {
            "model": MODEL,
            "messages": messages,
        }

        if should_enable_weather_tools(messages):
            completion_params["tools"] = tools

        first_response = client.chat.completions.create(**completion_params)
        response_msg = first_response.choices[0].message

        if response_msg.tool_calls:
            serialized_tool_calls: List[Dict[str, Any]] = []
            for tool_call in response_msg.tool_calls:
                serialized_tool_calls.append(
                    {
                        "id": tool_call.id,
                        "type": "function",
                        "function": {
                            "name": tool_call.function.name,
                            "arguments": tool_call.function.arguments,
                        },
                    }
                )

            messages.append(
                {
                    "role": "assistant",
                    "content": response_msg.content,
                    "tool_calls": serialized_tool_calls,
                }
            )
            for tool_call in response_msg.tool_calls:
                arguments = json.loads(tool_call.function.arguments)
                city = arguments.get("city", "")
                weather_result = get_weather(city)

                messages.append(
                    {
                        "tool_call_id": tool_call.id,
                        "role": "tool",
                        "name": "get_weather",
                        "content": weather_result,
                    }
                )

            final_response = client.chat.completions.create(model=MODEL, messages=messages)
            reply = final_response.choices[0].message.content or ""
            return ChatResponse(reply=reply)

        reply = response_msg.content or ""
        return ChatResponse(reply=reply)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erreur backend: {exc}") from exc
