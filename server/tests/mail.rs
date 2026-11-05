//! The SMTP sender delivers to a real SMTP server: Mailpit, named by
//! `MAILPIT_SMTP` (host:port) and `MAILPIT_API` (its web address).

#![expect(
    clippy::panic,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

use lelastslice_server::mail::{Email, Mailer as _, SmtpConfig, SmtpMailer, SmtpTls};
use openidconnect::reqwest;
use serde_json::Value;

fn var(k: &str) -> String {
    std::env::var(k).unwrap_or_else(|_| panic!("{k} must be set to run the mail test"))
}

#[tokio::test]
async fn the_smtp_mailer_delivers_a_plain_text_email() {
    let smtp = var("MAILPIT_SMTP");
    let api = var("MAILPIT_API");
    let (host, port) = smtp.rsplit_once(':').unwrap();
    let mailer = SmtpMailer::new(SmtpConfig {
        host: host.into(),
        port: Some(port.parse().unwrap()),
        tls: SmtpTls::None,
        username: None,
        password: None,
        from: "Le Last Slice <registrar@lelastslice.local>".into(),
    })
    .unwrap();
    let to = format!("{}@example.com", uuid::Uuid::new_v4());
    mailer
        .send(Email {
            to: to.clone(),
            subject: "Your Le Last Slice sign in link".into(),
            body: "Open this link: http://localhost:8081/x\n".into(),
        })
        .await
        .unwrap();

    let http = reqwest::Client::new();
    let found: Value = http
        .get(format!("{api}/api/v1/search"))
        .query(&[("query", format!("to:\"{to}\""))])
        .send()
        .await
        .unwrap()
        .bytes()
        .await
        .map(|b| serde_json::from_slice(&b).unwrap())
        .unwrap();
    assert_eq!(found["messages_count"], 1, "{found}");
    let id = found["messages"][0]["ID"].as_str().unwrap();
    let msg: Value = http
        .get(format!("{api}/api/v1/message/{id}"))
        .send()
        .await
        .unwrap()
        .bytes()
        .await
        .map(|b| serde_json::from_slice(&b).unwrap())
        .unwrap();
    assert_eq!(msg["Subject"], "Your Le Last Slice sign in link");
    assert_eq!(msg["From"]["Address"], "registrar@lelastslice.local");
    assert!(
        msg["Text"]
            .as_str()
            .unwrap()
            .contains("http://localhost:8081/x"),
        "{msg}"
    );
}
