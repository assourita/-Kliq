"""
API d'administration générique : expose l'admin Django (admin.site) au frontend Angular.

Chaque modèle enregistré dans l'admin Django est disponible avec exactement les mêmes
règles que dans /admin/ : list_display, list_filter, search_fields, ordering, pagination,
fieldsets, readonly_fields, formulaires (validation incluse), permissions add/change/
delete/view et actions groupées. Les modifications sont journalisées dans LogEntry
comme dans l'admin Django.

Accès réservé aux comptes staff (is_staff), comme l'admin Django.
"""

from __future__ import annotations

import datetime
import decimal
import json
import uuid
from html import unescape
from urllib.parse import parse_qs

from django import forms
from django.contrib import admin, messages
from django.contrib.admin.utils import (
    display_for_field,
    display_for_value,
    get_deleted_objects,
    label_for_field,
    lookup_field,
)
from django.contrib.admin.views.main import PAGE_VAR
from django.contrib.admin.options import IncorrectLookupParameters
from django.core.exceptions import FieldDoesNotExist, ObjectDoesNotExist, PermissionDenied, ValidationError
from django.db import models, transaction
from django.db.models.fields.files import FieldFile
from django.http import Http404, HttpResponseBase
from django.utils.datastructures import MultiValueDict
from django.utils.encoding import force_str
from django.utils import timezone
from django.utils.html import strip_tags
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

EMPTY = '—'


class IsDjangoStaff(permissions.BasePermission):
    message = "Accès réservé aux comptes administrateurs Django (staff)."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)


# ─────────────────────────── helpers ────────────────────────────

def _http_request(request):
    """Requête Django sous-jacente (ModelAdmin attend une HttpRequest)."""
    http = request._request
    http.user = request.user
    return http


def _get_model_admin(app_label, model_name):
    for model, model_admin in admin.site._registry.items():
        if model._meta.app_label == app_label and model._meta.model_name == model_name:
            return model, model_admin
    raise Http404('Modèle inconnu dans l’admin Django.')


def _model_key(model):
    return f'{model._meta.app_label}.{model._meta.model_name}'


def _perms(model_admin, http, obj=None):
    return {
        'view': bool(model_admin.has_view_or_change_permission(http, obj)),
        'add': bool(model_admin.has_add_permission(http)) if obj is None else False,
        'change': bool(model_admin.has_change_permission(http, obj)),
        'delete': bool(model_admin.has_delete_permission(http, obj)),
    }


def _text(value):
    """Texte brut à partir d'une valeur d'affichage admin (souvent du HTML)."""
    if value is None:
        return EMPTY
    return unescape(strip_tags(force_str(value))).strip() or EMPTY


def _json_value(value):
    """Valeur sérialisable JSON pour les formulaires."""
    if value is None:
        return None
    if isinstance(value, FieldFile):
        return value.url if value else None
    if isinstance(value, models.Model):
        return value.pk if not isinstance(value.pk, uuid.UUID) else str(value.pk)
    if isinstance(value, datetime.datetime):
        if timezone.is_aware(value):
            value = timezone.localtime(value)
        return value.replace(tzinfo=None).isoformat(timespec='seconds')
    if isinstance(value, (datetime.date, datetime.time)):
        return value.isoformat()
    if isinstance(value, decimal.Decimal):
        return str(value)
    if isinstance(value, uuid.UUID):
        return str(value)
    if isinstance(value, (list, tuple, set)) or (hasattr(value, '__iter__') and hasattr(value, 'model')):
        return [_json_value(v) for v in value]
    if isinstance(value, (dict, bool, int, float, str)):
        return value
    return force_str(value)


def _cell(name, obj, model_admin):
    """Valeur d'une colonne list_display : booléen brut ou texte."""
    try:
        field, attr, value = lookup_field(name, obj, model_admin)
    except Exception:  # une méthode d'affichage défaillante ne doit pas casser toute la liste
        return EMPTY
    if field is None:
        if getattr(attr, 'boolean', False):
            return None if value is None else bool(value)
        return _text(display_for_value(value, EMPTY))
    if isinstance(field, models.BooleanField):
        return None if value is None else bool(value)
    if isinstance(field.remote_field, models.ManyToOneRel) and value is not None:
        return _text(value)
    if getattr(field, 'flatchoices', None):
        return _text(dict(field.flatchoices).get(value, value))
    return _text(display_for_field(value, field, EMPTY))


def _related_key(form_field):
    qs = getattr(form_field, 'queryset', None)
    return _model_key(qs.model) if qs is not None else None


