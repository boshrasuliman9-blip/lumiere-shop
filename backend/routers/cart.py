from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
import models, schemas, auth

router = APIRouter()

def get_or_create_cart(user, db):
    cart = db.query(models.Cart).filter(models.Cart.user_id == user.id).first()
    if not cart:
        cart = models.Cart(user_id=user.id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
    return cart

def calc_total(cart):
    return sum(item.product.price * item.quantity for item in cart.items if item.product)

@router.get("", response_model=schemas.CartOut)
def get_cart(db: Session = Depends(get_db), user=Depends(auth.get_current_user)):
    cart = get_or_create_cart(user, db)
    return {"id": cart.id, "items": cart.items, "total": calc_total(cart)}

@router.post("/items", response_model=schemas.CartOut)
def add_item(item_data: schemas.CartItemAdd, db: Session = Depends(get_db), user=Depends(auth.get_current_user)):
    product = db.query(models.Product).filter(models.Product.id == item_data.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    cart = get_or_create_cart(user, db)
    existing = next((i for i in cart.items if i.product_id == item_data.product_id), None)
    if existing:
        existing.quantity += item_data.quantity
    else:
        cart_item = models.CartItem(cart_id=cart.id, product_id=item_data.product_id, quantity=item_data.quantity)
        db.add(cart_item)
    db.commit()
    db.refresh(cart)
    return {"id": cart.id, "items": cart.items, "total": calc_total(cart)}

@router.put("/items/{item_id}", response_model=schemas.CartOut)
def update_item(item_id: int, quantity: int, db: Session = Depends(get_db), user=Depends(auth.get_current_user)):
    cart = get_or_create_cart(user, db)
    item = db.query(models.CartItem).filter(models.CartItem.id == item_id, models.CartItem.cart_id == cart.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found")
    if quantity <= 0:
        db.delete(item)
    else:
        item.quantity = quantity
    db.commit()
    db.refresh(cart)
    return {"id": cart.id, "items": cart.items, "total": calc_total(cart)}

@router.delete("/items/{item_id}", response_model=schemas.CartOut)
def remove_item(item_id: int, db: Session = Depends(get_db), user=Depends(auth.get_current_user)):
    cart = get_or_create_cart(user, db)
    item = db.query(models.CartItem).filter(models.CartItem.id == item_id, models.CartItem.cart_id == cart.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found")
    db.delete(item)
    db.commit()
    db.refresh(cart)
    return {"id": cart.id, "items": cart.items, "total": calc_total(cart)}

@router.delete("")
def clear_cart(db: Session = Depends(get_db), user=Depends(auth.get_current_user)):
    cart = get_or_create_cart(user, db)
    for item in cart.items:
        db.delete(item)
    db.commit()
    return {"message": "Cart cleared"}
