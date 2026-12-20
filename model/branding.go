package model

import (
	"errors"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

// 星驿的默认品牌。
//
// 站点名和 logo 在库里是普通 option，没写过就沿用二进制的内置默认值 ——
// 而内置默认值是上游的 "New API"。对星驿来说那不是「默认」，是「别人的名字」。
// 这里在启动时把这两条补进库：缺了就写，有了就一字不动。
//
// 为什么写进库而不是只改常量：管理员在「系统设置 → 站点」里看不到「当前值来自
// 哪里」，只改常量会让「恢复默认」把星驿名字又变回 New API；写进库之后，
// 后台显示的、接口返回的、备份带走的都是同一个值。
const (
	brandSystemNameOption = "SystemName"
	brandLogoOption       = "Logo"

	// 显示名与图形标识。图形放在 public/ 下，前端可当 logo 和 favicon 用。
	StarPostSystemName = "星驿 StarPost"
	StarPostLogo       = "/starpost-mark.svg"
)

// EnsureStarPostBranding writes the fork's own name and mark into the options
// table when they have never been set.
//
// Only an absent row is filled. An empty row is not filled either: setting the
// system name to "" is a deliberate act in the admin UI (the console then falls
// back to its own default), and overriding it here would undo that choice on
// every restart.
func EnsureStarPostBranding() error {
	if DB == nil {
		return errors.New("database is not initialized")
	}

	for _, item := range []struct{ key, value string }{
		{brandSystemNameOption, StarPostSystemName},
		{brandLogoOption, StarPostLogo},
	} {
		var existing Option
		err := DB.Where(&Option{Key: item.key}).First(&existing).Error
		if err == nil {
			// Present, whatever it holds. Someone decided this.
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err := DB.Create(&Option{Key: item.key, Value: item.value}).Error; err != nil {
			return err
		}
		common.SysLog("branding: set " + item.key + " to the StarPost default")
	}
	return nil
}
