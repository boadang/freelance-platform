from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload
from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.models.contract import Contract, ContractStatus
from app.models.milestone import Milestone, MilestoneStatus
from app.models.project import ProjectStatus
from app.models.review import Review
from app.models.user import User, UserRole
from app.schemas.contract import (
    ContractResponse,
    MilestoneCreate,
    MilestoneResponse,
    MilestoneSubmit,
    ReviewCreate,
    ReviewResponse,
)

router = APIRouter(tags=["Contracts, Milestones & Reviews"])


def _get_authorized_contract(db: Session, contract_id: int, user: User) -> Contract:
    contract = (
        db.query(Contract)
        .options(joinedload(Contract.milestones), joinedload(Contract.project))
        .filter(Contract.id == contract_id)
        .first()
    )
    if not contract:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy hợp đồng")
    if user.id not in (contract.client_id, contract.freelancer_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không thuộc hợp đồng này",
        )
    return contract


def _money(value) -> Decimal:
    """Chuẩn hóa về Decimal 2 chữ số để so sánh tiền chính xác (không dùng float)."""
    return Decimal(str(value)).quantize(Decimal("0.01"))


def _lock_contract(db: Session, contract_id: int) -> Contract:
    """Khóa dòng hợp đồng (SELECT ... FOR UPDATE) để tuần tự hóa mọi thay đổi
    milestone/trạng thái của CÙNG một hợp đồng. Luôn khóa contract trước,
    rồi mới đụng milestone, để tránh deadlock."""
    return (
        db.query(Contract)
        .filter(Contract.id == contract_id)
        .populate_existing()
        .with_for_update()
        .one()
    )


def _milestone_total(db: Session, contract_id: int) -> Decimal:
    total = (
        db.query(func.coalesce(func.sum(Milestone.amount), 0))
        .filter(Milestone.contract_id == contract_id)
        .scalar()
    )
    return _money(total)


def _unapproved_count(db: Session, contract_id: int) -> int:
    return (
        db.query(func.count(Milestone.id))
        .filter(
            Milestone.contract_id == contract_id,
            Milestone.status != MilestoneStatus.APPROVED,
        )
        .scalar()
    )


@router.get("/contracts", response_model=list[ContractResponse])
def list_my_contracts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Contract)
        .options(joinedload(Contract.milestones))
        .filter(
            (Contract.client_id == current_user.id)
            | (Contract.freelancer_id == current_user.id)
        )
        .order_by(Contract.started_at.desc())
        .all()
    )


@router.get("/contracts/{contract_id}", response_model=ContractResponse)
def get_contract_detail(
    contract_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _get_authorized_contract(db, contract_id, current_user)


@router.post(
    "/contracts/{contract_id}/milestones",
    response_model=MilestoneResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_milestone(
    contract_id: int,
    payload: MilestoneCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CLIENT)),
):
    contract = _get_authorized_contract(db, contract_id, current_user)
    if contract.client_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ Client mới được tạo milestone",
        )
    # Khóa hợp đồng rồi mới đọc tổng tiền: hai request tạo milestone đồng thời
    # không thể cùng "lọt" qua kiểm tra và làm tổng vượt agreed_amount.
    contract = _lock_contract(db, contract.id)
    if contract.status != ContractStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hợp đồng đã kết thúc, không thể thêm milestone",
        )

    new_total = _milestone_total(db, contract.id) + _money(payload.amount)
    if new_total > _money(contract.agreed_amount):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Tổng tiền milestone vượt quá giá trị hợp đồng ({contract.agreed_amount})",
        )

    milestone = Milestone(
        contract_id=contract.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        amount=payload.amount,
        status=MilestoneStatus.PENDING,
    )
    db.add(milestone)
    db.commit()
    db.refresh(milestone)
    return milestone


@router.post("/milestones/{milestone_id}/submit", response_model=MilestoneResponse)
def submit_milestone(
    milestone_id: int,
    payload: MilestoneSubmit,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.FREELANCER)),
):
    milestone = db.query(Milestone).filter(Milestone.id == milestone_id).first()
    if not milestone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy milestone")

    contract = _get_authorized_contract(db, milestone.contract_id, current_user)
    if contract.freelancer_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ Freelancer của hợp đồng mới được nộp milestone",
        )
    # Khóa hợp đồng rồi đọc lại milestone để tránh nộp đè lên milestone vừa được duyệt
    contract = _lock_contract(db, contract.id)
    db.refresh(milestone)
    if contract.status != ContractStatus.ACTIVE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Hợp đồng không còn hoạt động")
    if milestone.status not in (MilestoneStatus.PENDING, MilestoneStatus.SUBMITTED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Milestone đã được duyệt",
        )

    milestone.submission_note = payload.submission_note.strip()
    milestone.status = MilestoneStatus.SUBMITTED
    db.commit()
    db.refresh(milestone)
    return milestone


