from rest_framework import serializers

from .models import Guarantee, LedgerEntry


class GuaranteeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Guarantee
        fields = [
            'id', 'mission', 'provider', 'required', 'amount', 'amount_held',
            'amount_released', 'amount_forfeited', 'currency', 'deposit_mode',
            'reason', 'release_conditions', 'status', 'deposited_at',
            'released_at', 'forfeiture_reason', 'evaluation_snapshot',
            'contest_status', 'contest_reason', 'contested_by', 'contested_at',
            'contest_resolution', 'contest_resolved_by', 'contest_resolved_at',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields


class LedgerEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = LedgerEntry
        fields = [
            'id', 'mission', 'user', 'entry_type', 'direction', 'amount',
            'currency', 'label', 'reference', 'metadata', 'created_at',
        ]
        read_only_fields = fields


class FinancePreviewSerializer(serializers.Serializer):
    mission_id = serializers.UUIDField(required=False)
    amount = serializers.DecimalField(max_digits=15, decimal_places=2, required=False)
    category_id = serializers.UUIDField(required=False)
    currency = serializers.CharField(required=False, default='XOF')
    provider_id = serializers.UUIDField(required=False)
