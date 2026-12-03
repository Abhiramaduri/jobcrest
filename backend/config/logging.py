"""
Structured JSON logging formatter for JobCrest.
"""
import json
import logging
from datetime import datetime, timezone


class JsonStructuredFormatter(logging.Formatter):
    """Formats log records as single-line structured JSON objects."""

    def format(self, record):
        payload = {
            'timestamp': datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(),
            'level': record.levelname,
            'logger': record.name,
            'message': record.getMessage(),
        }
        if record.exc_info:
            payload['exception'] = self.formatException(record.exc_info)
        for attr in ('status_code', 'request_id', 'user_id', 'path', 'method'):
            val = getattr(record, attr, None)
            if val is not None:
                payload[attr] = val
        return json.dumps(payload, ensure_ascii=False)
