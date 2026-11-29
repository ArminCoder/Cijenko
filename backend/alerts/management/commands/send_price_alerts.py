"""Email users whose watched products got cheaper. Runs from cron right after the daily import."""

from collections import defaultdict

from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.push import send_expo_push
from alerts.models import PriceAlert
from catalog.models import CurrentPrice
from catalog.slugs import product_slug


def _money(v, currency: str) -> str:
    return f"{v:,.2f}".replace(",", " ").replace(".", ",").replace(" ", ".") + f" {currency}"


def _push_body(items, currency: str) -> str:
    p = items[0].product
    if len(items) == 1:
        return f"{p.name} sada {_money(p.min_price, currency)}"
    return f"{p.name} i još {len(items) - 1} proizvoda je pojeftinilo."


class Command(BaseCommand):
    help = "Send one email per user listing their watched products that got cheaper today."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="show who would get an email, send nothing")

    def handle(self, *args, dry_run=False, **opts):
        due = defaultdict(list)
        alerts = PriceAlert.objects.filter(active=True, user__is_active=True).select_related("user", "product__country")
        for a in alerts:
            if a.should_notify(a.product.min_price):
                due[a.user].append(a)

        sent = 0
        push_messages: list[dict] = []
        for user, items in due.items():
            lines = []
            for a in items:
                p = a.product
                cheapest = CurrentPrice.objects.filter(product=p, effective=p.min_price).select_related("chain").first()
                where = f" u {cheapest.chain.name}" if cheapest else ""
                lines.append(
                    f"- {p.name}: {_money(p.min_price, p.country.currency)}{where} (bilo {_money(a.last_notified_price or a.baseline_price, p.country.currency)})\n"
                    f"  {settings.CIJENKO_SITE_URL}/proizvod/{product_slug(p.barcode, p.name)}"
                )
            body = (
                "Proizvodi koje pratiš su pojeftinili:\n\n"
                + "\n".join(lines)
                + f"\n\nUpozorenja mijenjaš na {settings.CIJENKO_SITE_URL}/profil\n\nCijenko"
            )
            subject = f"Pojeftinilo: {items[0].product.name}" + (f" i još {len(items) - 1}" if len(items) > 1 else "")
            if dry_run:
                self.stdout.write(f"{user.email}: {subject}")
                continue
            send_mail(subject, body, None, [user.email])
            # Same news as a push to each of the user's phones, if any are registered.
            first = items[0].product
            data = {"url": f"/proizvod/{product_slug(first.barcode, first.name)}", "barcode": first.barcode}
            push_body = _push_body(items, first.country.currency)
            for token in user.devices.values_list("token", flat=True):
                push_messages.append({"to": token, "title": subject, "body": push_body, "sound": "default", "data": data})
            now = timezone.now()
            for a in items:
                a.last_notified_price = a.product.min_price
                a.last_notified_at = now
                a.save(update_fields=["last_notified_price", "last_notified_at"])
            sent += 1
        send_expo_push(push_messages)
        self.stdout.write(f"{sent} emails sent, {sum(len(v) for v in due.values())} price drops")
        self.stdout.write(f"{len(push_messages)} pushes sent")
