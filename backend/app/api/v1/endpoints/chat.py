from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.project import Project
from app.models.social import Friendship, FriendshipStatus, ProjectMessage
from app.models.user import User

router = APIRouter(prefix="/social", tags=["Social & Project Chat"])


class FriendRequestCreate(BaseModel):
    target_user_id: int


class MessageCreate(BaseModel):
    project_id: int
    receiver_id: int
    content: str = Field(min_length=1, max_length=2000)


def _find_friendship(db: Session, user_a: int, user_b: int) -> Friendship | None:
    return (
        db.query(Friendship)
        .filter(
            or_(
                and_(Friendship.requester_id == user_a, Friendship.addressee_id == user_b),
                and_(Friendship.requester_id == user_b, Friendship.addressee_id == user_a),
            )
        )
        .first()
    )


@router.get("/friends/status/{target_user_id}")
def get_friendship_status(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if target_user_id == current_user.id:
        return {"status": "self", "friendship_id": None}
    rel = _find_friendship(db, current_user.id, target_user_id)
    if not rel:
        return {"status": "none", "friendship_id": None}
    return {
        "status": rel.status.value,
        "friendship_id": rel.id,
        "is_requester": rel.requester_id == current_user.id,
    }


@router.post("/friends/request", status_code=status.HTTP_201_CREATED)
def send_friend_request(
    payload: FriendRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.target_user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Không thể tự kết bạn với chính mình")

    target = db.query(User).filter(User.id == payload.target_user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    existing = _find_friendship(db, current_user.id, payload.target_user_id)
    if existing:
        if existing.status == FriendshipStatus.ACCEPTED:
            return {"id": existing.id, "status": "accepted"}
        if existing.status == FriendshipStatus.PENDING and existing.addressee_id == current_user.id:
            existing.status = FriendshipStatus.ACCEPTED
            db.commit()
            db.refresh(existing)
            return {"id": existing.id, "status": "accepted"}
        return {"id": existing.id, "status": existing.status.value}

    rel = Friendship(
        requester_id=current_user.id,
        addressee_id=payload.target_user_id,
        status=FriendshipStatus.PENDING,
    )
    db.add(rel)
    db.commit()
    db.refresh(rel)
    return {"id": rel.id, "status": rel.status.value}


@router.post("/friends/{friendship_id}/accept")
def accept_friend_request(
    friendship_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rel = db.query(Friendship).filter(Friendship.id == friendship_id).first()
    if not rel:
        raise HTTPException(status_code=404, detail="Không tìm thấy lời mời kết bạn")
    if rel.addressee_id != current_user.id:
        raise HTTPException(status_code=403, detail="Chỉ người nhận lời mời mới có thể chấp nhận")
    rel.status = FriendshipStatus.ACCEPTED
    db.commit()
    db.refresh(rel)
    return {"id": rel.id, "status": rel.status.value}


@router.get("/messages")
def list_project_messages(
    project_id: int = Query(...),
    peer_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(ProjectMessage).filter(ProjectMessage.project_id == project_id)
    if peer_id:
        query = query.filter(
            or_(
                and_(
                    ProjectMessage.sender_id == current_user.id,
                    ProjectMessage.receiver_id == peer_id,
                ),
                and_(
                    ProjectMessage.sender_id == peer_id,
                    ProjectMessage.receiver_id == current_user.id,
                ),
            )
        )
    else:
        query = query.filter(
            or_(
                ProjectMessage.sender_id == current_user.id,
                ProjectMessage.receiver_id == current_user.id,
            )
        )
    return query.order_by(ProjectMessage.created_at.asc()).all()


@router.post("/messages", status_code=status.HTTP_201_CREATED)
def send_project_message(
    payload: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án")
    if payload.receiver_id == current_user.id:
        raise HTTPException(status_code=400, detail="Không thể tự gửi tin nhắn cho chính mình")

    msg = ProjectMessage(
        project_id=payload.project_id,
        sender_id=current_user.id,
        receiver_id=payload.receiver_id,
        content=payload.content.strip(),
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg