FROM node:22-alpine
RUN apk add --no-cache tzdata
WORKDIR /app
COPY collect.mjs server.mjs ./
EXPOSE 8090
CMD ["node", "server.mjs"]
