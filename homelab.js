/* Homelab launcher helpers. No hostnames live here: the desktop keeps them in localStorage. */
(function () {
  var KEY = "homelab";

  function tidyHost(value) {
    var raw = String(value == null ? "" : value).trim();
    var scheme = raw.match(/^(https?:\/\/)(.*)$/i);
    if (scheme) return scheme[1] + scheme[2].replace(/\/+$/, "");
    return raw.replace(/\/+$/, "");
  }

  /* Build the tab URL for one service. A typed scheme is kept; otherwise http:// is added.
     Trailing slashes come off. Port 80 stays off the URL (AdGuard); any other port replaces
     one the user typed, because each service listens on its own port. */
  function serviceUrl(host, port) {
    var raw = tidyHost(host);
    if (!raw || /[\u0000-\u0020<>"'\\]/.test(raw)) return "";
    var explicit = /^https?:\/\//i.test(raw);
    var base = explicit ? raw : "http://" + raw;
    var url;
    try {
      url = new URL(base);
    } catch (err) {
      return "";
    }
    if (url.username || url.password) return "";
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (!url.hostname) return "";
    url.search = "";
    url.hash = "";
    url.pathname = "";
    var n = Number(port);
    if (n && n !== 80) {
      if (n < 1 || n > 65535 || n !== Math.floor(n)) return "";
      url.port = String(n);
    } else {
      url.port = "";
    }
    return url.href.replace(/\/+$/, "");
  }

  function normalize(data) {
    return {
      unlocked: !!(data && data.unlocked === true),
      mode: data && data.mode === "lan" ? "lan" : "tailscale",
      tailscaleHost: data && typeof data.tailscaleHost === "string" ? data.tailscaleHost : "",
      lanHost: data && typeof data.lanHost === "string" ? data.lanHost : ""
    };
  }

  function activeHost(state) {
    var s = normalize(state);
    return s.mode === "lan" ? s.lanHost : s.tailscaleHost;
  }

  window.BoombibuHomelab = {
    KEY: KEY,
    tidyHost: tidyHost,
    serviceUrl: serviceUrl,
    normalize: normalize,
    activeHost: activeHost
  };
})();