def _field_meta(name, form_field):
    widget = form_field.widget
    meta = {
        'name': name,
        'label': force_str(form_field.label or name.replace('_', ' ').capitalize()),
        'required': bool(form_field.required),
        'help_text': _text(form_field.help_text) if form_field.help_text else '',
        'readonly': False,
    }
    if isinstance(form_field, forms.ModelMultipleChoiceField):
        meta.update(type='m2m', related=_related_key(form_field))
    elif isinstance(form_field, forms.ModelChoiceField):
        meta.update(type='fk', related=_related_key(form_field))
    elif isinstance(form_field, forms.NullBooleanField):
        meta.update(type='nullboolean')
    elif isinstance(form_field, forms.BooleanField):
        meta.update(type='boolean')
    elif isinstance(form_field, forms.MultipleChoiceField):
        meta.update(type='multichoice', choices=[{'value': v, 'label': force_str(l)} for v, l in form_field.choices])
    elif isinstance(form_field, forms.ChoiceField):
        meta.update(type='choice', choices=[
            {'value': v, 'label': force_str(l)} for v, l in form_field.choices if not isinstance(l, (list, tuple))
        ])
    elif isinstance(form_field, (forms.SplitDateTimeField, forms.DateTimeField)):
        meta.update(type='datetime')
    elif isinstance(form_field, forms.DateField):
        meta.update(type='date')
    elif isinstance(form_field, forms.TimeField):
        meta.update(type='time')
    elif isinstance(form_field, forms.IntegerField):
        meta.update(type='integer')
    elif isinstance(form_field, (forms.DecimalField, forms.FloatField)):
        meta.update(type='number')
    elif isinstance(form_field, forms.JSONField):
        meta.update(type='json')
    elif isinstance(form_field, forms.ImageField):
        meta.update(type='image')
    elif isinstance(form_field, forms.FileField):
        meta.update(type='file')
    elif isinstance(form_field, forms.EmailField):
        meta.update(type='email')
    elif isinstance(form_field, forms.URLField):
        meta.update(type='url')
    elif isinstance(widget, forms.PasswordInput):
        meta.update(type='password')
    elif isinstance(widget, forms.Textarea):
        meta.update(type='text')
    else:
        meta.update(type='string')
    max_length = getattr(form_field, 'max_length', None)
    if max_length:
        meta['max_length'] = max_length
    return meta


def _initial_value(form, name):
    form_field = form.fields[name]
    value = form.get_initial_for_field(form_field, name)
    if isinstance(form_field, forms.JSONField) and value is not None and not isinstance(value, str):
        return value
    if isinstance(form_field, forms.ModelMultipleChoiceField):
        return [_json_value(getattr(v, 'pk', v)) for v in (value or [])]
    return _json_value(value)


def _fk_label(form_field, value):
    if value in (None, '', []):
        return None
    qs = form_field.queryset
    if isinstance(form_field, forms.ModelMultipleChoiceField):
        return {str(o.pk): force_str(o) for o in qs.filter(pk__in=value)}
    obj = qs.filter(pk=value).first()
    return force_str(obj) if obj is not None else None


def _readonly_value(name, obj, model_admin):
    if obj is None:
        return EMPTY
    try:
        field, attr, value = lookup_field(name, obj, model_admin)
    except Exception:
        return EMPTY
    if field is None:
        if getattr(attr, 'boolean', False):
            return 'Oui' if value else 'Non'
        return _text(display_for_value(value, EMPTY))
    if isinstance(field, models.BooleanField):
        return 'Oui' if value else ('Non' if value is not None else EMPTY)
    if field.many_to_many and value is not None:
        return ', '.join(force_str(v) for v in value.all()) or EMPTY
    return _text(display_for_field(value, field, EMPTY))