@router.post("/milestones/{milestone_id}/approve", response_model=MilestoneResponse)
def approve_milestone(
    milestone_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CLIENT)),
):
    milestone = db.query(Milestone).filter(Milestone.id == milestone_id).first()
    if not milestone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy milestone")

    contract = _get_authorized_contract(db, milestone.contract_id, current_user)
    if contract.client_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ Client mới được duyệt milestone",
        )
    # Khóa hợp đồng + đọc lại milestone: chống duyệt đúp, và chống tình huống hai
    # milestone được duyệt cùng lúc nên không request nào thấy "tất cả đã approved".
    contract = _lock_contract(db, contract.id)
    db.refresh(milestone)
    if contract.status != ContractStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Hợp đồng không còn hoạt động"
        )
    if milestone.status != MilestoneStatus.SUBMITTED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chỉ có thể duyệt milestone ở trạng thái submitted",
        )

    milestone.status = MilestoneStatus.APPROVED
    db.flush()

    # Hợp đồng chỉ hoàn tất khi (1) mọi milestone đã approved VÀ
    # (2) tổng milestone đúng bằng giá trị hợp đồng (agreed_amount).
    # Tránh việc duyệt 1 milestone nhỏ mà đóng luôn cả dự án.
    if _unapproved_count(db, contract.id) == 0 and _milestone_total(
        db, contract.id
    ) == _money(contract.agreed_amount):
        contract.status = ContractStatus.COMPLETED
        if contract.project:
            contract.project.status = ProjectStatus.COMPLETED

    db.commit()
    db.refresh(milestone)
    return milestone


@router.post(
    "/contracts/{contract_id}/reviews",
    response_model=ReviewResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_review(
    contract_id: int,
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    contract = _get_authorized_contract(db, contract_id, current_user)
    if contract.status != ContractStatus.COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chỉ có thể đánh giá sau khi hợp đồng hoàn tất (completed)",
        )

    existing = (
        db.query(Review)
        .filter(
            Review.contract_id == contract.id,
            Review.reviewer_id == current_user.id,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bạn đã đánh giá cho hợp đồng này rồi",
        )

    reviewee_id = (
        contract.freelancer_id
        if current_user.id == contract.client_id
        else contract.client_id
    )

    review = Review(
        contract_id=contract.id,
        reviewer_id=current_user.id,
        reviewee_id=reviewee_id,
        rating=payload.rating,
        comment=payload.comment.strip(),
    )
    db.add(review)
    try:
        db.commit()
    except IntegrityError:
        # Hai request đánh giá đồng thời: unique constraint chặn bản thứ hai
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bạn đã đánh giá cho hợp đồng này rồi",
        )
    db.refresh(review)
    return _serialize_review(db, review)


@router.get("/contracts/{contract_id}/reviews", response_model=list[ReviewResponse])
def list_contract_reviews(
    contract_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_authorized_contract(db, contract_id, current_user)
    reviews = (
        db.query(Review)
        .filter(Review.contract_id == contract_id)
        .order_by(Review.created_at.desc())
        .all()
    )
    return [_serialize_review(db, r) for r in reviews]

def _serialize_review(db: Session, review: Review) -> ReviewResponse:
    reviewer = db.query(User).filter(User.id == review.reviewer_id).first()
    avatar = None
    if reviewer:
        avatar = getattr(reviewer, "avatar_url", None) or getattr(reviewer, "website_url", None) or None

    return ReviewResponse(
        id=review.id,
        contract_id=review.contract_id,
        reviewer_id=review.reviewer_id,
        reviewee_id=review.reviewee_id,
        rating=review.rating,
        comment=review.comment,
        created_at=review.created_at,
        reviewer_name=reviewer.full_name if reviewer else f"User #{review.reviewer_id}",
        reviewer_role=reviewer.role.value if reviewer and getattr(reviewer.role, "value", None) else (
            str(reviewer.role) if reviewer else None
        ),
        reviewer_avatar=avatar,
    )