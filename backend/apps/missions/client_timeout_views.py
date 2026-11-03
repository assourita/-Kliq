"""Anciennes routes « échéance dépassée » côté client.

Elles délèguent aux services de ``apps.missions.services`` : une seule logique de
remboursement, de caution et de prolongation pour toutes les missions.
"""
from decimal import Decimal

from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.missions.models import Mission
from apps.missions.services import (
    LATE_DEPOSIT_PENALTY_RATE,
    cancel_mission_with_refunds,
    continue_expired_mission,
)


def _client_mission(request, mission_id):
    mission = Mission.objects.filter(id=mission_id).select_related('assigned_enterprise', 'payment').first()
    if not mission:
        return None, Response({'error': 'Mission non trouvée'}, status=404)
    if mission.client != request.user:
        return None, Response({'error': 'Vous n\'êtes pas le client de cette mission'}, status=403)
    return mission, None


def _deadline_passed(mission) -> bool:
    return mission.expiry_decision_pending or mission.deadline < timezone.now()


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def client_expired_mission_detail(request, mission_id):
    """État d'une mission dont l'échéance est dépassée, vu par le client."""
    mission, error = _client_mission(request, mission_id)
    if error:
        return error

    payment = getattr(mission, 'payment', None)
    paid = bool(payment and payment.status in ('completed', 'refunded'))
    refunded = bool(payment and payment.status == 'refunded')
    no_provider = not mission.provider_id and not mission.assigned_enterprise_id

    return Response({
        'mission': {
            'id': str(mission.id),
            'title': mission.title,
            'status': mission.status,
            'status_display': mission.get_status_display(),
            'deadline': mission.deadline.isoformat() if mission.deadline else None,
            'expiry_decision_pending': mission.expiry_decision_pending,
            'expiry_decision_due_at': (
                mission.expiry_decision_due_at.isoformat() if mission.expiry_decision_due_at else None
            ),
            'assigned_enterprise': mission.assigned_enterprise.company_name if mission.assigned_enterprise else None,
        },
        'refund_info': {
            'paid': paid,
            'refunded': refunded,
            'refund_pending': mission.refund_pending,
            'amount': float(payment.amount) if payment else 0,
            'currency': mission.currency,
        },
        'available_actions': get_client_available_actions(mission, no_provider=no_provider),
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def cancel_expired_mission(request, mission_id):
    """Annule une mission dont l'échéance est dépassée (même règles que expire_decision)."""
    mission, error = _client_mission(request, mission_id)
    if error:
        return error
    if mission.status in (Mission.Status.EXPIRED, Mission.Status.CANCELLED):
        return Response({
            'success': True,
            'mission_status': mission.status,
            'refund_pending': mission.refund_pending,
            'message': 'Mission déjà clôturée',
        })
    if not _deadline_passed(mission):
        return Response({'error': 'L\'échéance n\'est pas encore dépassée'}, status=400)

    no_provider = not mission.provider_id and not mission.assigned_enterprise_id
    result = cancel_mission_with_refunds(
        mission,
        changed_by=request.user,
        reason=(
            'Échéance dépassée sans prestataire — remboursement demandé par le client'
            if no_provider
            else 'Mission non démarrée avant l\'échéance — annulée par le client'
        ),
        new_status=Mission.Status.EXPIRED if no_provider else Mission.Status.CANCELLED,
        deposit_penalty_rate=Decimal('0') if no_provider else LATE_DEPOSIT_PENALTY_RATE,
    )
    if not result.get('ok'):
        return Response({'error': result.get('error'), 'dispute_required': result.get('dispute_required', False)}, status=400)
    return Response({
        'success': True,
        'mission_status': result['status'],
        'refund_failed': result.get('refund_failed', False),
        'deposit_penalty': result.get('deposit_penalty'),
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def renegotiate_mission(request, mission_id):
    """Prolonge l'échéance d'une mission (décision du client)."""
    mission, error = _client_mission(request, mission_id)
    if error:
        return error

    raw = request.data.get('new_deadline')
    new_deadline = parse_datetime(raw) if raw else None
    if new_deadline is None:
        return Response({'error': 'new_deadline requis (format ISO 8601)'}, status=400)
    if timezone.is_naive(new_deadline):
        new_deadline = timezone.make_aware(new_deadline)

    result = continue_expired_mission(mission, new_deadline=new_deadline, changed_by=request.user)
    if not result.get('ok'):
        return Response({'error': result.get('error')}, status=400)
    return Response({'success': True, 'mission_status': mission.status, 'new_deadline': result['deadline']})


def get_client_available_actions(mission, *, no_provider: bool = False):
    """Actions proposées au client quand l'échéance est dépassée."""
    if not _deadline_passed(mission) or mission.status not in (
        Mission.Status.FUNDED, Mission.Status.ACCEPTED, Mission.Status.IN_PROGRESS,
    ):
        return []

    decision_url = f'/api/missions/{mission.id}/expire_decision/'
    if mission.status == Mission.Status.IN_PROGRESS:
        cancel = {
            'action': 'request_cancel',
            'label': 'Demander l\'annulation',
            'description': 'Le prestataire est consulté ; un litige est ouvert s\'il refuse',
        }
    elif no_provider:
        cancel = {
            'action': 'cancel_and_refund',
            'label': 'Être remboursé',
            'description': 'Annuler la mission et récupérer la totalité des fonds',
        }
    else:
        cancel = {
            'action': 'cancel_and_refund',
            'label': 'Annuler et être remboursé',
            'description': (
                'Remboursement intégral ; la caution du prestataire est restituée moins '
                f'{int(LATE_DEPOSIT_PENALTY_RATE * 100)} %'
            ),
        }
    return [
        {
            'action': 'extend',
            'label': 'Prolonger',
            'url': decision_url,
            'payload': {'action': 'continue', 'new_deadline': 'ISO 8601'},
            'type': 'primary',
        },
        {**cancel, 'url': decision_url, 'payload': {'action': 'cancel'}, 'type': 'secondary'},
    ]
