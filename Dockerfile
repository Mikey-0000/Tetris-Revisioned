# Any container host (Fly.io, Google Cloud Run, Azure, a VPS...):  docker build -t tetris . && docker run -p 8080:80 tetris
FROM python:3.12-slim AS build
WORKDIR /src
COPY . .
RUN python3 tools/site.py

FROM nginx:alpine
COPY --from=build /src/site /usr/share/nginx/html
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
