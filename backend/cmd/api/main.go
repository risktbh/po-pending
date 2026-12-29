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
	db := server.Connect(os.Getenv("DATABASE_URL"))
	secret := os.Getenv("JWT_SECRET")
	if len(secret) < 32 {
		panic("Set JWT_SECRET to at least 32 bytes")
	}
	if os.Getenv("APP_ENV") == "production" {
		for _, origin := range strings.Split(os.Getenv("ORIGINS"), ",") {
			u, err := url.Parse(strings.TrimSpace(origin))
			if err != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" {
				panic("Set ORIGINS to explicit HTTPS origins")
			}
		}
	}
	api := server.New(db, secret, os.Getenv("ORIGINS"), os.Getenv("APP_ENV") == "production")
	addr := os.Getenv("LISTEN")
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
