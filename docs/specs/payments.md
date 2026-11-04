# Payments and access

Status: draft for the founder, 2026-11-04. Built in the payments lane;
nothing here is merged yet.

This is the core that turns payment events into entitlements, and the one
check that reads them. It follows docs/erd.md, "Payments and access". It
picks no payment provider: the provider sits behind a port, a fake provider
drives the tests, and a real adapter slots in once the founder chooses one
(see "The founder's open decision" below).

## What is built

- Migration `m20261105_000006_payments`: `product`, `price`,
  `provider_customer`, `provider_event`, `purchase`, `purchase_item`,
  `subscription`, `payment`, `refund` and `entitlement`, as in the ERD.
- The port: `PaymentProvider` in `server/src/payments/provider.rs`. It
  verifies a webhook's signature over the raw body and turns the provider's
  event into one of five neutral changes. Nothing else in the server knows
  which provider sent it.
- A fake provider, `fake`, used by the tests. The real server enables it
  only when `PAYMENTS_FAKE_SECRET` is set and not blank, refuses to start
  if that secret
  is shorter than 32 bytes, and logs a warning when it is on.
- The entitlement service, the webhook endpoint, the admin endpoints, the
  "my entitlements" endpoint, and the access check.

Money is always an integer count of the currency's smallest unit
(`amount_minor`, `total_minor`, Postgres `bigint`), with an ISO 4217 code
in capitals. No float touches money anywhere.

## Tables, and where they differ from the ERD

The columns are the ERD's. Four additions, each needed by a rule below:

| Table | Addition | Why |
| --- | --- | --- |
| `subscription` | `state_at`, when the provider produced the state we hold | an older event never overwrites a newer state |
| `refund` | unique (`payment_id`, `provider_refund_id`) | the same refund is never recorded twice |
| `entitlement` | unique `subscription_id`; unique (`purchase_id`, `purchase_line`) | one entitlement per subscription and per item, as the ERD's one to one lines say |
| `purchase`, `subscription`, `payment` | `user_id` may be empty, set empty when the user row is erased | money records outlive an erased account, without the person |

`entitlement` and `provider_customer` rows go with the user when the user
row is erased. Nothing erases user rows yet; that job comes with account
deletion and must also scrub `provider_event.payload`, which holds what the
provider sent and can name the person. An admin who made grants cannot be
erased until that job decides what `granted_by` keeps, as with
`user_role.granted_by` today.

## Entitlement rules

Access is decided only by `entitlement`. Each row of the ERD's table, and
what the server does:

| Event | Entitlement change | Also recorded |
| --- | --- | --- |
| a course purchase is paid | one course entitlement per item, from now, with no end | `purchase` (paid), `purchase_item` per item, `payment` (succeeded) |
| a subscription starts or renews | its campus entitlement runs until the new `current_period_end`; created on the first paid period, which is an `active` state whose charge, if it carries one, succeeded | `subscription`, `payment` (succeeded) |
| a renewal payment fails | none; the subscription turns `past_due`, and the entitlement lapses at its `valid_until` unless a retry succeeds | `payment` (failed, with the reason) |
| a subscription is set to cancel at period end | none; it lapses at `valid_until` | `subscription.cancel_at_period_end` |
| a subscription is canceled at once | revoked now, reason `admin`, `refund` or `failed_renewal`, as the event says | `subscription` (canceled, `canceled_at`) |
| an item or a whole purchase is refunded | a refund naming an item revokes that item's entitlement; once the refunds add up to the whole charge, every item's is revoked, and a refund naming no item revokes nothing before that; reason `refund`, or `dispute` when the refund was made for one | `refund`; purchase and payment `refunded` once the refunds add up to the charge or every item has its own refund, `part_refunded` before; a refund of a failed charge is refused |
| a dispute is opened against a payment | the entitlements that payment bought revoked, reason `dispute` | the event in `provider_event` |
| an admin grants access | a `grant` entitlement with `granted_by` set, campus or one course, optionally ending | none |

Three rules make the order of events not matter:

1. A subscription event carries the provider's whole state of the
   subscription. The stored state is replaced only by a newer one
   (`state_at`); of two states with the same time, the first to arrive
   stays.
2. A campus entitlement only ever grows: a paid `active` state (one whose
   charge, if it carries one, succeeded) sets `valid_until` to the later
   of its own and the state's period end, so a
   late, older renewal cannot shorten it. `past_due` and `ended` change
   nothing.
3. A revocation is final. A late renewal never revives a canceled or
   disputed subscription's entitlement; if a cancellation arrives before
   the subscription was ever seen, its entitlement is written already
   revoked. A cancellation older than the state already held still
   revokes, while the stored status keeps the newer state. Access after a
   won dispute is restored by an admin grant.

