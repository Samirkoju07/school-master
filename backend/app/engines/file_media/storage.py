import os
import uuid
from typing import Protocol
from abc import abstractmethod
from fastapi import UploadFile
import aiofiles
from pathlib import Path

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

class StorageProvider(Protocol):
    @abstractmethod
    async def upload(self, file: UploadFile, directory: str) -> str:
        """Uploads a file and returns its public URL or path."""
        pass
        
    @abstractmethod
    async def delete(self, file_path: str) -> bool:
        """Deletes a file by its path/url."""
        pass


class LocalStorageProvider:
    """
    Stores files on the local filesystem (useful for development or single VPS setup).
    Files are stored in the 'uploads' directory at the root of the project.
    """
    def __init__(self):
        # We'll store files in a folder named 'uploads' at the root of the backend directory
        self.upload_dir = Path(os.getcwd()) / "uploads"
        self.upload_dir.mkdir(parents=True, exist_ok=True)
        # Expose uploads via a static route mounted at /uploads
        self.base_url = "/uploads"

    async def upload(self, file: UploadFile, directory: str) -> str:
        # Create directory if it doesn't exist
        target_dir = self.upload_dir / directory
        target_dir.mkdir(parents=True, exist_ok=True)
        
        # Generate a unique filename to prevent collisions
        ext = os.path.splitext(file.filename)[1] if file.filename else ""
        unique_name = f"{uuid.uuid4().hex}{ext}"
        
        file_path = target_dir / unique_name
        
        async with aiofiles.open(file_path, 'wb') as out_file:
            while content := await file.read(1024 * 1024):  # 1MB chunks
                await out_file.write(content)
                
        # Return the URL path
        return f"{self.base_url}/{directory}/{unique_name}"

    async def delete(self, file_path: str) -> bool:
        try:
            # Strip the base_url
            if file_path.startswith(self.base_url):
                rel_path = file_path[len(self.base_url):].lstrip("/")
                full_path = self.upload_dir / rel_path
                if full_path.exists():
                    full_path.unlink()
                    return True
            return False
        except Exception as e:
            logger.error(f"Failed to delete local file {file_path}: {e}")
            return False


class S3StorageProvider:
    """
    Stub for S3-compatible storage (AWS S3, MinIO, DigitalOcean Spaces).
    Can be implemented later when migrating to cloud storage.
    """
    def __init__(self):
        # Initialize boto3 or aiobotocore client here
        pass

    async def upload(self, file: UploadFile, directory: str) -> str:
        # Implement S3 upload
        raise NotImplementedError("S3 storage not yet fully configured")

    async def delete(self, file_path: str) -> bool:
        # Implement S3 delete
        raise NotImplementedError("S3 storage not yet fully configured")


# Factory function to get the storage provider
def get_storage_provider() -> StorageProvider:
    # Based on env config, we could switch to S3 later. 
    # For now, return LocalStorageProvider.
    provider_type = os.getenv("STORAGE_PROVIDER", "local")
    if provider_type == "s3":
        return S3StorageProvider()
    return LocalStorageProvider()
