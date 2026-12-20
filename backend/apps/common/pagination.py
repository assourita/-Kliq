from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    """Pagination par défaut : 20 éléments, ajustable par ?page_size= jusqu'à 500.

    Sans ce paramètre, les écrans d'administration ne voyaient que les 20 premiers
    éléments (missions, litiges, transactions…).
    """

    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 500
