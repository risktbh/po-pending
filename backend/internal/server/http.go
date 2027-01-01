package server

import (
	"context"
	"encoding/json"
	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	"golang.org/x/time/rate"
	"gorm.io/gorm"
	"io"
	"log/slog"
	"net"
	"net/http"
	"os"
	"pending/internal/dialogue"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type fault struct {
	status int
	code   string
}

func fail(n int, code string) { panic(fault{n, code}) }

type API struct {
	ai       *dialogue.Service
	local    *dialogue.LocalChat
	db       *gorm.DB
	secret   []byte
	secure   bool
	now      func() time.Time
	validate *validator.Validate
}
type C = gin.Context
type Result struct {
	Data   any
	Meta   M
	Status int
}

func ok(data any) Result      { return Result{Data: data} }
func created(data any) Result { return Result{Data: data, Status: 201} }
func validID(id string) string {
	if uuid.Validate(id) != nil {
		fail(400, "INVALID_ID")
	}
	return id
}
func decode(c *C, v any) {
	d := json.NewDecoder(c.Request.Body)
	d.DisallowUnknownFields()
	if d.Decode(v) != nil || d.Decode(&struct{}{}) != io.EOF {
		fail(400, "INVALID_BODY")
	}
}
func (a *API) input(c *C, v any) {
	decode(c, v)
	if a.validate.Struct(v) != nil {
		fail(422, "VALIDATION_ERROR")
	}
}
func New(db *gorm.DB, secret, origins string, secure bool) *gin.Engine {
	return newWithDialogue(db, secret, origins, secure, dialogue.Configured())
}
func newWithDialogue(db *gorm.DB, secret, origins string, secure bool, provider dialogue.Provider) *gin.Engine {
	a := &API{&dialogue.Service{Provider: provider}, dialogue.ConfiguredChat(), db, []byte(secret), secure, time.Now, validator.New()}
	if origins == "" {
		origins = "http://localhost:5173,http://127.0.0.1:5173"
	}
	gin.SetMode(gin.ReleaseMode)
	h := gin.New()
	_ = h.SetTrustedProxies(nil)
	limits := map[string]*rate.Limiter{}
	var failures atomic.Uint64
	var mu sync.Mutex
	h.Use(func(c *C) {
		start := time.Now()
		requestID := uuid.NewString()
		category := ""
		c.Header("X-Request-ID", requestID)
		c.Header("Cache-Control", "no-store")
		defer func() {
			if c.Writer.Status() >= 500 {
				failures.Add(1)
			}
			slog.Info("http", "id", requestID, "route", c.FullPath(), "method", c.Request.Method, "status", c.Writer.Status(), "duration_us", time.Since(start).Microseconds(), "error", category, "version", "1.0.0-rc.1")
		}()
		defer func() {
			if v := recover(); v != nil {
				f, known := v.(fault)
				if !known {
					f = fault{500, "SERVER_ERROR"}
					slog.Error("request failed", "route", c.FullPath(), "type", errorType(v))
				}
				category = f.code
				c.AbortWithStatusJSON(f.status, M{"success": false, "error": M{"code": f.code, "message": http.StatusText(f.status), "details": []string{}}})
			}
		}()
		origin := c.GetHeader("Origin")
		if origin != "" {
			allowed := false
			for _, o := range strings.Split(origins, ",") {
				if strings.TrimSpace(o) == origin {
					allowed = true
				}
			}
			if !allowed {
				fail(403, "ORIGIN_DENIED")
			}
			c.Header("Access-Control-Allow-Origin", origin)
			c.Header("Vary", "Origin")
			c.Header("Access-Control-Allow-Credentials", "true")
			c.Header("Access-Control-Allow-Headers", "Authorization,Content-Type,X-PO-CSRF,If-Match,Idempotency-Key")
			c.Header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
		}
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		authPost := strings.Contains(c.FullPath(), "/auth/") && c.Request.Method == "POST"
		if authPost || (secure && strings.HasPrefix(c.FullPath(), "/api/")) {
			mu.Lock()
			k := c.ClientIP()
			if secure && os.Getenv("RENDER") == "true" {
				chain := strings.Split(c.GetHeader("X-Forwarded-For"), ",")
				if ip := net.ParseIP(strings.TrimSpace(chain[len(chain)-1])); ip != nil {
					k = ip.String()
				}
			}
			if authPost {
				k = "auth:" + k
			}
			l := limits[k]
			if l == nil {
				if len(limits) > 5000 {
					limits = map[string]*rate.Limiter{}
				}
				l = rate.NewLimiter(rate.Every(2*time.Second), 25)
				if !authPost {
					l = rate.NewLimiter(15, 80)
				}
				limits[k] = l
			}
			mu.Unlock()
			if !l.Allow() {
				fail(429, "RATE_LIMIT")
			}
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 256<<10)
		ctx, cancel := context.WithTimeout(c.Request.Context(), 12*time.Second)
		defer cancel()
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	})
	h.NoRoute(func(c *C) { fail(404, "NOT_FOUND") })
	h.GET("/health", func(c *C) { c.JSON(200, M{"success": true, "data": "ok"}) })
	h.GET("/ready", func(c *C) {
		if db.WithContext(c.Request.Context()).Exec("select 1 from game_saves limit 1").Error != nil {
			fail(503, "NOT_READY")
		}
		c.JSON(200, M{"success": true, "data": "ready"})
	})
	g := h.Group("/api/v1")
	g.GET("/version", func(c *C) { c.JSON(200, M{"success": true, "data": "1.0.0-rc.1"}) })
	for _, path := range []string{"guest", "register", "login", "upgrade", "logout", "refresh"} {
		g.POST("/auth/"+path, a.handle)
	}
	g.GET("/auth/me", a.handle)
	g.GET("/beta", func(c *C) {
		r := Repo{db: db.WithContext(c.Request.Context())}
		uid := a.authorize(c, r)
		// Only aggregate score bands leave PostgreSQL. One best career per account.
		rows := r.many(`with scores as (
			select s.user_id, sum(x.amount) xp from game_saves s
			join users u on u.id=s.user_id and u.is_active
			join player_xp_ledger x on x.game_save_id=s.id
			where not s.imported group by s.user_id,s.id
		), best as (select max(xp) xp from scores group by user_id)
		select floor(xp/100.0)*100 as band,count(*) as players from best
		group by band order by band desc limit 10`)
		data := M{"scores": rows, "badges": r.count("select count(*) from career_records b join game_saves s on s.id=b.game_save_id where s.user_id=? and b.kind='achievement'", uid)}
		if uid == os.Getenv("BETA_ADMIN_ID") && r.count("select count(*) from users where id=? and not is_guest", uid) == 1 {
			data["admin"] = M{"accounts": r.count("select count(*) from users"), "saves": r.count("select count(*) from game_saves"), "errors": failures.Load()}
		}
		c.JSON(200, M{"success": true, "data": data})
	})
	for _, route := range Routes() {
		method, path, _ := strings.Cut(route, " ")
		g.Handle(method, path, a.handle)
	}
	return h
}
func errorType(v any) string {
	if e, ok := v.(error); ok {
		if x, ok := e.(interface{ SQLState() string }); ok {
			return x.SQLState()
		}
	}
	return "internal"
}
func (a *API) handle(c *C) {
	var result Result
	check(a.db.WithContext(c.Request.Context()).Transaction(func(db *gorm.DB) error {
		r := Repo{db: db}
		path := strings.TrimPrefix(c.FullPath(), "/api/v1")
		if strings.HasPrefix(path, "/auth/") {
			result = a.auth(c, r, path[6:])
			return nil
		}
		r.user = a.authorize(c, r)
		result = a.game(c, r, path)
		return nil
	}))
	if result.Status == 204 {
		c.Status(204)
		return
	}
	if result.Status == 0 {
		result.Status = 200
	}
	if result.Status >= 400 {
		fail(result.Status, result.Data.(string))
	}
	body := M{"success": true, "data": result.Data}
	if result.Meta != nil {
		body["meta"] = result.Meta
	}
	c.JSON(result.Status, body)
}
