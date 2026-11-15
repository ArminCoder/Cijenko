from django.urls import path

from . import views

urlpatterns = [
    path("me/alerts", views.alerts, name="alerts"),
    path("me/alerts/<int:pk>", views.alert_detail, name="alert-detail"),
]
