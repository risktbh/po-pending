package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestBeta(t *testing.T) {
	valid := "postgres://player@ep-example.neon.tech/po_beta?sslmode=verify-full"
	if !isBetaDB(valid) {
		t.Fatal("Neon rejected")
	}
	for _, raw := range []string{"postgres://po@localhost/po_game", "postgres://po@foo.neon.tech/po_game?sslmode=verify-full", valid + "&host=localhost", valid + "&sslmode=disable"} {
		if isBetaDB(raw) {
			t.Fatal("unexpected database accepted")
		}
	}
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("game"), 0600); err != nil {
		t.Fatal(err)
	}
	site := website(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) }), dir)
	for path, status := range map[string]int{"/index.html": 200, "/play": 200, "/": 200, "/health": 204, "/ready": 204, "/api/v1/version": 204, "/backups/save.dump": 404, "/localtools/env.ps1": 404, "/foo.js": 404} {
		w := httptest.NewRecorder()
		site.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != status {
			t.Errorf("%s: %d", path, w.Code)
		}
	}
}
