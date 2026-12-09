from rest_framework import serializers
from django.contrib.auth import get_user_model

from .models import Offer, Negotiation, PriceProposal, Agreement, AgreementAmendment

User = get_user_model()


class UserBriefSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'first_name', 'last_name', 'display_name', 'city', 'profile_picture']

    def get_display_name(self, obj):
        return obj.get_full_name().strip() or obj.username


class OfferSerializer(serializers.ModelSerializer):
    provider = UserBriefSerializer(read_only=True)
    is_open = serializers.BooleanField(read_only=True)
    mission_title = serializers.CharField(source='mission.title', read_only=True)
    mission_budget = serializers.DecimalField(
        source='mission.budget', max_digits=15, decimal_places=2, read_only=True,
    )

    class Meta:
        model = Offer
        fields = [
            'id', 'mission', 'mission_title', 'mission_budget', 'provider',
            'price', 'currency', 'solution_description', 'conditions',
            'estimated_duration_minutes', 'availability_note',
            'expires_at', 'status', 'is_open', 'viewed_at', 'responded_at',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'provider', 'status', 'viewed_at', 'responded_at',
            'created_at', 'updated_at', 'is_open',
        ]


class OfferCreateSerializer(serializers.Serializer):
    mission_id = serializers.UUIDField()
    price = serializers.DecimalField(max_digits=15, decimal_places=2)
    solution_description = serializers.CharField(required=False, allow_blank=True, default='')
    conditions = serializers.CharField(required=False, allow_blank=True, default='')
    estimated_duration_minutes = serializers.IntegerField(required=False, allow_null=True)
    availability_note = serializers.CharField(required=False, allow_blank=True, default='')
    currency = serializers.CharField(required=False, allow_blank=True, default='XOF')


class PriceProposalSerializer(serializers.ModelSerializer):
    author = UserBriefSerializer(read_only=True)
    is_actionable = serializers.BooleanField(read_only=True)

    class Meta:
        model = PriceProposal
        fields = [
            'id', 'negotiation', 'author', 'amount', 'currency', 'message',
            'status', 'expires_at', 'parent', 'responded_at', 'created_at',
            'is_actionable',
        ]
        read_only_fields = fields


class NegotiationSerializer(serializers.ModelSerializer):
    client = UserBriefSerializer(read_only=True)
    provider = UserBriefSerializer(read_only=True)
    proposals = PriceProposalSerializer(many=True, read_only=True)
    service_title = serializers.CharField(source='service.title', read_only=True, default=None)
    mission_title = serializers.CharField(source='mission.title', read_only=True, default=None)
    offer_id = serializers.UUIDField(source='offer.id', read_only=True, default=None)

    class Meta:
        model = Negotiation
        fields = [
            'id', 'subject_type', 'client', 'provider', 'mission', 'mission_title',
            'service', 'service_title', 'offer_id', 'status', 'final_price',
            'currency', 'expires_at', 'locked_at', 'proposals',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields


class AgreementAmendmentSerializer(serializers.ModelSerializer):
    proposed_by = UserBriefSerializer(read_only=True)
    responded_by = UserBriefSerializer(read_only=True)

    class Meta:
        model = AgreementAmendment
        fields = [
            'id', 'agreement', 'proposed_by', 'new_price', 'new_includes',
            'new_conditions', 'reason', 'status', 'responded_by',
            'response_message', 'created_at', 'responded_at',
        ]
        read_only_fields = fields


class AgreementSerializer(serializers.ModelSerializer):
    client = UserBriefSerializer(read_only=True)
    provider = UserBriefSerializer(read_only=True)
    finance = serializers.SerializerMethodField()
    amendments = AgreementAmendmentSerializer(many=True, read_only=True)

    class Meta:
        model = Agreement
        fields = [
            'id', 'negotiation', 'mission', 'offer', 'client', 'provider',
            'final_price', 'currency', 'includes_snapshot', 'conditions_snapshot',
            'version', 'status', 'created_at', 'finance', 'amendments',
        ]
        read_only_fields = fields

    def get_finance(self, obj):
        try:
            from apps.finance.services import build_finance_summary
            return build_finance_summary(obj.mission, provider=obj.provider)
        except Exception:
            return None


class AmendmentCreateSerializer(serializers.Serializer):
    new_price = serializers.DecimalField(max_digits=15, decimal_places=2, required=False, allow_null=True)
    new_includes = serializers.CharField(required=False, allow_blank=True, default='')
    new_conditions = serializers.CharField(required=False, allow_blank=True, default='')
    reason = serializers.CharField()


class ProposeSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=15, decimal_places=2)
    message = serializers.CharField(required=False, allow_blank=True, default='')


class StartCatalogNegotiationSerializer(serializers.Serializer):
    service_id = serializers.UUIDField()
    amount = serializers.DecimalField(max_digits=15, decimal_places=2)
    message = serializers.CharField(required=False, allow_blank=True, default='')


class StartOfferNegotiationSerializer(serializers.Serializer):
    offer_id = serializers.UUIDField()
    amount = serializers.DecimalField(max_digits=15, decimal_places=2)
    message = serializers.CharField(required=False, allow_blank=True, default='')
