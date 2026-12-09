from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.db.models import Count, Sum, Avg, Q, F, Value, DecimalField
from django.db.models.functions import Coalesce, TruncDate
from decimal import Decimal
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.conf import settings

from apps.missions.models import Mission
from apps.payments.models import Payment
from apps.disputes.models import Dispute
from apps.reputation.models import ReputationScore
from apps.users.models import Employee, EnterpriseProfile
from apps.users.roles import resolve_request_role
from apps.escrow.models import ProviderDeposit, EnterpriseDeposit, EscrowTransaction

User = get_user_model()

ESCROW_ACTIVE_MISSION_STATUSES = [
    'funded', 'accepted', 'in_progress', 'submitted', 'disputed',
]

# Montant gagné = final_price si défini, sinon budget (évite les NULL ignorés par Sum)
MISSION_EARNINGS = Coalesce(
    F('final_price'),
    F('budget'),
    Value(0),
    output_field=DecimalField(max_digits=15, decimal_places=2),
)


def _sum_provider_earnings(missions_qs, *, month_start=None):
    """Somme des gains sur missions terminées (final_price ou budget)."""
    completed = missions_qs.filter(status='completed')
    if month_start is not None:
        completed = completed.filter(
            Q(completed_at__gte=month_start)
            | Q(completed_at__isnull=True, updated_at__gte=month_start)
        )
    return completed.aggregate(t=Sum(MISSION_EARNINGS))['t'] or 0


def _admin_finances(now, month_start):
    """Synthèse financière plateforme pour l'admin."""
    completed_payments = Payment.objects.filter(status=Payment.Status.COMPLETED)
    active_missions = Mission.objects.filter(status__in=ESCROW_ACTIVE_MISSION_STATUSES)

    escrow_locked = Payment.objects.filter(
        mission__status__in=ESCROW_ACTIVE_MISSION_STATUSES,
        status=Payment.Status.COMPLETED,
    ).aggregate(total=Sum('escrow_amount'))['total'] or 0

    provider_deposits_locked = ProviderDeposit.objects.filter(
        status='locked',
    ).aggregate(total=Sum('amount'))['total'] or 0

    enterprise_deposits_locked = EnterpriseDeposit.objects.filter(
        status='locked',
    ).aggregate(total=Sum('amount'))['total'] or 0

    provider_deposits_active = ProviderDeposit.objects.filter(
        status='active',
    ).aggregate(total=Sum('amount'))['total'] or 0

    enterprise_deposits_active = EnterpriseDeposit.objects.filter(
        status='active',
    ).aggregate(total=Sum('amount'))['total'] or 0

    return {
        'currency': 'XOF',
        'platform_fees_total': completed_payments.aggregate(
            total=Sum('platform_fee'),
        )['total'] or 0,
        'platform_fees_this_month': completed_payments.filter(
            completed_at__gte=month_start,
        ).aggregate(total=Sum('platform_fee'))['total'] or 0,
        'payment_volume_total': completed_payments.aggregate(
            total=Sum('amount'),
        )['total'] or 0,
        'payment_volume_this_month': completed_payments.filter(
            completed_at__gte=month_start,
        ).aggregate(total=Sum('amount'))['total'] or 0,
        'escrow_locked': escrow_locked,
        'provider_deposits_locked': provider_deposits_locked,
        'enterprise_deposits_locked': enterprise_deposits_locked,
        'provider_deposits_available': provider_deposits_active,
        'enterprise_deposits_available': enterprise_deposits_active,
        'total_deposits_locked': provider_deposits_locked + enterprise_deposits_locked,
        'total_funds_blocked': (
            Decimal(str(escrow_locked))
            + Decimal(str(provider_deposits_locked))
            + Decimal(str(enterprise_deposits_locked))
        ),
        'active_funded_missions': active_missions.filter(status='funded').count(),
        'active_in_progress_missions': active_missions.filter(
            status__in=['accepted', 'in_progress', 'submitted'],
        ).count(),
        'payments_pending': Payment.objects.filter(
            status__in=[Payment.Status.PENDING, Payment.Status.PROCESSING],
        ).count(),
        'payments_failed': Payment.objects.filter(status=Payment.Status.FAILED).count(),
        'escrow_transactions_pending': EscrowTransaction.objects.filter(
            status='pending',
        ).count(),
        'sandbox_mode': settings.MOBILE_MONEY_CONFIG.get('SANDBOX', True),
    }


