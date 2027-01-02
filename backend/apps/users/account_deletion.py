"""Suppression de compte demandée par l'utilisateur.

Les données personnelles et les pièces d'identité sont effacées ; les missions, paiements et
avis restent, rattachés à un « Compte supprimé », car l'autre partie et la comptabilité en ont besoin.
"""
import logging

from django.db import transaction
from django.db.models import Q

from .models import EnterpriseProfile, ProviderProfile, User

logger = logging.getLogger(__name__)

DELETED_FIRST_NAME = 'Compte'
DELETED_LAST_NAME = 'supprimé'


def deletion_blockers(user) -> list[str]:
    """Raisons (en clair) qui empêchent de supprimer le compte maintenant."""
    from apps.disputes.models import Dispute
    from apps.missions.models import Mission

    blockers = []
    enterprise = EnterpriseProfile.objects.filter(user=user).first()
    mine = Q(client=user) | Q(provider=user)
    if enterprise:
        mine |= Q(assigned_enterprise=enterprise)
    S = Mission.Status
    active = Mission.objects.filter(
        mine, status__in=[S.FUNDED, S.ACCEPTED, S.IN_PROGRESS, S.SUBMITTED, S.DISPUTED],
    ).distinct().count()
    if active:
        blockers.append(f'{active} mission(s) en cours : terminez-les ou annulez-les d\'abord.')
    if Mission.objects.filter(client=user, refund_pending=True).exists():
        blockers.append('Un remboursement est en attente.')
    if Dispute.objects.filter(Q(plaintiff=user) | Q(defendant=user)).exclude(
        status__in=[Dispute.Status.RESOLVED, Dispute.Status.CLOSED],
    ).exists():
        blockers.append('Un litige est ouvert.')
    provider = ProviderProfile.objects.filter(user=user).first()
    if any(p and (p.deposit_balance > 0 or p.deposit_locked > 0) for p in (provider, enterprise)):
        blockers.append('Il reste de l\'argent sur votre solde de caution : demandez son retrait au support.')
    if user.is_staff or user.user_type == User.UserType.ADMIN:
        blockers.append('Un compte administrateur ne peut pas être supprimé ici.')
    return blockers


def _clear_file(obj, field: str, files: list) -> None:
    value = getattr(obj, field)
    if value:
        files.append((value.storage, value.name))
        setattr(obj, field, None)


def delete_account(user) -> None:
    """Efface les données personnelles et ferme le compte. Irréversible."""
    from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

    from apps.catalog.models import Service
    from apps.missions.models import MissionApplication
    from apps.notifications.models import Notification, PushSubscription
    from apps.payments.models import UserPaymentMethod

    files = []
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=user.pk)
        for field in ('id_card_front', 'id_card_back', 'selfie_verification', 'profile_picture'):
            _clear_file(user, field, files)
        user.email = f'supprime-{user.pk.hex}@compte-supprime.invalid'
        user.username = f'supprime-{user.pk.hex}'
        user.first_name, user.last_name = DELETED_FIRST_NAME, DELETED_LAST_NAME
        for field in ('phone_number', 'nina', 'wallet_address', 'wallet_nonce', 'google_id', 'two_factor_secret',
                      'last_login_ip', 'kyc_ai_analysis'):
            setattr(user, field, None)
        user.bio = user.address = user.city = user.kyc_rejection_reason = ''
        user.phone_verified = user.two_factor_enabled = user.gps_tracking_enabled = user.verified_badge = False
        user.is_active = False
        user.set_unusable_password()
        user.save()

        ProviderProfile.objects.filter(user=user).update(
            is_available=False, current_latitude=None, current_longitude=None,
            vehicle_plate='', certifications=[],
        )
        enterprise = EnterpriseProfile.objects.filter(user=user).first()
        if enterprise:
            _clear_file(enterprise, 'trade_register', files)
            enterprise.company_name = 'Entreprise supprimée'
            enterprise.rccm = enterprise.ifu = None
            enterprise.company_email = enterprise.company_phone = enterprise.website = ''
            enterprise.address = enterprise.city = ''
            enterprise.is_verified = False
            enterprise.save()
            enterprise.employees.update(is_active=False)
        for link in user.employee_links.all():
            _clear_file(link, 'id_card', files)
            _clear_file(link, 'photo', files)
            link.first_name, link.last_name = DELETED_FIRST_NAME, DELETED_LAST_NAME
            link.email = link.phone = link.nina = link.pay_phone = ''
            link.is_active = False
            link.save()

        Service.objects.filter(Q(provider=user) | Q(enterprise__user=user)).update(status=Service.Status.ARCHIVED)
        MissionApplication.objects.filter(provider=user, status=MissionApplication.Status.PENDING).update(
            status='withdrawn',
        )
        UserPaymentMethod.objects.filter(user=user).delete()
        PushSubscription.objects.filter(user=user).delete()
        Notification.objects.filter(user=user).delete()
        user.login_history.all().delete()
        for token in OutstandingToken.objects.filter(user=user):
            BlacklistedToken.objects.get_or_create(token=token)

    # Après validation en base seulement : un fichier effacé ne se récupère pas.
    for storage, name in files:
        try:
            storage.delete(name)
        except Exception:
            logger.exception('Fichier non effacé après suppression du compte %s', user.pk)
