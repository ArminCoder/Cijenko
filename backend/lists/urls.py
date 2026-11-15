from django.urls import path

from . import views

urlpatterns = [
    path("me/lists", views.lists, name="lists"),
    path("me/lists/<int:pk>", views.list_detail, name="list-detail"),
    path("me/lists/<int:pk>/items", views.list_add, name="list-add"),
    path("me/lists/<int:pk>/items/<str:barcode>", views.list_item, name="list-item"),
]
