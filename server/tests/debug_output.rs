//! Debug output never carries a secret: the configuration types that hold
//! passwords, keys and client secrets print a placeholder instead.

#![expect(clippy::unwrap_used, reason = "a failed unwrap is the test failing")]

use lelastslice_server::auth::{AppleConfig, Auth, AuthConfig, OidcConfig};
use std::sync::Arc;

use lelastslice_server::mail::{Email, SmtpConfig, SmtpMailer, SmtpTls};
use lelastslice_server::payments::Payments;
use lelastslice_server::payments::fake::FakeProvider;

fn assert_hidden(shown: &str, secret: &str) {
    assert!(!shown.contains(secret), "secret leaked: {shown}");
    assert!(shown.contains("<redacted>"), "no placeholder: {shown}");
}

fn google() -> OidcConfig {
    OidcConfig {
        issuer: "https://accounts.example".into(),
        client_id: "the-client-id".into(),
        client_secret: "s3cret-client-secret".into(),
    }
}

fn apple() -> AppleConfig {
    AppleConfig {
        issuer: "https://appleid.example".into(),
        client_id: "svc".into(),
        team_id: "TEAM".into(),
        key_id: "KEY".into(),
        private_key_pem: "-----BEGIN PRIVATE KEY-----abc".into(),
    }
}

fn config(google: Option<OidcConfig>, apple: Option<AppleConfig>) -> AuthConfig {
    AuthConfig {
        site_origin: "http://localhost:8081".parse().unwrap(),
        cookie_secure: true,
        trusted_proxies: Vec::new(),
        invite_list: None,
        google,
        apple,
        metadata_ttl: lelastslice_server::auth::DEFAULT_METADATA_TTL,
        metadata_max_stale: lelastslice_server::auth::DEFAULT_METADATA_MAX_STALE,
    }
}

#[test]
fn oidc_config_hides_the_client_secret() {
    let shown = format!("{:?}", google());
    assert_hidden(&shown, "s3cret-client-secret");
    assert!(shown.contains("the-client-id"), "{shown}");
}

#[test]
fn apple_config_hides_the_private_key() {
    assert_hidden(&format!("{:?}", apple()), "BEGIN PRIVATE KEY");
}

#[test]
fn auth_config_hides_every_secret_it_holds() {
    let shown = format!("{:?}", config(Some(google()), Some(apple())));
    assert!(!shown.contains("s3cret-client-secret"), "{shown}");
    assert!(!shown.contains("BEGIN PRIVATE KEY"), "{shown}");
}

#[test]
fn auth_names_its_type_and_nothing_else() {
    let auth = Auth::new(config(None, None), None).unwrap();
    assert_eq!(format!("{auth:?}"), "Auth { .. }");
}

#[test]
fn smtp_config_hides_the_password() {
    let c = SmtpConfig {
        host: "smtp.example".into(),
        port: Some(587),
        tls: SmtpTls::StartTls,
        username: Some("mailer".into()),
        password: Some("hunter2-password".into()),
        from: "Le Last Slice <hi@example.com>".into(),
    };
    let shown = format!("{c:?}");
    assert_hidden(&shown, "hunter2-password");
    assert!(shown.contains("mailer"), "{shown}");
}

#[test]
fn the_fake_provider_hides_its_signing_secret() {
    let p = FakeProvider::new(b"super-secret-signing-key-0123456789".to_vec());
    assert_hidden(&format!("{p:?}"), "super-secret-signing-key");
}

#[test]
fn payments_lists_provider_names_and_no_secret() {
    let p = Payments::default().with(Arc::new(FakeProvider::new(
        b"super-secret-signing-key-0123456789".to_vec(),
    )));
    let shown = format!("{p:?}");
    assert!(shown.contains("fake"), "{shown}");
    assert!(!shown.contains("super-secret-signing-key"), "{shown}");
}

#[tokio::test]
async fn smtp_mailer_never_shows_the_credentials() {
    let mailer = SmtpMailer::new(SmtpConfig {
        host: "smtp.example".into(),
        port: Some(587),
        tls: SmtpTls::None,
        username: Some("mailer-user".into()),
        password: Some("hunter2-password".into()),
        from: "Le Last Slice <hi@example.com>".into(),
    })
    .unwrap();
    let shown = format!("{mailer:?}");
    assert!(!shown.contains("hunter2-password"), "{shown}");
    assert!(!shown.contains("mailer-user"), "{shown}");
    assert!(shown.contains("SmtpMailer"), "{shown}");
}

#[test]
fn an_email_never_shows_its_body() {
    let email = Email {
        to: "ada@example.com".into(),
        subject: "Your sign in link".into(),
        body: "https://site.example/#token=TOKEN-IN-THE-BODY".into(),
    };
    let shown = format!("{email:?}");
    assert!(!shown.contains("TOKEN-IN-THE-BODY"), "{shown}");
    assert!(shown.contains("<redacted>"), "{shown}");
    assert!(shown.contains("ada@example.com"), "{shown}");
    assert!(shown.contains("Your sign in link"), "{shown}");
}

#[test]
fn the_embeddings_api_key_is_redacted() {
    use lelastslice_server::concepts::embed::EmbedConfig;
    let c = EmbedConfig::from_lookup(|k| match k {
        "EMBEDDINGS" => Some("openai_compatible".into()),
        "EMBEDDINGS_URL" => Some("https://api.example/v1".into()),
        "EMBEDDINGS_MODEL" => Some("text-embedding-3-small".into()),
        "EMBEDDINGS_API_KEY" => Some("sk-very-secret-key".into()),
        _ => None,
    })
    .unwrap()
    .unwrap();
    assert_hidden(&format!("{c:?}"), "sk-very-secret-key");
}
