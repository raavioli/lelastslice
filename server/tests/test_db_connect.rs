//! LLS-89: under overload, the port forward from the Mac into the Colima VM
//! closes a connection to the shared test database before Postgres answers.
//! sqlx 0.9 reads the reply into a zeroed one byte buffer and ignores a zero
//! length read, so a close with no reply shows as `unexpected response from
//! SSLRequest: 0x00` (a listener that accepts, reads the 8 byte request and
//! closes gives exactly that; closing with the request unread sends a reset,
//! an `Io` error instead).
//! Measured 2026-12-10 with 29 test binaries at once: SSH forwarder 3 of 10
//! rounds, Lima's gRPC forwarder 4 of 10, and straight to Postgres inside the
//! VM 0 of 10 under heavier overload; at 6 binaries the forward was clean in
//! 30 rounds. `TestDb` retries that one class of error, a bounded number of
//! times, and nothing else. These tests put a proxy in front of the real test
//! database that closes its first connections without a reply.

#![expect(
    clippy::unwrap_used,
    clippy::expect_used,
    reason = "test helpers: a failed unwrap is the test failing"
)]

mod common;

use std::io::Read as _;
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;
use std::time::{Duration, Instant};

use common::TestDb;
use sea_orm::{ConnectionTrait as _, DbErr};

/// Listen on a free local port; close the first `faults` connections without
/// a reply, as the SSH forwarder did, and pipe every later one to `target`.
/// Returns the proxy address and the count of connections seen.
fn flaky_proxy(target: String, faults: usize) -> (SocketAddr, Arc<AtomicUsize>) {
    let (addr, seen, _) = armable_proxy(target, faults);
    (addr, seen)
}

/// Like [`flaky_proxy`], and also hands back the fault limit: a connection is
/// closed without a reply while the count of connections seen before it is
/// below the limit, so a test can arm new faults later by raising it.
fn armable_proxy(
    target: String,
    faults: usize,
) -> (SocketAddr, Arc<AtomicUsize>, Arc<AtomicUsize>) {
    let limit = Arc::new(AtomicUsize::new(faults));
    let limit_seen = Arc::clone(&limit);
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let addr = listener.local_addr().unwrap();
    let seen = Arc::new(AtomicUsize::new(0));
    let counter = Arc::clone(&seen);
    thread::spawn(move || {
        for client in listener.incoming() {
            let Ok(mut client) = client else { continue };
            if counter.fetch_add(1, Ordering::SeqCst) < limit_seen.load(Ordering::SeqCst) {
                // Read the 8 byte SSLRequest first: closing with it unread
                // sends a reset, which sqlx reports as an Io error instead.
                let _ = client.read_exact(&mut [0u8; 8]);
                drop(client);
                continue;
            }
            let Ok(server) = TcpStream::connect(&target) else {
                continue;
            };
            let (mut c_read, mut s_write) =
                (client.try_clone().unwrap(), server.try_clone().unwrap());
            thread::spawn(move || {
                let _ = std::io::copy(&mut c_read, &mut s_write);
                let _ = s_write.shutdown(std::net::Shutdown::Write);
            });
            let (mut s_read, mut c_write) = (server, client);
            thread::spawn(move || {
                let _ = std::io::copy(&mut s_read, &mut c_write);
                let _ = c_write.shutdown(std::net::Shutdown::Write);
            });
        }
    });
    (addr, seen, limit)
}

/// `DATABASE_URL` with its host and port replaced by `addr`, and the real
/// `host:port` it named.
fn through(addr: SocketAddr) -> (String, String) {
    let url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run tests");
    let (scheme, rest) = url.split_once("://").unwrap();
    let (creds, tail) = rest.rsplit_once('@').unwrap();
    let (real, path) = tail.split_once('/').unwrap();
    (format!("{scheme}://{creds}@{addr}/{path}"), real.to_owned())
}

#[tokio::test]
async fn a_connection_closed_before_postgres_answers_is_retried() {
    let (_, real) = through("127.0.0.1:1".parse().unwrap());
    let (addr, seen) = flaky_proxy(real, 2);
    let (url, _) = through(addr);

    let db = TestDb::empty_at(&url).await;
    db.conn.execute_unprepared("SELECT 1").await.unwrap();

    assert!(
        seen.load(Ordering::SeqCst) > 2,
        "the proxy must have closed its first two connections without a reply"
    );
}

