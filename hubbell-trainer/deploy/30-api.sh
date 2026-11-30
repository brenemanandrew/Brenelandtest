#!/bin/sh
# Starts the shared store (deploy/api.js) next to nginx. nginx sends /api/ to it after checking the site password.
nohup node /srv/api.js >/proc/1/fd/1 2>/proc/1/fd/2 &
