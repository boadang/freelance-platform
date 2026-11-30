import smtplib
from email.message import EmailMessage
from app.core.config import settings


def send_otp_email(to_email: str, full_name: str, otp_code: str) -> None:
    if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        raise RuntimeError(
            "Chưa cấu hình SMTP_USER / SMTP_PASSWORD trong file .env để gửi email."
        )

    msg = EmailMessage()
    msg["Subject"] = f"[{settings.SMTP_FROM_NAME}] Mã OTP xác nhận đổi mật khẩu"
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_USER}>"
    msg["To"] = to_email

    text_body = (
        f"Xin chào {full_name},\n\n"
        f"Mã OTP xác nhận thay đổi mật khẩu của bạn là: {otp_code}\n"
        f"Mã có hiệu lực trong vòng 5 phút. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.\n\n"
        f"Trân trọng,\n{settings.SMTP_FROM_NAME}"
    )

    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #1B2632; color: #EEE9DF; border-radius: 14px;">
      <h2 style="margin: 0 0 12px; color: #FFB162;">Xác nhận đổi mật khẩu</h2>
      <p style="margin: 0 0 16px; color: #C9C1B1;">Xin chào <strong>{full_name}</strong>,</p>
      <p style="margin: 0 0 16px; color: #EEE9DF;">Sử dụng mã OTP bên dưới để hoàn tất thay đổi mật khẩu tài khoản FreelanceHub của bạn:</p>
      <div style="background: #2C3B4D; border: 1px solid #FFB162; border-radius: 10px; padding: 16px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 8px; color: #FFB162; margin-bottom: 16px;">
        {otp_code}
      </div>
      <p style="margin: 0; font-size: 13px; color: #C9C1B1;">Mã có hiệu lực trong <strong>5 phút</strong>. Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email và kiểm tra bảo mật tài khoản.</p>
    </div>
    """

    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
        server.starttls()
        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)