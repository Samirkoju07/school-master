"""
File Media router — HTTP endpoints for handling file uploads (images, signatures, etc.).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser
from app.engines.file_media.storage import get_storage_provider

router = APIRouter()
storage_provider = get_storage_provider()


@router.post(
    "/upload",
    summary="Upload a file",
    response_model=dict,
)
async def upload_file(
    file: UploadFile = File(...),
    directory: str = Form("general"),
    current_user: CurrentUser = None,
):
    """
    Uploads a file and returns its public URL.
    `directory` can be used to organize files (e.g. 'avatars', 'signatures', 'logos').
    """
    if not current_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    
    # Optional: Basic validation (size limit, allowed extensions) can be added here
    allowed_extensions = {".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp", ".pdf"}
    import os
    ext = os.path.splitext(file.filename)[1].lower() if file.filename else ""
    if ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail=f"File extension {ext} not allowed.")

    try:
        url = await storage_provider.upload(file, directory=directory)
        return {"url": url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete(
    "/delete",
    summary="Delete a file",
)
async def delete_file(
    file_url: str,
    current_user: CurrentUser = None,
):
    """
    Deletes a file given its URL.
    """
    if not current_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    # Assuming only admin or the uploader can delete it, 
    # for simplicity we allow any authenticated user for now.
    success = await storage_provider.delete(file_url)
    if success:
        return {"ok": True}
    else:
        raise HTTPException(status_code=404, detail="File not found or could not be deleted")
