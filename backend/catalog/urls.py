from django.urls import path

from . import views

urlpatterns = [
    path("config", views.config, name="config"),
    path("<str:country>/meta", views.meta, name="meta"),
    path("<str:country>/search", views.SearchView.as_view(), name="search"),
    path("<str:country>/products/<str:barcode>", views.product, name="product"),
    path("<str:country>/deals", views.deals, name="deals"),
    path("<str:country>/sitemap", views.sitemap, name="sitemap"),
    path("<str:country>/basket/plan", views.basket_plan, name="basket-plan"),
]
