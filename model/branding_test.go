package model

import (
	"testing"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// The branding default must fill absent rows and nothing else. The failure this
// guards against is a restart silently reverting an administrator's own name or
// logo back to the fork's — a change that would be invisible until someone
// looked at the site.
func TestEnsureStarPostBrandingFillsOnlyAbsentRows(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:branding_test?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&Option{}); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	previousDB := DB
	DB = db
	t.Cleanup(func() { DB = previousDB })

	// An install where the administrator already renamed the site and kept the
	// stock logo value as an empty string.
	if err := DB.Create(&Option{Key: "SystemName", Value: "我的站点"}).Error; err != nil {
		t.Fatalf("seed SystemName: %v", err)
	}
	if err := DB.Create(&Option{Key: "Logo", Value: ""}).Error; err != nil {
		t.Fatalf("seed Logo: %v", err)
	}

	if err := EnsureStarPostBranding(); err != nil {
		t.Fatalf("EnsureStarPostBranding: %v", err)
	}

	for key, want := range map[string]string{
		"SystemName": "我的站点", // set by the admin: untouched
		"Logo":       "",     // explicitly empty: still untouched
	} {
		var option Option
		if err := DB.Where(&Option{Key: key}).First(&option).Error; err != nil {
			t.Fatalf("read %s: %v", key, err)
		}
		if option.Value != want {
			t.Errorf("%s = %q, want %q", key, option.Value, want)
		}
	}
}

func TestEnsureStarPostBrandingSeedsAFreshDatabase(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:branding_fresh?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&Option{}); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	previousDB := DB
	DB = db
	t.Cleanup(func() { DB = previousDB })

	if err := EnsureStarPostBranding(); err != nil {
		t.Fatalf("EnsureStarPostBranding: %v", err)
	}

	for key, want := range map[string]string{
		"SystemName": StarPostSystemName,
		"Logo":       StarPostLogo,
	} {
		var option Option
		if err := DB.Where(&Option{Key: key}).First(&option).Error; err != nil {
			t.Fatalf("read %s: %v", key, err)
		}
		if option.Value != want {
			t.Errorf("%s = %q, want %q", key, option.Value, want)
		}
	}

	// Running twice must not duplicate or change anything.
	if err := EnsureStarPostBranding(); err != nil {
		t.Fatalf("second run: %v", err)
	}
	var count int64
	if err := DB.Model(&Option{}).Where("key IN ?", []string{"SystemName", "Logo"}).Count(&count).Error; err != nil {
		t.Fatalf("count: %v", err)
	}
	if count != 2 {
		t.Errorf("option rows = %d, want 2", count)
	}
}
