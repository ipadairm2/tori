#!/bin/sh
# Prepare a fresh Debian 13 VM to serve Tori. Run as root from this directory;
# safe to run again (after an IP change, or to update the config).
set -eu
here=$(cd "$(dirname "$0")" && pwd)
ip=$(ip -4 -o route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq caddy qemu-guest-agent avahi-daemon unattended-upgrades curl >/dev/null
systemctl enable --now qemu-guest-agent avahi-daemon >/dev/null 2>&1 || true

# the deploy user owns the releases and may do exactly one privileged thing
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
install -d -o deploy -g deploy -m 755 /srv/tori /srv/tori/releases
install -d -m 755 /srv/tori-ca
echo 'deploy ALL=(root) NOPASSWD: /usr/bin/systemctl reload caddy' > /etc/sudoers.d/tori-deploy
chmod 440 /etc/sudoers.d/tori-deploy
visudo -cf /etc/sudoers.d/tori-deploy >/dev/null
install -m 755 "$here/tori-release" "$here/tori-rollback" /usr/local/bin/

# placeholder release, so the web server has something to import before the first deploy
if [ ! -e /srv/tori/current ]; then
	install -d -o deploy -g deploy /srv/tori/releases/placeholder
	echo '<!doctype html><title>Tori</title>Waiting for the first deploy.' > /srv/tori/releases/placeholder/index.html
	echo placeholder > /srv/tori/releases/placeholder/version.txt
	ln -sfn releases/placeholder /srv/tori/current
	ln -sfn releases/placeholder.caddy /srv/tori/current.caddy
	chown -h deploy:deploy /srv/tori/current /srv/tori/current.caddy
fi

# Caddy refuses to import an empty file
[ -s /srv/tori/releases/placeholder.caddy ] || { [ -d /srv/tori/releases/placeholder ] && echo 'header X-Tori-Release placeholder' > /srv/tori/releases/placeholder.caddy; } || true

sed "s/__IP__/$ip/g" "$here/Caddyfile" > /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile >/dev/null
systemctl enable caddy >/dev/null 2>&1
systemctl restart caddy

# publish the local CA's public certificate once Caddy has created it
crt=/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt
for _ in $(seq 1 30); do [ -f "$crt" ] && break; sleep 1; done
install -m 644 "$crt" /srv/tori-ca/tori-root-ca.crt
echo "ready: http://$ip/  https://$ip/  https://tori.local/"
