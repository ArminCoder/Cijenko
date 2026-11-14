"""Basket planner. Same rules as planBasket in packages/core/src/basket.ts."""

from __future__ import annotations

from decimal import Decimal


def plan_basket(items: list[dict]) -> dict:
    """items: [{"barcode", "qty", "prices": {chain_slug: effective_price}}]"""
    chains = sorted({c for it in items for c in it["prices"]})
    per_chain = []
    for chain in chains:
        total = Decimal(0)
        missing = []
        for it in items:
            p = it["prices"].get(chain)
            if p is None:
                missing.append(it["barcode"])
            else:
                total += p * it["qty"]
        per_chain.append({"chain": chain, "total": total.quantize(Decimal("0.01")), "missing": missing})
    per_chain.sort(key=lambda c: (len(c["missing"]), c["total"]))
    best = next((c for c in per_chain if not c["missing"]), None)

    stops: dict[str, list[dict]] = {}
    for it in items:
        if not it["prices"]:
            continue
        chain, price = min(it["prices"].items(), key=lambda kv: (kv[1], kv[0]))
        stops.setdefault(chain, []).append({"barcode": it["barcode"], "price": price, "qty": it["qty"]})
    split = [
        {"chain": c, "items": lst, "total": sum((x["price"] * x["qty"] for x in lst), Decimal(0)).quantize(Decimal("0.01"))}
        for c, lst in stops.items()
    ]
    split.sort(key=lambda s: -s["total"])
    return {
        "per_chain": per_chain,
        "best_single": best,
        "split": {"total": sum((s["total"] for s in split), Decimal(0)).quantize(Decimal("0.01")), "stops": split},
    }
