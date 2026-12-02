"""Единый формат ошибок контракта: {"detail": {"code", "message"}}. Без трассировок и путей."""

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("agricascade")

HTTP_CODES = {404: "not_found", 405: "method_not_allowed"}


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


class CoreUnavailable(ApiError):
    def __init__(self, message: str = "Данные ядра недоступны.") -> None:
        super().__init__(503, "data_unavailable", message)


def _response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"detail": {"code": code, "message": message}})


def _field_names(error: RequestValidationError) -> str:
    names = []
    for item in error.errors():
        loc = [str(part) for part in item.get("loc", ()) if part not in ("query", "body")]
        if loc and loc[-1] not in names:
            names.append(loc[-1])
    return ", ".join(names)


async def _api_error(_: Request, exc: Any) -> JSONResponse:
    return _response(exc.status, exc.code, exc.message)


async def _validation_error(_: Request, exc: Any) -> JSONResponse:
    fields = _field_names(exc)
    return _response(422, "invalid_input", "Некорректный запрос" + (f": {fields}." if fields else "."))


async def _http_error(_: Request, exc: Any) -> JSONResponse:
    code = HTTP_CODES.get(exc.status_code, f"http_{exc.status_code}")
    return _response(exc.status_code, code, "Ресурс не найден." if exc.status_code == 404 else "Запрос не поддерживается.")


async def _unexpected(_: Request, exc: Any) -> JSONResponse:
    log.error("unhandled error: %s", type(exc).__name__, exc_info=exc)
    return _response(500, "internal_error", "Внутренняя ошибка сервера.")


def install_handlers(app: FastAPI) -> None:
    app.add_exception_handler(ApiError, _api_error)
    app.add_exception_handler(RequestValidationError, _validation_error)
    app.add_exception_handler(StarletteHTTPException, _http_error)
    app.add_exception_handler(Exception, _unexpected)
