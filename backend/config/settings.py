"""
Django settings for JobCrest backend.
"""

import sys
from datetime import timedelta
from pathlib import Path
from decouple import AutoConfig, Csv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Decouple configuration initialized with BASE_DIR search path
config = AutoConfig(search_path=str(BASE_DIR))

_is_testing = 'test' in sys.argv
_staticfiles_backend = (
    'django.contrib.staticfiles.storage.StaticFilesStorage'
    if _is_testing
    else 'whitenoise.storage.CompressedStaticFilesStorage'
)


# Quick-start development settings - unsuitable for production
# See https://docs.djangoproject.com/en/6.1/howto/deployment/checklist/

# SECURITY WARNING: keep the secret key used in production secret!
SECRET_KEY = config('SECRET_KEY')

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = config('DEBUG', default=False, cast=bool)

ALLOWED_HOSTS = config('ALLOWED_HOSTS', default='localhost,127.0.0.1', cast=Csv())


# Application definition

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt.token_blacklist',
    'django_filters',
    'drf_spectacular',
    'storages',
    'accounts',
    'applications',
    'companies',
    'jobs',
    'notifications'
]

AUTH_USER_MODEL = 'accounts.User'

# ==========================================
# Media & Cloud Storage (S3 / Supabase Storage / Cloudinary via django-storages)
# ==========================================
USE_S3 = config('USE_S3', default=False, cast=bool)
AWS_STORAGE_BUCKET_NAME = config('AWS_STORAGE_BUCKET_NAME', default=config('SUPABASE_STORAGE_BUCKET_NAME', default=''))

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

if USE_S3 or AWS_STORAGE_BUCKET_NAME:
    AWS_ACCESS_KEY_ID = config('AWS_ACCESS_KEY_ID', default=config('SUPABASE_ACCESS_KEY_ID', default=''))
    AWS_SECRET_ACCESS_KEY = config('AWS_SECRET_ACCESS_KEY', default=config('SUPABASE_SECRET_ACCESS_KEY', default=''))
    AWS_S3_REGION_NAME = config('AWS_S3_REGION_NAME', default='us-east-1')
    AWS_S3_ENDPOINT_URL = config('AWS_S3_ENDPOINT_URL', default=config('SUPABASE_S3_ENDPOINT_URL', default=None))
    AWS_S3_CUSTOM_DOMAIN = config('AWS_S3_CUSTOM_DOMAIN', default=None)
    AWS_S3_SIGNATURE_VERSION = config('AWS_S3_SIGNATURE_VERSION', default='s3v4')
    AWS_S3_FILE_OVERWRITE = False
    AWS_DEFAULT_ACL = None
    AWS_QUERYSTRING_AUTH = config('AWS_QUERYSTRING_AUTH', default=False, cast=bool)

    STORAGES = {
        'default': {
            'BACKEND': 'storages.backends.s3.S3Storage',
            'OPTIONS': {
                'access_key': AWS_ACCESS_KEY_ID,
                'secret_key': AWS_SECRET_ACCESS_KEY,
                'bucket_name': AWS_STORAGE_BUCKET_NAME,
                'region_name': AWS_S3_REGION_NAME,
                'endpoint_url': AWS_S3_ENDPOINT_URL if AWS_S3_ENDPOINT_URL else None,
                'custom_domain': AWS_S3_CUSTOM_DOMAIN if AWS_S3_CUSTOM_DOMAIN else None,
                'file_overwrite': False,
                'default_acl': None,
                'signature_version': AWS_S3_SIGNATURE_VERSION,
                'querystring_auth': AWS_QUERYSTRING_AUTH,
            },
        },
        'staticfiles': {
            'BACKEND': _staticfiles_backend,
        },
    }
    DEFAULT_FILE_STORAGE = 'storages.backends.s3.S3Storage'
    if AWS_S3_CUSTOM_DOMAIN:
        MEDIA_URL = f"https://{AWS_S3_CUSTOM_DOMAIN}/"
    elif AWS_STORAGE_BUCKET_NAME and not AWS_S3_ENDPOINT_URL:
        MEDIA_URL = f"https://{AWS_STORAGE_BUCKET_NAME}.s3.{AWS_S3_REGION_NAME}.amazonaws.com/"