def _form_payload(request, model_admin, form, obj):
    """Description complète d'un formulaire admin (fieldsets + champs + valeurs)."""
    http = _http_request(request)
    readonly = list(model_admin.get_readonly_fields(http, obj))
    fieldsets = model_admin.get_fieldsets(http, obj)
    out_fieldsets = []
    for title, opts in fieldsets:
        names = []
        for entry in opts.get('fields', ()):
            if isinstance(entry, (list, tuple)):
                names.extend(entry)
            else:
                names.append(entry)
        fields = []
        for name in names:
            if name in form.fields and name not in readonly:
                meta = _field_meta(name, form.fields[name])
                value = _initial_value(form, name)
                meta['value'] = value
                if meta['type'] in ('fk', 'm2m'):
                    meta['value_label'] = _fk_label(form.fields[name], value)
                fields.append(meta)
            else:
                try:
                    label = force_str(label_for_field(name, model_admin.model, model_admin))
                except (AttributeError, FieldDoesNotExist):
                    label = name
                fields.append({
                    'name': name, 'label': label, 'type': 'readonly', 'readonly': True,
                    'value': _readonly_value(name, obj, model_admin), 'required': False, 'help_text': '',
                })
        out_fieldsets.append({
            'title': force_str(title) if title else None,
            'description': _text(opts.get('description')) if opts.get('description') else '',
            'collapsed': 'collapse' in (opts.get('classes') or ()),
            'fields': fields,
        })
    return out_fieldsets


def _to_form_data(form_class_fields, payload):
    """Convertit un JSON {champ: valeur} en données de formulaire Django."""
    data = MultiValueDict()
    for name, form_field in form_class_fields.items():
        if name not in payload:
            continue
        value = payload[name]
        if isinstance(form_field, forms.SplitDateTimeField):
            if value:
                text = str(value).replace('Z', '')
                date_part, _, time_part = text.partition('T')
                data.setlist(f'{name}_0', [date_part])
                data.setlist(f'{name}_1', [time_part[:8] or '00:00:00'])
            else:
                data.setlist(f'{name}_0', [''])
                data.setlist(f'{name}_1', [''])
        elif isinstance(form_field, (forms.ModelMultipleChoiceField, forms.MultipleChoiceField)):
            data.setlist(name, [str(v) for v in (value or [])])
        elif isinstance(form_field, forms.NullBooleanField):
            data.setlist(name, ['unknown' if value is None else ('true' if value else 'false')])
        elif isinstance(form_field, forms.BooleanField):
            if value:
                data.setlist(name, ['on'])
        elif isinstance(form_field, forms.JSONField):
            data.setlist(name, [value if isinstance(value, str) else json.dumps(value)])
        elif isinstance(form_field, forms.FileField):
            if value is False:  # effacer le fichier
                data.setlist(f'{name}-clear', ['on'])
        else:
            data.setlist(name, ['' if value is None else str(value)])
    # Les cases non envoyées restent à leur valeur actuelle : on les renvoie telles quelles
    return data


def _payload_from_request(request):
    """Accepte JSON ou multipart (champ « data » JSON + fichiers)."""
    if hasattr(request.data, 'getlist') and 'data' in request.data:
        try:
            return json.loads(request.data['data'])
        except (TypeError, ValueError):
            return {}
    return dict(request.data)


def _complete_payload(form, payload):
    """Pour un PATCH partiel : complète avec les valeurs initiales des champs non envoyés."""
    full = {}
    for name in form.fields:
        full[name] = payload[name] if name in payload else _initial_value(form, name)
    return full


def _messages_of(http):
    return [{'level': m.level_tag or 'info', 'text': _text(m.message)} for m in messages.get_messages(http)]


# ─────────────────────────── vues ────────────────────────────

class AdminModelsView(APIView):
    """Liste des modèles de l'admin Django accessibles à l'utilisateur, groupés par application."""
    permission_classes = [IsDjangoStaff]

    def get(self, request):
        http = _http_request(request)
        app_list = admin.site.get_app_list(http)
        result = []
        for app in app_list:
            models_out = []
            for m in app['models']:
                model = m['model']
                model_admin = admin.site._registry[model]
                models_out.append({
                    'key': _model_key(model),
                    'app_label': model._meta.app_label,
                    'model_name': model._meta.model_name,
                    'name': force_str(model._meta.verbose_name_plural).capitalize(),
                    'verbose_name': force_str(model._meta.verbose_name),
                    'perms': {
                        'view': bool(m['perms'].get('view') or m['perms'].get('change')),
                        'add': bool(m['perms'].get('add')),
                        'change': bool(m['perms'].get('change')),
                        'delete': bool(m['perms'].get('delete')),
                    },
                    'has_actions': len(model_admin.get_actions(http)) > 0,
                })
            result.append({
                'app_label': app['app_label'],
                'name': force_str(app['name']),
                'models': models_out,
            })
        return Response(result)


