from fastapi import APIRouter
from app.api.v1 import auth, chats, connectors

api_router = APIRouter()

# Register authentication, chat sessions, and connectors routers
api_router.include_router(auth.router)
api_router.include_router(chats.router)
api_router.include_router(connectors.router)
