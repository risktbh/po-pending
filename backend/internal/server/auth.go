package server

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"net/http"
	"strings"
	"time"
)

type credentials struct {
	Username string `json:"username" validate:"omitempty,min=3,max=32,alphanum"`
	Email    string `json:"email" validate:"required,email,max=254"`
	Password string `json:"password" validate:"required,min=8,max=72"`
}

func hashToken(raw string) string { v := sha256.Sum256([]byte(raw)); return hex.EncodeToString(v[:]) }
func (a *API) authorize(c *C, r Repo) string {
	auth := c.GetHeader("Authorization")
	if !strings.HasPrefix(auth, "Bearer ") {
		fail(401, "SESSION_EXPIRED")
	}
	claims := &jwt.RegisteredClaims{}
	t, e := jwt.ParseWithClaims(auth[7:], claims, func(t *jwt.Token) (any, error) { return a.secret, nil }, jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired(), jwt.WithIssuer("po-pending"))
	if e != nil || !t.Valid {
		fail(401, "SESSION_EXPIRED")
	}
	var active bool
	check(r.row("select exists(select 1 from users u join refresh_tokens t on t.user_id=u.id where u.id=? and u.is_active and t.token_family_id=? and t.revoked_at is null and t.expires_at>now())", claims.Subject, claims.ID).Scan(&active))
	if !active {
		fail(401, "SESSION_EXPIRED")
	}
	return claims.Subject
}
func profile(r Repo, id string) M {
	return r.one("select id,username,email,is_guest from users where id=?", id)
}
func (a *API) auth(c *C, r Repo, op string) Result {
	var id string
	family := uuid.NewString()
	now := a.now()
	c.SetSameSite(http.SameSiteStrictMode)
	switch op {
	case "me":
		return ok(profile(r, a.authorize(c, r)))
	case "refresh", "logout":
		if c.GetHeader("X-PO-CSRF") != "1" {
			fail(403, "CSRF")
		}
		raw, _ := c.Cookie("po_refresh")
		var revoked bool
		if r.row("select user_id,token_family_id,revoked_at is not null from refresh_tokens where token_hash=? and expires_at>now() for update", hashToken(raw)).Scan(&id, &family, &revoked) != nil {
			fail(401, "SESSION_EXPIRED")
		}
		if revoked || op == "logout" {
			r.exec("update refresh_tokens set revoked_at=now() where token_family_id=? and revoked_at is null", family)
			c.SetCookie("po_refresh", "", -1, "/api/v1/auth", "", a.secure, true)
			if revoked {
				return Result{Status: 401, Data: "TOKEN_REUSED"}
			}
			return Result{Status: 204}
		}
		r.exec("update refresh_tokens set revoked_at=now() where token_hash=?", hashToken(raw))
	case "guest":
		check(r.row("insert into users(username) values (?) returning id", "Guest-"+uuid.NewString()).Scan(&id))
	default:
		var in credentials
		a.input(c, &in)
		in.Email = strings.ToLower(in.Email)
		if len(in.Password) > 72 {
			fail(422, "PASSWORD_TOO_LONG")
		}
		if op == "login" {
			var hash string
			if r.row("select id,password_hash from users where email=? and is_active", in.Email).Scan(&id, &hash) != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(in.Password)) != nil {
				fail(401, "BAD_CREDENTIALS")
			}
		} else {
			if in.Username == "" {
				fail(422, "USERNAME_REQUIRED")
			}
			hash, e := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
			check(e)
			if op == "upgrade" {
				id = a.authorize(c, r)
				if r.exec("update users set username=?,email=?,password_hash=?,is_guest=false where id=? and is_guest", in.Username, in.Email, string(hash), id) != 1 {
					fail(409, "ALREADY_REGISTERED")
				}
				r.exec("update refresh_tokens set revoked_at=now() where user_id=? and revoked_at is null", id)
			} else {
				check(r.row("insert into users(username,email,password_hash,is_guest) values(?,?,?,false) returning id", in.Username, in.Email, string(hash)).Scan(&id))
			}
		}
	}
	if r.exec("update users set last_login_at=now() where id=? and is_active", id) != 1 {
		fail(401, "INACTIVE")
	}
	r.exec("insert into game_settings(user_id) values(?) on conflict do nothing", id)
	token := make([]byte, 32)
	_, e := rand.Read(token)
	check(e)
	raw := hex.EncodeToString(token)
	r.exec("insert into refresh_tokens(user_id,token_hash,token_family_id,expires_at) values(?,?,?,?)", id, hashToken(raw), family, now.Add(30*24*time.Hour))
	access, e := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.RegisteredClaims{Subject: id, ID: family, Issuer: "po-pending", ExpiresAt: jwt.NewNumericDate(now.Add(10 * time.Minute))}).SignedString(a.secret)
	check(e)
	c.SetCookie("po_refresh", raw, 2592000, "/api/v1/auth", "", a.secure, true)
	result := ok(M{"access_token": access, "user": profile(r, id)})
	if op == "guest" || op == "register" {
		result.Status = 201
	}
	return result
}
