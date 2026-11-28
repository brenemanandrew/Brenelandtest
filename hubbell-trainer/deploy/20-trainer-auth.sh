#!/bin/sh
# Runs when the container starts (the nginx image runs /docker-entrypoint.d/*.sh).
# Writes the one value the server accepts as a sign-in: the SHA-256 of "ardenvt:" + APP_PASSWORD (a Fly secret).
# Without APP_PASSWORD it writes a random value, so nobody can get in until the secret is set.
set -e
if [ -n "$APP_PASSWORD" ]; then
  T=$(printf 'ardenvt:%s' "$APP_PASSWORD" | sha256sum | cut -d' ' -f1)
else
  T=$(head -c 32 /dev/urandom | sha256sum | cut -d' ' -f1)
  echo "trainer-auth: APP_PASSWORD is not set; the trainer is locked" >&2
fi
cat > /etc/nginx/conf.d/00-trainer-auth.conf <<CONF
map_hash_bucket_size 128;
map \$cookie_avt \$avt_ok { "$T" 1; default 0; }
CONF
