# Caddy with DigitalOcean + Route 53 DNS providers (needed only for DNS-01 TLS modes; harmless otherwise).
FROM caddy:2-builder AS builder
RUN xcaddy build --with github.com/caddy-dns/digitalocean --with github.com/caddy-dns/route53

FROM caddy:2-alpine
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
