//! Outgoing email: the sign in links. An SMTP sender configured by env; in
//! local development that is the Mailpit service in deploy/compose.yaml.

use std::future::Future;
use std::pin::Pin;

use lettre::message::Mailbox;
use lettre::message::header::ContentType;
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport as _, Message, Tokio1Executor};

/// One outgoing message. Its `Debug` output hides the body.
#[derive(Clone)]
pub struct Email {
    /// Recipient address.
    pub to: String,
    /// Subject line.
    pub subject: String,
    /// Plain text body; carries the sign in link, so it is never logged.
    pub body: String,
}

impl std::fmt::Debug for Email {
    /// Never prints the body: it carries the sign in link and its token.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Email")
            .field("to", &self.to)
            .field("subject", &self.subject)
            .field("body", &"<redacted>")
            .finish()
    }
}

/// A mail setting is bad or a message could not be sent; the text says why
/// and never holds a secret.
#[derive(Debug, thiserror::Error)]
#[error("mail not sent: {0}")]
pub struct MailError(pub String);

/// Sends [`Email`]. The server holds one behind an `Arc`; tests swap in a
/// recorder.
pub trait Mailer: Send + Sync {
    /// Send `email`, resolving when the relay accepts it.
    ///
    /// # Errors
    ///
    /// Returns [`MailError`] when the recipient is not a valid address, the relay
    /// cannot be reached or the relay refuses the message.
    fn send(
        &self,
        email: Email,
    ) -> Pin<Box<dyn Future<Output = Result<(), MailError>> + Send + '_>>;
}

/// How to secure the connection to the SMTP relay.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SmtpTls {
    /// Plain text; only for a local relay such as Mailpit.
    None,
    /// STARTTLS required (port 587 by default).
    StartTls,
    /// TLS from the first byte (port 465 by default).
    Tls,
}

/// The SMTP settings. Its `Debug` output redacts the password.
pub struct SmtpConfig {
    /// Relay host name.
    pub host: String,
    /// Relay port; `None` picks the default for `tls`.
    pub port: Option<u16>,
    /// How the connection is secured.
    pub tls: SmtpTls,
    /// Login name; sent only together with a password.
    pub username: Option<String>,
    /// Login password; never printed by `Debug`.
    pub password: Option<String>,
    /// Sender address placed in `From`.
    pub from: String,
}

impl std::fmt::Debug for SmtpConfig {
    /// Never prints the password.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("SmtpConfig")
            .field("host", &self.host)
            .field("port", &self.port)
            .field("tls", &self.tls)
            .field("username", &self.username)
            .field("password", &self.password.as_ref().map(|_| "<redacted>"))
            .field("from", &self.from)
            .finish()
    }
}

impl SmtpConfig {
    /// `SMTP_HOST` switches email on; then `SMTP_PORT`, `SMTP_TLS` (none,
    /// starttls or tls; default starttls), `SMTP_USERNAME` with
    /// `SMTP_PASSWORD`, and `MAIL_FROM` (required).
    ///
    /// # Errors
    ///
    /// Returns [`MailError`] when `SMTP_PORT` or `SMTP_TLS` is invalid, or
    /// `MAIL_FROM` is missing, or only one of the username and password is set.
    pub fn from_lookup(get: impl Fn(&str) -> Option<String>) -> Result<Option<Self>, MailError> {
        let get = |k: &str| get(k).filter(|v| !v.trim().is_empty());
        let Some(host) = get("SMTP_HOST") else {
            return Ok(None);
        };
        let port = get("SMTP_PORT")
            .map(|p| {
                p.parse::<u16>()
                    .map_err(|_| MailError(format!("SMTP_PORT {p:?}")))
            })
            .transpose()?;
        let tls = match get("SMTP_TLS").as_deref() {
            None | Some("starttls") => SmtpTls::StartTls,
            Some("tls") => SmtpTls::Tls,
            Some("none") => SmtpTls::None,
            Some(v) => {
                return Err(MailError(format!(
                    "SMTP_TLS must be none, starttls or tls, not {v:?}"
                )));
            }
        };
        let username = get("SMTP_USERNAME");
        let password = get("SMTP_PASSWORD");
        if username.is_some() != password.is_some() {
            return Err(MailError(
                "set both SMTP_USERNAME and SMTP_PASSWORD, or neither".into(),
            ));
        }
        let from = get("MAIL_FROM")
            .ok_or_else(|| MailError("MAIL_FROM is required with SMTP_HOST".into()))?;
        Ok(Some(Self {
            host,
            port,
            tls,
            username,
            password,
            from,
        }))
    }
}

/// A [`Mailer`] that sends over SMTP with `lettre`.
pub struct SmtpMailer {
    transport: AsyncSmtpTransport<Tokio1Executor>,
    from: Mailbox,
}

impl std::fmt::Debug for SmtpMailer {
    /// Shows the sender only: the transport holds the SMTP credentials.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("SmtpMailer")
            .field("from", &self.from)
            .finish_non_exhaustive()
    }
}

impl SmtpMailer {
    /// Build the mailer from its settings.
    ///
    /// # Errors
    ///
    /// Returns [`MailError`] when the SMTP transport cannot be set up for the
    /// host or `MAIL_FROM` is not a mailbox.
    pub fn new(c: SmtpConfig) -> Result<Self, MailError> {
        let err = |e: lettre::transport::smtp::Error| MailError(e.to_string());
        let mut builder = match c.tls {
            SmtpTls::None => AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(&c.host),
            SmtpTls::StartTls => {
                AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&c.host).map_err(err)?
            }
            SmtpTls::Tls => AsyncSmtpTransport::<Tokio1Executor>::relay(&c.host).map_err(err)?,
        };
        if let Some(port) = c.port {
            builder = builder.port(port);
        }
        if let (Some(u), Some(p)) = (c.username, c.password) {
            builder = builder.credentials(Credentials::new(u, p));
        }
        let from = c
            .from
            .parse::<Mailbox>()
            .map_err(|e| MailError(format!("MAIL_FROM: {e}")))?;
        Ok(Self {
            transport: builder.build(),
            from,
        })
    }
}

impl Mailer for SmtpMailer {
    fn send(
        &self,
        email: Email,
    ) -> Pin<Box<dyn Future<Output = Result<(), MailError>> + Send + '_>> {
        Box::pin(async move {
            let to = email
                .to
                .parse::<Mailbox>()
                .map_err(|e| MailError(format!("recipient: {e}")))?;
            let message = Message::builder()
                .from(self.from.clone())
                .to(to)
                .subject(email.subject)
                .header(ContentType::TEXT_PLAIN)
                .body(email.body)
                .map_err(|e| MailError(e.to_string()))?;
            self.transport
                .send(message)
                .await
                .map(|_| ())
                .map_err(|e| MailError(e.to_string()))
        })
    }
}
