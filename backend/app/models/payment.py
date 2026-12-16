import enum
from datetime import datetime, timezone

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class PaymentMethod(str, enum.Enum):
    MOMO_SANDBOX = "momo_sandbox"  # luồng MoMo mô phỏng (không có tiền thật)
    MANUAL = "manual"  # client tự xác nhận đã thanh toán ngoài hệ thống


class PaymentStatus(str, enum.Enum):
    PENDING = "pending"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class Payment(Base):
    """Bản ghi thanh toán cho một milestone. Là sổ ghi tài chính nên các FK dùng
    RESTRICT: không cho xóa hợp đồng/milestone/user làm mất lịch sử thanh toán."""

    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    contract_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("contracts.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    # unique: mỗi milestone chỉ có tối đa MỘT thanh toán (chốt chặn cuối chống trả tiền hai lần)
    milestone_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("milestones.id", ondelete="RESTRICT"), unique=True, nullable=False
    )
    payer_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    payee_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    # Luôn lấy từ milestone.amount ở server, KHÔNG nhận từ client
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    method: Mapped[PaymentMethod] = mapped_column(
        Enum(PaymentMethod, name="payment_method"), nullable=False
    )
    status: Mapped[PaymentStatus] = mapped_column(
        Enum(PaymentStatus, name="payment_status"),
        default=PaymentStatus.SUCCEEDED,
        nullable=False,
    )
    transaction_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    milestone = relationship("Milestone", back_populates="payment")
