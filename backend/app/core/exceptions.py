"""
Global Exception Handlers — Consistent error responses across the API.
"""
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError

from app.core.logging import get_logger

logger = get_logger(__name__)


class AppException(Exception):
    """Base application exception."""
    def __init__(
        self,
        message: str,
        code: str = "INTERNAL_ERROR",
        status_code: int = 500,
        details: dict = None,
    ):
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details or {}
        super().__init__(message)


class NotFoundError(AppException):
    def __init__(self, resource: str, identifier: str = ""):
        super().__init__(
            message=f"{resource} not found{f': {identifier}' if identifier else ''}",
            code="NOT_FOUND",
            status_code=404,
        )


class UnauthorizedError(AppException):
    def __init__(self, message: str = "Authentication required"):
        super().__init__(message=message, code="UNAUTHORIZED", status_code=401)


class ForbiddenError(AppException):
    def __init__(self, message: str = "Insufficient permissions"):
        super().__init__(message=message, code="FORBIDDEN", status_code=403)


class ConflictError(AppException):
    def __init__(self, message: str):
        super().__init__(message=message, code="CONFLICT", status_code=409)


class ValidationError(AppException):
    def __init__(self, message: str, details: dict = None):
        super().__init__(
            message=message, code="VALIDATION_ERROR", status_code=422, details=details
        )


class TenantError(AppException):
    def __init__(self, message: str = "Invalid or inactive tenant"):
        super().__init__(message=message, code="TENANT_ERROR", status_code=400)


def _error_response(
    status_code: int,
    code: str,
    message: str,
    details: dict = None,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "success": False,
            "error": {
                "code": code,
                "message": message,
                "details": details or {},
            },
        },
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Register all global exception handlers."""

    @app.exception_handler(AppException)
    async def app_exception_handler(request: Request, exc: AppException):
        logger.warning(
            "Application error",
            code=exc.code,
            message=exc.message,
            path=str(request.url),
        )
        return _error_response(exc.status_code, exc.code, exc.message, exc.details)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        errors = {}
        for error in exc.errors():
            field = ".".join(str(x) for x in error["loc"][1:])
            errors[field] = error["msg"]
        return _error_response(422, "VALIDATION_ERROR", "Request validation failed", errors)

    @app.exception_handler(IntegrityError)
    async def integrity_error_handler(request: Request, exc: IntegrityError):
        logger.error("Database integrity error", error=str(exc))
        return _error_response(409, "CONFLICT", "Data conflict — record already exists")

    @app.exception_handler(OperationalError)
    async def operational_error_handler(request: Request, exc: OperationalError):
        logger.error("Database operational error", error=str(exc))
        return _error_response(503, "DATABASE_ERROR", "Database temporarily unavailable")

    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        logger.exception("Unhandled exception", error=str(exc), path=str(request.url))
        return _error_response(500, "INTERNAL_ERROR", "An unexpected error occurred")
