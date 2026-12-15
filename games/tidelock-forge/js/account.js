/* Tidelock Forge — optional player accounts.
   Username + password sign-in through Supabase Auth (plain REST, no SDK).
   A player's save (best watch + resumable run) lives in their own user
   metadata, so it follows the username to any device. The game stays fully
   playable as a guest when accounts are off or the network is down. */
(function () {
  "use strict";
  var CFG = window.TL_CLOUD || {};
  var LS_SESSION = "tidelock.account", LS_SAVE = "tidelock.account.save";
  var USER_RE = /^[a-z0-9_]{3,16}$/;
  var EMAIL_DOMAIN = "players.tidelock.app";
  var A = {
    configured: !!(CFG.url && CFG.key), ready: false, user: null, session: null, save: null, lastError: "",
    _listeners: [], _queue: Promise.resolve()
  };

  function base() { return String(CFG.url || "").replace(/\/+$/, ""); }
  function cleanName(n) { return String(n == null ? "" : n).trim().toLowerCase(); }
  function emailFor(name) { return "u_" + name + "@" + EMAIL_DOMAIN; }
  function readLS(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function writeLS(k, v) {
    try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function emit() {
    for (var i = 0; i < A._listeners.length; i++) { try { A._listeners[i](A); } catch (e) {} }
  }

  function api(path, opt, token) {
    opt = opt || {};
    var headers = { "apikey": CFG.key, "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    return fetch(base() + path, {
      method: opt.method || "GET", headers: headers,
      body: opt.body ? JSON.stringify(opt.body) : undefined
    }).catch(function () {
      var e = new Error("Could not reach the account server. Check your connection and try again.");
      e.net = true; throw e;
    }).then(function (res) {
      return res.text().then(function (txt) {
        var data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
        if (!res.ok) {
          var msg = (data && (data.msg || data.error_description || data.message || (typeof data.error === "string" ? data.error : ""))) || ("Account server error (" + res.status + ")");
          var err = new Error(msg); err.status = res.status;
          err.code = (data && (data.error_code || data.code)) || "";
          throw err;
        }
        return data;
      });
    });
  }

  function explain(err, mode) {
    if (!err) return "Something went wrong. Try again.";
    if (err.net) return err.message;
    var m = String(err.message || ""), c = String(err.code || "");
    if (/invalid login|invalid credentials/i.test(m) || c === "invalid_credentials") return "Wrong username or password.";
    if (err.status === 429 || /rate limit|too many/i.test(m)) return "Too many tries. Wait a minute, then try again.";
    if (/already registered|already been registered|user_already_exists/i.test(m) || c === "user_already_exists") return "That username is taken. Sign in with it, or pick another name.";
    if (c === "weak_password" || (/password/i.test(m) && /least|short|weak/i.test(m))) return "Use a password with at least 6 characters.";
    if (mode === "up" && err.status === 422) return "That username or password was not accepted. Use 3–16 letters, numbers or _ for the name, and 6+ characters for the password.";
    return m || "Account request failed. Try again.";
  }

  function readSaveFromUser(u) {
    return (u && u.user_metadata && u.user_metadata.tl_save && typeof u.user_metadata.tl_save === "object") ? u.user_metadata.tl_save : null;
  }
  function usernameFromUser(u) {
    var m = (u && u.user_metadata) || {};
    if (m.username) return String(m.username);
    var em = (u && u.email) || "";
    var re = new RegExp("@" + EMAIL_DOMAIN.replace(/\./g, "\\.") + "$");
    return em.replace(/^u_/, "").replace(re, "") || "keeper";
  }
  function adopt(res) {
    var u = res && (res.user || res);
    if (!u || !u.id) throw new Error("Account server sent no user.");
    A.session = {
      access_token: res.access_token || (A.session && A.session.access_token) || "",
      refresh_token: res.refresh_token || (A.session && A.session.refresh_token) || "",
      expires_at: res.expires_at || (Math.floor(Date.now() / 1000) + (res.expires_in || 3600)),
      user: { id: u.id, username: usernameFromUser(u) }
    };
    A.user = A.session.user;
    var sv = readSaveFromUser(u);
    if (sv) { A.save = sv; writeLS(LS_SAVE, sv); }
    writeLS(LS_SESSION, A.session);
  }
  function setSignedOut() {
    A.session = null; A.user = null; A.save = null;
    writeLS(LS_SESSION, null); writeLS(LS_SAVE, null);
  }
  function ensure() {
    if (!A.session) return Promise.resolve(null);
    var now = Math.floor(Date.now() / 1000);
    if (A.session.expires_at && A.session.expires_at - 120 > now) return Promise.resolve(A.session);
    if (!A.session.refresh_token) return Promise.resolve(A.session);
    return api("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: A.session.refresh_token } })
      .then(function (res) { adopt(res); return A.session; })
      .catch(function (err) {
        if (err && err.status >= 400 && err.status < 500) { setSignedOut(); emit(); return null; }
        return A.session;
      });
  }

  A.init = function (onChange) {
    if (typeof onChange === "function") A._listeners.push(onChange);
    if (!A.configured) { A.ready = true; emit(); return Promise.resolve(A); }
    var s = readLS(LS_SESSION);
    if (!s || !s.access_token || !s.user) { A.ready = true; emit(); return Promise.resolve(A); }
    A.session = s; A.user = s.user; A.save = readLS(LS_SAVE);
    return ensure().then(function (sess) {
      if (!sess) return null;
      return api("/auth/v1/user", { method: "GET" }, sess.access_token).then(function (u) {
        A.user = { id: u.id, username: usernameFromUser(u) };
        A.session.user = A.user; writeLS(LS_SESSION, A.session);
        var sv = readSaveFromUser(u);
        if (sv) { A.save = sv; writeLS(LS_SAVE, sv); }
        A.lastError = "";
      }, function (err) {
        if (err && (err.status === 401 || err.status === 403)) setSignedOut();
        else A.lastError = err && err.message ? err.message : "Offline";
      });
    }).then(function () { A.ready = true; emit(); return A; }, function () { A.ready = true; emit(); return A; });
  };

  A.signUp = function (username, password) {
    if (!A.configured) return Promise.reject(new Error("Accounts are not switched on for this copy."));
    var name = cleanName(username);
    if (!USER_RE.test(name)) return Promise.reject(new Error("Use 3–16 letters, numbers or _ for the username."));
    if (!password || String(password).length < 6) return Promise.reject(new Error("Use a password with at least 6 characters."));
    if (String(password).length > 72) return Promise.reject(new Error("Keep the password under 73 characters."));
    A.lastError = "";
    return api("/auth/v1/signup", { method: "POST", body: { email: emailFor(name), password: String(password), data: { username: name } } })
      .then(function (res) {
        if (res && res.access_token) {
          adopt(res);
          if (!A.save) A.save = { v: 1 };
          emit(); return A.user;
        }
        if (res && res.identities && res.identities.length === 0) throw new Error("That username is taken. Sign in with it, or pick another name.");
        throw new Error("The account needs an email step on this server. The site owner must turn off “Confirm email” in the account project.");
      }, function (err) { throw new Error(explain(err, "up")); });
  };

  A.signIn = function (username, password) {
    if (!A.configured) return Promise.reject(new Error("Accounts are not switched on for this copy."));
    var name = cleanName(username);
    if (!USER_RE.test(name)) return Promise.reject(new Error("Use 3–16 letters, numbers or _ for the username."));
    if (!password) return Promise.reject(new Error("Enter your password."));
    A.lastError = "";
    return api("/auth/v1/token?grant_type=password", { method: "POST", body: { email: emailFor(name), password: String(password) } })
      .then(function (res) { adopt(res); emit(); return A.user; }, function (err) { throw new Error(explain(err, "in")); });
  };

  A.signOut = function () {
    var tok = A.session && A.session.access_token;
    setSignedOut(); A.lastError = ""; emit();
    if (tok) api("/auth/v1/logout", { method: "POST" }, tok).catch(function () {});
    return Promise.resolve();
  };

  /* Queue a save change: mutator(save) edits a copy, the result is stored locally
     at once and pushed to the signed-in account. Resolves to the saved blob. */
  A.updateSave = function (mutator) {
    if (!A.user) return Promise.resolve(null);
    A._queue = A._queue.then(function () {
      if (!A.user) return null;
      var cur = A.save ? JSON.parse(JSON.stringify(A.save)) : { v: 1 };
      var next = mutator(cur) || cur;
      next.v = 1; next.updatedAt = Date.now();
      A.save = next; writeLS(LS_SAVE, next); emit();
      return ensure().then(function (sess) {
        if (!sess || !A.user) return null;
        return api("/auth/v1/user", { method: "PUT", body: { data: { username: A.user.username, tl_save: next } } }, sess.access_token).then(function (u) {
          var sv = readSaveFromUser(u);
          if (sv) { A.save = sv; writeLS(LS_SAVE, sv); }
          A.lastError = ""; emit(); return A.save;
        });
      }).catch(function (err) {
        A.lastError = err && err.message ? err.message : "Save failed"; emit(); return null;
      });
    });
    return A._queue;
  };

  window.TLAccount = A;
})();
