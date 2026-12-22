from rest_framework import serializers

from .models import Purchase


class PurchaseSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source='get_kind_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    mission_title = serializers.SerializerMethodField()

    class Meta:
        model = Purchase
        fields = [
            'id', 'kind', 'kind_label', 'mission', 'mission_title', 'amount', 'duration_days',
            'status', 'status_label', 'starts_at', 'ends_at', 'checkout_url', 'created_at', 'paid_at',
        ]
        read_only_fields = fields

    def get_mission_title(self, obj):
        return obj.mission.title if obj.mission_id else None


class PurchaseRequestSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=Purchase.Kind.choices)
    mission_id = serializers.UUIDField(required=False, allow_null=True)
    phone_number = serializers.CharField(required=False, allow_blank=True)
    operator = serializers.CharField(required=False, allow_blank=True)
    otp = serializers.CharField(required=False, allow_blank=True)
