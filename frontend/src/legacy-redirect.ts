// 迁移期根路径旧书签（例如站点根的 /lock 锁定文件书签）到本次发布前缀的兼容层。
//
// 映射规则只有一套，HTML 头部的内联引导脚本与两个页面入口都按同样的语义工作：
//   /                 -> /review-release/            （工作台概览，不会导到简报）
//   /index.html       -> /review-release/
//   /lock             -> /review-release/lock        （保留原业务模块）
//   /desk.html        -> /review-release/desk.html   （现场简报入口）
// 已经在发布前缀内的地址一律不干预，因此不会形成跳转环，也不会反复装载入口脚本。
//
// 跳转使用 location.replace：旧根地址不保留在浏览器历史里，后退/再次前进时
// 读到的都是前缀下实际可用的生产版本，而不是旧兼容页。

export const RELEASE_BASE: string = import.meta.env.BASE_URL || '/'

export function normalizePrefix(base: string): string {
  if (!base) return '/'
  let prefix = base.startsWith('/') ? base : `/${base}`
  if (prefix !== '/' && !prefix.endsWith('/')) prefix += '/'
  return prefix
}

/**
 * 计算旧根路径地址对应的新前缀地址。
 * 返回 null 表示当前地址已经位于发布前缀内，不需要兼容跳转。
 */
export function resolveLegacyTarget(
  pathname: string,
  search = '',
  hash = '',
  base: string = RELEASE_BASE,
): string | null {
  const prefix = normalizePrefix(base)
  const prefixRoot = prefix.slice(0, -1) // 去掉结尾斜杠，例如 /review-release

  // 前缀根地址缺少结尾斜杠时，规范化到带斜杠的前缀根（vue-router 的 base 按无尾斜杠匹配）。
  if (prefix !== '/' && pathname === prefixRoot) {
    return prefix + search + hash
  }

  // 已在发布前缀内（/review-release/...）：正常应用路由，兼容层退场。
  if (prefix === '/' || pathname.startsWith(prefix)) {
    return null
  }

  // 站点根的旧书签路径原样挂到前缀下，保留模块键与查询参数。
  let suffix = pathname.startsWith('/') ? pathname.slice(1) : pathname
  if (suffix === 'index.html') suffix = ''
  return prefix + suffix + search + hash
}

/**
 * 若当前文档来自根路径旧入口，则一次性 replace 到前缀下的等价地址。
 * 返回是否触发了兼容跳转；调用方据此可以不再启动当前页面的应用逻辑。
 */
export function installLegacyRedirect(loc: Location = window.location): boolean {
  if (typeof window === 'undefined' || typeof loc === 'undefined') return false
  const target = resolveLegacyTarget(loc.pathname, loc.search, loc.hash)
  if (!target || target === loc.pathname + loc.search + loc.hash) return false
  window.location.replace(target)
  return true
}
