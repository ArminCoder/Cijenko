from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

urlpatterns = [
    path("auth/email/start", views.email_start, name="auth-email-start"),
    path("auth/email/verify", views.email_verify, name="auth-email-verify"),
    path("auth/google", views.google, name="auth-google"),
    path("auth/refresh", TokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout", views.logout, name="auth-logout"),
    path("me", views.me, name="me"),
    path("me/favourites", views.favourites, name="me-favourites"),
    path("me/devices", views.devices, name="me-devices"),
]