else:
    STORAGES = {
        'default': {
            'BACKEND': 'django.core.files.storage.FileSystemStorage',
        },
        'staticfiles': {
            'BACKEND': _staticfiles_backend,
        },
    }
    DEFAULT_FILE_STORAGE = 'django.core.files.storage.FileSystemStorage'
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'EXCEPTION_HANDLER': 'config.exceptions.custom_exception_handler',
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': config('THROTTLE_ANON_RATE', default='120/min'),
        'user': config('THROTTLE_USER_RATE', default='300/min'),
        'auth_login': config('THROTTLE_AUTH_LOGIN_RATE', default='5/min'),
        'auth_register': config('THROTTLE_AUTH_REGISTER_RATE', default='5/min'),
        'auth_password_reset': config('THROTTLE_AUTH_PASSWORD_RESET_RATE', default='3/min'),
        'auth_otp': config('THROTTLE_AUTH_OTP_RATE', default='5/min'),
    },
    'NUM_PROXIES': config('NUM_PROXIES', default=1, cast=int),
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=config('JWT_ACCESS_MINUTES', default=15, cast=int)),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=config('JWT_REFRESH_DAYS', default=7, cast=int)),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
}

JWT_REFRESH_COOKIE_NAME = config('JWT_REFRESH_COOKIE_NAME', default='jobcrest_refresh_token')
JWT_COOKIE_SECURE = config('JWT_COOKIE_SECURE', default=not DEBUG, cast=bool)
JWT_COOKIE_SAMESITE = config('JWT_COOKIE_SAMESITE', default='Lax')

# ==========================================
# Load Balancer & Reverse Proxy Configuration
# ==========================================
# When operating behind Render, Nginx, or AWS ALB load balancers, trust proxy headers
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
USE_X_FORWARDED_HOST = True
USE_X_FORWARDED_PORT = True

# ==========================================
# Caching Configuration (Supports Distributed Redis or In-Memory)
# ==========================================
REDIS_URL = config('REDIS_URL', default=None)
if REDIS_URL:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.redis.RedisCache',
            'LOCATION': REDIS_URL,
        }
    }
else:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'jobcrest-cache',
        }
    }

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

CORS_ALLOW_ALL_ORIGINS = config('CORS_ALLOW_ALL_ORIGINS', default=True, cast=bool)
CORS_ALLOW_CREDENTIALS = config('CORS_ALLOW_CREDENTIALS', default=True, cast=bool)

cors_allowed_origins = config('CORS_ALLOWED_ORIGINS', default='', cast=Csv())
if cors_allowed_origins:
    CORS_ALLOWED_ORIGINS = cors_allowed_origins

csrf_trusted_origins = config('CSRF_TRUSTED_ORIGINS', default='', cast=Csv())
if csrf_trusted_origins:
    CSRF_TRUSTED_ORIGINS = csrf_trusted_origins

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'


# Database
# https://docs.djangoproject.com/en/6.1/ref/settings/#databases

_db_engine = config('DB_ENGINE', default='django.db.backends.postgresql')
_db_name   = config('DB_NAME', default='postgres')
_db_sslmode = config('DB_SSLMODE', default='')

if _db_engine == 'django.db.backends.sqlite3':
    # SQLite — just needs NAME (path to db.sqlite3), no host/user/ssl
    import os as _os
    DATABASES = {
        'default': {
            'ENGINE': _db_engine,
            'NAME': _os.path.join(BASE_DIR, _db_name),
        }
    }
else:
    # PostgreSQL (Supabase or other)
    DATABASES = {
        'default': {
            'ENGINE': _db_engine,
            'NAME': _db_name,
            'USER': config('DB_USER', default='postgres'),
            'PASSWORD': config('DB_PASSWORD', default=''),
            'HOST': config('DB_HOST', default='localhost'),
            'PORT': config('DB_PORT', default='5432'),
            'OPTIONS': {'sslmode': _db_sslmode} if _db_sslmode else {},
        }
    }


# Password validation
# https://docs.djangoproject.com/en/6.1/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
]


# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True


# Static files
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'


# Email Configuration (Multi-provider: SMTP, SendGrid, Resend, or Console fallback)
FRONTEND_URL = config('FRONTEND_URL', default='http://localhost:5173')
EMAIL_PROVIDER = config('EMAIL_PROVIDER', default='smtp').strip().lower()
SENDGRID_API_KEY = config('SENDGRID_API_KEY', default='')
RESEND_API_KEY = config('RESEND_API_KEY', default='')

DEFAULT_FROM_EMAIL = config('DEFAULT_FROM_EMAIL', default='JobCrest <noreply@jobcrest.com>')
SERVER_EMAIL = config('SERVER_EMAIL', default=DEFAULT_FROM_EMAIL)
EMAIL_TIMEOUT = config('EMAIL_TIMEOUT', default=10, cast=int)

