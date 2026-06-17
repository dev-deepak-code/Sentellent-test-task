from typing import Generator
from sqlmodel import Session, create_engine
from sqlalchemy.engine.url import make_url
from sqlalchemy import text
from app.core.config import settings
from app.core.logging_config import logger

def create_database_if_not_exists() -> None:
    """
    Checks if the configured database exists. If it does not exist,
    connects to the default 'postgres' database and creates it.
    """
    try:
        url = make_url(settings.DATABASE_URL)
        db_name = url.database
        if not db_name:
            return
            
        # Connect to 'postgres' system database to check and create target DB
        temp_url = url.set(database="postgres")
        # CREATE DATABASE cannot be executed inside a transaction block, 
        # so we run with AUTOCOMMIT isolation level.
        temp_engine = create_engine(temp_url, isolation_level="AUTOCOMMIT")
        
        with temp_engine.connect() as conn:
            exists_query = text("SELECT 1 FROM pg_database WHERE datname = :dbname")
            result = conn.execute(exists_query, {"dbname": db_name}).scalar()
            
            if not result:
                logger.info(f"Database '{db_name}' does not exist. Creating database...")
                # Safely escape the database name by wrapping it in double quotes
                conn.execute(text(f'CREATE DATABASE "{db_name}"'))
                logger.info(f"Database '{db_name}' created successfully.")
            else:
                logger.info(f"Database '{db_name}' already exists.")
                
        temp_engine.dispose()
    except Exception as e:
        logger.error(f"Error checking/creating database: {e}")

# Automatically check/create database before initializing the main engine
create_database_if_not_exists()

# Create the main SQLModel engine
try:
    engine = create_engine(
        settings.DATABASE_URL,
        pool_pre_ping=True,
        echo=False
    )
    logger.info("Database engine successfully created.")
except Exception as e:
    logger.critical(f"Failed to initialize database engine: {e}")
    raise e

def get_session() -> Generator[Session, None, None]:
    """
    FastAPI dependency that provides a transactional database session.
    Automatically handles commit/rollback on errors and closes the session.
    """
    session = Session(engine)
    try:
        yield session
    except Exception as e:
        logger.error(f"Database transaction error: {e}")
        session.rollback()
        raise e
    finally:
        session.close()
