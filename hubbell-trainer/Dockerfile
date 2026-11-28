FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/20-trainer-auth.sh /docker-entrypoint.d/20-trainer-auth.sh
COPY index.html floorplan-top-view.png deploy/login.html /usr/share/nginx/html/
EXPOSE 8080
