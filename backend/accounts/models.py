from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone

from catalog.models import Chain


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError("email is required")
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()  # shoppers sign in with an email code or Google
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True)
        return self.create_user(email, password, **extra)


class User(AbstractUser):
    """A Cijenko account. Email is the login; no username."""

    username = None
    email = models.EmailField(unique=True)
    # set by app store purchases in milestone 6; admin can set it by hand meanwhile
    premium_until = models.DateTimeField(null=True, blank=True)
    favourite_chains = models.ManyToManyField(Chain, blank=True, related_name="fans")
    google_sub = models.CharField(max_length=64, blank=True, db_index=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS: list[str] = []
    objects = UserManager()

    @property
    def plan(self) -> str:
        return "premium" if self.premium_until and self.premium_until > timezone.now() else "free"

    def __str__(self) -> str:
        return self.email


class PushDevice(models.Model):
    """An Expo push token for one phone. The app registers it after sign-in so price
    alerts can also arrive as a push, not only by email."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="devices")
    token = models.CharField(max_length=256, unique=True)
    platform = models.CharField(max_length=16, blank=True)  # "ios" or "android"
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.user_id} {self.platform} {self.token[:16]}"


class LoginCode(models.Model):
    """A 6-digit code emailed for sign-in. Only a hash is stored."""

    email = models.EmailField(db_index=True)
    code_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.email} {self.created_at:%Y-%m-%d %H:%M}"
