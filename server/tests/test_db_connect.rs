//! LLS-89: now and then a connection to the shared test database gets a stray
//! `0x00` byte where Postgres should answer. Measured: `unexpected response
//! from SSLRequest: 0x00`, and with `sslmode=disable` `unknown message type:
//! '\0'`; Postgres's own log showed no protocol error. The ssh port forward in
//! front of the database is the likely source, but that is an inference: its
//! side was never captured. `TestDb` retries that one class of error, a
//! bounded number of times, and nothing else. These tests put a proxy in
//! front of the real test database that fakes the stray byte on its first
//! connections.

#![expect(
    clippy::unwrap_used,
    clippy::expect_used,
    reason = "test helpers: a failed unwrap is the test failing"
)]

mod common;

use std::io::Write as _;
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;
use std::time::{Duration, Instant};

use common::TestDb;
use sea_orm::{ConnectionTrait as _, DbErr};

/// Listen on a free local port; answer the first `faults` connections with a
/// single `0x00` byte and a close, pipe every later one to `target`. Returns
/// the proxy address and the count of connections seen.
fn flaky_proxy(target: String, faults: usize) -> (SocketAddr, Arc<AtomicUsize>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let addr = listener.local_addr().unwrap();
    let seen = Arc::new(AtomicUsize::new(0));
    let counter = Arc::clone(&seen);
    thread::spawn(move || {
        for client in listener.incoming() {
            let Ok(mut client) = client else { continue };
            if counter.fetch_add(1, Ordering::SeqCst) < faults {
                let _ = client.write_all(&[0u8]);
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
    (addr, seen)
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
async fn a_stray_byte_from_the_forward_is_retried() {
    let (_, real) = through("127.0.0.1:1".parse().unwrap());
    let (addr, seen) = flaky_proxy(real, 2);
    let (url, _) = through(addr);

    let db = TestDb::empty_at(&url).await;
    db.conn.execute_unprepared("SELECT 1").await.unwrap();

    assert!(
        seen.load(Ordering::SeqCst) > 2,
        "the proxy must have faked the stray byte on its first two connections"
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
async fn an_error_that_is_not_the_stray_byte_is_not_retried() {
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
        "a refused password is not a stray byte: one connection, no retry"
    );
}
