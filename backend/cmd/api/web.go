package main

import (
	"net/http"
	"net/url"
	"strings"
)

func isBetaDB(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") || !strings.HasSuffix(u.Hostname(), ".neon.tech") || u.Path != "/po_beta" || u.User == nil {
		return false
	}
	q, err := url.ParseQuery(u.RawQuery)
	return err == nil && len(q) == 1 && len(q["sslmode"]) == 1 && q.Get("sslmode") == "verify-full"
}

func website(api http.Handler, dir string) http.Handler {
	files := http.FileServer(http.Dir(dir))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "same-origin")
		w.Header().Set("X-Frame-Options", "DENY")
		path := r.URL.Path
		if path == "/health" || path == "/ready" || path == "/api" || strings.HasPrefix(path, "/api/") {
			api.ServeHTTP(w, r)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			w.WriteHeader(405)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		switch strings.TrimSuffix(path, "/") {
	case "", "/index.html", "/play", "/demo", "/technology", "/how-to-play", "/credits", "/privacy", "/changelog":
		// ServeFile redirects /index.html, which invalidates service-worker navigation responses.
		page := r.Clone(r.Context())
		page.URL.Path = "/"
		http.ServeFile(w, page, dir+"/index.html")
		default:
			if strings.HasSuffix(path, "/") || strings.Contains(path, "..") {
				http.NotFound(w, r)
				return
			}
			if strings.HasPrefix(path, "/assets/") {
				w.Header().Set("Cache-Control", "public,max-age=31536000,immutable")
			}
			files.ServeHTTP(w, r)
		}
	})
}
