from django.urls import path

from . import views

urlpatterns = [
    path("me/price-reports", views.report, name="listing-report"),
    path("<str:country>/akcije", views.akcije, name="listing-akcije"),
    path("<str:country>/<str:kind>/catalog", views.catalog, name="listing-catalog"),
    path("<str:country>/<str:kind>/providers", views.providers, name="listing-providers"),
    path("<str:country>/<str:kind>/items/<str:code>", views.item, name="listing-item"),
]
