//! The search endpoint's per client limit without a database: the limiter
//! answers before any search runs, so a router over a connection that was
//! never opened still counts requests (the searches it lets through fail, and
//! only whether they were limited matters here).

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap is the test failing"
)]

mod common;

use std::collections::BTreeMap;
use std::time::Duration;

use axum::http::StatusCode;
use common::{Client, per_minute_refill, test_config};
use lelastslice_server::auth::Auth;
use lelastslice_server::concepts::search::{SEARCH_BURST, SEARCH_PER_MINUTE, routes};
use sea_orm::DatabaseConnection;

fn client() -> Client {
    Client {
        router: routes(
            DatabaseConnection::default(),
            Auth::new(test_config(), None).unwrap(),
        ),
        cookies: BTreeMap::new(),
        ip: "198.51.100.7".parse().unwrap(),
    }
}

/// A burst that takes longer than the limiter's refill interval (one token a
/// second): on a slow machine twenty searches can take that long. The limit
/// then does not bite at the twenty first request, because a token came back.
#[tokio::test]
async fn a_slow_burst_is_still_limited_once_the_tokens_run_out() {
    let mut c = client();
    let (admitted, limited) = c
        .until_limited(
            "/api/concepts/search?q=zebra",
            SEARCH_BURST,
            per_minute_refill(SEARCH_PER_MINUTE),
            Duration::from_millis(150),
        )
        .await;
    assert!(admitted.len() >= SEARCH_BURST as usize);
    assert_eq!(limited.status, StatusCode::TOO_MANY_REQUESTS);
}

/// Controls for the helper itself: it must not wave through a limiter whose
/// burst is not the one claimed, in either direction.
#[tokio::test]
#[should_panic(expected = "admitted beyond")]
async fn the_helper_rejects_a_limiter_that_admits_more_than_the_burst_claimed() {
    let _ = client()
        .until_limited(
            "/api/concepts/search?q=zebra",
            SEARCH_BURST - 1,
            per_minute_refill(SEARCH_PER_MINUTE),
            Duration::ZERO,
        )
        .await;
}

#[tokio::test]
#[should_panic(expected = "limited after only")]
async fn the_helper_rejects_a_limiter_that_limits_before_the_burst_claimed() {
    let _ = client()
        .until_limited(
            "/api/concepts/search?q=zebra",
            SEARCH_BURST + 1,
            per_minute_refill(SEARCH_PER_MINUTE),
            Duration::ZERO,
        )
        .await;
}

/// The forced reproduction of LLS-19, kept as a passing test: the assertions
/// the endpoint tests used to make (the first twenty admitted, the twenty
/// first limited) on a burst that takes longer than one refill, which is what
/// a slow machine does to twenty real searches. They must fail, which is why
/// this test is `should_panic`; if it ever stops panicking, the limiter no
/// longer refills and the helper's allowance can be dropped.
#[tokio::test]
#[should_panic(expected = "of a slow burst was admitted")]
async fn the_old_assertions_fail_on_a_burst_slower_than_one_refill() {
    let mut c = client();
    for _ in 0..SEARCH_BURST {
        assert_ne!(
            c.get("/api/concepts/search?q=zebra").await.status,
            StatusCode::TOO_MANY_REQUESTS
        );
        tokio::time::sleep(Duration::from_millis(70)).await;
    }
    assert_eq!(
        c.get("/api/concepts/search?q=zebra").await.status,
        StatusCode::TOO_MANY_REQUESTS,
        "the twenty first request of a slow burst was admitted"
    );
}
