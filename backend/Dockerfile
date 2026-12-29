FROM golang:1.27-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -o /out/api ./cmd/api && CGO_ENABLED=0 go build -trimpath -o /out/seed ./cmd/seed
FROM alpine:3.23
WORKDIR /app
COPY --from=builder /out/ ./
COPY migrations migrations
USER 65532:65532
CMD ["./api"]
