from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from database import get_db
import models, schemas, auth

router = APIRouter()

@router.get("/orders", response_model=List[schemas.OrderOut])
def get_all_orders(db: Session = Depends(get_db), admin=Depends(auth.get_admin_user)):
    return db.query(models.Order).order_by(models.Order.created_at.desc()).all()

@router.put("/orders/{order_id}", response_model=schemas.OrderOut)
def update_order_status(order_id: int, data: schemas.OrderStatusUpdate, db: Session = Depends(get_db), admin=Depends(auth.get_admin_user)):
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Order not found")
    order.status = data.status
    db.commit()
    db.refresh(order)
    return order

@router.get("/users", response_model=List[schemas.UserOut])
def get_all_users(db: Session = Depends(get_db), admin=Depends(auth.get_admin_user)):
    return db.query(models.User).order_by(models.User.created_at.desc()).all()

@router.get("/stats")
def get_stats(db: Session = Depends(get_db), admin=Depends(auth.get_admin_user)):
    total_products = db.query(models.Product).count()
    total_orders = db.query(models.Order).count()
    total_users = db.query(models.User).filter(models.User.is_admin == False).count()
    total_revenue = db.query(models.Order).with_entities(
        __import__('sqlalchemy').func.sum(models.Order.total)
    ).scalar() or 0
    return {
        "total_products": total_products,
        "total_orders": total_orders,
        "total_users": total_users,
        "total_revenue": round(total_revenue, 2)
    }
