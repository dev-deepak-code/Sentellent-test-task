import logging
import os
import sys

# Define log file path relative to this file
LOG_DIR = "/home/hp/Desktop/sentellent/backend/logs"
os.makedirs(LOG_DIR, exist_ok=True)
LOG_FILE = os.path.join(LOG_DIR, "app.log")

def setup_logging():
    """
    Sets up a logger that outputs to both a log file and the console.
    Ensures correct formatting and log levels are configured.
    """
    logger = logging.getLogger("sentellent")
    logger.setLevel(logging.INFO)

    # Avoid adding duplicate handlers if already configured
    if not logger.handlers:
        # Create formatter
        formatter = logging.Formatter(
            '[%(asctime)s] %(levelname)s [%(name)s:%(filename)s:%(lineno)d] - %(message)s'
        )

        # File Handler (logs to file)
        try:
            file_handler = logging.FileHandler(LOG_FILE, encoding='utf-8')
            file_handler.setLevel(logging.INFO)
            file_handler.setFormatter(formatter)
            logger.addHandler(file_handler)
        except Exception as e:
            print(f"Failed to initialize logging file handler: {e}", file=sys.stderr)

        # Stream Handler (logs to console)
        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setLevel(logging.INFO)
        console_handler.setFormatter(formatter)
        logger.addHandler(console_handler)

        logger.info(f"Logging initialized. Output file: {LOG_FILE}")

    return logger

# Create pre-configured logger instance
logger = setup_logging()
