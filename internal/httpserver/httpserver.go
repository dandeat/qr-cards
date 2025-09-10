package httpserver

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"path/filepath" // <-- add this
	"strings"

	"github.com/dandeat/qr-cards/internal/storage"
	"github.com/dandeat/qr-cards/internal/types"
	"github.com/labstack/echo/v4"
	"github.com/skip2/go-qrcode"
)

type Server struct {
	E *echo.Echo
	S storage.Store
}

func New(s storage.Store, staticDir string) *Server {
	e := echo.New()
	srv := &Server{E: e, S: s}

	// ---------- Static UI ----------
	// HTML entry points
	e.File("/", filepath.Join(staticDir, "index.html"))
	e.File("/manager", filepath.Join(staticDir, "index.html"))
	e.File("/card", filepath.Join(staticDir, "card.html"))
	e.File("/favicon.ico", filepath.Join(staticDir, "favicon.ico"))

	// Static folders (so /js/manager.js is served)
	e.Static("/js", filepath.Join(staticDir, "js"))
	e.Static("/css", filepath.Join(staticDir, "css"))
	// (optional) serve any other assets you might add (images/fonts)
	e.Static("/assets", staticDir)

	// Pretty route -> same viewer
	e.GET("/qr-card/:id", func(c echo.Context) error {
		return c.File(filepath.Join(staticDir, "card.html"))
	})

	// ---------- API ----------
	g := e.Group("/api")
	g.GET("/cards", srv.listCards)
	g.GET("/cards/:id", srv.getCard)
	g.POST("/cards", srv.createOrUpdate)
	g.PUT("/cards/:id", srv.updateByID)
	g.DELETE("/cards/:id", srv.deleteCard)

	// QR (PNG)
	e.GET("/qr/:id.png", srv.qrPNG)

	return srv
}

func b64url(s string) string {
	if s == "" {
		return ""
	}
	enc := base64.RawURLEncoding.EncodeToString([]byte(s))
	return enc
}

func chooseID(c types.Card) string {
	// prefer key; else name; already b64url for stability
	raw := strings.TrimSpace(c.Key)
	if raw == "" {
		raw = strings.TrimSpace(c.Name)
	}
	return b64url(raw)
}

func (s *Server) listCards(c echo.Context) error {
	arr, err := s.S.List()
	if err != nil {
		return c.NoContent(http.StatusInternalServerError)
	}
	return c.JSON(http.StatusOK, arr)
}

func (s *Server) getCard(c echo.Context) error {
	id := c.Param("id")
	card, err := s.S.Get(id)
	if err != nil {
		return c.NoContent(http.StatusNotFound)
	}
	return c.JSON(http.StatusOK, card)
}

func (s *Server) createOrUpdate(c echo.Context) error {
	var in types.Card
	if err := json.NewDecoder(c.Request().Body).Decode(&in); err != nil {
		return c.String(http.StatusBadRequest, "invalid json")
	}
	if strings.TrimSpace(in.Name) == "" && strings.TrimSpace(in.Key) == "" {
		return c.String(http.StatusBadRequest, "name or key required")
	}
	if in.ID == "" {
		in.ID = chooseID(in)
	}
	out, err := s.S.Upsert(in)
	if err != nil {
		return c.NoContent(http.StatusInternalServerError)
	}
	return c.JSON(http.StatusOK, out)
}

func (s *Server) updateByID(c echo.Context) error {
	id := c.Param("id")
	var in types.Card
	if err := json.NewDecoder(c.Request().Body).Decode(&in); err != nil {
		return c.String(http.StatusBadRequest, "invalid json")
	}
	in.ID = id
	out, err := s.S.Upsert(in)
	if err != nil {
		return c.NoContent(http.StatusInternalServerError)
	}
	return c.JSON(http.StatusOK, out)
}

func (s *Server) deleteCard(c echo.Context) error {
	id := c.Param("id")
	if err := s.S.Delete(id); err != nil {
		return c.NoContent(http.StatusNotFound)
	}
	return c.NoContent(http.StatusNoContent)
}

func (s *Server) qrPNG(c echo.Context) error {
	id := c.Param("id")
	// viewer URL
	url := c.Scheme() + "://" + c.Request().Host + "/qr-card/" + id
	png, err := qrcode.Encode(url, qrcode.High, 256)
	if err != nil {
		return c.NoContent(http.StatusInternalServerError)
	}
	return c.Blob(http.StatusOK, "image/png", png)
}
