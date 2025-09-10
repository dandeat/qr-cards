package storage

import "github.com/dandeat/qr-cards/internal/types"

type Store interface {
	List() ([]types.Card, error)
	Get(id string) (*types.Card, error)
	Upsert(c types.Card) (*types.Card, error)
	Delete(id string) error
}
