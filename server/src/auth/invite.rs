//! The pilot invite list: the only emails allowed to sign in while it is set.

use std::collections::HashSet;

use super::{ConfigError, users};

/// The addresses invited to the pilot, trimmed and lower cased the way
/// [`users::normalise_email`] does, so a request matches whatever its case or
/// spacing. `Debug` prints the count, never an address.
pub struct InviteList(HashSet<String>);

impl std::fmt::Debug for InviteList {
    /// Never prints an address.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("InviteList")
            .field("entries", &self.0.len())
            .finish()
    }
}

impl InviteList {
    /// Read a comma separated list. Blank entries (a trailing comma) are
    /// skipped and a repeated address counts once.
    ///
    /// # Errors
    ///
    /// Returns [`ConfigError`] when an entry is not an email address, or the
    /// list has no address at all. The message gives the entry's position,
    /// never its text.
    pub fn parse(raw: &str) -> Result<Self, ConfigError> {
        let mut emails = HashSet::new();
        for (i, entry) in raw
            .split(',')
            .enumerate()
            .filter(|(_, e)| !e.trim().is_empty())
        {
            let email = users::normalise_email(entry).ok_or_else(|| {
                ConfigError(format!(
                    "INVITE_EMAILS: entry {} is not an email address",
                    i + 1
                ))
            })?;
            emails.insert(email);
        }
        if emails.is_empty() {
            return Err(ConfigError(
                "INVITE_EMAILS: lists no email address; leave it unset to allow everyone".into(),
            ));
        }
        Ok(Self(emails))
    }

    /// Whether this address is invited. `email` must already be normalised.
    #[must_use]
    pub fn contains(&self, email: &str) -> bool {
        self.0.contains(email)
    }

    /// How many addresses are invited.
    #[must_use]
    pub fn len(&self) -> usize {
        self.0.len()
    }

    /// Never true: [`Self::parse`] refuses an empty list. Here for the
    /// `len` pairing.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
}
