"""
Custom DRF exception handler providing a consistent error envelope across all API responses.
"""
import logging
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger('jobcrest.api')


def _extract_error_message(data, default_message='Request failed.'):
    """Extracts a single human-readable summary string from DRF error payloads."""
    if isinstance(data, dict):
        if 'detail' in data:
            return _extract_error_message(data['detail'], default_message)
        if 'non_field_errors' in data:
            return _extract_error_message(data['non_field_errors'], default_message)
        for key, value in data.items():
            inner = _extract_error_message(value, '')
            if inner:
                return f"{key}: {inner}" if key not in ('error', 'message') else inner
    elif isinstance(data, list) and data:
        return _extract_error_message(data[0], default_message)
    elif data is not None:
        return str(data)
    return default_message


def _derive_error_code(exc, status_code):
    """Resolves a machine-readable error code string from the raised exception."""
    get_codes = getattr(exc, 'get_codes', None)
    if callable(get_codes):
        codes = get_codes()
        if isinstance(codes, str):
            return codes
        if isinstance(codes, dict):
            return 'validation_error'
        if isinstance(codes, list) and codes:
            return str(codes[0])
    default_code = getattr(exc, 'default_code', None)
    if default_code:
        return str(default_code)
    return f"http_{status_code}"


def custom_exception_handler(exc, context):
    """
    Wraps DRF/HTTP exceptions in a consistent JSON structure while preserving
    the top-level `detail` key for client compatibility:
    {
        "success": false,
        "detail": "<human-readable message>",
        "error": {
            "code": "<machine_code>",
            "status_code": 400,
            "message": "<human-readable message>",
            "details": <original DRF error payload>
        }
    }
    """
    response = drf_exception_handler(exc, context)
    view = context.get('view')
    request = context.get('request')
    path = getattr(request, 'path', '')
    method = getattr(request, 'method', '')

    if response is None:
        logger.exception(
            "Unhandled exception in %s [%s %s]",
            view.__class__.__name__ if view else 'unknown',
            method,
            path,
        )
        return None

    original_data = response.data
    message = _extract_error_message(original_data, default_message=getattr(exc, 'default_detail', 'Request failed.'))
    code = _derive_error_code(exc, response.status_code)

    logger.warning(
        "API error status=%s code=%s method=%s path=%s detail=%s",
        response.status_code,
        code,
        method,
        path,
        message,
    )

    response.data = {
        'success': False,
        'detail': message,
        'error': {
            'code': code,
            'status_code': response.status_code,
            'message': message,
            'details': original_data,
        },
    }
    return response
