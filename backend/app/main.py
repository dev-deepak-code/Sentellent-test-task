from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import SQLModel

from app.core.config import settings
from app.core.db import engine
from app.core.logging_config import logger
from app.api.v1.api import api_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Life-span event handler to manage database initialization and LangGraph persistent memory.
    """
    logger.info("Application starting up...")
    try:
        # Create tables (like users, sessions, messages) if they do not exist
        logger.info("Initializing database: Creating SQLModel schema tables...")
        from app.models.models import User, ChatSession, ChatMessage
        SQLModel.metadata.create_all(engine)
        logger.info("Database schemas initialized successfully.")
    except Exception as e:
        logger.critical(f"Database initialization failed: {e}")

    logger.info("Initializing LangGraph async Postgres savers...")
    from langgraph.store.postgres.aio import AsyncPostgresStore
    from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

    async with AsyncPostgresStore.from_conn_string(settings.DATABASE_URL) as store, \
               AsyncPostgresSaver.from_conn_string(settings.DATABASE_URL) as checkpointer:
        
        await store.setup()
        await checkpointer.setup()

        # Save instances to application state
        app.state.store = store
        app.state.checkpointer = checkpointer

        logger.info("LangGraph persistence savers initialized successfully.")
        yield

    logger.info("Application shutting down...")

# Initialize FastAPI App
app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan
)

# Set CORS middleware
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin).rstrip("/") for origin in settings.BACKEND_CORS_ORIGINS],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Include main API Router
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/", tags=["Health Check"])
def health_check():
    """
    Simple health check endpoint.
    """
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "api_version": "v1.0.0"
    }
