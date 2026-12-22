from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.missions.models import Mission

from .models import Report

User = get_user_model()

MAX_EVIDENCE_BYTES = 10 * 1024 * 1024


class ReportUserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'full_name', 'user_type', 'is_active', 'suspended_until']

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username


class ReportSerializer(serializers.ModelSerializer):
    reporter = ReportUserSerializer(read_only=True)
    reported_user = ReportUserSerializer(read_only=True)
    reported_user_id = serializers.PrimaryKeyRelatedField(
        source='reported_user', queryset=User.objects.all(), write_only=True,
    )
    mission_id = serializers.PrimaryKeyRelatedField(
        source='mission', queryset=Mission.objects.all(), write_only=True, required=False, allow_null=True,
    )
    mission = serializers.SerializerMethodField()
    reason_label = serializers.CharField(source='get_reason_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    sanction_label = serializers.CharField(source='get_sanction_display', read_only=True)

    class Meta:
        model = Report
        fields = [
            'id', 'reporter', 'reported_user', 'reported_user_id', 'mission', 'mission_id',
            'reason', 'reason_label', 'description', 'evidence',
            'status', 'status_label', 'sanction', 'sanction_label',
            'admin_note', 'decided_at', 'created_at',
        ]
        read_only_fields = ['status', 'sanction', 'admin_note', 'decided_at', 'created_at']

    def get_mission(self, obj):
        if not obj.mission_id:
            return None
        return {'id': str(obj.mission_id), 'title': obj.mission.title}

    def validate_description(self, value):
        value = (value or '').strip()
        if len(value) < 20:
            raise serializers.ValidationError('Décrivez les faits en au moins 20 caractères.')
        return value

    def validate_evidence(self, value):
        if value and value.size > MAX_EVIDENCE_BYTES:
            raise serializers.ValidationError('La preuve ne doit pas dépasser 10 Mo.')
        return value

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        is_admin = bool(request and (request.user.is_staff or request.user.user_type == 'admin'))
        if not is_admin:
            # La personne signalée ne voit pas qui l'a signalée ; la note admin reste interne.
            if request and instance.reported_user_id == request.user.id:
                data['reporter'] = None
            data.pop('admin_note', None)
        return data


class ReportDecisionSerializer(serializers.Serializer):
    founded = serializers.BooleanField()
    note = serializers.CharField(required=False, allow_blank=True, default='')
