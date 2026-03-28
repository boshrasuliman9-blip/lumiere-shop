from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, FileResponse
import os, models
from database import engine
from routers import users, products, cart, orders, admin_routes
from auth import hash_password
from database import SessionLocal

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Lumière Candle Shop API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("static/uploads", exist_ok=True)
os.makedirs("admin", exist_ok=True)

app.mount("/static", StaticFiles(directory="static"), name="static")

app.include_router(users.router, prefix="/auth", tags=["Auth"])
app.include_router(products.router, prefix="/products", tags=["Products"])
app.include_router(cart.router, prefix="/cart", tags=["Cart"])
app.include_router(orders.router, prefix="/orders", tags=["Orders"])
app.include_router(admin_routes.router, prefix="/admin", tags=["Admin"])

@app.on_event("startup")
def seed_admin():
    db = SessionLocal()
    try:
        admin = db.query(models.User).filter(models.User.is_admin == True).first()
        if not admin:
            admin_user = models.User(
                name="Admin",
                email="admin@lumiere.com",
                password_hash=hash_password("admin123"),
                is_admin=True
            )
            db.add(admin_user)
            db.commit()
            print("Default admin created: admin@lumiere.com / admin123")
    finally:
        db.close()

@app.get("/")
def root():
    return {"message": "Lumiere Candle Shop API", "docs": "/docs", "admin": "/admin-panel"}

@app.get("/admin-panel", response_class=HTMLResponse)
def admin_panel():
    with open("admin/index.html", "r", encoding="utf-8") as f:
        return f.read()
