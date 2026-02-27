"""MongoDB Atlas connection using Motor (async)"""
import logging
from motor.motor_asyncio import AsyncIOMotorClient
from core.config import settings

logger = logging.getLogger(__name__)

_client: AsyncIOMotorClient | None = None


async def connect_db():
    global _client
    _client = AsyncIOMotorClient(settings.MONGODB_URI)
    await _client.admin.command("ping")
    logger.info("MongoDB connected")


async def disconnect_db():
    global _client
    if _client:
        _client.close()
        logger.info("MongoDB disconnected")


def get_db():
    return _client[settings.MONGODB_DB]


def get_collection(name: str):
    return get_db()[name]