The ERD gives the reason for a cancellation at once as `admin` or
`refund`; this adds `failed_renewal`, from the ERD's own list of revoke
reasons, for a provider that cancels after its retries fail.

For a deleted account, purchases, subscription states and charges are
still recorded, so they can be refunded or disputed later, but nothing
grants it access; a cancellation, refund or dispute still takes access
away.

A refund on a subscription payment is recorded and changes no entitlement;
if the provider also cancels the subscription, that event revokes it. A
dispute on a subscription payment revokes its campus entitlement.

## The access check

`payments::access::may_open(db, user_id, course_slug, now)` answers "may
this user open course X now": true when the user holds an entitlement that
is not revoked, whose `valid_from` is at or before `now`, whose
`valid_until` is empty or after `now`, and whose scope is the campus or
that course. Nothing else is read.

It is built and tested but not wired in. No course page, episode or API
response checks it today, so nothing that is open now becomes paid. Which
courses are paid (the ERD's proposal: a course with an active course
product) and where the check runs are later founder decisions.

## Webhooks

`POST /api/payments/webhook/{provider}`, one path per provider.

1. Unknown provider: 404. The CSRF and Origin guard does not apply to this
   path, because a provider's server sends neither; the signature does
   that job instead.
2. The port verifies the signature over the raw body. A bad, missing or
   stale signature, or a body it cannot read: 400, and nothing is stored.
3. In one transaction: insert into `provider_event`, keyed by
   (`provider`, `event_id`), and lock the row. If it is already processed,
   answer 200 `duplicate` and change nothing: this is how a replay is
   absorbed.
4. Apply the change inside a savepoint, then set `processed_at`. Answer 200
   `applied` (or `ignored` for an event type the core does not act on).
5. If the change cannot be applied yet, such as a refund for a payment not
   yet seen, roll back the savepoint, keep the event with its `error` and
   no `processed_at`, and answer 409. A redelivery of the same event
   applies it once what it needs has arrived. Whether, and for how long,
   the chosen provider redelivers a refused webhook is to be checked when
   it is chosen; events left unapplied stay visible in `provider_event`.
   This is the one place the ERD's wording ("does nothing if (`provider`,
   `event_id`) is already there") is narrowed: an event already there but
   never applied is tried again. An event that can never apply, such as a
   plan price bought as a course, gets the same 409 on every redelivery,
   with its `error` saying why.
6. A database failure answers 500 and keeps nothing, so a redelivery
   starts afresh. Postgres text cannot hold a NUL character, so NULs in
   the logged payload, the event type and a failure reason are replaced
   rather than failing the event; a NUL in a provider id still fails it.

Two events for the same payment under different event ids are applied one
after the other, under a lock on the payment's name, so the payment is
recorded once.

The fake provider signs with a shared secret: header
`Fake-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">`,
with a five minute tolerance, so a captured request is useless after that,
even if its event never reached us or its log row is gone. The body is
JSON:
`{"id", "type", "occurredAt", "data"}`, with types `purchase.paid`,
`subscription.updated`, `refund.created` and `dispute.opened`; any other
type is stored and ignored.

What a real adapter must guarantee, because the core relies on it:

1. It gives the core our own `user_id` and `price_id`. With a hosted
   checkout that means our checkout passes them to the provider as
   metadata and the adapter reads them back.
2. A `provider_payment_id` names one charge, for one purchase or one
   subscription; an id already used by another is refused. If one id is
   reported failed and also succeeded, success wins in either order.
3. The amounts it reports are what was charged. The core records them and
   does not compare them with `price.amount_minor`, since discounts and
   tax will make them differ; the checkout, when built, must create the
   provider's session from our own prices on the server.
4. An `active` subscription state means the current period is paid,
   unless the charge it carries failed, which the core treats as unpaid.
5. `ended` is reported only at or after the period end; a subscription
   stopped earlier is `canceled`, with its reason.

The core itself checks that a course purchase names one time course
prices and a plan names a plan price, in the charge's currency. It does
not check that the price is still active: a checkout begun before an admin
deactivated a price still completes.

## Endpoints

All take and return JSON. Mutations pass the CSRF and Origin guard like
every other POST and PATCH.

| Route | Who | Does |
| --- | --- | --- |
| `GET /api/me/entitlements` | signed in | the user's entitlements that are not revoked and not yet ended, for the device's read only copy |
| `GET /api/admin/products` | admin | every product with its prices |
| `POST /api/admin/products` | admin | create a course or subscription product; a course product must name a course that exists |
| `PATCH /api/admin/products/{id}` | admin | rename, activate or deactivate |
| `POST /api/admin/products/{id}/prices` | admin | add a price: currency, `amountMinor`, interval (none for a course, `month` or `year` for a subscription) |
| `PATCH /api/admin/prices/{id}` | admin | activate or deactivate; a price's amount never changes once made |
| `POST /api/admin/grants` | admin | grant a user the campus or one course, optionally until a time |

