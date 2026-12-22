from django.db.models import Q
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Report
from .serializers import ReportDecisionSerializer, ReportSerializer
from .services import ReportError, decide_report, validate_new_report


def is_admin(user):
    return user.is_staff or getattr(user, 'user_type', '') == 'admin'


class ReportViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin,
                    viewsets.GenericViewSet):
    """Signalements : création par les utilisateurs, traitement par les admins."""
    serializer_class = ReportSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = Report.objects.select_related('reporter', 'reported_user', 'mission', 'decided_by')
        user = self.request.user
        if is_admin(user):
            status_filter = self.request.query_params.get('status')
            if status_filter:
                qs = qs.filter(status=status_filter)
            return qs
        return qs.filter(Q(reporter=user) | Q(reported_user=user))

    def get_serializer_context(self):
        return {**super().get_serializer_context(), 'request': self.request}

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            validate_new_report(
                reporter=request.user,
                reported_user=data['reported_user'],
                mission=data.get('mission'),
                reason=data['reason'],
            )
        except ReportError as exc:
            return Response({'error': str(exc), 'code': exc.code}, status=status.HTTP_400_BAD_REQUEST)
        report = serializer.save(reporter=request.user)
        return Response(self.get_serializer(report).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def review(self, request, pk=None):
        """Admin : prendre le signalement en charge."""
        if not is_admin(request.user):
            return Response({'error': 'Réservé aux administrateurs'}, status=status.HTTP_403_FORBIDDEN)
        report = self.get_object()
        if report.status != Report.Status.OPEN:
            return Response({'error': 'Ce signalement est déjà pris en charge.'}, status=status.HTTP_400_BAD_REQUEST)
        report.status = Report.Status.UNDER_REVIEW
        report.save(update_fields=['status', 'updated_at'])
        return Response(self.get_serializer(report).data)

    @action(detail=True, methods=['post'])
    def decide(self, request, pk=None):
        """Admin : déclarer le signalement fondé (sanction graduée) ou non fondé."""
        if not is_admin(request.user):
            return Response({'error': 'Réservé aux administrateurs'}, status=status.HTTP_403_FORBIDDEN)
        report = self.get_object()
        payload = ReportDecisionSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        try:
            decide_report(
                report, admin=request.user,
                founded=payload.validated_data['founded'],
                note=payload.validated_data.get('note', ''),
            )
        except ReportError as exc:
            return Response({'error': str(exc), 'code': exc.code}, status=status.HTTP_400_BAD_REQUEST)
        report.refresh_from_db()
        return Response(self.get_serializer(report).data)

    @action(detail=False, methods=['get'])
    def reasons(self, request):
        return Response([{'value': v, 'label': l} for v, l in Report.Reason.choices])
