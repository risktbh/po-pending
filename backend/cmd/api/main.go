package main

import (
	"context"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"pending/internal/server"
	"strings"
	"syscall"
	"time"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	dsn := os.Getenv("DATABASE_URL")
	origin := os.Getenv("ORIGINS")
	prod := os.Getenv("APP_ENV") == "production"
	if os.Getenv("RENDER") == "true" {
		if !prod || !isBetaDB(dsn) {
			panic("Expected production Neon po_beta database with verified TLS")
		}
		origin = os.Getenv("RENDER_EXTERNAL_URL")
	}
	db := server.Connect(dsn)
	secret := os.Getenv("JWT_SECRET")
	if len(secret) < 32 {
		panic("Set JWT_SECRET to at least 32 bytes")
	}
	if prod {
		for _, origin := range strings.Split(origin, ",") {
			u, err := url.Parse(strings.TrimSpace(origin))
			if err != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" {
				panic("Set ORIGINS to explicit HTTPS origins")
			}
		}
	}
	var api http.Handler = server.New(db, secret, origin, prod)
	if dir := os.Getenv("WEB_ROOT"); dir != "" {
		api = website(api, dir)
	}
	addr := os.Getenv("LISTEN")
	if port := os.Getenv("PORT"); port != "" {
		addr = "0.0.0.0:" + port
	}
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	s := http.Server{Addr: addr, Handler: api, ReadHeaderTimeout: 4 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 18 * time.Second, IdleTimeout: 60 * time.Second}
	slog.Info("API listening", "address", addr)
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	done := make(chan struct{})
	go func() {
		<-ctx.Done()
		timeout, cancel := context.WithTimeout(context.Background(), 16*time.Second)
		defer cancel()
		if err := s.Shutdown(timeout); err != nil {
			slog.Error("shutdown timed out")
		}
		close(done)
	}()
	if err := s.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		slog.Error("server stopped")
		os.Exit(1)
	}
	<-done
	pool, _ := db.DB()
	pool.Close()
}
