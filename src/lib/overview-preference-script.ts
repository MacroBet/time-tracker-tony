/** Fixed parser-time script. The page supplies only a React-escaped storage-key attribute. */
export const overviewPreferenceScript = `(function (script) {
  if (!script || location.pathname !== "/overview" || script.dataset.navigating) return;
  var url = new URL(location.href);
  if (url.searchParams.has("projectId") || url.searchParams.has("recentProject")) return;
  var recent = "";
  try { recent = localStorage.getItem(script.dataset.preferenceKey) || ""; } catch {}
  url.searchParams.set("recentProject", recent.length <= 512 ? recent : "");
  script.dataset.navigating = "true";
  location.replace(url.pathname + url.search + url.hash);
})(document.currentScript);`;
