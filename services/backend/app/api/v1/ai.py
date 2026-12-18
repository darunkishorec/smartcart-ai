from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.ai.assistant.service import ShoppingAssistant
from app.ai.recommendations.service import RecommendationService
from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.ai import AssistantChatRequest, AssistantChatResponse, ProductRecommendation

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/recommendations/cart", response_model=list[ProductRecommendation])
def cart_recommendations(
    session_id: UUID = Query(alias="sessionId"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ProductRecommendation]:
    return RecommendationService(db).cart_recommendations(current_user, session_id)


@router.post("/assistant/chat", response_model=AssistantChatResponse)
def assistant_chat(
    request: AssistantChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssistantChatResponse:
    return ShoppingAssistant(db).answer(current_user, request)
