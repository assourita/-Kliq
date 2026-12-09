from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.missions.models import Category
from .models import Service, ServiceOption, ServiceMedia

User = get_user_model()


class ProviderBriefSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()
    reputation_score = serializers.SerializerMethodField()
    missions_completed = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'first_name', 'last_name', 'display_name',
            'city', 'user_type', 'profile_picture',
            'reputation_score', 'missions_completed',
        ]

    def get_display_name(self, obj):
        full = obj.get_full_name().strip()
        return full or obj.username

    def get_reputation_score(self, obj):
        profile = getattr(obj, 'provider_profile', None)
        if profile:
            return profile.reputation_score
        return None

    def get_missions_completed(self, obj):
        profile = getattr(obj, 'provider_profile', None)
        if profile:
            return profile.total_missions_completed
        return 0


class ServiceOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceOption
        fields = [
            'id', 'name', 'description', 'price',
            'is_active', 'is_required', 'sort_order',
        ]
        read_only_fields = ['id']


class ServiceMediaSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ServiceMedia
        fields = ['id', 'image', 'image_url', 'caption', 'sort_order', 'created_at']
        read_only_fields = ['id', 'created_at', 'image_url']

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get('request')
        url = obj.image.url
        if request:
            return request.build_absolute_uri(url)
        return url


class ServiceListSerializer(serializers.ModelSerializer):
    provider = ProviderBriefSerializer(read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True, default=None)
    cover_image_url = serializers.SerializerMethodField()
    options_count = serializers.IntegerField(source='options.count', read_only=True)
    enterprise_name = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = [
            'id', 'title', 'slug', 'description', 'pricing_type',
            'price', 'currency', 'estimated_duration_minutes',
            'service_area', 'city', 'status', 'is_featured',
            'cover_image_url', 'provider', 'category', 'category_name',
            'enterprise', 'enterprise_name',
            'options_count', 'views_count', 'orders_count',
            'execution_delay_hours', 'created_at', 'updated_at',
        ]

    def get_enterprise_name(self, obj):
        ent = getattr(obj, 'enterprise', None)
        return ent.company_name if ent else None

    def get_cover_image_url(self, obj):
        if not obj.cover_image:
            return None
        request = self.context.get('request')
        url = obj.cover_image.url
        if request:
            return request.build_absolute_uri(url)
        return url


class ServiceDetailSerializer(ServiceListSerializer):
    options = serializers.SerializerMethodField()
    media = ServiceMediaSerializer(many=True, read_only=True)
    min_price = serializers.SerializerMethodField()

    class Meta(ServiceListSerializer.Meta):
        fields = ServiceListSerializer.Meta.fields + [
            'conditions', 'includes', 'excludes', 'materials_provided',
            'latitude', 'longitude', 'auto_accept_orders',
            'offer_validity_hours', 'options', 'media', 'min_price',
            'cover_image',
        ]

    def get_options(self, obj):
        qs = obj.options.filter(is_active=True)
        return ServiceOptionSerializer(qs, many=True).data

    def get_min_price(self, obj):
        """Prix minimum visible uniquement pour le propriétaire."""
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        if user and user.is_authenticated and (
            user.id == obj.provider_id
            or user.is_staff
            or getattr(user, 'user_type', '') == 'admin'
        ):
            return obj.min_price
        return None


class ServiceWriteSerializer(serializers.ModelSerializer):
    options = ServiceOptionSerializer(many=True, required=False)

    class Meta:
        model = Service
        fields = [
            'id', 'title', 'description', 'category', 'pricing_type',
            'price', 'min_price', 'currency', 'estimated_duration_minutes',
            'service_area', 'city', 'latitude', 'longitude',
            'conditions', 'includes', 'excludes', 'materials_provided',
            'execution_delay_hours', 'status', 'is_featured',
            'auto_accept_orders', 'offer_validity_hours',
            'cover_image', 'enterprise', 'options',
        ]
        read_only_fields = ['id']

    def validate(self, attrs):
        pricing = attrs.get('pricing_type') or getattr(self.instance, 'pricing_type', Service.PricingType.FIXED)
        price = attrs.get('price', getattr(self.instance, 'price', None))
        min_price = attrs.get('min_price', getattr(self.instance, 'min_price', None))

        if pricing == Service.PricingType.FIXED and min_price is not None:
            attrs['min_price'] = None
            min_price = None

        if pricing == Service.PricingType.NEGOTIABLE and min_price is not None and price is not None:
            if Decimal(min_price) > Decimal(price):
                raise serializers.ValidationError({
                    'min_price': 'Le prix minimum ne peut pas dépasser le prix affiché.',
                })

        if pricing == Service.PricingType.QUOTE:
            attrs.setdefault('price', Decimal('0'))

        status = attrs.get('status', getattr(self.instance, 'status', Service.Status.DRAFT))
        if status == Service.Status.ACTIVE:
            if pricing != Service.PricingType.QUOTE and (price is None or Decimal(price) <= 0):
                raise serializers.ValidationError({
                    'price': 'Un prix strictement positif est requis pour publier ce service.',
                })
        return attrs

    def create(self, validated_data):
        options_data = validated_data.pop('options', [])
        request = self.context['request']
        validated_data['provider'] = request.user
        if (
            getattr(request.user, 'user_type', None) == 'enterprise'
            and not validated_data.get('enterprise')
        ):
            enterprise = getattr(request.user, 'enterprise_profile', None)
            if enterprise:
                validated_data['enterprise'] = enterprise
        service = Service.objects.create(**validated_data)
        for opt in options_data:
            ServiceOption.objects.create(service=service, **opt)
        return service

    def update(self, instance, validated_data):
        options_data = validated_data.pop('options', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if options_data is not None:
            # Remplacement simple des options envoyées (ids absents = nouvelles)
            keep_ids = []
            for opt in options_data:
                opt_id = opt.get('id') if isinstance(opt, dict) else None
                # Serializer nested without id on write — recreate all
            instance.options.all().delete()
            for opt in options_data:
                ServiceOption.objects.create(service=instance, **{
                    k: v for k, v in opt.items() if k != 'id'
                })
        return instance


class CatalogOrderSerializer(serializers.Serializer):
    """Commande d'un service catalogue (Mode A — prix fixe, Phase 1)."""

    address = serializers.CharField(required=False, allow_blank=True, default='')
    city = serializers.CharField(required=False, allow_blank=True, default='')
    latitude = serializers.FloatField(required=False, allow_null=True)
    longitude = serializers.FloatField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True, default='')
    scheduled_at = serializers.DateTimeField(required=False, allow_null=True)
    option_ids = serializers.ListField(
        child=serializers.UUIDField(),
        required=False,
        default=list,
    )

    def validate_option_ids(self, value):
        service = self.context['service']
        if not value:
            return value
        valid = set(
            service.options.filter(is_active=True, id__in=value).values_list('id', flat=True)
        )
        missing = [str(oid) for oid in value if oid not in valid]
        if missing:
            raise serializers.ValidationError(
                f'Options invalides ou inactives : {", ".join(missing)}'
            )
        return value
