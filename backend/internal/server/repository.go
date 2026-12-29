package server

import (
	"database/sql"
	_ "embed"
	"encoding/json"
	"errors"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"time"
)

type M = map[string]any
type Repo struct {
	db   *gorm.DB
	save string
	user string
	c    *Profile
}

func Connect(url string) *gorm.DB {
	db, e := gorm.Open(postgres.New(postgres.Config{DSN: url, PreferSimpleProtocol: true}), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if e != nil {
		panic("database connection failed")
	}
	pool, _ := db.DB()
	pool.SetMaxOpenConns(16)
	pool.SetMaxIdleConns(4)
	pool.SetConnMaxLifetime(30 * time.Minute)
	return db
}

//go:embed catalog.sql
var catalog string

//go:embed init.sql
var initialize string

func Seed(db *gorm.DB) {
	check(db.Transaction(func(tx *gorm.DB) error { return tx.Exec(catalog).Error }))
}
func check(e error) {
	if e == nil {
		return
	}
	if errors.Is(e, sql.ErrNoRows) {
		fail(404, "NOT_FOUND")
	}
	var p *pgconn.PgError
	if errors.As(e, &p) {
		switch p.Code {
		case "23505", "40001":
			fail(409, "CONFLICT")
		case "23503", "23514", "22007", "22008", "22P02":
			fail(422, "INVALID_VALUE")
		}
	}
	panic(e)
}
func (r Repo) exec(q string, args ...any) int64 {
	t := r.db.Exec(q, args...)
	check(t.Error)
	return t.RowsAffected
}
func (r Repo) row(q string, args ...any) *sql.Row { return r.db.Raw(q, args...).Row() }
func (r Repo) one(q string, args ...any) M {
	var raw []byte
	check(r.row("select row_to_json(result_row) from ("+q+") result_row", args...).Scan(&raw))
	var m M
	check(json.Unmarshal(raw, &m))
	return m
}
func (r Repo) many(q string, args ...any) []M {
	var raw []byte
	check(r.row("select coalesce(json_agg(result_row),'[]') from ("+q+") result_row", args...).Scan(&raw))
	var list []M
	check(json.Unmarshal(raw, &list))
	return list
}
func jsonText(x any) string { b, e := json.Marshal(x); check(e); return string(b) }
func (r Repo) insert(table string, m M) M {
	m["game_save_id"] = r.save
	check(r.db.Table(table).Create(&m).Error)
	return m
}
func (r Repo) update(table, id string, m M) {
	if len(m) == 0 {
		fail(422, "EMPTY_CHANGE")
	}
	t := r.db.Table(table).Where("game_save_id=? and id=?", r.save, id).Updates(m)
	check(t.Error)
	if t.RowsAffected != 1 {
		fail(404, "NOT_FOUND")
	}
}
