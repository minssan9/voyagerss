# Build stage (runs natively on host arch; outputs arch-independent static /app/dist)
FROM --platform=$BUILDPLATFORM node:20.19-alpine AS builder

WORKDIR /app

ARG VITE_API_BASE_URL=/api
ARG VITE_API_URL=https://voyagerss.com
ARG VITE_API_WEB=https://voyagerss.com

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_API_WEB=$VITE_API_WEB

COPY package*.json ./
COPY federation.shared.ts ./
COPY scripts ./scripts
COPY host/package.json ./host/
COPY remotes/workschd/package.json ./remotes/workschd/
COPY host/tsconfig*.json ./host/
COPY host/vite.config.ts ./host/
COPY remotes/workschd/vite.config.ts ./remotes/workschd/
COPY remotes/workschd/tsconfig.json ./remotes/workschd/

RUN npm install

COPY host ./host
COPY remotes ./remotes

RUN npm run build

# Production stage
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.prod.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
