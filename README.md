# Freelance Platform (FastAPI + PostgreSQL + React)

Nền tảng kết nối khách hàng (**Client**) và **Freelancer** với các luồng xác thực JWT, quản lý dự án, chào giá (proposal), hợp đồng & cột mốc thanh toán (milestones), cùng đánh giá sau dự án.

## Tech Stack

- **Backend:** FastAPI, SQLAlchemy 2.0, Alembic (migration), Pydantic v2, PostgreSQL, PyJWT, pwdlib
- **Frontend:** React, TypeScript, Vite, React Router, Tailwind CSS
- **Version Control:** Git & GitHub

## Tính năng chính (MVP)

- **Xác thực & Phân quyền:** Đăng ký/đăng nhập JWT theo vai trò `client` hoặc `freelancer`, bảo vệ route và kiểm tra quyền theo vai trò/chủ sở hữu.
- **Dự án (Projects):** Client tạo dự án mới; Freelancer tìm kiếm và lọc dự án đang mở theo từ khóa và kỹ năng.
- **Chào giá (Proposals):** Freelancer gửi proposal (mức giá, số ngày dự kiến, thư chào hàng); Client duyệt proposal để tự động cập nhật trạng thái dự án (`in_progress`), từ chối các proposal còn lại và tạo hợp đồng (`Contract`).
- **Hợp đồng, Cột mốc & Đánh giá:** Client tạo milestone theo giá trị hợp đồng; Freelancer nộp kết quả; Client duyệt milestone (tự động chuyển hợp đồng và dự án sang `completed` khi toàn bộ milestone được duyệt); hai bên đánh giá 1–5 sao sau khi hoàn tất.

## Cấu trúc thư mục

```text
freelance-platform/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── main.py
│   ├── alembic/            # migration (versions/ chứa các revision)
│   ├── alembic.ini
│   ├── tests/
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   └── types/
│   └── package.json
├── .gitignore
└── README.md

## Chạy backend (lần đầu)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # rồi sửa DATABASE_URL, SECRET_KEY (và SMTP_* nếu cần OTP)
alembic upgrade head          # tạo toàn bộ bảng (backend KHÔNG còn tự create_all)
uvicorn app.main:app --reload
```

> Lệnh `alembic` tìm `alembic.ini` ở thư mục đang đứng. Cách đơn giản nhất là `cd backend` trước khi chạy.
> Đứng ở thư mục gốc repo vẫn chạy được bằng `alembic -c backend/alembic.ini <lệnh>` (file `backend/.env` luôn được đọc, không phụ thuộc thư mục hiện tại).
> Nếu gặp `No config file 'alembic.ini' found` → bạn đang không đứng trong `backend/`, hoặc chưa áp dụng commit Alembic (kiểm tra `ls backend/alembic.ini`).

## Quản lý database với Alembic

**Database đã có sẵn bảng từ phiên bản cũ (do `create_all`)** — *không* chạy `upgrade head` (sẽ lỗi "table already exists"). Thay vào đó:

```bash
alembic stamp head    # đánh dấu DB đang ở revision hiện tại, không đổi gì trong DB
alembic check         # kỳ vọng: "No new upgrade operations detected"
```

Nếu `check` báo có khác biệt, DB của bạn cũ hơn model (vd. thiếu cột `headline`, bảng `notifications`...). Với DB dev, cách sạch nhất là xóa DB, tạo lại rồi `alembic upgrade head`. Với DB có dữ liệu cần giữ: `alembic revision --autogenerate -m "sync"`, đọc kỹ file sinh ra rồi `alembic upgrade head`.

**Khi sửa model** (thêm/đổi cột, bảng, index):

```bash
alembic revision --autogenerate -m "mô tả ngắn"   # sinh file trong alembic/versions/
# ĐỌC và chỉnh file vừa sinh, rồi:
alembic upgrade head
```

Lưu ý khi review file autogenerate:
- **Thêm cột `NOT NULL` vào bảng đã có dữ liệu** → phải có `server_default` (hoặc thêm cột nullable → backfill → đổi sang NOT NULL), nếu không migration sẽ lỗi trên DB có dữ liệu.
- **Đổi tên cột/bảng** bị autogenerate hiểu thành "xóa + tạo mới" (mất dữ liệu) → sửa tay thành `op.alter_column(..., new_column_name=...)`.
- **Thêm/xóa giá trị ENUM** của PostgreSQL không được autogenerate hỗ trợ → viết tay (`ALTER TYPE ... ADD VALUE`).
- Luôn commit file migration cùng thay đổi model trong **cùng một PR**.

Các lệnh hữu ích: `alembic current`, `alembic history`, `alembic downgrade -1`, `alembic upgrade head --sql` (xem SQL mà không chạy).

## Chạy test

```bash
cd backend
pytest -q                     # test chạy trên SQLite, không cần cài Postgres

# Test khóa dòng (race condition) và migration thật cần Postgres.
# DB phải có chữ "test" trong tên vì test sẽ XÓA toàn bộ dữ liệu của nó:
createdb freelance_test
TEST_DATABASE_URL=postgresql+psycopg://postgres:***@localhost:5432/freelance_test pytest -q
```

## Thanh toán milestone (MoMo sandbox mô phỏng)

> **Đây là luồng mô phỏng: hệ thống ghi nhận thanh toán nhưng KHÔNG có tiền thật được chuyển.**
> Giao diện luôn ghi rõ "MoMo Dev Test / Sandbox" và "Giao dịch mô phỏng".

| Endpoint | Ai gọi | Tác dụng |
|---|---|---|
| `POST /api/v1/milestones/{id}/pay` | Client của hợp đồng | Thanh toán (mô phỏng MoMo) và duyệt milestone. Không nhận body: **số tiền lấy từ DB, mã giao dịch do server sinh** (`MOMO-SBX-YYYYMMDD-XXXXXXXX`). |
| `POST /api/v1/milestones/{id}/approve` | Client của hợp đồng | Duyệt khi đã thanh toán **ngoài hệ thống**; ghi nhận `method=manual`, mã `MANUAL-...`. |
| `GET /api/v1/contracts/{id}/payments` | Client hoặc Freelancer của hợp đồng | Lịch sử thanh toán của hợp đồng. |

Đảm bảo của hệ thống:
- Mọi milestone `approved` đều có **đúng một** bản ghi trong bảng `payments` (ràng buộc `UNIQUE(milestone_id)`); không có cách duyệt mà không để lại biên lai.
- Hai request thanh toán đồng thời cho cùng milestone: chỉ một thành công (khóa dòng hợp đồng), request còn lại nhận 400.
- Client không thể tự đặt số tiền hay mã giao dịch.
- Hợp đồng chỉ `completed` khi mọi milestone đã thanh toán **và** tổng bằng giá trị hợp đồng.
- Bảng `payments` dùng `ON DELETE RESTRICT`: không thể xóa hợp đồng/milestone/user làm mất lịch sử thanh toán.
- Migration backfill: milestone đã `approved` từ trước được gắn payment `method=manual`, mã `LEGACY-<id>`.

**Khi tích hợp MoMo thật** (cần tài khoản merchant: `partnerCode`, `accessKey`, `secretKey`), thay thế ở `pay_milestone`:
1. Tạo payment ở trạng thái `pending`, gọi API tạo đơn của MoMo (ký HMAC-SHA256), trả `payUrl` cho frontend.
2. Nhận IPN/webhook từ MoMo, **xác thực chữ ký**, rồi mới chuyển payment sang `succeeded` và duyệt milestone (dùng lại `_settle_milestone`).
3. Enum `payment_status` đã có sẵn `pending`/`failed` cho luồng này.
