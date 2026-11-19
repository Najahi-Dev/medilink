// Collapsed (icon-only) desktop sidebar. The choice lives in localStorage; `data-sidebar="collapsed"`
// on <html> switches the styles in components/app-shell/sidebar-rail.css, which apply only inside the desktop
// sidebar (marked `data-rail`). SIDEBAR_SCRIPT runs in <head> before paint, so there's no jump.

export const SIDEBAR_KEY = "medilink-sidebar";

export const SIDEBAR_SCRIPT = `(function(){try{if(localStorage.getItem("${SIDEBAR_KEY}")==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(_){}})();`;

export function isSidebarCollapsed() {
  return typeof document !== "undefined" && document.documentElement.dataset.sidebar === "collapsed";
}

export function setSidebarCollapsed(collapsed: boolean) {
  const root = document.documentElement;
  if (collapsed) root.dataset.sidebar = "collapsed";
  else delete root.dataset.sidebar;
  try {
    if (collapsed) localStorage.setItem(SIDEBAR_KEY, "collapsed");
    else localStorage.removeItem(SIDEBAR_KEY);
  } catch {
    // Storage blocked: it still applies for this page.
  }
}
