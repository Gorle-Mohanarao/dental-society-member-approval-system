from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import Optional
import jwt
from passlib.context import CryptContext

from database import SessionLocal, engine, Base
import models
import schemas

# Create all tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Dental Society Member Approval System")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SECRET_KEY = "dental-society-secret-key-2024"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# ─── Helpers ──────────────────────────────────────────────────────────────────

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=15))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception

    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise credentials_exception
    return user


def get_current_admin(current_user: models.User = Depends(get_current_user)):
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


def seed_admin(db: Session):
    """Ensure the default admin account always exists."""
    admin = db.query(models.User).filter(models.User.email == "admin@gmail.com").first()
    if not admin:
        admin = models.User(
            name="Admin",
            email="admin@gmail.com",
            hashed_password=hash_password("Admin@123"),
            status=models.StatusEnum.APPROVED,
            is_admin=True,
        )
        db.add(admin)
        db.commit()


# Seed on startup
@app.on_event("startup")
def startup_event():
    db = SessionLocal()
    try:
        seed_admin(db)
    finally:
        db.close()


# ─── Auth Routes ──────────────────────────────────────────────────────────────

@app.post("/auth/register", response_model=schemas.UserResponse, status_code=201)
def register(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == user_in.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = models.User(
        name=user_in.name,
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
        status=models.StatusEnum.PENDING,
        is_admin=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/auth/login", response_model=schemas.Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")

    token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {"access_token": token, "token_type": "bearer"}


# ─── Member Routes ────────────────────────────────────────────────────────────

@app.get("/member/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(get_current_user)):
    return current_user


@app.patch("/member/me", response_model=schemas.UserResponse)
def update_name(
    update: schemas.UpdateName,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.status != models.StatusEnum.APPROVED:
        raise HTTPException(
            status_code=403,
            detail="Name can only be updated when status is APPROVED",
        )
    current_user.name = update.name
    db.commit()
    db.refresh(current_user)
    return current_user


# ─── Admin Routes ─────────────────────────────────────────────────────────────

@app.get("/admin/users", response_model=list[schemas.UserResponse])
def list_users(
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return db.query(models.User).filter(models.User.is_admin == False).all()


@app.patch("/admin/users/{user_id}/approve", response_model=schemas.UserResponse)
def approve_user(
    user_id: int,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.status == models.StatusEnum.REJECTED:
        raise HTTPException(status_code=400, detail="A rejected user cannot be approved")
    if user.status == models.StatusEnum.APPROVED:
        raise HTTPException(status_code=400, detail="User is already approved")

    user.status = models.StatusEnum.APPROVED
    db.commit()
    db.refresh(user)
    return user


@app.patch("/admin/users/{user_id}/reject", response_model=schemas.UserResponse)
def reject_user(
    user_id: int,
    admin: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.status == models.StatusEnum.APPROVED:
        raise HTTPException(status_code=400, detail="An approved user cannot be rejected")
    if user.status == models.StatusEnum.REJECTED:
        raise HTTPException(status_code=400, detail="User is already rejected")

    user.status = models.StatusEnum.REJECTED
    db.commit()
    db.refresh(user)
    return user
