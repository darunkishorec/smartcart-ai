from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class UserInfo(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    email: str
    roles: list[str] = Field(default_factory=list)


class UserResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    email: str
    phone: str | None = None
    account_status: str = Field(alias="accountStatus")
    roles: list[str] = Field(default_factory=list)
    created_at: datetime | None = Field(default=None, alias="createdAt")


class AdminUserUpdateRequest(BaseModel):
    status: str = Field(min_length=1, max_length=20)