if EMAIL_PROVIDER == 'resend' or (RESEND_API_KEY and EMAIL_PROVIDER == 'smtp'):
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
    EMAIL_HOST = 'smtp.resend.com'
    EMAIL_PORT = 587
    EMAIL_USE_TLS = True
    EMAIL_USE_SSL = False
    EMAIL_HOST_USER = 'resend'
    EMAIL_HOST_PASSWORD = RESEND_API_KEY or config('EMAIL_HOST_PASSWORD', default='')
elif EMAIL_PROVIDER == 'sendgrid' or (SENDGRID_API_KEY and EMAIL_PROVIDER == 'smtp'):
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
    EMAIL_HOST = 'smtp.sendgrid.net'
    EMAIL_PORT = 587
    EMAIL_USE_TLS = True
    EMAIL_USE_SSL = False
    EMAIL_HOST_USER = 'apikey'
    EMAIL_HOST_PASSWORD = SENDGRID_API_KEY or config('EMAIL_HOST_PASSWORD', default='')
elif EMAIL_PROVIDER == 'console':
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
    EMAIL_HOST = config('EMAIL_HOST', default='localhost')
    EMAIL_PORT = config('EMAIL_PORT', default=25, cast=int)
    EMAIL_USE_TLS = False
    EMAIL_USE_SSL = False
    EMAIL_HOST_USER = ''
    EMAIL_HOST_PASSWORD = ''
else:
    EMAIL_HOST = config('EMAIL_HOST', default='smtp.gmail.com')
    EMAIL_PORT = config('EMAIL_PORT', default=587, cast=int)
    EMAIL_USE_TLS = config('EMAIL_USE_TLS', default=True, cast=bool)
    EMAIL_USE_SSL = config('EMAIL_USE_SSL', default=False, cast=bool)
    EMAIL_HOST_USER = config('EMAIL_HOST_USER', default='')
    EMAIL_HOST_PASSWORD = config('EMAIL_HOST_PASSWORD', default='')
    _default_backend = (
        'django.core.mail.backends.console.EmailBackend'
        if (DEBUG and not EMAIL_HOST_PASSWORD)
        else 'django.core.mail.backends.smtp.EmailBackend'
    )
    EMAIL_BACKEND = config('EMAIL_BACKEND', default=_default_backend)


# ==========================================
# Celery / Background Task Configuration
# ==========================================
CELERY_BROKER_URL = config('CELERY_BROKER_URL', default=config('REDIS_URL', default='redis://localhost:6379/0'))
CELERY_RESULT_BACKEND = config('CELERY_RESULT_BACKEND', default=CELERY_BROKER_URL)
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = TIME_ZONE
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_TIME_LIMIT = 300  # 5 minute hard limit

# When True, tasks execute synchronously (inline) — perfect for testing & dev without a worker.
CELERY_TASK_ALWAYS_EAGER = config('CELERY_TASK_ALWAYS_EAGER', default=True, cast=bool)
CELERY_TASK_EAGER_PROPAGATES = config('CELERY_TASK_EAGER_PROPAGATES', default=True, cast=bool)


# ==========================================
# OpenAPI / Swagger Documentation (drf-spectacular)
# ==========================================
SPECTACULAR_SETTINGS = {
    'TITLE': 'JobCrest API',
    'DESCRIPTION': 'Curated Career Marketplace & Recruiting Platform API (v1)',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
    'COMPONENT_SPLIT_REQUEST': True,
    'SCHEMA_PATH_PREFIX': r'/api/v1',
}


# ==========================================
# AI Services (Grok / Groq Open-Source Models)
# ==========================================
GROK_API_KEY = config('GROK_API_KEY', default=config('GROQ_API_KEY', default=''))
GROQ_API_KEY = config('GROQ_API_KEY', default=GROK_API_KEY)
AI_PROVIDER = config('AI_PROVIDER', default='auto')
AI_BASE_URL = config('AI_BASE_URL', default='')
AI_MODEL = config('AI_MODEL', default='')
AI_TIMEOUT_SECONDS = config('AI_TIMEOUT_SECONDS', default=15, cast=int)


# ==========================================
# Structured Logging
# ==========================================
LOG_LEVEL = config('LOG_LEVEL', default='INFO')
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'json': {
            '()': 'config.logging.JsonStructuredFormatter',
        },
        'simple': {
            'format': '%(asctime)s [%(levelname)s] %(name)s: %(message)s',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'simple' if DEBUG else 'json',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': LOG_LEVEL,
    },
    'loggers': {
        'django': {
            'handlers': ['console'],
            'level': config('DJANGO_LOG_LEVEL', default='WARNING'),
            'propagate': False,
        },
        'jobcrest': {
            'handlers': ['console'],
            'level': LOG_LEVEL,
            'propagate': False,
        },
    },
}
