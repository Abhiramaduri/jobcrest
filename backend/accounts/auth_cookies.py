"""
Helpers for managing the JWT refresh token inside an httpOnly, Secure, SameSite cookie.
Keeps refresh tokens completely inaccessible to JavaScript (XSS protection).
"""
from django.conf import settings


def get_refresh_cookie_name():
    return getattr(settings, 'JWT_REFRESH_COOKIE_NAME', 'jobcrest_refresh_token')


def get_refresh_cookie_max_age():
    lifetime = getattr(settings, 'SIMPLE_JWT', {}).get('REFRESH_TOKEN_LIFETIME')
    if lifetime is not None:
        return int(lifetime.total_seconds())
    return 7 * 24 * 60 * 60


def set_refresh_cookie(response, refresh_token):
    """Attaches the JWT refresh token to the response as an httpOnly, Secure, SameSite cookie."""
    cookie_name = get_refresh_cookie_name()
    secure = getattr(settings, 'JWT_COOKIE_SECURE', not settings.DEBUG)
    samesite = getattr(settings, 'JWT_COOKIE_SAMESITE', 'Lax')

    response.set_cookie(
        key=cookie_name,
        value=str(refresh_token),
        max_age=get_refresh_cookie_max_age(),
        httponly=True,
        secure=secure,
        samesite=samesite,
        path='/',
    )
    return response


def clear_refresh_cookie(response):
    """Clears the httpOnly refresh token cookie from the client."""
    cookie_name = get_refresh_cookie_name()
    samesite = getattr(settings, 'JWT_COOKIE_SAMESITE', 'Lax')
    response.delete_cookie(
        key=cookie_name,
        path='/',
        samesite=samesite,
    )
    return response


def get_refresh_token_from_request(request):
    """Reads the refresh token from the httpOnly cookie first, falling back to request body."""
    cookie_name = get_refresh_cookie_name()
    token = request.COOKIES.get(cookie_name)
    if token:
        return token
    if hasattr(request, 'data') and isinstance(request.data, dict):
        return request.data.get('refresh')
    return None