Signed out: 401. Signed in without a campus wide admin role that holds:
403.

## Out of scope

- A real provider, its SDK, and mirroring products and prices to it.
- Checkout: no checkout endpoint and no checkout page. The first real
  adapter brings the checkout call and a minimal page. Until then a
  purchase is recorded only once paid, so the statuses `pending` and
  `failed` are never written, and a failed one time charge is not
  recorded.
- An alert on events left unapplied in `provider_event`.
- Tax: calculation, collection and invoices.
- Gating course content behind the access check (see above).
- Revoking a grant, restoring access after a won dispute other than by a
  new grant, coupons, trials, plan changes between prices, and the
  erasure job.

## The founder's open decision: the payment provider

The ERD leaves it open until this slice. The core does not depend on the
answer. Facts checked on 2026-11-04; "verified" means read on the page
named, "inference" means reasoned, not read.

| Fact | Status | Source |
| --- | --- | --- |
| Paddle sells as merchant of record, at 5% plus 50 cents per checkout transaction | verified | <https://www.paddle.com/pricing> |
| A merchant of record is the legal seller, so it, not we, collects and remits sales tax and VAT | inference | from the role; Lemon Squeezy's page says as much for itself |
| Lemon Squeezy is a merchant of record at 5% plus 50 cents per transaction, and says some payments may carry more fees | verified | <https://www.lemonsqueezy.com/pricing> |
| With Stripe and standard Stripe Tax we stay the merchant of record: Stripe calculates and collects tax, we register and file | verified | <https://stripe.com/tax> |
| Stripe Tax costs 0.5% per transaction (no code setup) or 0.50 US dollars per transaction (API), where we are registered | verified | <https://stripe.com/tax> |
| Stripe Managed Payments makes Stripe the merchant of record, handling tax collection and remittance, for 3.5% per successful transaction on top of Stripe's processing fees; it is for digital products and software subscriptions, and courses are not named | verified; whether courses qualify is not | <https://stripe.com/managed-payments> |
| Stripe's US card fee | not verified: the pricing page served India's prices (2% domestic) from this network | <https://stripe.com/pricing> |
| Stripe Billing, for subscriptions, costs 0.7% of billing volume | verified on the India page only | <https://stripe.com/pricing> |
| Apple 3.1.1: unlocking features or premium content in an iOS app, subscriptions included, must use in app purchase | verified | <https://developer.apple.com/app-store/review/guidelines/> |
| Apple 3.1.3(b): an app may let users open content bought on our web site only if those items are also sold as in app purchases in the app | verified | <https://developer.apple.com/app-store/review/guidelines/> |
| Apple 3.1.3(a), reader apps, covers only magazines, newspapers, books, audio, music and video | verified | <https://developer.apple.com/app-store/review/guidelines/> |
| So courses do not qualify as a reader app | inference | from the list above |
| Apple 3.1.1(a): in the United States storefront an app may carry buttons and links to other ways to buy; in every other storefront it may not, outside Apple's link entitlements | verified | <https://developer.apple.com/app-store/review/guidelines/> |
| Apple takes 15% under the Small Business Program; subscriptions earn us 70% in the first year and 85% after | verified | <https://developer.apple.com/app-store/small-business-program/>, <https://developer.apple.com/app-store/subscriptions/> |
| Google Play: an app taking payment for digital content must use Google Play's billing unless its policy sections 3, 8 or 9 apply (alternative billing and leading users out, in eligible countries, by enrolment) | verified | <https://support.google.com/googleplay/android-developer/answer/9858738> |
| Google's service fee: 15% on the first 1 million US dollars a year, 30% above, 15% on auto renewing subscriptions; lower rates are listed for some countries, the US among them | verified; the country rates come from a table the fetch read poorly | <https://support.google.com/googleplay/android-developer/answer/112622> |
| The US programs for alternative billing and external links, and their fees | not verified: seen only in search results | <https://support.google.com/googleplay/android-developer/answer/16497028> |

What it means for the build, as inference: the web can use any of these
providers; the iPhone app cannot sell a course with a web provider except
by linking out in the US storefront, the Android app only through Google's
enrolment programs where they apply, and, under 3.1.3(b), the iPhone app
can open web
bought courses only if the same courses are also sold through Apple's in
app purchase. Selling inside the phone apps therefore means a second
adapter per store (Apple and Google), which is why the webhook path names
its provider and `provider_event` keys on (`provider`, `event_id`).
