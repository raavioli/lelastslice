//! Who the client is, behind a proxy. `TRUSTED_PROXIES` lists the
//! addresses or networks of our own proxies; a request whose TCP peer is one
//! of them is from the rightmost X-Forwarded-For hop that is not ours. Any
//! other peer is the client itself, whatever its X-Forwarded-For says, so a
//! direct caller cannot forge one.

use std::net::IpAddr;

use axum::http::HeaderMap;

/// One trusted address or network: an address and a prefix length.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ProxyNet {
    addr: IpAddr,
    prefix: u8,
}

impl ProxyNet {
    /// `10.0.0.0/8`, `fd00::/8`, or a bare address (all its bits).
    pub fn parse(s: &str) -> Option<Self> {
        let (addr, prefix) = match s.split_once('/') {
            Some((a, p)) => (a.parse::<IpAddr>().ok()?, Some(p.parse::<u8>().ok()?)),
            None => (s.parse::<IpAddr>().ok()?, None),
        };
        let bits = if addr.is_ipv4() { 32 } else { 128 };
        let prefix = prefix.unwrap_or(bits);
        (prefix <= bits).then_some(Self { addr, prefix })
    }

    /// Whether `ip` lies in this network. An IPv4 address mapped into IPv6
    /// counts as the IPv4 address.
    pub fn contains(&self, ip: IpAddr) -> bool {
        let ip = match ip {
            IpAddr::V6(v6) => v6.to_ipv4_mapped().map_or(ip, IpAddr::V4),
            v4 => v4,
        };
        match (self.addr, ip) {
            (IpAddr::V4(net), IpAddr::V4(a)) => {
                let mask = u32::MAX
                    .checked_shl(32 - u32::from(self.prefix))
                    .unwrap_or(0);
                u32::from(net) & mask == u32::from(a) & mask
            }
            (IpAddr::V6(net), IpAddr::V6(a)) => {
                let mask = u128::MAX
                    .checked_shl(128 - u32::from(self.prefix))
                    .unwrap_or(0);
                u128::from(net) & mask == u128::from(a) & mask
            }
            _ => false,
        }
    }
}

/// A comma separated list of [`ProxyNet`]s; blank means none.
///
/// # Errors
///
/// Returns the entry that is not an address or network.
pub fn parse_list(s: &str) -> Result<Vec<ProxyNet>, String> {
    s.split(',')
        .map(str::trim)
        .filter(|e| !e.is_empty())
        .map(|e| {
            ProxyNet::parse(e)
                .ok_or_else(|| format!("`{e}` is not an address or a network such as 10.0.0.0/8"))
        })
        .collect()
}

/// The client's address: `peer`, unless `peer` is a trusted proxy; then the
/// rightmost X-Forwarded-For hop that is not a trusted proxy (the leftmost
/// hop when every one is). A hop that does not parse stops the walk at the
/// last good one, never past it.
pub(crate) fn forwarded_client(trusted: &[ProxyNet], headers: &HeaderMap, peer: IpAddr) -> IpAddr {
    let ours = |ip: IpAddr| trusted.iter().any(|n| n.contains(ip));
    if !ours(peer) {
        return peer;
    }
    // Every X-Forwarded-For header, in order, hops left to right.
    let hops: Vec<&str> = headers
        .get_all("x-forwarded-for")
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(','))
        .map(str::trim)
        .collect();
    let mut client = peer;
    for hop in hops.iter().rev() {
        let Ok(ip) = hop.parse::<IpAddr>() else {
            return client;
        };
        client = ip;
        if !ours(ip) {
            return ip;
        }
    }
    client
}

#[cfg(test)]
mod tests {
    use super::*;

    fn nets(s: &str) -> Vec<ProxyNet> {
        parse_list(s).unwrap()
    }

    fn ip(s: &str) -> IpAddr {
        s.parse().unwrap()
    }

    fn xff(v: &[&str]) -> HeaderMap {
        let mut h = HeaderMap::new();
        for x in v {
            h.append("x-forwarded-for", x.parse().unwrap());
        }
        h
    }

