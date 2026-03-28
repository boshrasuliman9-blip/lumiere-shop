from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
import models, schemas, auth

router = APIRouter()

@router.post("/checkout", response_model=schemas.OrderOut)
def checkout(db: Session = Depends(get_db), user=Depends(auth.get_current_user)):
    cart = db.query(models.Cart).filter(models.Cart.user_id == user.id).first()
    if not cart or not cart.items:
        raise HTTPException(status_code=400, detail="Cart is empty")
    total = sum(item.product.price * item.quantity for item in cart.items if item.product)
    order = models.Order(user_id=user.id, total=total)
    db.add(order)
    db.flush()
    for item in cart.items:
        order_item = models.OrderItem(
            order_id=order.id,
            product_id=item.product_id,
            quantity=item.quantity,
            price=item.product.price
        )
        db.add(order_item)
        db.delete(item)
    db.commit()
    db.refresh(order)
    return order

@router.get("", response_model=List[schemas.OrderOut])
def get_orders(db: Session = Depends(get_db), user=Depends(auth.get_current_user)):
    return db.query(models.Order).filter(models.Order.user_id == user.id).order_by(models.Order.created_at.desc()).all()

@router.get("/{order_id}", response_model=schemas.OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db), user=Depends(auth.get_current_user)):
    order = db.query(models.Order).filter(models.Order.id == order_id, models.Order.user_id == user.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order
