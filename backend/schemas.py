from pydantic import BaseModel, EmailStr
from datetime import datetime
from models import StatusEnum


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str


class UpdateName(BaseModel):
    name: str


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    status: StatusEnum
    is_admin: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str
