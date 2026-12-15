import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.email import send_otp_email
from app.core.security import hash_password, verify_password
from app.models.password_otp import PasswordChangeOTP
from app.models.user import User, UserRole
from app.schemas.user import (
    PasswordChangeConfirm,
    PasswordOTPRequest,
    UserProfileUpdate,
    UserPublic,
    UserResponse,
)
router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
def update_my_profile(
    payload: UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.headline is not None:
        current_user.headline = payload.headline.strip()
    if payload.bio is not None:
        current_user.bio = payload.bio.strip()
    if payload.location is not None:
        current_user.location = payload.location.strip()
    if payload.website_url is not None:
        current_user.website_url = payload.website_url.strip()

    if current_user.role == UserRole.FREELANCER:
        if payload.skills is not None:
            current_user.skills = payload.skills.strip()
        if payload.hourly_rate is not None:
            current_user.hourly_rate = payload.hourly_rate
        if payload.is_available is not None:
            current_user.is_available = payload.is_available

    if current_user.role == UserRole.CLIENT:
        if payload.company_name is not None:
            current_user.company_name = payload.company_name.strip()
        if payload.industry is not None:
            current_user.industry = payload.industry.strip()

    db.commit()
    db.refresh(current_user)
    return current_user

@router.post("/me/password-otp")
def request_password_change_otp(
    payload: PasswordOTPRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu hiện tại không chính xác.",
        )

    now = datetime.now(timezone.utc)
    # Vô hiệu hóa các OTP chưa dùng trước đó của user
    db.query(PasswordChangeOTP).filter(
        PasswordChangeOTP.user_id == current_user.id,
        PasswordChangeOTP.is_used.is_(False),
    ).update({"is_used": True})

    otp_code = f"{secrets.randbelow(1_000_000):06d}"
    otp_record = PasswordChangeOTP(
        user_id=current_user.id,
        otp_hash=hash_password(otp_code),
        expires_at=now + timedelta(minutes=5),
    )
    db.add(otp_record)
    db.commit()

    try:
        send_otp_email(current_user.email, current_user.full_name, otp_code)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Không thể gửi email OTP: {exc}",
        ) from exc

    return {"message": f"Mã OTP 6 số đã được gửi tới {current_user.email}."}


@router.post("/me/change-password")
def confirm_password_change(
    payload: PasswordChangeConfirm,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    otp_record = (
        db.query(PasswordChangeOTP)
        .filter(
            PasswordChangeOTP.user_id == current_user.id,
            PasswordChangeOTP.is_used.is_(False),
        )
        .order_by(PasswordChangeOTP.id.desc())
        .first()
    )

    if not otp_record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bạn chưa yêu cầu mã OTP hoặc mã đã được sử dụng.",
        )

    if otp_record.expires_at < now:
        otp_record.is_used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã OTP đã hết hạn (quá 5 phút). Vui lòng gửi lại mã mới.",
        )

    if otp_record.attempts >= 5:
        otp_record.is_used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.",
        )

    if not verify_password(payload.otp_code, otp_record.otp_hash):
        otp_record.attempts += 1
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã OTP không chính xác.",
        )

    otp_record.is_used = True
    current_user.password_hash = hash_password(payload.new_password)
    db.add(current_user)
    db.commit()

    return {"message": "Đổi mật khẩu thành công."}

@router.get("/featured-freelancers")
def list_featured_freelancers(
    limit: int = Query(default=6, ge=1, le=20),
    db: Session = Depends(get_db),
):
    # NOTE: route này PHẢI khai báo trước "/{user_id}", nếu không FastAPI sẽ
    # khớp "featured-freelancers" vào user_id (int) và trả 422.
    rows = (
        db.query(User)
        .filter(User.role == UserRole.FREELANCER, User.is_active.is_(True))
        .order_by(User.id.desc())
        .limit(limit)
        .all()
    )

    return [
        {
            "id": u.id,
            "name": u.full_name or f"Freelancer #{u.id}",
            "role": u.headline or "Freelancer",
            "rate": (
                f"{float(u.hourly_rate):,.0f} / giờ"
                if u.hourly_rate
                else "Thỏa thuận"
            ),
            "rating": "Thành viên đã xác thực",
            "shortDesc": u.bio
            or "Sẵn sàng nhận dự án và phối hợp theo từng cột mốc rõ ràng.",
            "avatar": "",
            "backdrop": "",
            "skills": (
                [sk.strip() for sk in u.skills.split(",") if sk.strip()]
                if u.skills
                else ["Freelance"]
            ),
            "location": u.location or "Việt Nam",
        }
        for u in rows
    ]


@router.get("/{user_id}", response_model=UserPublic)
def read_user_profile(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy hồ sơ người dùng",
        )
    return user
