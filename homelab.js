/* Homelab launcher helpers. No hostnames live here: the desktop keeps them in localStorage. */
(function () {
  var KEY = "homelab";

  function tidyHost(value) {
    var raw = String(value == null ? "" : value).trim();
    var scheme = raw.match(/^(https?:\/\/)(.*)$/i);
    if (scheme) return scheme[1] + scheme[2].replace(/\/+$/, "");
    return raw.replace(/\/+$/, "");
  }

  /* Hostname or IP only, for the RustDesk ID server. No scheme, port, path, or password. */
  function hostForCopy(value) {
    var raw = tidyHost(value);
    if (!raw || /[\u0000-\u0020<>"'\\]/.test(raw)) return "";
    var base = /^https?:\/\//i.test(raw) ? raw : "http://" + raw;
    var url;
    try {
      url = new URL(base);
    } catch (err) {
      return "";
    }
    if (url.username || url.password) return "";
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.hostname || "";
  }

  /* Tailscale Serve HTTPS: a MagicDNS name, or an explicit https:// host, and only in
     Tailscale mode. LAN keeps the plain service ports unless the host itself is https://. */
  function serveHttps(host, mode) {
    if (mode === "lan") return false;
    var raw = tidyHost(host);
    if (!raw) return false;
    if (/^https:\/\//i.test(raw)) return true;
    return /\.ts\.net$/i.test(hostForCopy(raw));
  }

  /* Build the tab URL for one service. A typed scheme is kept; otherwise http:// is added.
     Trailing slashes come off. Ports 80 and 443 stay off the URL; any other port replaces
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
    if (n && n !== 80 && !(url.protocol === "https:" && n === 443)) {
      if (n < 1 || n > 65535 || n !== Math.floor(n)) return "";
      url.port = String(n);
    } else {
      url.port = "";
    }
    return url.href.replace(/\/+$/, "");
  }

  /* httpPort is used for plain HTTP. httpsPort is the Tailscale Serve port (443 stays off the URL). */
  function serviceLink(host, mode, httpPort, httpsPort) {
    var raw = tidyHost(host);
    var serve = serveHttps(raw, mode);
    var port = Number(serve ? httpsPort : httpPort);
    var input = raw;
    if (serve) {
      var name = hostForCopy(raw);
      input = name ? "https://" + name : "";
    }
    var url = serviceUrl(input, port);
    return {
      url: url,
      port: port,
      https: url.indexOf("https://") === 0
    };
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
    hostForCopy: hostForCopy,
    serveHttps: serveHttps,
    serviceUrl: serviceUrl,
    serviceLink: serviceLink,
    normalize: normalize,
    activeHost: activeHost
  };
})();
