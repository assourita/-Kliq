"""
Permissions collaborateurs entreprise — BlockTask 2.0.

Rôles cahier des charges :
  owner, admin, operations, commercial, technician, agent (intervenant)
+ rôles legacy conservés : manager, accountant, hr
"""

from __future__ import annotations

# Capacités métier
MANAGE_EMPLOYEES = 'manage_employees'
MANAGE_TEAMS = 'manage_teams'
MANAGE_CATALOG = 'manage_catalog'
ASSIGN_MISSIONS = 'assign_missions'
MANAGE_OFFERS = 'manage_offers'
VIEW_FINANCES = 'view_finances'
VIEW_REPORTS = 'view_reports'
EXECUTE_MISSIONS = 'execute_missions'
SUBMIT_PROOFS = 'submit_proofs'
MANAGE_SETTINGS = 'manage_settings'

ROLE_PERMISSIONS: dict[str, set[str]] = {
    'owner': {
        MANAGE_EMPLOYEES, MANAGE_TEAMS, MANAGE_CATALOG, ASSIGN_MISSIONS,
        MANAGE_OFFERS, VIEW_FINANCES, VIEW_REPORTS, EXECUTE_MISSIONS,
        SUBMIT_PROOFS, MANAGE_SETTINGS,
    },
    'admin': {
        MANAGE_EMPLOYEES, MANAGE_TEAMS, MANAGE_CATALOG, ASSIGN_MISSIONS,
        MANAGE_OFFERS, VIEW_FINANCES, VIEW_REPORTS, MANAGE_SETTINGS,
    },
    'operations': {
        MANAGE_TEAMS, ASSIGN_MISSIONS, VIEW_REPORTS, EXECUTE_MISSIONS, SUBMIT_PROOFS,
    },
    'manager': {  # legacy → proche operations
        MANAGE_TEAMS, ASSIGN_MISSIONS, VIEW_REPORTS, MANAGE_OFFERS,
        EXECUTE_MISSIONS, SUBMIT_PROOFS,
    },
    'commercial': {
        MANAGE_CATALOG, MANAGE_OFFERS, VIEW_REPORTS,
    },
    'technician': {
        EXECUTE_MISSIONS, SUBMIT_PROOFS, VIEW_REPORTS,
    },
    'agent': {
        EXECUTE_MISSIONS, SUBMIT_PROOFS,
    },
    'accountant': {
        VIEW_FINANCES, VIEW_REPORTS,
    },
    'hr': {
        MANAGE_EMPLOYEES, VIEW_REPORTS,
    },
}


def employee_has_permission(employee, capability: str) -> bool:
    if employee is None or not getattr(employee, 'is_active', False):
        return False
    role = getattr(employee, 'role', '') or 'agent'
    perms = ROLE_PERMISSIONS.get(role, ROLE_PERMISSIONS['agent'])
    return capability in perms


def user_is_enterprise_owner(user, enterprise) -> bool:
    if not user or not enterprise:
        return False
    return enterprise.user_id == user.id


def resolve_enterprise_actor(user, enterprise):
    """
    Retourne ('owner'|role, employee|None).
    Le compte entreprise propriétaire a tous les droits.
    """
    if user_is_enterprise_owner(user, enterprise):
        return 'owner', None
    from apps.users.models import Employee
    emp = Employee.objects.filter(
        enterprise=enterprise, user=user, is_active=True,
    ).first()
    if not emp:
        return None, None
    return emp.role, emp


def user_can(user, enterprise, capability: str) -> bool:
    role, emp = resolve_enterprise_actor(user, enterprise)
    if role is None:
        return False
    if role == 'owner':
        return True
    return employee_has_permission(emp, capability)


def role_catalog() -> list[dict]:
    """Liste des rôles exposables à l'UI."""
    labels = {
        'owner': 'Propriétaire',
        'admin': 'Administrateur',
        'operations': 'Responsable opérationnel',
        'manager': 'Manager',
        'commercial': 'Gestionnaire commercial',
        'technician': 'Technicien',
        'agent': 'Intervenant',
        'accountant': 'Comptable',
        'hr': 'Ressources humaines',
    }
    out = []
    for key, label in labels.items():
        if key == 'owner':
            continue  # non assignable via invite
        out.append({
            'value': key,
            'label': label,
            'permissions': sorted(ROLE_PERMISSIONS.get(key, set())),
        })
    return out
