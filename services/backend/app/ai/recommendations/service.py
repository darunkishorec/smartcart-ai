from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.user import User
from app.schemas.ai import ProductRecommendation
from app.services.product import ProductService
from app.services.shopping import ShoppingService


class RecommendationService:
    """Rule-based product recommendations derived from real catalog nutrition data."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.product_service = ProductService(db)
        self.shopping_service = ShoppingService(db)

    def cart_recommendations(self, user: User, session_id: UUID) -> list[ProductRecommendation]:
        cart = self.shopping_service.get_cart(user, session_id)
        cart_product_ids = {item.product_id for item in cart.items}

        statement = (
            select(Product)
            .where(
                Product.status == "ACTIVE",
                Product.protein.is_not(None),
                Product.protein > 0,
            )
            .order_by(Product.protein.desc())
            .limit(24)
        )
        if cart_product_ids:
            statement = statement.where(Product.id.notin_(cart_product_ids))

        candidates = self.db.scalars(statement).all()
        recommendations: list[ProductRecommendation] = []

        for candidate in candidates:
            try:
                product = self.product_service.get_product(candidate.id)
            except HTTPException:
                continue

            protein = float(candidate.protein or Decimal("0"))
            tags = {tag.lower() for tag in candidate.tags}
            score = protein
            reasons: list[str] = []

            if "high-protein" in tags or protein >= 10:
                score += 5
                reasons.append("high-protein")
            if "low-sugar" in tags or (candidate.sugar is not None and candidate.sugar <= Decimal("5")):
                score += 3
                reasons.append("lower-sugar")
            if "high-fiber" in tags or (candidate.fiber is not None and candidate.fiber >= Decimal("3")):
                score += 2
                reasons.append("higher-fiber")
            if not reasons:
                reasons.append("protein-rich")

            recommendations.append(
                ProductRecommendation(
                    product=product,
                    reason=", ".join(reasons),
                    score=round(score, 2),
                )
            )
            if len(recommendations) >= 6:
                break

        return recommendations