    #[test]
    fn networks_parse_and_contain_their_addresses() {
        let n = nets("172.30.81.10, 10.0.0.0/8, fd00::/8");
        assert_eq!(n.len(), 3);
        assert!(n[0].contains(ip("172.30.81.10")) && !n[0].contains(ip("172.30.81.11")));
        assert!(n[1].contains(ip("10.255.0.1")) && !n[1].contains(ip("11.0.0.1")));
        assert!(n[2].contains(ip("fd12::1")) && !n[2].contains(ip("fe80::1")));
        assert!(nets(" ").is_empty());
        for bad in [
            "10.0.0.0/33",
            "fd00::/129",
            "nope",
            "10.0.0.0/x",
            "10.0.0/8",
        ] {
            assert!(parse_list(bad).is_err(), "{bad}");
        }
        assert!(
            ProxyNet::parse("0.0.0.0/0")
                .unwrap()
                .contains(ip("8.8.8.8"))
        );
    }

    #[test]
    fn an_ipv4_mapped_peer_matches_its_trusted_ipv4_address() {
        let trusted = nets("172.30.81.10");
        let mapped = ip("::ffff:172.30.81.10");
        assert!(trusted[0].contains(mapped));
        assert_eq!(
            forwarded_client(&trusted, &xff(&["198.51.100.7"]), mapped),
            ip("198.51.100.7")
        );
    }

    #[test]
    fn a_list_entry_in_mapped_form_fails_closed() {
        // Written as IPv6, it is compared as IPv6, while every peer it could
        // mean arrives as (or is reduced to) IPv4: it never trusts anyone.
        let trusted = nets("::ffff:172.30.81.10");
        for peer in ["172.30.81.10", "::ffff:172.30.81.10"] {
            assert!(!trusted[0].contains(ip(peer)), "{peer}");
            assert_eq!(
                forwarded_client(&trusted, &xff(&["198.51.100.7"]), ip(peer)),
                ip(peer),
                "{peer}"
            );
        }
    }

    #[test]
    fn an_untrusted_peer_is_the_client_whatever_it_forwards() {
        let trusted = nets("172.30.81.10");
        let h = xff(&["203.0.113.9"]);
        assert_eq!(
            forwarded_client(&trusted, &h, ip("192.0.2.1")),
            ip("192.0.2.1")
        );
        assert_eq!(
            forwarded_client(&[], &h, ip("172.30.81.10")),
            ip("172.30.81.10"),
            "no proxies, no trust"
        );
    }

    #[test]
    fn behind_a_trusted_proxy_the_rightmost_untrusted_hop_is_the_client() {
        let trusted = nets("172.30.81.10, 10.0.0.0/8");
        let proxy = ip("172.30.81.10");
        // A client can prepend anything; only the hop our proxy appended counts.
        assert_eq!(
            forwarded_client(&trusted, &xff(&["1.1.1.1, 198.51.100.7"]), proxy),
            ip("198.51.100.7")
        );
        // Two of our proxies in a row: skip both.
        assert_eq!(
            forwarded_client(
                &trusted,
                &xff(&["1.1.1.1", "198.51.100.7, 10.1.2.3"]),
                proxy
            ),
            ip("198.51.100.7")
        );
        // Every hop ours: the leftmost.
        assert_eq!(
            forwarded_client(&trusted, &xff(&["10.0.0.9, 10.0.0.8"]), proxy),
            ip("10.0.0.9")
        );
        // No header: the proxy itself.
        assert_eq!(forwarded_client(&trusted, &HeaderMap::new(), proxy), proxy);
        // Garbage stops the walk at the last good hop.
        assert_eq!(
            forwarded_client(&trusted, &xff(&["198.51.100.7, junk, 10.0.0.2"]), proxy),
            ip("10.0.0.2")
        );
        assert_eq!(forwarded_client(&trusted, &xff(&["junk"]), proxy), proxy);
    }
}
