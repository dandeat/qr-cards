package main

import (
	"log"
	"os"

	"github.com/dandeat/qr-cards/internal/httpserver"
	"github.com/dandeat/qr-cards/internal/storage/filestore"
	"github.com/labstack/echo/v4/middleware"
)

func main() {
	staticDir := getEnv("STATIC_DIR", "web")
	dataPath := getEnv("DATA_PATH", "data/qr-cards.json")
	addr := getEnv("ADDR", ":8080")

	store, err := filestore.New(dataPath)
	if err != nil {
		log.Fatal(err)
	}

	s := httpserver.New(store, staticDir)
	s.E.HideBanner = true
	s.E.Use(middleware.Recover())
	s.E.Use(middleware.Logger())

	log.Printf("Serving UI at http://localhost%s", addr)
	if err := s.E.Start(addr); err != nil {
		log.Fatal(err)
	}
}

func getEnv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
