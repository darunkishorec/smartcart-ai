import uuid
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import APIException
from app.models.catalog import Category, Product
from app.models.inventory import Inventory
from app.models.store import Store
from app.repositories.category import CategoryRepository
from app.repositories.product import ProductRepository
from app.schemas.category import CategoryRequest, CategoryResponse
from app.schemas.common import Page
from app.schemas.product import NutritionResponse, ProductRequest, ProductResponse


def _money(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01")))


def _minor(value: Decimal) -> int:
    return int((value * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


class ProductService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.products = ProductRepository(db)
        self.categories = CategoryRepository(db)

    def _default_store_id(self) -> uuid.UUID | None:
        return self.db.scalar(
            select(Store.id).where(Store.status == "ACTIVE").order_by(Store.created_at.asc()).limit(1)
        )

    def _inventory_by_product(self, product_ids: list[uuid.UUID]) -> dict[uuid.UUID, Inventory]:
        store_id = self._default_store_id()
        if not product_ids or store_id is None:
            return {}
        rows = self.db.scalars(
            select(Inventory).where(Inventory.store_id == store_id, Inventory.product_id.in_(product_ids))
        ).all()
        return {row.product_id: row for row in rows}

    @staticmethod
    def _nutrition(product: Product) -> NutritionResponse | None:
        values = {
            "calories": product.calories,
            "protein_g": product.protein,
            "carbs_g": product.carbohydrates,
            "fat_g": product.fat,
            "sugar_g": product.sugar,
        }
        if all(value is None for value in values.values()):
            return None
        return NutritionResponse(
            calories=_money(product.calories) if product.calories is not None else None,
            protein_g=_money(product.protein) if product.protein is not None else None,
            carbs_g=_money(product.carbohydrates) if product.carbohydrates is not None else None,
            fat_g=_money(product.fat) if product.fat is not None else None,
            sugar_g=_money(product.sugar) if product.sugar is not None else None,
        )

    def _to_response(self, product: Product, inventory: Inventory | None) -> ProductResponse:
        effective_price = product.price
        if product.discount_price is not None and product.discount_price < product.price:
            effective_price = product.discount_price
        in_stock = product.status == "ACTIVE" and inventory is not None and inventory.available_quantity > 0
        return ProductResponse(
            id=str(product.id),
            product_name=product.product_name,
            name=product.product_name,
            description=product.description,
            sku=product.sku,
            barcode=product.barcode,
            category_id=str(product.category_id),
            category_name=product.category.name if product.category else None,
            brand=product.brand,
            price=_money(product.price),
            discount_price=_money(product.discount_price) if product.discount_price is not None else None,
            effective_price=_money(effective_price),
            price_minor=_minor(product.price),
            effective_price_minor=_minor(effective_price),
            currency="INR",
            image_url=product.image_url,
            calories=_money(product.calories) if product.calories is not None else None,
            protein=_money(product.protein) if product.protein is not None else None,
            carbohydrates=_money(product.carbohydrates) if product.carbohydrates is not None else None,
            sugar=_money(product.sugar) if product.sugar is not None else None,
            fat=_money(product.fat) if product.fat is not None else None,
            serving_size=product.serving_size,
            nutrition=self._nutrition(product),
            tags=list(product.tags or []),
            status=product.status,
            in_stock=in_stock,
            created_at=product.created_at,
            updated_at=product.updated_at,
        )

    def list_products(
        self,
        *,
        q: str | None = None,
        category_id: uuid.UUID | None = None,
        status: str | None = None,
        page: int = 1,
        size: int = 20,
        sort: str | None = None,
    ) -> Page[ProductResponse]:
        items, total = self.products.list(
            q=q,
            category_id=category_id,
            status=status or "ACTIVE",
            page=page,
            size=size,
            sort=sort,
        )
        inventory = self._inventory_by_product([product.id for product in items])
        content = [self._to_response(product, inventory.get(product.id)) for product in items]
        return Page(
            content=content,
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def get_product(self, product_id: uuid.UUID) -> ProductResponse:
        product = self.products.get(product_id)
        if product is None or product.status != "ACTIVE":
            raise APIException(status_code=404, code="PRODUCT_NOT_FOUND", message="Product not found")
        inventory = self._inventory_by_product([product.id]).get(product.id)
        return self._to_response(product, inventory)

    def get_product_by_barcode(self, barcode: str) -> ProductResponse:
        product = self.products.get_by_barcode(barcode)
        if product is None or product.status != "ACTIVE":
            raise APIException(status_code=404, code="PRODUCT_NOT_FOUND", message="Product not found")
        inventory = self._inventory_by_product([product.id]).get(product.id)
        return self._to_response(product, inventory)

    def admin_list_products(
        self,
        *,
        q: str | None = None,
        category_id: uuid.UUID | None = None,
        status: str | None = None,
        page: int = 1,
        size: int = 20,
        sort: str | None = None,
    ) -> Page[ProductResponse]:
        items, total = self.products.list(
            q=q,
            category_id=category_id,
            status=status,
            page=page,
            size=size,
            sort=sort,
        )
        inventory = self._inventory_by_product([product.id for product in items])
        return Page(
            content=[self._to_response(product, inventory.get(product.id)) for product in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def _validate_product_refs(self, req: ProductRequest, exclude_id: uuid.UUID | None = None) -> None:
        if not self.categories.exists(req.category_id):
            raise APIException(status_code=422, code="CATEGORY_NOT_FOUND", message="Category does not exist")
        if self.products.sku_exists(req.sku, exclude_id=exclude_id):
            raise APIException(status_code=409, code="SKU_EXISTS", message="SKU already exists")
        if req.barcode and self.products.barcode_exists(req.barcode, exclude_id=exclude_id):
            raise APIException(status_code=409, code="BARCODE_EXISTS", message="Barcode already exists")

    @staticmethod
    def _product_payload(req: ProductRequest) -> dict[str, object]:
        return {
            "product_name": req.product_name.strip(),
            "description": req.description,
            "sku": req.sku.strip(),
            "barcode": req.barcode.strip() if req.barcode else None,
            "category_id": req.category_id,
            "brand": req.brand,
            "price": req.price,
            "discount_price": req.discount_price,
            "image_url": req.image_url,
            "calories": req.calories,
            "protein": req.protein,
            "carbohydrates": req.carbohydrates,
            "sugar": req.sugar,
            "fat": req.fat,
            "serving_size": req.serving_size,
            "tags": req.tags,
            "status": req.status,
        }

    def create_product(self, req: ProductRequest) -> ProductResponse:
        self._validate_product_refs(req)
        product = Product(**self._product_payload(req))
        self.products.create(product)
        self.db.commit()
        product = self.products.get(product.id)
        assert product is not None
        inventory = self._inventory_by_product([product.id]).get(product.id)
        return self._to_response(product, inventory)

    def update_product(self, product_id: uuid.UUID, req: ProductRequest) -> ProductResponse:
        product = self.products.get(product_id)
        if product is None:
            raise APIException(status_code=404, code="PRODUCT_NOT_FOUND", message="Product not found")
        self._validate_product_refs(req, exclude_id=product_id)
        self.products.update(product, self._product_payload(req))
        self.db.commit()
        product = self.products.get(product_id)
        assert product is not None
        inventory = self._inventory_by_product([product.id]).get(product.id)
        return self._to_response(product, inventory)

    def deactivate_product(self, product_id: uuid.UUID) -> None:
        product = self.products.get(product_id)
        if product is None:
            raise APIException(status_code=404, code="PRODUCT_NOT_FOUND", message="Product not found")
        product.status = "INACTIVE"
        self.db.commit()

    def admin_list_categories(self, *, page: int = 1, size: int = 100) -> Page[CategoryResponse]:
        items, total = self.categories.list(status=None, page=page, size=size)
        return Page(
            content=[self._to_category(category) for category in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    @staticmethod
    def _category_payload(req: CategoryRequest) -> dict[str, object]:
        return {
            "name": req.name.strip(),
            "description": req.description,
            "image_url": req.image_url,
            "icon": req.icon,
            "sort_order": req.sort_order,
            "status": req.status,
        }

    def create_category(self, req: CategoryRequest) -> CategoryResponse:
        category = Category(**self._category_payload(req))
        self.categories.create(category)
        self.db.commit()
        category = self.categories.get(category.id)
        assert category is not None
        return self._to_category(category)

    def update_category(self, category_id: uuid.UUID, req: CategoryRequest) -> CategoryResponse:
        category = self.categories.get(category_id)
        if category is None:
            raise APIException(status_code=404, code="CATEGORY_NOT_FOUND", message="Category not found")
        self.categories.update(category, self._category_payload(req))
        self.db.commit()
        category = self.categories.get(category_id)
        assert category is not None
        return self._to_category(category)

    def delete_category(self, category_id: uuid.UUID) -> None:
        category = self.categories.get(category_id)
        if category is None:
            raise APIException(status_code=404, code="CATEGORY_NOT_FOUND", message="Category not found")
        if self.categories.product_count(category_id) > 0:
            raise APIException(status_code=409, code="CATEGORY_IN_USE", message="Category still has products")
        self.categories.delete(category)
        self.db.commit()

    @staticmethod
    def _to_category(category: Category) -> CategoryResponse:
        return CategoryResponse(
            id=str(category.id),
            name=category.name,
            description=category.description,
            image_url=category.image_url,
            icon=category.icon,
            sort_order=category.sort_order,
            status=category.status,
            created_at=category.created_at,
            updated_at=category.updated_at,
        )

    def list_categories(self) -> list[CategoryResponse]:
        return [self._to_category(category) for category in self.categories.list_active()]

    def get_category(self, category_id: uuid.UUID) -> CategoryResponse:
        category = self.categories.get(category_id)
        if category is None:
            raise APIException(status_code=404, code="CATEGORY_NOT_FOUND", message="Category not found")
        return self._to_category(category)
