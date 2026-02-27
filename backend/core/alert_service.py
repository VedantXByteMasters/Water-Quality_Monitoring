import asyncio
import smtplib
from email.message import EmailMessage
from core.config import settings
from core.redis_client import get_redis
import requests


async def send_email(subject, body, attachments):
    msg = EmailMessage()
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = settings.ALERT_EMAIL
    msg["Subject"] = subject
    msg.set_content(body)

    for file_path in attachments:
        with open(file_path, "rb") as f:
            file_data = f.read()
            file_name = file_path.split("/")[-1]
            msg.add_attachment(file_data, maintype="application",
                               subtype="octet-stream", filename=file_name)

    with smtplib.SMTP_SSL(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
        server.login(settings.SMTP_EMAIL, settings.SMTP_PASSWORD)
        server.send_message(msg)


async def send_telegram(message):
    url = f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": settings.TELEGRAM_CHAT_ID,
        "text": message
    }
    requests.post(url, data=payload)


async def start_repeating_alert(tenant_id, message):
    redis = get_redis()
    key = f"alert:{tenant_id}:active"

    await redis.set(key, "true")

    while True:
        status = await redis.get(key)
        if status != "true":
            break

        await send_telegram(message)
        await asyncio.sleep(60)


async def stop_repeating_alert(tenant_id):
    redis = get_redis()
    key = f"alert:{tenant_id}:active"
    await redis.set(key, "false")