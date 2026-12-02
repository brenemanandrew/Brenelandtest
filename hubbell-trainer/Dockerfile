FROM nginx:1.27-alpine
# Node runs the small shared store (deploy/api.js); the voice model is fetched at build time (about 40 MB, not in the repo).
RUN apk add --no-cache nodejs && mkdir -p /usr/share/nginx/html/vosk \
 && wget -q -O /usr/share/nginx/html/vosk/model.tar.gz https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-en-us-0.15.tar.gz \
 && [ "$(wc -c < /usr/share/nginx/html/vosk/model.tar.gz)" -gt 30000000 ]
COPY deploy/api.js /srv/api.js
COPY deploy/30-api.sh /docker-entrypoint.d/30-api.sh
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/20-trainer-auth.sh /docker-entrypoint.d/20-trainer-auth.sh
COPY index.html dashboard.html layout.html floor-base.json floorplan-top-view.png hats-logo.png hats-logo-512.png deploy/login.html /usr/share/nginx/html/
COPY hands /usr/share/nginx/html/hands
EXPOSE 8080
