from django.db import models


class Country(models.Model):
    code = models.CharField(max_length=2, primary_key=True)  # "rs", later "ba"
    name = models.CharField(max_length=60)
    currency = models.CharField(max_length=3)  # RSD, BAM
    locale = models.CharField(max_length=20)  # sr-Latn-RS, bs-BA
    source_name = models.CharField(max_length=200, blank=True)
    source_url = models.URLField(blank=True)
    licence = models.CharField(max_length=200, blank=True)

    class Meta:
        verbose_name_plural = "countries"

    def __str__(self) -> str:
        return self.name


class Chain(models.Model):
    country = models.ForeignKey(Country, on_delete=models.PROTECT, related_name="chains")
    slug = models.SlugField(max_length=40)
    name = models.CharField(max_length=80)
    # id of the chain's price list at the source (dataset id on data.gov.rs)
    source_ref = models.CharField(max_length=80, blank=True)
    active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["country", "slug"], name="uniq_chain_slug")]
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Category(models.Model):
    country = models.ForeignKey(Country, on_delete=models.PROTECT, related_name="categories")
    code = models.CharField(max_length=10)  # national category code from the price rulebook
    name = models.CharField(max_length=120)

    class Meta:
        verbose_name_plural = "categories"
        constraints = [models.UniqueConstraint(fields=["country", "code"], name="uniq_category_code")]

    def __str__(self) -> str:
        return self.name


class Product(models.Model):
    """One product per barcode and country. Summary columns are refreshed by each import, for fast search."""

    country = models.ForeignKey(Country, on_delete=models.PROTECT, related_name="products")
    barcode = models.CharField(max_length=14)
    name = models.CharField(max_length=200)
    brand = models.CharField(max_length=100, blank=True)
    unit = models.CharField(max_length=20, blank=True)
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="products")
    # lower case, no diacritics: name + brand + barcode
    search_text = models.TextField(blank=True)
    chain_count = models.PositiveSmallIntegerField(default=0)
    min_price = models.DecimalField(max_digits=10, decimal_places=2, null=True)
    max_price = models.DecimalField(max_digits=10, decimal_places=2, null=True)
    on_sale = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["country", "barcode"], name="uniq_product_barcode")]
        indexes = [models.Index(fields=["country", "-chain_count"]), models.Index(fields=["country", "category"])]

    def __str__(self) -> str:
        return f"{self.name} ({self.barcode})"


class CurrentPrice(models.Model):
    """Today's price of a product in a chain. Rebuilt by every import."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="current_prices")
    chain = models.ForeignKey(Chain, on_delete=models.CASCADE, related_name="current_prices")
    price_date = models.DateField()
    # lowest regular price across the chain's store formats, and the highest when they differ
    regular = models.DecimalField(max_digits=10, decimal_places=2)
    regular_max = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    sale = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    sale_until = models.DateField(null=True, blank=True)
    # sale if one is running on import day, else regular
    effective = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["product", "chain"], name="uniq_current_price")]

    def __str__(self) -> str:
        return f"{self.product_id} @ {self.chain_id}: {self.effective}"


class PriceSnapshot(models.Model):
    """Price history. A row is stored only when the price changed, plus the chains' own monthly snapshots."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="snapshots")
    chain = models.ForeignKey(Chain, on_delete=models.CASCADE, related_name="snapshots")
    date = models.DateField()
    regular = models.DecimalField(max_digits=10, decimal_places=2)
    sale = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    sale_until = models.DateField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["product", "chain", "date"], name="uniq_snapshot")]
        indexes = [models.Index(fields=["product", "date"])]

    def __str__(self) -> str:
        return f"{self.product_id} @ {self.chain_id} {self.date}: {self.regular}"


class ImportRun(models.Model):
    class Status(models.TextChoices):
        RUNNING = "running"
        OK = "ok"
        PARTIAL = "partial"  # some chains failed, data updated
        FAILED = "failed"  # most chains failed, yesterday's prices kept

    country = models.ForeignKey(Country, on_delete=models.PROTECT, related_name="import_runs")
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RUNNING)
    rows = models.PositiveIntegerField(default=0)
    products = models.PositiveIntegerField(default=0)
    snapshots_added = models.PositiveIntegerField(default=0)
    failed_chains = models.JSONField(default=list, blank=True)
    log = models.TextField(blank=True)
    # biggest gaps between chains and biggest sales, computed once per import
    deals = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-started_at"]

    def __str__(self) -> str:
        return f"{self.country_id} {self.started_at:%Y-%m-%d %H:%M} {self.status}"
