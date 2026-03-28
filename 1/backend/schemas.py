from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class UserCreate(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserOut(BaseModel):
    id: int
    name: str
    email: str
    is_admin: bool
    created_at: datetime
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut

class ProductCreate(BaseModel):
    name: str
    description: str
    price: float
    old_price: Optional[float] = None
    category: str
    stock: int = 0
    is_sale: bool = False

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    old_price: Optional[float] = None
    category: Optional[str] = None
    stock: Optional[int] = None
    is_sale: Optional[bool] = None

class ProductOut(BaseModel):
    id: int
    name: str
    description: str
    price: float
    old_price: Optional[float]
    category: str
    image_url: Optional[str]
    stock: int
    is_sale: bool
    created_at: datetime
    class Config:
        from_attributes = True

class CartItemAdd(BaseModel):
    product_id: int
    quantity: int = 1

class CartItemOut(BaseModel):
    id: int
    product: ProductOut
    quantity: int
    class Config:
        from_attributes = True

class CartOut(BaseModel):
    id: int
    items: List[CartItemOut]
    total: float
    class Config:
        from_attributes = True

class OrderItemOut(BaseModel):
    id: int
    product: Optional[ProductOut]
    quantity: int
    price: float
    class Config:
        from_attributes = True

class OrderOut(BaseModel):
    id: int
    total: float
    status: str
    created_at: datetime
    items: List[OrderItemOut]
    class Config:
        from_attributes = True

class OrderStatusUpdate(BaseModel):
    status: str
