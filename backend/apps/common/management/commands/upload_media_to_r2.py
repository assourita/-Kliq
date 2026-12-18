"""
Envoie le dossier MEDIA_ROOT local vers le bucket Cloudflare R2 (ou tout stockage S3).

Les chemins sont conservés tels quels (ex. « kyc/id_front/abc.png ») : ce sont ceux
enregistrés en base, donc les images redeviennent visibles dès que le backend de
production utilise R2 (variables AWS_* renseignées sur Render).

Usage (depuis backend/, variables AWS_* exportées dans le terminal) :
    python manage.py upload_media_to_r2 --dry-run
    python manage.py upload_media_to_r2
"""
import mimetypes
import os
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

REQUIRED = ('AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_STORAGE_BUCKET_NAME', 'AWS_S3_ENDPOINT_URL')


class Command(BaseCommand):
    help = 'Copie les fichiers médias locaux vers le bucket R2/S3 (fichiers déjà présents ignorés).'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Lister sans rien envoyer.')
        parser.add_argument('--overwrite', action='store_true', help='Renvoyer même les fichiers déjà présents.')
        parser.add_argument('--source', default=str(settings.MEDIA_ROOT), help='Dossier source (MEDIA_ROOT par défaut).')

    def handle(self, *args, **opts):
        missing = [k for k in REQUIRED if not os.getenv(k)]
        if missing:
            raise CommandError('Variables manquantes : ' + ', '.join(missing))

        import boto3
        from botocore.exceptions import ClientError

        source = Path(opts['source'])
        if not source.is_dir():
            raise CommandError(f'Dossier introuvable : {source}')

        bucket = os.environ['AWS_STORAGE_BUCKET_NAME']
        s3 = boto3.client(
            's3',
            endpoint_url=os.environ['AWS_S3_ENDPOINT_URL'],
            aws_access_key_id=os.environ['AWS_ACCESS_KEY_ID'],
            aws_secret_access_key=os.environ['AWS_SECRET_ACCESS_KEY'],
            region_name=os.getenv('AWS_S3_REGION_NAME', 'auto'),
        )

        sent = skipped = failed = 0
        total_bytes = 0
        for path in sorted(p for p in source.rglob('*') if p.is_file()):
            key = path.relative_to(source).as_posix()
            if key.startswith('.') or '/.' in key:
                continue
            if not opts['overwrite']:
                try:
                    s3.head_object(Bucket=bucket, Key=key)
                    skipped += 1
                    continue
                except ClientError:
                    pass
            size = path.stat().st_size
            if opts['dry_run']:
                self.stdout.write(f'  [à envoyer] {key} ({size // 1024} Ko)')
                sent += 1
                total_bytes += size
                continue
            content_type = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
            try:
                s3.upload_file(
                    str(path), bucket, key,
                    ExtraArgs={'ContentType': content_type, 'CacheControl': 'max-age=86400'},
                )
                sent += 1
                total_bytes += size
            except Exception as exc:  # noqa: BLE001 — on continue sur les autres fichiers
                failed += 1
                self.stderr.write(f'  [échec] {key} : {exc}')

        verb = 'à envoyer' if opts['dry_run'] else 'envoyés'
        self.stdout.write(self.style.SUCCESS(
            f'{sent} fichier(s) {verb} ({total_bytes / 1_048_576:.1f} Mo), '
            f'{skipped} déjà présent(s), {failed} échec(s).'
        ))
