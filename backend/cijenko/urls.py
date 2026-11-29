from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Cijenko admin"
admin.site.site_title = "Cijenko"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("accounts.urls")),
    path("api/v1/", include("lists.urls")),
    path("api/v1/", include("alerts.urls")),
    path("api/v1/", include("listings.urls")),
    path("api/v1/", include("catalog.urls")),
]
