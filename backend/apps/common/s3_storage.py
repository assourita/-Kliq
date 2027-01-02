"""Stockage Cloudflare R2 (à part de media.py : boto3 n'est nécessaire qu'avec R2)."""
from storages.backends.s3boto3 import S3Boto3Storage

from .media import media_path


class SignedS3Storage(S3Boto3Storage):
    """Bucket privé : les fichiers passent par /api/config/media/."""

    def url(self, name, parameters=None, expire=None, http_method=None):
        return media_path(name)
