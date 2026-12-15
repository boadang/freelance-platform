import re
from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from app.models.user import UserRole

PASSWORD_REGEX = re.compile(
    r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$"
)


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    full_name: str = Field(min_length=2, max_length=150)
    role: UserRole = UserRole.FREELANCER

    @field_validator("password")
    @classmethod
    def validate_strong_password(cls, value: str) -> str:
        if not PASSWORD_REGEX.match(value):
            raise ValueError(
                "Mật khẩu phải có từ 8–72 ký tự và gồm ít nhất 1 chữ thường, "
                "1 chữ in hoa, 1 chữ số và 1 ký tự đặc biệt"
            )
        return value

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Họ và tên phải có ít nhất 2 ký tự")
        return cleaned


class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    headline: str | None = Field(default=None, max_length=200)
    bio: str | None = Field(default=None, max_length=3000)
    location: str | None = Field(default=None, max_length=120)
    website_url: str | None = Field(default=None, max_length=255)
    # Freelancer
    skills: str | None = Field(default=None, max_length=300)
    hourly_rate: float | None = Field(default=None, ge=0)
    is_available: bool | None = None
    # Client
    company_name: str | None = Field(default=None, max_length=150)
    industry: str | None = Field(default=None, max_length=120)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: UserRole
    is_active: bool
    headline: str = ""
    bio: str = ""
    location: str = ""
    website_url: str = ""
    skills: str = ""
    hourly_rate: float | None = None
    is_available: bool = True
    company_name: str = ""
    industry: str = ""
    created_at: datetime


class UserPublic(BaseModel):
    """Hồ sơ công khai: KHÔNG chứa email, is_active hay thông tin nhạy cảm."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    role: UserRole
    headline: str = ""
    bio: str = ""
    location: str = ""
    website_url: str = ""
    skills: str = ""
    hourly_rate: float | None = None
    is_available: bool = True
    company_name: str = ""
    industry: str = ""
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class PasswordOTPRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)


class PasswordChangeConfirm(BaseModel):
    otp_code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(min_length=8, max_length=128)