class AdminChangeListView(APIView):
    """Liste paginée/filtrée/triée (ChangeList Django) + création d'objet."""
    permission_classes = [IsDjangoStaff]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request, app_label, model_name):
        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        if not model_admin.has_view_or_change_permission(http):
            raise PermissionDenied
        try:
            cl = model_admin.get_changelist_instance(http)
        except IncorrectLookupParameters:
            return Response({'detail': 'Paramètres de filtre invalides.'}, status=status.HTTP_400_BAD_REQUEST)

        ordering = cl.get_ordering_field_columns()
        columns = []
        for index, name in enumerate(cl.list_display):
            if name == 'action_checkbox':
                continue
            try:
                label = force_str(label_for_field(name, model, model_admin))
            except (AttributeError, FieldDoesNotExist):
                label = name
            sortable = name in cl.sortable_by if cl.sortable_by is not None else True
            sortable = sortable and cl.get_ordering_field(name) is not None
            columns.append({
                'name': name,
                'label': label.capitalize() if label else name,
                'index': index,
                'sortable': bool(sortable),
                'sorted': ordering.get(index),
            })

        rows = []
        for obj in cl.result_list:
            rows.append({
                'pk': _json_value(obj.pk),
                'repr': force_str(obj),
                'cells': [_cell(c['name'], obj, model_admin) for c in columns],
            })

        filters = []
        for spec in cl.filter_specs:
            if not spec.has_output():
                continue
            choices = []
            for choice in spec.choices(cl):
                qs = choice.get('query_string', '') or ''
                params = {k: v[-1] for k, v in parse_qs(qs.lstrip('?'), keep_blank_values=True).items()}
                params.pop(PAGE_VAR, None)
                choices.append({
                    'label': force_str(choice.get('display')),
                    'selected': bool(choice.get('selected')),
                    'params': params,
                })
            filters.append({'title': force_str(spec.title).capitalize(), 'choices': choices})

        actions = [
            {'name': name, 'description': _text(description)}
            for name, description in model_admin.get_action_choices(http, default_choices=[])
        ]

        return Response({
            'model': {
                'key': _model_key(model),
                'name': force_str(model._meta.verbose_name_plural).capitalize(),
                'verbose_name': force_str(model._meta.verbose_name),
                'app_name': force_str(model._meta.app_config.verbose_name),
            },
            'perms': _perms(model_admin, http),
            'columns': columns,
            'rows': rows,
            'count': cl.result_count,
            'full_count': cl.full_result_count,
            'page': cl.page_num,
            'num_pages': cl.paginator.num_pages,
            'per_page': cl.list_per_page,
            'search_enabled': bool(cl.search_fields),
            'search_help': _text(getattr(cl, 'search_help_text', '') or '') if getattr(cl, 'search_help_text', None) else '',
            'query': cl.query,
            'filters': filters,
            'actions': actions,
            'params': {k: v for k, v in http.GET.items()},
        })

    def post(self, request, app_label, model_name):
        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        if not model_admin.has_add_permission(http):
            raise PermissionDenied
        FormClass = model_admin.get_form(http, None, change=False)
        payload = _payload_from_request(request)
        form = FormClass(data=_to_form_data(FormClass.base_fields, payload), files=request.FILES)
        return _save_form(request, model_admin, form, None)


def _save_form(request, model_admin, form, obj):
    http = _http_request(request)
    change = obj is not None
    if not form.is_valid():
        return Response({'errors': form.errors.get_json_data()}, status=status.HTTP_400_BAD_REQUEST)
    try:
        with transaction.atomic():
            new_obj = model_admin.save_form(http, form, change=change)
            model_admin.save_model(http, new_obj, form, change)
            model_admin.save_related(http, form, [], change)
            if change:
                message = model_admin.construct_change_message(http, form, [])
                model_admin.log_change(http, new_obj, message)
            else:
                message = model_admin.construct_change_message(http, form, [], add=True)
                model_admin.log_addition(http, new_obj, message)
    except ValidationError as exc:
        return Response({'errors': {'__all__': [{'message': m} for m in exc.messages]}}, status=status.HTTP_400_BAD_REQUEST)
    return Response(
        {'pk': _json_value(new_obj.pk), 'repr': force_str(new_obj), 'messages': _messages_of(http)},
        status=status.HTTP_200_OK if change else status.HTTP_201_CREATED,
    )


