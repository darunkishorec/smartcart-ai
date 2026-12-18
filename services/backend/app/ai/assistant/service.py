from uuid import UUID

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.user import User
from app.schemas.ai import AssistantChatRequest, AssistantChatResponse
from app.services.shopping import ShoppingService


class ShoppingAssistant:
    """LLM-backed shopping assistant.

    The assistant is only available when AI_API_KEY is configured. Cart context
    is read from the real shopping session so answers are grounded in the
    customer's current basket rather than invented state.
    """

    def __init__(self, db: Session) -> None:
        self.db = db
        self.shopping_service = ShoppingService(db)

    def answer(self, user: User, request: AssistantChatRequest) -> AssistantChatResponse:
        settings = get_settings()
        if not settings.ai_api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={"code": "AI_UNAVAILABLE", "message": "Shopping assistant is not configured."},
            )

        cart_context = ""
        if request.session_id is not None:
            try:
                cart = self.shopping_service.get_cart(user, request.session_id)
                cart_context = "Current cart: " + ", ".join(
                    f"{item.quantity}x {item.name}" for item in cart.items
                ) + f". Subtotal: {cart.subtotal}."
            except HTTPException:
                cart_context = "No active cart context available."

        system_prompt = (
            "You are SmartCart AI, a concise grocery shopping assistant. "
            "Answer using only the provided cart context and general grocery knowledge. "
            "Do not invent prices, stock levels, or products."
        )
        user_prompt = request.message
        if cart_context:
            user_prompt = f"{cart_context}\n\nCustomer question: {request.message}"

        try:
            response = httpx.post(
                f"{settings.ai_base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {settings.ai_api_key}"},
                json={
                    "model": settings.ai_model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.3,
                },
                timeout=30.0,
            )
            response.raise_for_status()
            payload = response.json()
            reply = payload["choices"][0]["message"]["content"].strip()
        except (httpx.HTTPError, KeyError, IndexError, TypeError) as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={"code": "AI_UNAVAILABLE", "message": "Shopping assistant is temporarily unavailable."},
            ) from exc

        return AssistantChatResponse(reply=reply, model=settings.ai_model)
