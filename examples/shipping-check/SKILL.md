---
name: shipping-check
description: Check a store's free shipping offer against the standard shipping fee in a test cart before publishing.
---

# Shipping check

Use only an approved test store and a test address. Never submit payment, place orders or change production. If you cannot see the rate, report the block and stop.

## Example US standard rate

Shipping costs $8 below $50 and is free at $50 or more. Use the merchandise subtotal after discounts, before tax. Confirm the actual client brief and replace these sample values before using this on another store.

## Check

1. Read the offer on the storefront. Record the threshold, market, currency and exclusions. Flag a mismatch with the brief.
2. Open separate test carts at $49.99, $50.00 and $62.00. Use the same eligible product type and US test destination. Select standard delivery. Stop before payment. Never silently substitute another amount.
3. Compare the fees shown with $8, $0 and $0. Record subtotal, expected fee, observed fee and pass, fail or blocked for each cart. Include the store build and time. Never include personal details.
4. Report any difference with steps to reproduce. After an authorized fix, rerun all three cases. A blocked case cannot pass. A human decides whether to publish.
