package main

import (
	"github.com/golang-migrate/migrate/v4"
	_ "github.com/golang-migrate/migrate/v4/database/postgres"
	_ "github.com/golang-migrate/migrate/v4/source/file"
	"log"
	"os"
	"pending/internal/server"
)

func main() {
	url := os.Getenv("DATABASE_URL")
	m, e := migrate.New("file://migrations", url)
	if e != nil {
		log.Fatal("cannot initialize migrations")
	}
	defer m.Close()
	if len(os.Args) > 1 && os.Args[1] == "down" {
		e = m.Steps(-1)
	} else {
		e = m.Up()
	}
	if e != nil && e != migrate.ErrNoChange {
		log.Fatal(e)
	}
	if len(os.Args) == 1 || os.Args[1] == "seed" {
		server.Seed(server.Connect(url))
	}
}
