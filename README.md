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
