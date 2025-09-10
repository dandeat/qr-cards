FROM golang:1.23-alpine AS build
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 go build -o /qr-cards ./cmd/server

FROM gcr.io/distroless/base-debian12
WORKDIR /
COPY --from=build /qr-cards /qr-cards
COPY web/ /web/
ENV STATIC_DIR=/web
ENV DATA_PATH=/data/qr-cards.json
EXPOSE 8080
ENTRYPOINT ["/qr-cards"]
