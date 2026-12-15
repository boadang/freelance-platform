"""Alembic environment.

URL kết nối lấy từ `settings.DATABASE_URL` (file .env), KHÔNG lưu trong alembic.ini.
Có thể ghi đè bằng `config.set_main_option("sqlalchemy.url", ...)` (dùng trong test).
Chạy lệnh alembic từ thư mục `backend/` để pydantic-settings đọc đúng file .env.
"""
from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool

import app.models  # noqa: F401  (đăng ký TẤT CẢ model vào Base.metadata)
from app.core.config import settings
from app.core.database import Base

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name, disable_existing_loggers=False)

target_metadata = Base.metadata


def _get_url() -> str:
    return config.get_main_option("sqlalchemy.url") or settings.DATABASE_URL


def run_migrations_offline() -> None:
    """Sinh SQL ra stdout (alembic upgrade head --sql), không cần kết nối DB."""
    context.configure(
        url=_get_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = create_engine(_get_url(), poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,  # phát hiện đổi kiểu cột (vd. Numeric(12,2) -> Numeric(14,2))
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
