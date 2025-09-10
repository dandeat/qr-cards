package filestore

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sync"

	"github.com/dandeat/qr-cards/internal/types"
)

type FileStore struct {
	path string
	mu   sync.RWMutex
	list []types.Card
}

func New(path string) (*FileStore, error) {
	fs := &FileStore{path: path}
	if err := fs.load(); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			// create empty file later on first save
			return fs, nil
		}
		return nil, err
	}
	return fs, nil
}

func (s *FileStore) load() error {
	s.mu.Lock()
	defer s.mu.Unlock()

	b, err := os.ReadFile(s.path)
	if err != nil {
		return err
	}
	var arr []types.Card
	if err := json.Unmarshal(b, &arr); err != nil {
		return err
	}
	s.list = arr
	return nil
}

func (s *FileStore) persistLocked() error {
	dir := filepath.Dir(s.path)
	_ = os.MkdirAll(dir, 0o755)

	buf := &bytes.Buffer{}
	enc := json.NewEncoder(buf)
	enc.SetIndent("", "  ")
	if err := enc.Encode(s.list); err != nil {
		return err
	}

	tmp := s.path + ".tmp"
	if err := os.WriteFile(tmp, buf.Bytes(), 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, s.path)
}

func (s *FileStore) List() ([]types.Card, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]types.Card, len(s.list))
	copy(out, s.list)
	return out, nil
}

func (s *FileStore) Get(id string) (*types.Card, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for i := range s.list {
		if s.list[i].ID == id {
			c := s.list[i]
			return &c, nil
		}
	}
	return nil, os.ErrNotExist
}

func (s *FileStore) Upsert(c types.Card) (*types.Card, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	// replace if exists
	for i := range s.list {
		if s.list[i].ID == c.ID {
			s.list[i] = c
			if err := s.persistLocked(); err != nil {
				return nil, err
			}
			cc := s.list[i]
			return &cc, nil
		}
	}
	// new
	s.list = append(s.list, c)
	if err := s.persistLocked(); err != nil {
		return nil, err
	}
	cc := c
	return &cc, nil
}

func (s *FileStore) Delete(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	j := -1
	for i := range s.list {
		if s.list[i].ID == id {
			j = i
			break
		}
	}
	if j == -1 {
		return os.ErrNotExist
	}
	s.list = append(s.list[:j], s.list[j+1:]...)
	return s.persistLocked()
}