def _is_admin(user):
    return user.is_staff or getattr(user, 'user_type', '') == 'admin'


def _marketplace_stats(month_start):
    """KPIs BlockTask 2.0 — catalogue, offres, négociations, cautions."""
    from apps.catalog.models import Service
    from apps.offers.models import Offer, Negotiation, Agreement
    from apps.finance.models import Guarantee, LedgerEntry

    services = Service.objects.all()
    offers = Offer.objects.all()
    negotiations = Negotiation.objects.all()
    guarantees = Guarantee.objects.all()
    commissions = LedgerEntry.objects.filter(
        entry_type=LedgerEntry.EntryType.PLATFORM_COMMISSION,
    )

    return {
        'catalog_services_total': services.count(),
        'catalog_services_active': services.filter(status=Service.Status.ACTIVE).count(),
        'offers_total': offers.count(),
        'offers_open': offers.filter(
            status__in=[Offer.Status.SUBMITTED, Offer.Status.VIEWED, Offer.Status.NEGOTIATING],
        ).count(),
        'offers_accepted': offers.filter(status=Offer.Status.ACCEPTED).count(),
        'negotiations_open': negotiations.filter(status=Negotiation.Status.OPEN).count(),
        'negotiations_agreed': negotiations.filter(status=Negotiation.Status.AGREED).count(),
        'agreements_total': Agreement.objects.count(),
        'guarantees_held': guarantees.filter(status=Guarantee.Status.HELD).count(),
        'guarantees_released': guarantees.filter(status=Guarantee.Status.RELEASED).count(),
        'guarantees_contested': guarantees.filter(
            Q(status=Guarantee.Status.DISPUTED)
            | ~Q(contest_status=Guarantee.ContestStatus.NONE)
        ).distinct().count(),
        'platform_commissions_total': commissions.aggregate(t=Sum('amount'))['t'] or 0,
        'platform_commissions_this_month': commissions.filter(
            created_at__gte=month_start,
        ).aggregate(t=Sum('amount'))['t'] or 0,
    }


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def marketplace_stats(request):
    """Analytics marketplace 2.0 (admin)."""
    if not _is_admin(request.user):
        return Response({'error': 'Accès non autorisé'}, status=403)
    now = timezone.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return Response({
        'scope': 'marketplace',
        'marketplace': _marketplace_stats(month_start),
        'finances': _admin_finances(now, month_start),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_stats(request):
    """Statistiques globales ou par rôle."""
    user = request.user
    now = timezone.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    if _is_admin(user):
        missions = Mission.objects.all()
        return Response({
            'scope': 'admin',
            'users': {
                'total': User.objects.count(),
                'clients': User.objects.filter(user_type='client').count(),
                'providers': User.objects.filter(user_type='provider').count(),
                'enterprises': User.objects.filter(user_type='enterprise').count(),
            },
            'missions': {
                'total': missions.count(),
                'active': missions.filter(status__in=['open', 'assigned', 'in_progress', 'provider_done']).count(),
                'completed': missions.filter(status='completed').count(),
                'disputed': missions.filter(status='disputed').count(),
            },
            'payments': {
                'total_volume': Payment.objects.filter(status='completed').aggregate(
                    total=Sum('amount')
                )['total'] or 0,
                'this_month': Payment.objects.filter(
                    status='completed', completed_at__gte=month_start
                ).aggregate(total=Sum('amount'))['total'] or 0,
            },
            'disputes': {
                'open': Dispute.objects.filter(status__in=['open', 'under_review']).count(),
                'resolved': Dispute.objects.filter(status='resolved').count(),
            },
            'reputation': {
                'average_score': ReputationScore.objects.aggregate(a=Avg('overall_score'))['a'] or 0,
            },
            'finances': _admin_finances(now, month_start),
            'marketplace': _marketplace_stats(month_start),
        })

    role = resolve_request_role(user, request.query_params.get('role'))

    if role == 'client':
        missions = Mission.objects.filter(client=user)
        return Response({
            'scope': 'client',
            'active_missions': missions.filter(
                status__in=['accepted', 'in_progress', 'submitted']
            ).count(),
            'pending_missions': missions.filter(status__in=['draft', 'pending', 'funded']).count(),
            'completed_missions': missions.filter(status='completed').count(),
            'total_spent': missions.filter(status='completed').aggregate(t=Sum('budget'))['t'] or 0,
            'spent_this_month': missions.filter(
                status='completed', updated_at__gte=month_start
            ).aggregate(t=Sum('budget'))['t'] or 0,
        })

    if role == 'provider':
        missions = Mission.objects.filter(provider=user)
        rep = ReputationScore.objects.filter(user=user).first()
        completed = missions.filter(status='completed')
        return Response({
            'scope': 'provider',
            'active_missions': missions.filter(
                status__in=['accepted', 'in_progress', 'submitted']
            ).count(),
            'completed_missions': completed.count(),
            'completed_this_month': completed.filter(
                Q(completed_at__gte=month_start)
                | Q(completed_at__isnull=True, updated_at__gte=month_start)
            ).count(),
            'total_earned': _sum_provider_earnings(missions),
            'earned_this_month': _sum_provider_earnings(missions, month_start=month_start),
            'reputation_score': rep.overall_score if rep else 50,
            'reputation_level': rep.level if rep else 'bronze',
        })

    if user.user_type == 'enterprise':
        missions = Mission.objects.filter(client=user)
        profile = None
        try:
            profile = user.enterprise_profile
        except EnterpriseProfile.DoesNotExist:
            pass
        employees_count = 0
        if profile:
            employees_count = Employee.objects.filter(enterprise=profile, is_active=True).count()
        return Response({
            'scope': 'enterprise',
            'missions_total': missions.count(),
            'missions_active': missions.filter(
                status__in=['accepted', 'in_progress', 'submitted']
            ).count(),
            'missions_completed': missions.filter(status='completed').count(),
            'missions_completed_today': missions.filter(
                status='completed', updated_at__date=now.date()
            ).count(),
            'spent_total': missions.filter(status='completed').aggregate(t=Sum('budget'))['t'] or 0,
            'spent_this_month': missions.filter(
                status='completed', updated_at__gte=month_start
            ).aggregate(t=Sum('budget'))['t'] or 0,
            'employees_count': employees_count,
        })

    return Response({'scope': 'unknown'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mission_trends(request):
    """Tendances missions sur 30 jours (admin)."""
    if not _is_admin(request.user):
        return Response({'error': 'Accès non autorisé'}, status=403)

    since = timezone.now() - timezone.timedelta(days=30)
    daily = (
        Mission.objects.filter(created_at__gte=since)
        .extra(select={'day': "date(created_at)"})
        .values('day')
        .annotate(created=Count('id'), completed=Count('id', filter=Q(status='completed')))
        .order_by('day')
    )
    return Response(list(daily))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def enterprise_mission_trends(request):
    """Tendances et répartition des missions entreprise (30 jours)."""
    user = request.user
    if getattr(user, 'user_type', '') != 'enterprise':
        return Response({'error': 'Accès réservé aux entreprises'}, status=403)

    since = timezone.now() - timezone.timedelta(days=30)
    missions = Mission.objects.filter(client=user)

    daily = (
        missions.filter(created_at__gte=since)
        .annotate(day=TruncDate('created_at'))
        .values('day')
        .annotate(
            created=Count('id'),
            completed=Count('id', filter=Q(status='completed')),
        )
        .order_by('day')
    )

    by_status = list(
        missions.values('status').annotate(count=Count('id')).order_by('-count')
    )

    return Response({
        'daily': [
            {
                'day': row['day'].isoformat() if row['day'] else None,
                'created': row['created'],
                'completed': row['completed'],
            }
            for row in daily
        ],
        'by_status': by_status,
    })