class AdminObjectView(APIView):
    """Formulaire d'un objet (lecture), modification et suppression."""
    permission_classes = [IsDjangoStaff]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def _object(self, model_admin, http, pk):
        try:
            obj = model_admin.get_object(http, pk)
        except (ValidationError, ValueError):
            obj = None
        if obj is None:
            raise Http404('Objet introuvable.')
        return obj

    def get(self, request, app_label, model_name, pk):
        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        if pk == 'add':
            if not model_admin.has_add_permission(http):
                raise PermissionDenied
            obj = None
            FormClass = model_admin.get_form(http, None, change=False)
            form = FormClass(initial=model_admin.get_changeform_initial_data(http))
        else:
            obj = self._object(model_admin, http, pk)
            if not model_admin.has_view_or_change_permission(http, obj):
                raise PermissionDenied
            FormClass = model_admin.get_form(http, obj, change=True)
            form = FormClass(instance=obj)

        perms = _perms(model_admin, http, obj)
        if obj is None:
            perms['add'] = True
        can_edit = perms['add'] if obj is None else perms['change']
        fieldsets = _form_payload(request, model_admin, form, obj)
        if not can_edit:
            for fs in fieldsets:
                for f in fs['fields']:
                    f['readonly'] = True

        return Response({
            'model': {
                'key': _model_key(model),
                'name': force_str(model._meta.verbose_name_plural).capitalize(),
                'verbose_name': force_str(model._meta.verbose_name),
            },
            'pk': _json_value(obj.pk) if obj else None,
            'repr': force_str(obj) if obj else None,
            'perms': perms,
            'can_change_password': bool(obj is not None and hasattr(model_admin, 'change_password_form') and perms['change']),
            'fieldsets': fieldsets,
            'is_multipart': form.is_multipart(),
        })

    def _update(self, request, app_label, model_name, pk, partial):
        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        obj = self._object(model_admin, http, pk)
        if not model_admin.has_change_permission(http, obj):
            raise PermissionDenied
        FormClass = model_admin.get_form(http, obj, change=True)
        payload = _payload_from_request(request)
        if partial:
            payload = _complete_payload(FormClass(instance=obj), payload)
        form = FormClass(data=_to_form_data(FormClass.base_fields, payload), files=request.FILES, instance=obj)
        return _save_form(request, model_admin, form, obj)

    def put(self, request, app_label, model_name, pk):
        return self._update(request, app_label, model_name, pk, partial=False)

    def patch(self, request, app_label, model_name, pk):
        return self._update(request, app_label, model_name, pk, partial=True)

    def delete(self, request, app_label, model_name, pk):
        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        obj = self._object(model_admin, http, pk)
        if not model_admin.has_delete_permission(http, obj):
            raise PermissionDenied
        deleted, _count, perms_needed, protected = get_deleted_objects([obj], http, model_admin.admin_site)
        if perms_needed or protected:
            return Response({
                'detail': 'Suppression impossible : objets liés protégés ou permissions manquantes.',
                'perms_needed': sorted(force_str(p) for p in perms_needed),
                'protected': [_text(p) for p in protected][:50],
            }, status=status.HTTP_409_CONFLICT)
        obj_display = force_str(obj)
        with transaction.atomic():
            model_admin.log_deletion(http, obj, obj_display)
            model_admin.delete_model(http, obj)
        return Response({'detail': f'« {obj_display} » supprimé.'})


class AdminDeletePreviewView(APIView):
    """Liste des objets qui seront supprimés en cascade (comme l'écran de confirmation Django)."""
    permission_classes = [IsDjangoStaff]

    def get(self, request, app_label, model_name, pk):
        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        obj = model_admin.get_object(http, pk)
        if obj is None:
            raise Http404
        if not model_admin.has_delete_permission(http, obj):
            raise PermissionDenied
        deleted, model_count, perms_needed, protected = get_deleted_objects([obj], http, model_admin.admin_site)
        return Response({
            'summary': {force_str(k): v for k, v in model_count.items()},
            'perms_needed': sorted(force_str(p) for p in perms_needed),
            'protected': [_text(p) for p in protected][:50],
        })


