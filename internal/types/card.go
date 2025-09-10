package types

type Link struct {
	Label string `json:"label"`
	Href  string `json:"href"`
	Icon  string `json:"icon,omitempty"`
}

type Card struct {
	ID     string `json:"id,omitempty"`  // server-assigned (b64url of key/name)
	Key    string `json:"key,omitempty"` // preferred unique slug (email/handle)
	Name   string `json:"name"`
	Role   string `json:"role,omitempty"`
	Avatar string `json:"avatar,omitempty"` // URL or data URL
	Links  []Link `json:"links,omitempty"`
}
