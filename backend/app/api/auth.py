"""Email/password accounts stored in the `users` table (Supabase) or the JSON store."""

import asyncio
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException

from ..core.config import Settings
from ..core.security import (
    AuthTokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from ..schemas import AuthResponse, UserLoginRequest, UserOut, UserRegisterRequest
from ..storage import DuplicateUserError, StoreProtocol


def _fail(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status_code=status, detail={"code": code, "message": message})


def build_auth_router(*, store: StoreProtocol, settings: Settings) -> APIRouter:
    router = APIRouter(prefix="/api/auth", tags=["Auth"])
    secret = settings.jwt_secret.get_secret_value()

    def user_out(user: dict) -> UserOut:
        name = user.get("full_name") or ""
        return UserOut(
            id=str(user["id"]), email=user["email"], full_name=name, fullName=name
        )

    def respond(user: dict) -> AuthResponse:
        token = create_access_token(
            subject=str(user["id"]),
            email=user["email"],
            secret=secret,
            expires_minutes=settings.jwt_expire_minutes,
        )
        return AuthResponse(access_token=token, user=user_out(user))

    @router.post("/register", response_model=AuthResponse, status_code=201)
    async def register(body: UserRegisterRequest) -> AuthResponse:
        password_hash = await asyncio.to_thread(hash_password, body.password)
        try:
            user = await asyncio.to_thread(
                store.create_auth_user,
                email=body.email,
                password_hash=password_hash,
                full_name=body.full_name,
            )
        except DuplicateUserError as exc:
            raise _fail(409, "email_taken", str(exc)) from exc
        return respond(user)

    @router.post("/login", response_model=AuthResponse)
    async def login(body: UserLoginRequest) -> AuthResponse:
        user = await asyncio.to_thread(store.get_auth_user_by_email, body.email)
        valid = user is not None and await asyncio.to_thread(
            verify_password, body.password, user["password_hash"]
        )
        if not valid:
            raise _fail(401, "invalid_credentials", "Email sau parolă greșită.")
        return respond(user)

    @router.get("/me", response_model=UserOut)
    async def me(authorization: Annotated[str, Header()] = "") -> UserOut:
        scheme, _, token = authorization.partition(" ")
        if scheme.lower() != "bearer" or not token:
            raise _fail(401, "not_authenticated", "Lipsește tokenul de autentificare.")
        try:
            payload = decode_access_token(token, secret=secret)
        except AuthTokenError as exc:
            raise _fail(401, "invalid_token", str(exc)) from exc
        user = await asyncio.to_thread(store.get_auth_user_by_id, payload["sub"])
        if user is None:
            raise _fail(401, "invalid_token", "Contul nu mai există.")
        return user_out(user)

    return router