class AdminActionView(APIView):
    """Exécute une action groupée de l'admin Django (dont la suppression groupée)."""
    permission_classes = [IsDjangoStaff]

    def post(self, request, app_label, model_name):
        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        action_name = request.data.get('action')
        ids = request.data.get('ids') or []
        actions = model_admin.get_actions(http)
        if action_name not in actions:
            return Response({'detail': 'Action inconnue ou non autorisée.'}, status=status.HTTP_400_BAD_REQUEST)
        if not ids:
            return Response({'detail': 'Sélectionnez au moins un élément.'}, status=status.HTTP_400_BAD_REQUEST)

        queryset = model_admin.get_queryset(http).filter(pk__in=ids)
        count = queryset.count()
        if action_name == 'delete_selected':
            if not model_admin.has_delete_permission(http):
                raise PermissionDenied
            objs = list(queryset)
            _deleted, _mc, perms_needed, protected = get_deleted_objects(objs, http, model_admin.admin_site)
            if perms_needed or protected:
                return Response({
                    'detail': 'Suppression impossible : objets liés protégés ou permissions manquantes.',
                    'protected': [_text(p) for p in protected][:50],
                }, status=status.HTTP_409_CONFLICT)
            with transaction.atomic():
                for o in objs:
                    model_admin.log_deletion(http, o, force_str(o))
                model_admin.delete_queryset(http, queryset)
            return Response({'detail': f'{count} élément(s) supprimé(s).', 'messages': []})

        func = actions[action_name][0]
        with transaction.atomic():
            result = func(model_admin, http, queryset)
        msgs = _messages_of(http)
        detail = msgs[0]['text'] if msgs else f'Action appliquée à {count} élément(s).'
        if isinstance(result, HttpResponseBase) and not msgs:
            detail = "Action exécutée (cette action produit une page dédiée dans l'admin Django)."
        return Response({'detail': detail, 'messages': msgs})


class AdminPasswordView(APIView):
    """Changement de mot de passe d'un utilisateur (équivalent de la page dédiée de UserAdmin)."""
    permission_classes = [IsDjangoStaff]

    def post(self, request, app_label, model_name, pk):
        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        form_class = getattr(model_admin, 'change_password_form', None)
        if form_class is None:
            raise Http404
        obj = model_admin.get_object(http, pk)
        if obj is None:
            raise Http404
        if not model_admin.has_change_permission(http, obj):
            raise PermissionDenied
        form = form_class(obj, data={
            'password1': request.data.get('password1', ''),
            'password2': request.data.get('password2', ''),
        })
        if not form.is_valid():
            return Response({'errors': form.errors.get_json_data()}, status=status.HTTP_400_BAD_REQUEST)
        form.save()
        model_admin.log_change(http, obj, model_admin.construct_change_message(http, form, None))
        return Response({'detail': 'Mot de passe modifié.'})


class AdminLookupView(APIView):
    """Recherche pour les champs relationnels (clé étrangère, many-to-many)."""
    permission_classes = [IsDjangoStaff]

    def get(self, request, app_label, model_name):
        http = _http_request(request)
        target = None
        target_admin = None
        for model, model_admin in admin.site._registry.items():
            if model._meta.app_label == app_label and model._meta.model_name == model_name:
                target, target_admin = model, model_admin
                break
        if target is None:
            from django.apps import apps
            try:
                target = apps.get_model(app_label, model_name)
            except LookupError:
                raise Http404
        q = (request.query_params.get('q') or '').strip()
        if target_admin is not None:
            qs = target_admin.get_queryset(http)
            if q and target_admin.get_search_fields(http):
                qs, _dup = target_admin.get_search_results(http, qs, q)
        else:
            qs = target._default_manager.all()
        ids = request.query_params.getlist('ids')
        if ids:
            qs = qs.filter(pk__in=ids)
        elif q and target_admin is None:
            text_fields = [f.name for f in target._meta.fields if isinstance(f, (models.CharField, models.EmailField))][:4]
            from django.db.models import Q
            cond = Q()
            for name in text_fields:
                cond |= Q(**{f'{name}__icontains': q})
            if text_fields:
                qs = qs.filter(cond)
        return Response([
            {'value': _json_value(o.pk), 'label': force_str(o)} for o in qs.distinct()[:25]
        ])


class AdminHistoryView(APIView):
    """Historique des modifications (LogEntry) d'un objet."""
    permission_classes = [IsDjangoStaff]

    def get(self, request, app_label, model_name, pk):
        from django.contrib.admin.models import LogEntry
        from django.contrib.contenttypes.models import ContentType

        model, model_admin = _get_model_admin(app_label, model_name)
        http = _http_request(request)
        obj = model_admin.get_object(http, pk)
        if obj is None:
            raise Http404
        if not model_admin.has_view_or_change_permission(http, obj):
            raise PermissionDenied
        entries = LogEntry.objects.filter(
            object_id=str(obj.pk), content_type=ContentType.objects.get_for_model(model),
        ).select_related('user').order_by('-action_time')[:100]
        return Response([
            {
                'time': e.action_time.isoformat(),
                'user': force_str(e.user),
                'action': {1: 'Ajout', 2: 'Modification', 3: 'Suppression'}.get(e.action_flag, ''),
                'message': e.get_change_message(),
            } for e in entries
        ])