/// The fake must give exactly the failure measured through the port forward:
/// a close before any reply, which sqlx 0.9 reports as `unexpected response
/// from SSLRequest: 0x00`, on every connection. Ten calls of five tries each
/// sample fifty closes; one reset among them fails the test.
#[tokio::test]
async fn the_fake_close_is_the_measured_error_every_time() {
    let (_, real) = through("127.0.0.1:1".parse().unwrap());
    let (addr, seen) = flaky_proxy(real, usize::MAX);
    let (url, _) = through(addr);

    for call in 0..10 {
        let err = tokio::time::timeout(Duration::from_secs(30), TestDb::try_empty_at(&url))
            .await
            .expect("the retry never gave up")
            .err()
            .expect("every connection is faulty");
        assert!(
            err.to_string()
                .contains("unexpected response from SSLRequest: 0x00"),
            "call {call}: the fake gave {err}, not the measured close"
        );
    }
    assert_eq!(
        seen.load(Ordering::SeqCst),
        50,
        "ten calls of five tries each must sample fifty closes"
    );
}

#[tokio::test]
async fn the_retry_is_bounded() {
    let (_, real) = through("127.0.0.1:1".parse().unwrap());
    let (addr, seen) = flaky_proxy(real, usize::MAX);
    let (url, _) = through(addr);

    let err = tokio::time::timeout(Duration::from_secs(30), TestDb::try_empty_at(&url))
        .await
        .expect("the retry never gave up")
        .err()
        .expect("every connection is faulty");

    assert!(matches!(err, DbErr::Conn(_)), "{err:?}");
    let tries = seen.load(Ordering::SeqCst);
    assert!((2..=20).contains(&tries), "retried {tries} times");
}

#[tokio::test]
async fn a_dead_port_fails_fast_and_is_not_retried() {
    let dead = TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap();
    let (url, _) = through(dead);

    let started = Instant::now();
    let result = tokio::time::timeout(Duration::from_secs(60), TestDb::try_empty_at(&url))
        .await
        .expect("a dead port must not hang");
    let took = started.elapsed();

    assert!(result.is_err(), "nothing listens on {dead}");
    assert!(
        took < Duration::from_secs(20),
        "a refused connection took {took:?}; it must fail in seconds, not be retried"
    );
}

#[tokio::test]
async fn an_error_that_is_not_a_closed_connection_is_not_retried() {
    let (_, real) = through("127.0.0.1:1".parse().unwrap());
    let (addr, seen) = flaky_proxy(real, 0);
    let (url, _) = through(addr);
    let wrong_password = url.replacen("://lelastslice:lelastslice@", "://lelastslice:wrong@", 1);
    assert_ne!(
        wrong_password, url,
        "the test URL must carry the ci-local credentials"
    );

    let result = TestDb::try_empty_at(&wrong_password).await;

    assert!(result.is_err(), "a wrong password must be refused");
    assert_eq!(
        seen.load(Ordering::SeqCst),
        1,
        "a refused password is not a closed connection: one connection, no retry"
    );
}

/// Whether the real server (not the proxy) still holds a database called `name`.
async fn database_exists(name: &str) -> bool {
    let url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run tests");
    let admin = common::retrying(|| sea_orm::Database::connect(url.clone()))
        .await
        .unwrap();
    let rows = admin
        .query_all_raw(sea_orm::Statement::from_string(
            sea_orm::DbBackend::Postgres,
            format!("SELECT 1 FROM pg_database WHERE datname = '{name}'"),
        ))
        .await
        .unwrap();
    if !rows.is_empty() {
        // Whatever the verdict, never leave the database behind.
        admin
            .execute_unprepared(&format!("DROP DATABASE IF EXISTS {name} WITH (FORCE)"))
            .await
            .unwrap();
    }
    let _ = admin.close().await;
    !rows.is_empty()
}

/// LLS-108: the drop path meets the same closed connections as the connect
/// path, and gave up on the first, leaking the database.
#[tokio::test]
async fn a_drop_whose_connection_is_closed_before_a_reply_is_retried() {
    let (_, real) = through("127.0.0.1:1".parse().unwrap());
    let (addr, seen, limit) = armable_proxy(real, 0);
    let (url, _) = through(addr);

    let db = TestDb::empty_at(&url).await;
    let name = db.url().rsplit_once('/').unwrap().1.to_owned();
    let name = name.split('?').next().unwrap().to_owned();
    // The next two connections, the drop's first tries, close without a reply.
    let before = seen.load(Ordering::SeqCst);
    limit.store(before + 2, Ordering::SeqCst);

    drop(db);

    assert!(
        !database_exists(&name).await,
        "the drop gave up on a closed connection and leaked {name}"
    );
    assert!(
        seen.load(Ordering::SeqCst) > before + 2,
        "the proxy must have closed the drop's first two connections"
    );
}
