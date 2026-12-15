from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.project import Project, ProjectStatus
from app.models.proposal import Proposal, ProposalStatus
from app.models.social import Friendship, FriendshipStatus, ProjectMessage
from app.models.user import User, UserRole
from app.models.notification import Notification

router = APIRouter(prefix="/social", tags=["Social & Project Chat"])


class FriendRequestCreate(BaseModel):
    target_user_id: int


class MessageCreate(BaseModel):
    project_id: int | None = None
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

def _get_project_or_404(db: Session, project_id: int) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án")
    return project


def _assert_can_send_project_message(
    db: Session, project: Project, sender: User, receiver: User
) -> None:
    """Chat theo dự án chỉ diễn ra giữa CHỦ DỰ ÁN và một FREELANCER liên quan.

    Cho phép khi:
      1. Freelancer có proposal pending/accepted trên dự án (hai chiều).
      2. Freelancer hỏi client TRƯỚC khi ứng tuyển (dự án còn open).
      3. Client trả lời freelancer đã nhắn cho mình trong dự án này.
    Mọi trường hợp khác bị chặn để không lách điều kiện kết bạn của DM.
    """
    forbidden = HTTPException(
        status_code=403,
        detail="Bạn không có quyền nhắn tin trong dự án này",
    )

    if project.client_id not in (sender.id, receiver.id):
        raise forbidden

    sender_is_client = sender.id == project.client_id
    freelancer = receiver if sender_is_client else sender
    if freelancer.role != UserRole.FREELANCER or not freelancer.is_active:
        raise forbidden

    has_active_proposal = (
        db.query(Proposal.id)
        .filter(
            Proposal.project_id == project.id,
            Proposal.freelancer_id == freelancer.id,
            Proposal.status.in_([ProposalStatus.PENDING, ProposalStatus.ACCEPTED]),
        )
        .first()
        is not None
    )
    if has_active_proposal:
        return

    if not sender_is_client:
        # Hỏi trước khi ứng tuyển: chỉ khi dự án còn nhận proposal
        if project.status == ProjectStatus.OPEN:
            return
        raise forbidden

    # Client chỉ được trả lời nếu freelancer đã chủ động nhắn trong dự án này
    freelancer_started = (
        db.query(ProjectMessage.id)
        .filter(
            ProjectMessage.project_id == project.id,
            ProjectMessage.sender_id == freelancer.id,
            ProjectMessage.receiver_id == sender.id,
        )
        .first()
        is not None
    )
    if not freelancer_started:
        raise forbidden


@router.get("/friends")
def list_my_friends(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(Friendship)
        .filter(
            or_(
                Friendship.requester_id == current_user.id,
                Friendship.addressee_id == current_user.id,
            )
        )
        .order_by(Friendship.created_at.desc())
        .all()
    )

    return [
        {
            "id": r.id,
            "requester_id": r.requester_id,
            "addressee_id": r.addressee_id,
            "status": r.status.value,
        }
        for r in rows
    ]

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
    db.add(
        Notification(
            recipient_id=payload.target_user_id,
            title="Lời mời kết bạn mới",
            message=f"{current_user.full_name} đã gửi lời mời kết bạn cho bạn.",
            link="/dashboard",
        )
    )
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
    db.add(
        Notification(
            recipient_id=rel.requester_id,
            title="Lời mời kết bạn được chấp nhận",
            message=f"{current_user.full_name} đã đồng ý kết bạn với bạn.",
            link="/dashboard",
        )
    )
    db.commit()
    db.refresh(rel)
    return {"id": rel.id, "status": rel.status.value}


@router.get("/messages")
def list_project_messages(
    project_id: int | None = Query(default=None),
    peer_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(ProjectMessage)

    if peer_id is not None:
        pair_filter = or_(
            and_(
                ProjectMessage.sender_id == current_user.id,
                ProjectMessage.receiver_id == peer_id,
            ),
            and_(
                ProjectMessage.sender_id == peer_id,
                ProjectMessage.receiver_id == current_user.id,
            ),
        )
        query = query.filter(pair_filter)

        # Kiểm tra xem hai người đã là bạn bè chưa
        rel = _find_friendship(db, current_user.id, peer_id)
        are_friends = bool(rel and rel.status == FriendshipStatus.ACCEPTED)

        # Nếu chưa là bạn bè thì mới lọc chặt theo project_id
        if not are_friends:
            if project_id is not None:
                project = _get_project_or_404(db, project_id)
                if project.client_id not in (current_user.id, peer_id):
                    raise HTTPException(
                        status_code=403,
                        detail="Bạn không có quyền xem hội thoại của dự án này",
                    )
                query = query.filter(ProjectMessage.project_id == project_id)
            else:
                query = query.filter(ProjectMessage.project_id.is_(None))
    else:
        query = query.filter(
            or_(
                ProjectMessage.sender_id == current_user.id,
                ProjectMessage.receiver_id == current_user.id,
            )
        )
        if project_id is not None:
            query = query.filter(ProjectMessage.project_id == project_id)

    return query.order_by(ProjectMessage.created_at.asc()).all()


@router.post("/messages", status_code=status.HTTP_201_CREATED)
def send_project_message(
    payload: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.receiver_id == current_user.id:
        raise HTTPException(status_code=400, detail="Không thể tự gửi tin nhắn cho chính mình")

    receiver = db.query(User).filter(User.id == payload.receiver_id).first()
    if not receiver:
        raise HTTPException(status_code=404, detail="Không tìm thấy người nhận")

    if not receiver.is_active:
        raise HTTPException(status_code=404, detail="Không tìm thấy người nhận")

    if payload.project_id is not None:
        project = _get_project_or_404(db, payload.project_id)
        _assert_can_send_project_message(db, project, current_user, receiver)
    else:
        rel = _find_friendship(db, current_user.id, payload.receiver_id)
        if not rel or rel.status != FriendshipStatus.ACCEPTED:
            raise HTTPException(
                status_code=403,
                detail="Hai người cần kết bạn trước khi nhắn tin trực tiếp ngoài dự án",
            )

    msg = ProjectMessage(
        project_id=payload.project_id,
        sender_id=current_user.id,
        receiver_id=payload.receiver_id,
        content=payload.content.strip(),
    )

    notif_title = (
        f"Tin nhắn mới trong Dự án #{payload.project_id}"
        if payload.project_id is not None
        else "Tin nhắn mới từ bạn bè"
    )
    notif_link = (
        f"/projects/{payload.project_id}"
        if payload.project_id is not None
        else "/dashboard"
    )
    short_content = payload.content.strip()[:100] + (
        "..." if len(payload.content.strip()) > 100 else ""
    )

    db.add(msg)
    db.add(
        Notification(
            recipient_id=payload.receiver_id,
            title=notif_title,
            message=f"{current_user.full_name}: {short_content}",
            link=notif_link,
        )
    )
    db.commit()
    db.refresh(msg)
    return msg