var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// node_modules/@capacitor/core/dist/index.js
var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp, SystemBarsStyle, SystemBarType, SystemBarsPluginWeb, SystemBars;
var init_dist = __esm({
  "node_modules/@capacitor/core/dist/index.js"() {
    (function(ExceptionCode2) {
      ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
      ExceptionCode2["Unavailable"] = "UNAVAILABLE";
    })(ExceptionCode || (ExceptionCode = {}));
    CapacitorException = class extends Error {
      constructor(message, code, data) {
        super(message);
        this.message = message;
        this.code = code;
        this.data = data;
      }
    };
    getPlatformId = (win) => {
      var _a, _b;
      if (win === null || win === void 0 ? void 0 : win.androidBridge) {
        return "android";
      } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
        return "ios";
      } else {
        return "web";
      }
    };
    createCapacitor = (win) => {
      const capCustomPlatform = win.CapacitorCustomPlatform || null;
      const cap = win.Capacitor || {};
      const Plugins = cap.Plugins = cap.Plugins || {};
      const getPlatform = () => {
        return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
      };
      const isNativePlatform = () => getPlatform() !== "web";
      const isPluginAvailable = (pluginName) => {
        const plugin = registeredPlugins.get(pluginName);
        if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
          return true;
        }
        if (getPluginHeader(pluginName)) {
          return true;
        }
        return false;
      };
      const getPluginHeader = (pluginName) => {
        var _a;
        return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
      };
      const handleError = (err) => win.console.error(err);
      const registeredPlugins = /* @__PURE__ */ new Map();
      const registerPlugin2 = (pluginName, jsImplementations = {}) => {
        const registeredPlugin = registeredPlugins.get(pluginName);
        if (registeredPlugin) {
          console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
          return registeredPlugin.proxy;
        }
        const platform = getPlatform();
        const pluginHeader = getPluginHeader(pluginName);
        let jsImplementation;
        const loadPluginImplementation = async () => {
          if (!jsImplementation && platform in jsImplementations) {
            jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
          } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
            jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
          }
          return jsImplementation;
        };
        const createPluginMethod = (impl, prop) => {
          var _a, _b;
          if (pluginHeader) {
            const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
            if (methodHeader) {
              if (methodHeader.rtype === "promise") {
                return (options) => cap.nativePromise(pluginName, prop.toString(), options);
              } else {
                return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
              }
            } else if (impl) {
              return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
            }
          } else if (impl) {
            return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
          } else {
            throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
          }
        };
        const createPluginMethodWrapper = (prop) => {
          let remove;
          const wrapper = (...args) => {
            const p = loadPluginImplementation().then((impl) => {
              const fn = createPluginMethod(impl, prop);
              if (fn) {
                const p2 = fn(...args);
                remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                return p2;
              } else {
                throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
              }
            });
            if (prop === "addListener") {
              p.remove = async () => remove();
            }
            return p;
          };
          wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
          Object.defineProperty(wrapper, "name", {
            value: prop,
            writable: false,
            configurable: false
          });
          return wrapper;
        };
        const addListener = createPluginMethodWrapper("addListener");
        const removeListener = createPluginMethodWrapper("removeListener");
        const addListenerNative = (eventName, callback) => {
          const call = addListener({ eventName }, callback).then((callbackId) => callbackId);
          const remove = async () => {
            const callbackId = await call;
            await removeListener({
              eventName,
              callbackId
            });
          };
          const p = new Promise((resolve) => call.then(() => resolve({ remove })));
          p.remove = async () => {
            console.warn(`Using addListener() without 'await' is deprecated.`);
            await remove();
          };
          return p;
        };
        const proxy = new Proxy({}, {
          get(_, prop) {
            switch (prop) {
              // https://github.com/facebook/react/issues/20030
              case "$$typeof":
                return void 0;
              case "toJSON":
                return () => ({});
              case "addListener":
                return pluginHeader ? addListenerNative : addListener;
              case "removeListener":
                return removeListener;
              default:
                return createPluginMethodWrapper(prop);
            }
          }
        });
        Plugins[pluginName] = proxy;
        registeredPlugins.set(pluginName, {
          name: pluginName,
          proxy,
          platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
        });
        return proxy;
      };
      if (!cap.convertFileSrc) {
        cap.convertFileSrc = (filePath) => filePath;
      }
      cap.getPlatform = getPlatform;
      cap.handleError = handleError;
      cap.isNativePlatform = isNativePlatform;
      cap.isPluginAvailable = isPluginAvailable;
      cap.registerPlugin = registerPlugin2;
      cap.Exception = CapacitorException;
      cap.DEBUG = !!cap.DEBUG;
      cap.isLoggingEnabled = !!cap.isLoggingEnabled;
      return cap;
    };
    initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
    Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
    registerPlugin = Capacitor.registerPlugin;
    WebPlugin = class {
      constructor() {
        this.listeners = {};
        this.retainedEventArguments = {};
        this.windowListeners = {};
      }
      addListener(eventName, listenerFunc) {
        let firstListener = false;
        const listeners = this.listeners[eventName];
        if (!listeners) {
          this.listeners[eventName] = [];
          firstListener = true;
        }
        this.listeners[eventName].push(listenerFunc);
        const windowListener = this.windowListeners[eventName];
        if (windowListener && !windowListener.registered) {
          this.addWindowListener(windowListener);
        }
        if (firstListener) {
          this.sendRetainedArgumentsForEvent(eventName);
        }
        const remove = async () => this.removeListener(eventName, listenerFunc);
        const p = Promise.resolve({ remove });
        return p;
      }
      async removeAllListeners() {
        this.listeners = {};
        for (const listener in this.windowListeners) {
          this.removeWindowListener(this.windowListeners[listener]);
        }
        this.windowListeners = {};
      }
      notifyListeners(eventName, data, retainUntilConsumed) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          if (retainUntilConsumed) {
            let args = this.retainedEventArguments[eventName];
            if (!args) {
              args = [];
            }
            args.push(data);
            this.retainedEventArguments[eventName] = args;
          }
          return;
        }
        listeners.forEach((listener) => listener(data));
      }
      hasListeners(eventName) {
        var _a;
        return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
      }
      registerWindowListener(windowEventName, pluginEventName) {
        this.windowListeners[pluginEventName] = {
          registered: false,
          windowEventName,
          pluginEventName,
          handler: (event) => {
            this.notifyListeners(pluginEventName, event);
          }
        };
      }
      unimplemented(msg = "not implemented") {
        return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
      }
      unavailable(msg = "not available") {
        return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
      }
      async removeListener(eventName, listenerFunc) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          return;
        }
        const index = listeners.indexOf(listenerFunc);
        if (index !== -1) {
          this.listeners[eventName].splice(index, 1);
        }
        if (!this.listeners[eventName].length) {
          this.removeWindowListener(this.windowListeners[eventName]);
        }
      }
      addWindowListener(handle2) {
        window.addEventListener(handle2.windowEventName, handle2.handler);
        handle2.registered = true;
      }
      removeWindowListener(handle2) {
        if (!handle2) {
          return;
        }
        window.removeEventListener(handle2.windowEventName, handle2.handler);
        handle2.registered = false;
      }
      sendRetainedArgumentsForEvent(eventName) {
        const args = this.retainedEventArguments[eventName];
        if (!args) {
          return;
        }
        delete this.retainedEventArguments[eventName];
        args.forEach((arg) => {
          this.notifyListeners(eventName, arg);
        });
      }
    };
    encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
    decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
    CapacitorCookiesPluginWeb = class extends WebPlugin {
      async getCookies() {
        const cookies = document.cookie;
        const cookieMap = {};
        cookies.split(";").forEach((cookie) => {
          if (cookie.length <= 0)
            return;
          let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
          key = decode(key).trim();
          value = decode(value).trim();
          cookieMap[key] = value;
        });
        return cookieMap;
      }
      async setCookie(options) {
        try {
          const encodedKey = encode(options.key);
          const encodedValue = encode(options.value);
          const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
          const path = (options.path || "/").replace("path=", "");
          const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
          document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async deleteCookie(options) {
        try {
          document.cookie = `${options.key}=; Max-Age=0`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearCookies() {
        try {
          const cookies = document.cookie.split(";") || [];
          for (const cookie of cookies) {
            document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
          }
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearAllCookies() {
        try {
          await this.clearCookies();
        } catch (error) {
          return Promise.reject(error);
        }
      }
    };
    CapacitorCookies = registerPlugin("CapacitorCookies", {
      web: () => new CapacitorCookiesPluginWeb()
    });
    readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = reader.result;
        resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(blob);
    });
    normalizeHttpHeaders = (headers = {}) => {
      const originalKeys = Object.keys(headers);
      const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
      const normalized = loweredKeys.reduce((acc, key, index) => {
        acc[key] = headers[originalKeys[index]];
        return acc;
      }, {});
      return normalized;
    };
    buildUrlParams = (params, shouldEncode = true) => {
      if (!params)
        return null;
      const output = Object.entries(params).reduce((accumulator, entry) => {
        const [key, value] = entry;
        let encodedValue;
        let item;
        if (Array.isArray(value)) {
          item = "";
          value.forEach((str) => {
            encodedValue = shouldEncode ? encodeURIComponent(str) : str;
            item += `${key}=${encodedValue}&`;
          });
          item.slice(0, -1);
        } else {
          encodedValue = shouldEncode ? encodeURIComponent(value) : value;
          item = `${key}=${encodedValue}`;
        }
        return `${accumulator}&${item}`;
      }, "");
      return output.substr(1);
    };
    buildRequestInit = (options, extra = {}) => {
      const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
      const headers = normalizeHttpHeaders(options.headers);
      const type = headers["content-type"] || "";
      if (typeof options.data === "string") {
        output.body = options.data;
      } else if (type.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(options.data || {})) {
          params.set(key, value);
        }
        output.body = params.toString();
      } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
        const form = new FormData();
        if (options.data instanceof FormData) {
          options.data.forEach((value, key) => {
            form.append(key, value);
          });
        } else {
          for (const key of Object.keys(options.data)) {
            form.append(key, options.data[key]);
          }
        }
        output.body = form;
        const headers2 = new Headers(output.headers);
        headers2.delete("content-type");
        output.headers = headers2;
      } else if (type.includes("application/json") || typeof options.data === "object") {
        output.body = JSON.stringify(options.data);
      }
      return output;
    };
    CapacitorHttpPluginWeb = class extends WebPlugin {
      /**
       * Perform an Http request given a set of options
       * @param options Options to build the HTTP request
       */
      async request(options) {
        const requestInit = buildRequestInit(options, options.webFetchExtra);
        const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
        const url = urlParams ? `${options.url}?${urlParams}` : options.url;
        const response = await fetch(url, requestInit);
        const contentType = response.headers.get("content-type") || "";
        let { responseType = "text" } = response.ok ? options : {};
        if (contentType.includes("application/json")) {
          responseType = "json";
        }
        let data;
        let blob;
        switch (responseType) {
          case "arraybuffer":
          case "blob":
            blob = await response.blob();
            data = await readBlobAsBase64(blob);
            break;
          case "json":
            data = await response.json();
            break;
          case "document":
          case "text":
          default:
            data = await response.text();
        }
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return {
          data,
          headers,
          status: response.status,
          url: response.url
        };
      }
      /**
       * Perform an Http GET request given a set of options
       * @param options Options to build the HTTP request
       */
      async get(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
      }
      /**
       * Perform an Http POST request given a set of options
       * @param options Options to build the HTTP request
       */
      async post(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
      }
      /**
       * Perform an Http PUT request given a set of options
       * @param options Options to build the HTTP request
       */
      async put(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
      }
      /**
       * Perform an Http PATCH request given a set of options
       * @param options Options to build the HTTP request
       */
      async patch(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
      }
      /**
       * Perform an Http DELETE request given a set of options
       * @param options Options to build the HTTP request
       */
      async delete(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
      }
    };
    CapacitorHttp = registerPlugin("CapacitorHttp", {
      web: () => new CapacitorHttpPluginWeb()
    });
    (function(SystemBarsStyle2) {
      SystemBarsStyle2["Dark"] = "DARK";
      SystemBarsStyle2["Light"] = "LIGHT";
      SystemBarsStyle2["Default"] = "DEFAULT";
    })(SystemBarsStyle || (SystemBarsStyle = {}));
    (function(SystemBarType2) {
      SystemBarType2["StatusBar"] = "StatusBar";
      SystemBarType2["NavigationBar"] = "NavigationBar";
    })(SystemBarType || (SystemBarType = {}));
    SystemBarsPluginWeb = class extends WebPlugin {
      async setStyle() {
        this.unavailable("not available for web");
      }
      async setAnimation() {
        this.unavailable("not available for web");
      }
      async show() {
        this.unavailable("not available for web");
      }
      async hide() {
        this.unavailable("not available for web");
      }
    };
    SystemBars = registerPlugin("SystemBars", {
      web: () => new SystemBarsPluginWeb()
    });
  }
});

// node_modules/@capacitor/preferences/dist/esm/web.js
var web_exports = {};
__export(web_exports, {
  PreferencesWeb: () => PreferencesWeb
});
var PreferencesWeb;
var init_web = __esm({
  "node_modules/@capacitor/preferences/dist/esm/web.js"() {
    init_dist();
    PreferencesWeb = class extends WebPlugin {
      constructor() {
        super(...arguments);
        this.group = "CapacitorStorage";
      }
      async configure({ group }) {
        if (typeof group === "string") {
          this.group = group;
        }
      }
      async get(options) {
        const value = this.impl.getItem(this.applyPrefix(options.key));
        return { value };
      }
      async set(options) {
        this.impl.setItem(this.applyPrefix(options.key), options.value);
      }
      async remove(options) {
        this.impl.removeItem(this.applyPrefix(options.key));
      }
      async keys() {
        const keys = this.rawKeys().map((k) => k.substring(this.prefix.length));
        return { keys };
      }
      async clear() {
        for (const key of this.rawKeys()) {
          this.impl.removeItem(key);
        }
      }
      async migrate() {
        var _a;
        const migrated = [];
        const existing = [];
        const oldprefix = "_cap_";
        const keys = Object.keys(this.impl).filter((k) => k.indexOf(oldprefix) === 0);
        for (const oldkey of keys) {
          const key = oldkey.substring(oldprefix.length);
          const value = (_a = this.impl.getItem(oldkey)) !== null && _a !== void 0 ? _a : "";
          const { value: currentValue } = await this.get({ key });
          if (typeof currentValue === "string") {
            existing.push(key);
          } else {
            await this.set({ key, value });
            migrated.push(key);
          }
        }
        return { migrated, existing };
      }
      async removeOld() {
        const oldprefix = "_cap_";
        const keys = Object.keys(this.impl).filter((k) => k.indexOf(oldprefix) === 0);
        for (const oldkey of keys) {
          this.impl.removeItem(oldkey);
        }
      }
      get impl() {
        return window.localStorage;
      }
      get prefix() {
        return this.group === "NativeStorage" ? "" : `${this.group}.`;
      }
      rawKeys() {
        return Object.keys(this.impl).filter((k) => k.indexOf(this.prefix) === 0);
      }
      applyPrefix(key) {
        return this.prefix + key;
      }
    };
  }
});

// node_modules/@capacitor/local-notifications/dist/esm/web.js
var web_exports2 = {};
__export(web_exports2, {
  LocalNotificationsWeb: () => LocalNotificationsWeb
});
var LocalNotificationsWeb;
var init_web2 = __esm({
  "node_modules/@capacitor/local-notifications/dist/esm/web.js"() {
    init_dist();
    LocalNotificationsWeb = class extends WebPlugin {
      constructor() {
        super(...arguments);
        this.pending = [];
        this.deliveredNotifications = [];
        this.hasNotificationSupport = () => {
          if (!("Notification" in window) || !Notification.requestPermission) {
            return false;
          }
          if (Notification.permission !== "granted") {
            try {
              new Notification("");
            } catch (e) {
              if (e instanceof Error && e.name === "TypeError") {
                return false;
              }
            }
          }
          return true;
        };
      }
      async getDeliveredNotifications() {
        const deliveredSchemas = [];
        for (const notification of this.deliveredNotifications) {
          const deliveredSchema = {
            title: notification.title,
            id: parseInt(notification.tag),
            body: notification.body
          };
          deliveredSchemas.push(deliveredSchema);
        }
        return {
          notifications: deliveredSchemas
        };
      }
      async removeDeliveredNotifications(delivered) {
        for (const toRemove of delivered.notifications) {
          const found = this.deliveredNotifications.find((n) => n.tag === String(toRemove.id));
          found === null || found === void 0 ? void 0 : found.close();
          this.deliveredNotifications = this.deliveredNotifications.filter(() => !found);
        }
      }
      async removeDeliveredNotificationsById(options) {
        for (const id of options.ids) {
          const found = this.deliveredNotifications.find((n) => n.tag === String(id));
          found === null || found === void 0 ? void 0 : found.close();
          this.deliveredNotifications = this.deliveredNotifications.filter((n) => n !== found);
        }
      }
      async removeAllDeliveredNotifications() {
        for (const notification of this.deliveredNotifications) {
          notification.close();
        }
        this.deliveredNotifications = [];
      }
      async getByIds(options) {
        const ids = options.ids.map((id) => String(id));
        const scheduled = this.pending.filter((n) => ids.includes(String(n.id)));
        const delivered = this.deliveredNotifications.filter((n) => ids.includes(n.tag)).map((n) => this.deliveredToSchema(n));
        return { notifications: [...scheduled, ...delivered] };
      }
      async getAll(options) {
        const scheduled = [...this.pending];
        const delivered = this.deliveredNotifications.map((n) => this.deliveredToSchema(n));
        if ((options === null || options === void 0 ? void 0 : options.state) === "SCHEDULED") {
          return { notifications: scheduled };
        }
        if ((options === null || options === void 0 ? void 0 : options.state) === "TRIGGERED") {
          return { notifications: delivered };
        }
        return { notifications: [...scheduled, ...delivered] };
      }
      deliveredToSchema(notification) {
        return {
          title: notification.title,
          id: parseInt(notification.tag),
          body: notification.body
        };
      }
      async createChannel() {
        throw this.unimplemented("Not implemented on web.");
      }
      async deleteChannel() {
        throw this.unimplemented("Not implemented on web.");
      }
      async listChannels() {
        throw this.unimplemented("Not implemented on web.");
      }
      async schedule(options) {
        if (!this.hasNotificationSupport()) {
          throw this.unavailable("Notifications not supported in this browser.");
        }
        for (const notification of options.notifications) {
          this.sendNotification(notification);
        }
        return {
          notifications: options.notifications.map((notification) => ({
            id: notification.id
          }))
        };
      }
      async update(options) {
        if (!this.hasNotificationSupport()) {
          throw this.unavailable("Notifications not supported in this browser.");
        }
        const updated = [];
        for (const notification of options.notifications) {
          const index = this.pending.findIndex((n) => n.id === notification.id);
          if (index === -1) {
            continue;
          }
          this.pending.splice(index, 1);
          this.sendNotification(notification);
          updated.push(notification);
        }
        return {
          notifications: updated.map((notification) => ({ id: notification.id }))
        };
      }
      async getPending() {
        return {
          notifications: this.pending
        };
      }
      async cancelAll() {
        this.pending = [];
      }
      async registerActionTypes() {
        throw this.unimplemented("Not implemented on web.");
      }
      async cancel(pending) {
        this.pending = this.pending.filter((notification) => !pending.notifications.find((n) => n.id === notification.id));
      }
      async areEnabled() {
        const { display } = await this.checkPermissions();
        return {
          value: display === "granted"
        };
      }
      async changeExactNotificationSetting() {
        throw this.unimplemented("Not implemented on web.");
      }
      async checkExactNotificationSetting() {
        throw this.unimplemented("Not implemented on web.");
      }
      async requestPermissions() {
        if (!this.hasNotificationSupport()) {
          throw this.unavailable("Notifications not supported in this browser.");
        }
        const display = this.transformNotificationPermission(await Notification.requestPermission());
        return { display };
      }
      async checkPermissions() {
        if (!this.hasNotificationSupport()) {
          throw this.unavailable("Notifications not supported in this browser.");
        }
        const display = this.transformNotificationPermission(Notification.permission);
        return { display };
      }
      transformNotificationPermission(permission) {
        switch (permission) {
          case "granted":
            return "granted";
          case "denied":
            return "denied";
          default:
            return "prompt";
        }
      }
      sendPending() {
        var _a;
        const toRemove = [];
        const now = (/* @__PURE__ */ new Date()).getTime();
        for (const notification of this.pending) {
          if (((_a = notification.schedule) === null || _a === void 0 ? void 0 : _a.at) && notification.schedule.at.getTime() <= now) {
            this.buildNotification(notification);
            toRemove.push(notification);
          }
        }
        this.pending = this.pending.filter((notification) => !toRemove.find((n) => n === notification));
      }
      sendNotification(notification) {
        var _a;
        if ((_a = notification.schedule) === null || _a === void 0 ? void 0 : _a.at) {
          const diff = notification.schedule.at.getTime() - (/* @__PURE__ */ new Date()).getTime();
          this.pending.push(notification);
          setTimeout(() => {
            this.sendPending();
          }, diff);
          return;
        }
        this.buildNotification(notification);
      }
      buildNotification(notification) {
        const localNotification = new Notification(notification.title, {
          body: notification.body,
          tag: String(notification.id)
        });
        localNotification.addEventListener("click", this.onClick.bind(this, notification), false);
        localNotification.addEventListener("show", this.onShow.bind(this, notification), false);
        localNotification.addEventListener("close", () => {
          this.deliveredNotifications = this.deliveredNotifications.filter(() => !this);
        }, false);
        this.deliveredNotifications.push(localNotification);
        return localNotification;
      }
      onClick(notification) {
        const data = {
          actionId: "tap",
          notification
        };
        this.notifyListeners("localNotificationActionPerformed", data);
      }
      onShow(notification) {
        this.notifyListeners("localNotificationReceived", notification);
      }
    };
  }
});

// www/app.js
init_dist();

// www/storage.js
init_dist();

// node_modules/@capacitor/preferences/dist/esm/index.js
init_dist();
var Preferences = registerPlugin("Preferences", {
  web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.PreferencesWeb())
});

// www/schedule.mjs
var weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function localParts(now, zone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute), day: weekdays.indexOf(p.weekday) };
}
function minute(s) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw Error("Use HH:MM");
  return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
}
function dateNum(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error("Invalid date");
  let t = Date.parse(s + "T00:00:00Z");
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw Error("Invalid date");
  return t / 864e5;
}
function timeLabel(m) {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
function rng(seed) {
  let h = 2166136261;
  for (const c of seed) {
    h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  }
  return (max) => {
    h += 1831565813;
    let t = h;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) % max;
  };
}
function validate(e) {
  if (typeof e.title !== "string" || !e.title.trim() || e.title.length > 100) throw Error("Enter a title (up to 100 characters).");
  dateNum(e.start);
  if (e.end && dateNum(e.end) < dateNum(e.start)) throw Error("End must not precede start.");
  if (!Array.isArray(e.days) || !e.days.length || e.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw Error("Choose at least one weekday.");
  if (!Number.isInteger(e.cycle) || e.cycle < 1 || e.cycle > 12 || !Array.isArray(e.weeks) || !e.weeks.length || e.weeks.some((w) => !Number.isInteger(w) || w < 1 || w > e.cycle)) throw Error("Choose valid active weeks (1\u201312).");
  if (e.mode === "fixed") {
    if (!Array.isArray(e.times) || !e.times.length || e.times.length > 24) throw Error("Choose 1\u201324 times.");
    e.times.forEach(minute);
  } else if (e.mode === "random") {
    const a = minute(e.from), b = minute(e.to);
    if (b < a || !Number.isInteger(e.count) || e.count < 1 || e.count > 24 || !Number.isInteger(e.gap) || e.gap < 1 || e.gap > 720 || (e.count - 1) * e.gap > b - a) throw Error("Random window cannot fit that many reminders with that gap.");
  } else throw Error("Choose a timing mode.");
  if (e.description !== void 0 && (typeof e.description !== "string" || e.description.length > 500)) throw Error("Use up to 500 characters for the description.");
  return e;
}
function plan(e, date, day) {
  if (!e.enabled || date < e.start || e.end && date > e.end || !e.days.includes(day)) return [];
  const week = Math.floor((dateNum(date) - dateNum(e.start)) / 7) % e.cycle + 1;
  if (!e.weeks.includes(week)) return [];
  let times;
  if (e.mode === "fixed") times = [...new Set(e.times.map(minute))].sort((a, b) => a - b);
  else {
    const random = rng(e.id + ":" + date), a = minute(e.from), b = minute(e.to), space = b - a - (e.count - 1) * e.gap;
    const offsets = Array.from({ length: e.count }, () => random(space + 1)).sort((a2, b2) => a2 - b2);
    times = offsets.map((v, i) => a + v + i * e.gap);
  }
  const body = e.description?.trim() || "";
  return times.map((m) => ({ id: `${e.id}:${date}:${m}`, experimentId: e.id, title: e.title, body, minute: m, time: timeLabel(m), date }));
}

// www/notifications.js
init_dist();

// node_modules/@capacitor/local-notifications/dist/esm/index.js
init_dist();

// node_modules/@capacitor/local-notifications/dist/esm/definitions.js
var Weekday;
(function(Weekday2) {
  Weekday2[Weekday2["Sunday"] = 1] = "Sunday";
  Weekday2[Weekday2["Monday"] = 2] = "Monday";
  Weekday2[Weekday2["Tuesday"] = 3] = "Tuesday";
  Weekday2[Weekday2["Wednesday"] = 4] = "Wednesday";
  Weekday2[Weekday2["Thursday"] = 5] = "Thursday";
  Weekday2[Weekday2["Friday"] = 6] = "Friday";
  Weekday2[Weekday2["Saturday"] = 7] = "Saturday";
})(Weekday || (Weekday = {}));

// node_modules/@capacitor/local-notifications/dist/esm/index.js
var LocalNotifications = registerPlugin("LocalNotifications", {
  web: () => Promise.resolve().then(() => (init_web2(), web_exports2)).then((m) => new m.LocalNotificationsWeb())
});

// www/notifications.js
var native = () => Capacitor.isNativePlatform();
function zonedDate(date, minute2, zone) {
  let stamp = Date.parse(date + "T00:00Z") + minute2 * 6e4;
  for (let i = 0; i < 4; i++) {
    const p = localParts(new Date(stamp), zone);
    const delta = (dateNum(date) - dateNum(p.date)) * 864e5 + (minute2 - p.minute) * 6e4;
    if (!delta) return new Date(stamp);
    stamp += delta;
  }
  return null;
}
async function setupNotifications(onReminderAction) {
  if (!native()) return;
  await LocalNotifications.addListener("localNotificationActionPerformed", ({ actionId, notification }) => {
    const id = notification?.extra?.reminderId;
    if (typeof id === "string" && id && ["done", "skipped"].includes(actionId)) {
      onReminderAction(id, actionId);
    }
  });
  await LocalNotifications.registerActionTypes({
    types: [{ id: "PROMPT", actions: [{ id: "done", title: "Done" }, { id: "skipped", title: "Skip" }] }]
  });
  await refreshNotifications();
}
var refreshQueue = Promise.resolve();
var queuedRefresh;
function refreshNotifications() {
  if (!native()) return Promise.resolve();
  if (!queuedRefresh) {
    queuedRefresh = refreshQueue.then(async () => {
      queuedRefresh = null;
      await reschedule(await load());
    });
    refreshQueue = queuedRefresh.catch(() => {
    });
  }
  return queuedRefresh;
}
async function reschedule(db) {
  const pending = await LocalNotifications.getPending();
  if (!db.notifications) {
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications });
    return;
  }
  if ((await LocalNotifications.checkPermissions()).display !== "granted") return;
  const now = Date.now(), today = localParts(/* @__PURE__ */ new Date(), db.zone).date;
  let list = [];
  for (let i = 0; i < 60; i++) {
    const date = new Date(Date.parse(today + "T12:00Z") + i * 864e5).toISOString().slice(0, 10);
    const day = (/* @__PURE__ */ new Date(date + "T12:00Z")).getUTCDay();
    for (const e of db.experiments) for (const p of plan(e, date, day)) {
      const at = zonedDate(date, p.minute, db.zone);
      if (at && at.getTime() > now && !db.history.some((h) => h.id === p.id && ["done", "skipped"].includes(h.status))) list.push({ p, at });
    }
  }
  list.sort((a, b) => a.at - b.at);
  list = list.slice(0, 450);
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications });
  if (list.length) await LocalNotifications.schedule({ notifications: list.map(({ p, at }, i) => ({ id: i + 1, title: p.title, body: p.body, schedule: { at, allowWhileIdle: true }, actionTypeId: "PROMPT", extra: { reminderId: p.id } })) });
}
async function enableNotifications() {
  if (!native()) throw Error("Install the Android app to enable background reminders.");
  if ((await LocalNotifications.requestPermissions()).display !== "granted") throw Error("Allow notifications in Android settings.");
  await request("notifications", "POST", { enabled: true });
  await LocalNotifications.changeExactNotificationSetting();
}
async function disableNotifications() {
  await request("notifications", "POST", { enabled: false });
}
async function testNotification() {
  if (!native()) throw Error("Native notifications are unavailable in the browser preview.");
  if ((await LocalNotifications.checkPermissions()).display !== "granted") throw Error("Enable notifications first.");
  await LocalNotifications.schedule({ notifications: [{ id: 999999, title: "LifeLab test", body: "Your local notification arrived. No backend involved.", schedule: { at: new Date(Date.now() + 1e4), allowWhileIdle: true } }] });
}
async function notificationStatus() {
  if (!native()) return "Browser preview \u2014 background reminders are available only in the Android app.";
  const db = await load(), permission = await LocalNotifications.checkPermissions(), exact = await LocalNotifications.checkExactNotificationSetting(), pending = await LocalNotifications.getPending();
  return `${db.notifications ? "Enabled" : "Disabled"} \xB7 permission: ${permission.display} \xB7 exact alarms: ${exact.exact_alarm} \xB7 ${pending.notifications.length} reminders scheduled.`;
}

// www/categories.js
var categoryColors = Object.freeze({
  red: "#f38082",
  orange: "#f5ad72",
  yellow: "#e8d16f",
  green: "#8bd276",
  teal: "#65d4be",
  blue: "#7faef7",
  violet: "#ae9af7",
  pink: "#ed8dc8"
});

// www/storage.js
var KEY = "lifelab-local-v2";
function normalizeExperiment({ prompts, ...experiment }) {
  if (experiment.description === void 0) {
    experiment.description = (Array.isArray(prompts) ? prompts[0] : void 0) ?? "";
  }
  return experiment;
}
function validateCategory(data, categories) {
  const { id, color } = data;
  const name = typeof data.name === "string" ? data.name.trim() : "";
  if (!name || name.length > 40) throw Error("Enter a category name (up to 40 characters).");
  if (typeof color !== "string" || !Object.hasOwn(categoryColors, color)) throw Error("Choose a category color from the palette.");
  if (categories.some((category) => category.id !== id && category.name.toLowerCase() === name.toLowerCase())) {
    throw Error("A category with this name already exists.");
  }
  return { id, name, color };
}
function validateExperiment(data, categories) {
  const experiment = validate(normalizeExperiment(data));
  if (experiment.categoryId === void 0) return experiment;
  if (!categories.some((category) => category.id === experiment.categoryId)) throw Error("This category no longer exists.");
  return experiment;
}
function importCategories(data) {
  if (data === void 0) return [];
  if (!Array.isArray(data)) throw Error("Invalid categories in backup.");
  const categories = [];
  for (const category of data) {
    if (typeof category?.id !== "string" || !category.id.trim() || category.id.includes(":") || categories.some((item) => item.id === category.id)) {
      throw Error("Invalid category ID in backup.");
    }
    categories.push(validateCategory(category, categories));
  }
  return categories;
}
async function load() {
  const raw = Capacitor.isNativePlatform() ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
  if (!raw) return { zone: "Europe/Warsaw", categories: [], experiments: [], history: [], notifications: false };
  const db = JSON.parse(raw);
  return { categories: [], ...db, experiments: db.experiments.map(normalizeExperiment) };
}
async function save(db) {
  const value = JSON.stringify(db);
  if (Capacitor.isNativePlatform()) await Preferences.set({ key: KEY, value });
  else localStorage.setItem(KEY, value);
}
var queue = Promise.resolve();
function request(path, method = "GET", data) {
  const task = queue.then(() => handle(path, method, data));
  queue = task.catch(() => {
  });
  return task;
}
function withPlan(db) {
  const { date, day } = localParts(/* @__PURE__ */ new Date(), db.zone);
  return { ...db, date, plan: db.experiments.flatMap((experiment) => plan(experiment, date, day)).sort((a, b) => a.minute - b.minute) };
}
async function handle(path, method, data) {
  let db = await load();
  if (path === "state") return withPlan(db);
  if (path === "experiments" && method === "PATCH") {
    const index = db.experiments.findIndex((experiment2) => experiment2.id === data.id);
    if (index < 0) throw Error("This experiment no longer exists.");
    const experiment = validateExperiment(data, db.categories);
    const previous = db.experiments[index];
    const onlyCategoryChanged = experiment.categoryId !== previous.categoryId && Object.keys({ ...previous, ...experiment }).every(
      (key) => key === "categoryId" || JSON.stringify(previous[key]) === JSON.stringify(experiment[key])
    );
    db.experiments[index] = experiment;
    await save(db);
    return { experiment, reminders: onlyCategoryChanged ? void 0 : refreshNotifications() };
  }
  if (path === "categories" && method === "POST") {
    const index = db.categories.findIndex((category2) => category2.id === data.id);
    if (data.id !== void 0 && index < 0) throw Error("This category no longer exists.");
    const category = validateCategory({ ...data, id: data.id ?? crypto.randomUUID() }, db.categories);
    if (index < 0) db.categories.push(category);
    else db.categories[index] = category;
    await save(db);
    return category;
  }
  if (path === "settings") {
    localParts(/* @__PURE__ */ new Date(), data.zone);
    db.zone = data.zone;
  } else if (path === "experiments") {
    const e = validateExperiment({ ...data, id: data.id || crypto.randomUUID() }, db.categories);
    const idx = db.experiments.findIndex((x) => x.id === e.id);
    if (idx < 0) db.experiments.push(e);
    else db.experiments[idx] = e;
  } else if (path.startsWith("experiments/") && method === "DELETE") db.experiments = db.experiments.filter((e) => e.id !== path.split("/")[1]);
  else if (path === "history") {
    const { id, status } = data;
    if (!["done", "skipped"].includes(status)) throw Error("Invalid status");
    const [experimentId, date] = id.split(":");
    const experiment = db.experiments.find((item2) => item2.id === experimentId);
    const day = (/* @__PURE__ */ new Date(date + "T12:00:00Z")).getUTCDay();
    const item = experiment && plan(experiment, date, day).find((reminder) => reminder.id === id) || db.history.find((entry2) => entry2.id === id);
    if (!item) throw Error("Reminder not found");
    const entry = { ...item, status, at: (/* @__PURE__ */ new Date()).toISOString() };
    db.history = [entry, ...db.history.filter((item2) => item2.id !== id)];
    await save(db);
    return { entry, reminders: refreshNotifications() };
  } else if (path === "notifications") db.notifications = data.enabled;
  else if (path === "import") {
    if (!Array.isArray(data.experiments) || !Array.isArray(data.history)) throw Error("Invalid backup");
    localParts(/* @__PURE__ */ new Date(), data.zone);
    const categories = importCategories(data.categories);
    const experiments = data.experiments.map((e) => {
      if (typeof e.id !== "string" || !e.id || e.id.includes(":")) throw Error("Invalid experiment ID");
      return validateExperiment(e, categories);
    });
    const history2 = data.history.map((h) => {
      if (typeof h.id !== "string" || typeof h.title !== "string" || typeof h.body !== "string" || typeof h.date !== "string" || typeof h.time !== "string" || !["done", "skipped", "sent", "failed"].includes(h.status)) throw Error("Invalid history");
      return h;
    });
    db = { ...db, zone: data.zone, categories, experiments, history: history2 };
  } else throw Error("Unknown local operation");
  await save(db);
  await refreshNotifications();
  return { ok: true };
}

// www/app.js
var $ = (id) => document.getElementById(id);
var state = null;
var installEvent = null;
var currentTab = "today";
var elem = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== void 0) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
var btn = (text, fn, cls = "ghost") => {
  let b = elem("button", text, cls);
  b.type = "button";
  b.onclick = () => Promise.resolve().then(fn).catch((e) => notice(e.message));
  return b;
};
function notice(t) {
  $("status").textContent = t;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => $("status").textContent = "", 7e3);
}
function tab(name) {
  currentTab = name;
  document.querySelectorAll(".tab").forEach((section) => section.hidden = section.id !== name);
  document.querySelectorAll("nav button").forEach((button) => {
    if (button.dataset.tab === name) {
      button.setAttribute("aria-current", "page");
    } else button.removeAttribute("aria-current");
  });
  $("compose").hidden = name === "settings";
  if (name === "settings") pushStatus().catch((error) => notice(error.message));
  window.scrollTo(0, 0);
}
document.querySelectorAll("nav button").forEach((button) => {
  button.onclick = () => tab(button.dataset.tab);
});
var storedState;
var pendingEdits = /* @__PURE__ */ new Map();
var failedEdits = /* @__PURE__ */ new Map();
var pendingReminderActions = /* @__PURE__ */ new Map();
var failedReminderActions = /* @__PURE__ */ new Map();
function updateView() {
  state = pendingEdits.size ? withPlan({ ...storedState, experiments: storedState.experiments.map(
    (experiment) => pendingEdits.get(experiment.id) ?? experiment
  ) }) : storedState;
  if (pendingReminderActions.size) {
    const entries = [...pendingReminderActions.values()].map((action) => action.entry).filter(Boolean);
    state = { ...state, history: [
      ...entries,
      ...state.history.filter((entry) => !pendingReminderActions.get(entry.id)?.entry)
    ] };
  }
}
async function sync() {
  storedState = await request("state");
  updateView();
  render();
}
function renderExperimentEdit() {
  updateView();
  const focusedId = document.activeElement?.id;
  renderReminders();
  renderExperiments();
  if (focusedId) $(focusedId)?.focus({ preventScroll: true });
}
function queueExperimentEdit(data) {
  const { id } = data;
  pendingEdits.set(id, data);
  failedEdits.delete(id);
  request("experiments", "PATCH", data).then(({ experiment, reminders }) => {
    storedState = withPlan({ ...storedState, experiments: storedState.experiments.map(
      (item) => item.id === id ? experiment : item
    ) });
    if (pendingEdits.get(id) === data) {
      pendingEdits.delete(id);
      updateView();
    }
    if (reminders) watchReminderRefresh(reminders);
  }, (error) => {
    if (pendingEdits.get(id) !== data) return;
    pendingEdits.delete(id);
    failedEdits.set(id, { data, error });
    renderExperimentEdit();
    showBackgroundSaveError();
  });
  renderExperimentEdit();
}
var backgroundSaveError = $("backgroundSaveError");
var latestReminderRefresh;
var reminderFailure;
var activeSaveFailure;
function watchReminderRefresh(refresh) {
  if (latestReminderRefresh === refresh) return;
  latestReminderRefresh = refresh;
  refresh.then(() => {
    if (latestReminderRefresh === refresh) reminderFailure = null;
  }, (error) => {
    if (latestReminderRefresh !== refresh) return;
    reminderFailure = { error };
    showBackgroundSaveError();
  });
}
function showBackgroundSaveError() {
  if (document.querySelector("dialog[open]")) return;
  const failure = [...failedEdits.values(), ...failedReminderActions.values()].find((item) => !item.shown) || (reminderFailure?.shown ? null : reminderFailure);
  if (!failure) return;
  activeSaveFailure = failure;
  failure.shown = true;
  const { data, action, error } = failure;
  $("backgroundSaveTitle").textContent = data ? "Experiment changes could not be saved" : action ? "Reminder status could not be saved" : "Reminders could not be updated";
  $("backgroundSaveMessage").textContent = data ? data.title + ": " + error.message : action ? error.message : "Your changes were saved. " + error.message;
  $("reviewExperimentEdit").hidden = !data;
  backgroundSaveError.showModal();
}
$("dismissBackgroundSave").onclick = () => backgroundSaveError.close();
$("retryBackgroundSave").onclick = () => {
  const { data, action } = activeSaveFailure;
  backgroundSaveError.close();
  if (data) queueExperimentEdit(data);
  else if (action) markReminder(action.id, action.status);
  else watchReminderRefresh(refreshNotifications());
};
$("reviewExperimentEdit").onclick = () => {
  const { data } = activeSaveFailure;
  backgroundSaveError.close();
  edit(data);
};
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("close", showBackgroundSaveError);
});
function icon(name) {
  const symbol = elem("span", void 0, "icon icon-" + name);
  symbol.setAttribute("aria-hidden", "true");
  return symbol;
}
function categoryMark(category) {
  const mark = elem("span", void 0, category ? "category-dot" : "category-none");
  if (category) mark.style.setProperty("--category-color", categoryColors[category.color]);
  mark.setAttribute("aria-hidden", "true");
  return mark;
}
function empty(symbol, title, description) {
  const panel = elem("div", void 0, "empty-state");
  const mark = elem("div", void 0, "empty-mark");
  mark.append(icon(symbol));
  panel.append(mark, elem("h3", title), elem("p", description));
  return panel;
}
var openReminders = /* @__PURE__ */ new Set();
function selectedFilter(section) {
  return $(section).querySelector('[data-filter][aria-pressed="true"]').dataset.filter;
}
function bindFilters(section, renderList) {
  const buttons = $(section).querySelectorAll("[data-filter]");
  buttons.forEach((button) => {
    button.onclick = () => {
      buttons.forEach((control) => control.setAttribute("aria-pressed", String(control === button)));
      renderList();
    };
  });
}
function renderReminders() {
  const list = $("todayList");
  list.replaceChildren();
  const filter = selectedFilter("today");
  const logged = new Map(state.history.filter((entry) => entry.date === state.date && ["done", "skipped"].includes(entry.status)).map((entry) => [entry.id, entry]));
  const scheduled = state.plan.filter((reminder) => !logged.has(reminder.id));
  const reminders = filter === "scheduled" ? scheduled : [...logged.values()];
  if (filter === "all") reminders.push(...scheduled);
  reminders.sort((a, b) => a.time.localeCompare(b.time));
  const currentIds = /* @__PURE__ */ new Set([...state.plan.map((reminder) => reminder.id), ...logged.keys()]);
  for (const id of openReminders) {
    if (!currentIds.has(id)) openReminders.delete(id);
  }
  if (!reminders.length) {
    if (filter === "logged") {
      list.append(empty("check", "Nothing logged yet", "Completed and skipped reminders will appear here."));
    } else if (filter === "scheduled" && logged.size) {
      list.append(empty("clock", "You\u2019re caught up", "All of today\u2019s reminders have been logged."));
    } else {
      list.append(empty("calendar", "No reminders today", state.experiments.length ? "Check your experiments to see when they\u2019re scheduled." : "Create an experiment to schedule your first reminder."));
    }
    return;
  }
  const categoryById = new Map(state.categories.map((category) => [category.id, category]));
  const experimentCategories = new Map(state.experiments.map((experiment) => [
    experiment.id,
    categoryById.get(experiment.categoryId)
  ]));
  list.append(...reminders.map((reminder) => reminderRow(
    reminder,
    logged.get(reminder.id)?.status,
    experimentCategories.get(reminder.experimentId ?? reminder.id.split(":")[0])
  )));
}
function reminderRow(reminder, status, category) {
  const row = elem("article", void 0, "reminder-row");
  row.id = "reminder-" + reminder.id;
  const control = btn("", () => {
    const open = control.getAttribute("aria-expanded") === "false";
    control.setAttribute("aria-expanded", String(open));
    detail.hidden = !open;
    if (open) openReminders.add(reminder.id);
    else openReminders.delete(reminder.id);
  }, "item reminder-open");
  control.id = "expand-" + reminder.id;
  const mark = icon(status === "done" ? "check" : status === "skipped" ? "minus" : "clock");
  mark.classList.add("row-mark");
  if (status === "done") mark.classList.add("mark-done");
  const info = elem("span", void 0, "item-info");
  const title = elem("span", reminder.title, "item-title");
  const accessibleName = [reminder.title + " at " + reminder.time];
  if (category) {
    const indicator = elem("span", void 0, "reminder-category");
    indicator.append(categoryMark(category), elem("span", ", " + category.name, "sr-only"));
    title.append(indicator);
    accessibleName.push(category.name);
  }
  info.append(title);
  if (status) {
    const label = status === "done" ? "Completed" : "Skipped";
    info.append(elem("span", label, "row-preview"));
    accessibleName.push(label);
  }
  control.setAttribute("aria-label", accessibleName.join(", "));
  const time = elem("time", reminder.time, "time");
  time.dateTime = reminder.time;
  control.append(mark, info, time, icon("chevron"));
  const detail = elem("div", void 0, "reminder-detail");
  detail.id = "detail-" + reminder.id;
  detail.hidden = !openReminders.has(reminder.id);
  control.setAttribute("aria-controls", detail.id);
  control.setAttribute("aria-expanded", String(!detail.hidden));
  if (reminder.body) detail.append(elem("p", reminder.body, "description"));
  if (!status) {
    const actions = elem("div", void 0, "reminder-actions");
    const done = btn("Done", () => markReminder(reminder.id, "done"), "reminder-done");
    const skip = btn("Skip", () => markReminder(reminder.id, "skipped"), "reminder-skip");
    done.prepend(icon("check"));
    skip.prepend(icon("minus"));
    actions.append(done, skip);
    detail.append(actions);
  }
  if (status && !reminder.body) {
    control.removeAttribute("aria-expanded");
    control.removeAttribute("aria-controls");
    const summary = elem("div", void 0, "item reminder-open");
    summary.append(mark, info, time);
    row.append(summary);
  } else {
    row.append(control, detail);
  }
  return row;
}
bindFilters("today", renderReminders);
bindFilters("experiments", renderExperiments);
$("categoryFilter").onchange = renderExperiments;
function experimentSwitch(experiment) {
  const toggle = elem("label", void 0, "switch-row experiment-switch");
  const input = elem("input");
  input.type = "checkbox";
  input.setAttribute("role", "switch");
  input.setAttribute("aria-label", "Enable " + experiment.title);
  input.checked = experiment.enabled;
  input.onchange = async () => {
    input.disabled = true;
    try {
      await request("experiments", "POST", { ...experiment, enabled: input.checked });
      await sync();
      const target = $(input.id) || $("experiments").querySelector('[data-filter][aria-pressed="true"]');
      target.focus({ preventScroll: true });
    } catch (error) {
      input.checked = experiment.enabled;
      notice(error.message);
    } finally {
      input.disabled = false;
    }
  };
  input.id = "enabled-" + experiment.id;
  const track = elem("span", void 0, "switch-track");
  track.setAttribute("aria-hidden", "true");
  toggle.append(input, track);
  return toggle;
}
function renderExperiments() {
  const list = $("experimentList");
  list.replaceChildren();
  if (!state.experiments.length) {
    list.append(empty("flask", "No experiments yet", "Create an experiment to schedule reminders for something you want to try."));
    return;
  }
  const filter = selectedFilter("experiments");
  const categoryId = $("categoryFilter").value;
  const experiments = state.experiments.filter(
    (experiment) => (filter === "all" || experiment.enabled === (filter === "active")) && (!categoryId || experiment.categoryId === categoryId)
  );
  if (!experiments.length) {
    const title = filter === "active" ? "No active experiments" : filter === "paused" ? "No paused experiments" : "No experiments";
    list.append(categoryId ? empty("flask", title + " in this category", "Change the filters to see more experiments.") : empty("flask", title, "Choose All to see your full list."));
    return;
  }
  const categories = new Map(state.categories.map((category) => [category.id, category]));
  list.append(...experiments.map((experiment) => experimentRow(experiment, categories.get(experiment.categoryId))));
}
function experimentRow(experiment, category) {
  const row = elem("article", void 0, "item experiment-row");
  const lead = categoryMark(category);
  lead.classList.add("row-mark");
  const info = btn("", () => edit(experiment), "item-info experiment-open");
  info.id = "edit-" + experiment.id;
  const count = experiment.mode === "fixed" ? new Set(experiment.times).size : experiment.count;
  const starts = experiment.start > state.date ? "Starts " + shortDate(experiment.start) : "";
  info.setAttribute("aria-label", [
    "Edit " + experiment.title,
    category?.name,
    count + (count === 1 ? " reminder" : " reminders"),
    starts
  ].filter(Boolean).join(", "));
  const heading = elem("span", void 0, "experiment-heading");
  heading.append(elem("span", experiment.title, "experiment-title"));
  const metadata = [category?.name, starts].filter(Boolean).join(" \xB7 ");
  if (metadata) heading.append(elem("span", metadata, "row-preview"));
  info.append(heading);
  const reminders = elem("span", String(count), "experiment-reminder-count");
  reminders.append(icon("bell"));
  info.append(reminders);
  row.append(lead, info, experimentSwitch(experiment));
  return row;
}
function shortDate(date) {
  return new Intl.DateTimeFormat(document.documentElement.lang, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(/* @__PURE__ */ new Date(date + "T12:00Z"));
}
function render() {
  const date = $("date");
  date.dateTime = state.date;
  date.textContent = new Intl.DateTimeFormat(document.documentElement.lang, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  }).format(/* @__PURE__ */ new Date(state.date + "T12:00Z"));
  if (document.activeElement !== $("zone")) $("zone").value = state.zone;
  const focusedId = document.activeElement?.id;
  renderCategories();
  renderReminders();
  renderExperiments();
  if (focusedId) $(focusedId)?.focus({ preventScroll: true });
}
function markReminder(id, status) {
  const returnFocus = $("reminder-" + id)?.contains(document.activeElement);
  const item = state.plan.find((reminder) => reminder.id === id) || state.history.find((entry) => entry.id === id);
  const action = { id, status, entry: item && { ...item, status, at: (/* @__PURE__ */ new Date()).toISOString() } };
  pendingReminderActions.set(id, action);
  failedReminderActions.delete(id);
  request("history", "POST", { id, status }).then(({ entry, reminders }) => {
    storedState = { ...storedState, history: [entry, ...storedState.history.filter((item2) => item2.id !== id)] };
    if (pendingReminderActions.get(id) === action) {
      pendingReminderActions.delete(id);
      updateView();
      if (action.entry?.title !== entry.title || action.entry?.body !== entry.body) renderReminders();
    }
    watchReminderRefresh(reminders);
  }, (error) => {
    if (pendingReminderActions.get(id) !== action) return;
    pendingReminderActions.delete(id);
    failedReminderActions.set(id, { action, error });
    updateView();
    renderReminders();
    showBackgroundSaveError();
  });
  openReminders.delete(id);
  updateView();
  renderReminders();
  if (returnFocus) {
    const target = $("expand-" + id) || $("today").querySelector('[data-filter][aria-pressed="true"]');
    target.focus({ preventScroll: true });
  }
}
function consumeAction() {
  const q = new URLSearchParams(location.search), id = q.get("reminder"), action = q.get("action");
  if (id && ["done", "skipped"].includes(action)) {
    markReminder(id, action);
    history.replaceState({}, "", "/");
  }
}
var dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function chips(id, values, selected2, names) {
  const box = $(id);
  box.replaceChildren();
  for (const v of values) {
    let label = elem("label"), input = elem("input");
    input.type = "checkbox";
    input.value = v;
    input.checked = selected2.includes(v);
    label.append(input, document.createTextNode(names ? names[v] : String(v)));
    box.append(label);
  }
}
function selected(id) {
  return [...$(id).querySelectorAll("input:checked")].map((x) => Number(x.value));
}
function timeValues() {
  return [...$("times").querySelectorAll("input")].map((input) => input.value);
}
function renderTimes(values) {
  $("times").replaceChildren();
  values.forEach((value, index) => {
    const row = elem("div", void 0, "time-row"), label = elem("label"), input = elem("input");
    input.type = "time";
    input.value = value;
    input.required = true;
    label.append(elem("span", `Time ${index + 1}`, "sr-only"), input);
    const remove = btn("", () => {
      const next = timeValues();
      next.splice(index, 1);
      renderTimes(next);
      const inputs = $("times").querySelectorAll("input");
      (inputs[Math.min(index, inputs.length - 1)] || $("addTime")).focus();
      editorChanged();
    });
    remove.classList.add("icon-button");
    remove.setAttribute("aria-label", `Remove time ${index + 1}`);
    remove.title = `Remove time ${index + 1}`;
    remove.append(icon("minus"));
    row.append(label, remove);
    $("times").append(row);
  });
  $("addTime").disabled = values.length >= 24;
}
$("addTime").onclick = () => {
  renderTimes([...timeValues(), ""]);
  $("times").querySelector("div:last-child input").focus();
  editorChanged();
};
function mode() {
  const random = $("mode").value === "random";
  $("fixedFields").hidden = random;
  $("randomFields").hidden = !random;
  $("times").querySelectorAll("input").forEach((input) => input.disabled = random);
  $("randomFields").querySelectorAll("input").forEach((input) => input.disabled = !random);
}
$("mode").oninput = $("mode").onchange = mode;
$("cycle").oninput = () => {
  const count = Math.min(12, Math.max(1, Number($("cycle").value) || 1));
  const weeks = selected("weeks").filter((week) => week <= count);
  chips("weeks", Array.from({ length: count }, (_, index) => index + 1), weeks.length ? weeks : [1]);
};
var editorForm = $("editorForm");
var editorOptions = editorForm.querySelectorAll(".option-chip");
var categoryDialog = $("categoryDialog");
var editorCategoryList = $("editorCategoryList");
var editorCategoryId = "";
var categoryBeingEdited;
var categoryEditorEntry;
for (const [color, value] of Object.entries(categoryColors)) {
  const label = elem("label", void 0, "category-swatch");
  const input = elem("input");
  input.type = "radio";
  input.name = "categoryColor";
  input.value = color;
  input.required = true;
  input.setAttribute("aria-label", color[0].toUpperCase() + color.slice(1));
  input.title = input.getAttribute("aria-label");
  input.style.setProperty("--category-color", value);
  label.append(input);
  $("categoryPalette").append(label);
}
function categoryOption(name, value) {
  const option = elem("option", name);
  option.value = value;
  return option;
}
function categoryRow(category, action, trailingIcon) {
  const row = btn("", action, "ghost category-row");
  row.append(categoryMark(category), elem("span", category?.name ?? "No category", "category-name"), icon(trailingIcon));
  return row;
}
function setEditorCategory(id) {
  const category = state.categories.find((item) => item.id === id);
  editorCategoryId = category?.id ?? "";
  const mark = categoryMark(category);
  mark.id = "editorCategoryMark";
  $("editorCategoryMark").replaceWith(mark);
  $("toggleCategory").setAttribute("aria-label", "Category: " + (category?.name ?? "No category"));
  for (const row of editorCategoryList.children) {
    const selected2 = row.dataset.categoryId === editorCategoryId;
    row.setAttribute("aria-pressed", String(selected2));
    row.lastElementChild.hidden = !selected2;
  }
}
function renderCategories() {
  const categories = [...state.categories].sort((a, b) => a.name.localeCompare(b.name));
  const filter = $("categoryFilter");
  const filterId = filter.value;
  filter.replaceChildren(
    categoryOption("All categories", ""),
    ...categories.map((category) => categoryOption(category.name, category.id))
  );
  filter.value = categories.some((category) => category.id === filterId) ? filterId : "";
  filter.hidden = !categories.length;
  editorCategoryList.replaceChildren(...[null, ...categories].map((category) => {
    const id = category?.id ?? "";
    const row = categoryRow(category, () => {
      setEditorCategory(id);
      editorChanged();
    }, "check");
    row.id = "choose-category-" + id;
    row.dataset.categoryId = id;
    return row;
  }));
  setEditorCategory(editorCategoryId);
  const settings = $("categoryList");
  settings.replaceChildren(...categories.map((category) => {
    const edit2 = categoryRow(category, () => openCategoryDialog(category), "chevron");
    edit2.id = "edit-category-" + category.id;
    edit2.setAttribute("aria-label", "Edit category " + category.name);
    return edit2;
  }));
}
$("addSettingsCategory").onclick = () => openCategoryDialog();
$("addEditorCategory").onclick = () => openCategoryDialog(void 0, editorEntry);
function openCategoryDialog(category, entry = null) {
  categoryBeingEdited = category;
  categoryEditorEntry = entry;
  $("categoryDialogTitle").textContent = category ? "Edit category" : "New category";
  $("categoryName").value = category?.name ?? "";
  $("categoryError").hidden = true;
  categoryDialog.querySelectorAll('[name="categoryColor"]').forEach((input) => {
    input.checked = input.value === category?.color;
  });
  categoryDialog.showModal();
  $("categoryName").focus();
}
$("cancelCategory").onclick = () => categoryDialog.close();
categoryDialog.addEventListener("cancel", (event) => {
  if ($("saveCategory").disabled) event.preventDefault();
});
$("categoryForm").onsubmit = async (event) => {
  event.preventDefault();
  const save2 = $("saveCategory");
  if (save2.disabled) return;
  const cancel = $("cancelCategory");
  const error = $("categoryError");
  const edited = categoryBeingEdited;
  const entry = categoryEditorEntry;
  save2.disabled = cancel.disabled = true;
  error.hidden = true;
  try {
    const category = await request("categories", "POST", {
      id: edited?.id,
      name: $("categoryName").value,
      color: new FormData(event.currentTarget).get("categoryColor")
    });
    await sync();
    if (entry === categoryEditorEntry && edited === categoryBeingEdited && categoryDialog.open) {
      categoryDialog.close();
      if (entry && $("editor").open && entry === editorEntry) {
        setEditorCategory(category.id);
        $("choose-category-" + category.id)?.focus();
        editorChanged();
      } else if (!entry) {
        $("edit-category-" + category.id)?.focus();
      }
    }
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  } finally {
    save2.disabled = cancel.disabled = false;
  }
};
function showEditorOption(activeButton) {
  editorOptions.forEach((button) => {
    const open = button === activeButton;
    button.setAttribute("aria-expanded", String(open));
    $(button.getAttribute("aria-controls")).hidden = !open;
  });
}
editorOptions.forEach((button) => {
  button.onclick = () => {
    const open = button.getAttribute("aria-expanded") === "false";
    showEditorOption(open ? button : null);
    const panel = $(button.getAttribute("aria-controls"));
    const footer = editorForm.querySelector(".editor-actions");
    if (open && panel.getBoundingClientRect().top >= footer.getBoundingClientRect().top) {
      panel.scrollIntoView({ block: "start" });
    }
  };
});
var editorErrorField;
function clearEditorError() {
  $("editError").textContent = "";
  $("fieldError")?.remove();
  editorErrorField?.removeAttribute("aria-invalid");
  editorErrorField?.removeAttribute("aria-describedby");
  editorErrorField = null;
}
function showEditorError(message, field, focus = true) {
  if (!field) {
    $("editError").textContent = message;
    return;
  }
  const panel = field.closest(".form-group");
  if (focus && panel?.hidden) showEditorOption($(panel.getAttribute("aria-labelledby")));
  const error = elem("span", message, "field-error");
  error.id = "fieldError";
  error.setAttribute("role", "alert");
  const group = field.closest("#days, #weeks");
  const row = field.closest(".time-row, .field-heading");
  const anchor = group?.closest("fieldset") || row || field;
  anchor.after(error);
  editorErrorField = field;
  field.setAttribute("aria-invalid", "true");
  field.setAttribute("aria-describedby", error.id);
  if (focus) field.focus();
}
var submittedEditorDraft;
var editorEntry;
var deletingExperiment = false;
function editorChanged() {
  if ($("eid").value && !deletingExperiment) submitEditorEdit(false);
  else clearEditorError();
}
editorForm.addEventListener("input", editorChanged);
editorForm.addEventListener("change", editorChanged);
var editorReturnFocus = null;
function showEditorPage(open) {
  const editor = $("editor");
  if (open && !editor.open) {
    editor.showModal();
    editorForm.scrollTop = 0;
    $("editHeading").focus({ preventScroll: true });
  } else if (!open && editor.open) {
    if (categoryDialog.open) categoryDialog.close();
    editor.close();
    const target = editorReturnFocus?.isConnected ? editorReturnFocus : $(editorReturnFocus?.id) || $("compose");
    target?.focus({ preventScroll: true });
  }
}
function closeEditor() {
  if (!$("editor").open || deletingExperiment || !finishEditor()) return;
  if (history.state?.experimentEditor) history.back();
}
function finishEditor() {
  if ($("eid").value && !submitEditorEdit(true)) return false;
  showEditorPage(false);
  return true;
}
window.addEventListener("popstate", () => {
  if (!history.state?.experimentEditor && categoryDialog.open && categoryEditorEntry === editorEntry && $("editor").open) {
    categoryDialog.close();
    history.pushState(editorEntry, "", "#experiment-editor");
    $("addEditorCategory").focus();
    return;
  }
  if (history.state?.experimentEditor) {
    if (!$("editor").open) {
      const { experimentId } = history.state;
      const experiment = state.experiments.find((item) => item.id === experimentId);
      if (experimentId && !experiment) {
        history.replaceState(null, "", location.pathname + location.search);
      } else {
        edit(experiment, true);
      }
    }
    return;
  }
  if ($("editor").open && (deletingExperiment || !finishEditor())) {
    history.pushState(editorEntry, "", "#experiment-editor");
  }
});
function edit(experiment, restore = false) {
  const failed = failedEdits.get(experiment?.id);
  if (failed) experiment = failed.data;
  showEditorOption(null);
  $("deleteExperiment").hidden = !experiment;
  $("editHeading").textContent = experiment ? "Edit experiment" : "New experiment";
  $("saveExperiment").hidden = Boolean(experiment);
  $("eid").value = experiment?.id || "";
  $("title").value = experiment?.title || "";
  $("description").value = experiment?.description || "";
  setEditorCategory(experiment?.categoryId);
  $("mode").value = experiment?.mode || "fixed";
  renderTimes(experiment?.times?.length ? experiment.times : ["08:00"]);
  $("from").value = experiment?.from || "09:00";
  $("to").value = experiment?.to || "19:00";
  $("count").value = experiment?.count || 3;
  $("gap").value = experiment?.gap || 60;
  $("start").value = experiment?.start || state.date;
  $("end").value = experiment?.end || "";
  $("cycle").value = experiment?.cycle || 1;
  $("enabled").checked = experiment?.enabled ?? true;
  chips("days", [1, 2, 3, 4, 5, 6, 0], experiment?.days || [0, 1, 2, 3, 4, 5, 6], dayNames);
  chips("weeks", Array.from({ length: experiment?.cycle || 1 }, (_, index) => index + 1), experiment?.weeks || [1]);
  clearEditorError();
  mode();
  submittedEditorDraft = failed ? null : JSON.stringify(readEditor());
  editorReturnFocus = document.activeElement;
  editorEntry = {
    experimentEditor: true,
    experimentId: experiment?.id,
    returnTab: currentTab
  };
  history[restore ? "replaceState" : "pushState"](editorEntry, "", "#experiment-editor");
  showEditorPage(true);
}
$("compose").onclick = () => edit();
$("closeEditor").onclick = closeEditor;
$("deleteExperiment").onclick = async () => {
  const experiment = state.experiments.find((item) => item.id === $("eid").value);
  if (deletingExperiment || !experiment || !confirm("Delete " + experiment.title + "?")) return;
  deletingExperiment = true;
  try {
    await request("experiments/" + experiment.id, "DELETE");
    failedEdits.delete(experiment.id);
    $("eid").value = "";
    await sync();
    notice("Experiment deleted.");
  } catch (error) {
    $("editError").textContent = error.message;
    return;
  } finally {
    deletingExperiment = false;
  }
  closeEditor();
};
$("editor").addEventListener("cancel", (event) => {
  event.preventDefault();
  closeEditor();
});
function readEditor() {
  return {
    id: $("eid").value || void 0,
    title: $("title").value.trim(),
    description: $("description").value.trim(),
    categoryId: editorCategoryId || void 0,
    mode: $("mode").value,
    times: timeValues(),
    from: $("from").value,
    to: $("to").value,
    count: Number($("count").value),
    gap: Number($("gap").value),
    start: $("start").value,
    end: $("end").value,
    cycle: Number($("cycle").value),
    weeks: selected("weeks"),
    days: selected("days"),
    enabled: $("enabled").checked
  };
}
function validateEditor(data, focusErrors) {
  const invalid = [...editorForm.elements].find((field) => field.willValidate && !field.validity.valid);
  if (invalid) {
    const message = invalid.id === "title" ? "Enter an experiment name." : invalid.validationMessage;
    if (focusErrors) showEditorError(message, invalid);
    return false;
  }
  try {
    validateExperiment(data, state.categories);
    return true;
  } catch (error) {
    if (focusErrors) {
      let field;
      if (!data.title || data.title.length > 100) field = $("title");
      else if (data.end && data.end < data.start) field = $("end");
      else if (!data.days.length) field = $("days").querySelector("input");
      else if (!data.weeks.length) field = $("weeks").querySelector("input");
      else if (data.mode === "fixed" && !data.times.length) field = $("addTime");
      else if (data.mode === "random" && $("to").valueAsNumber - $("from").valueAsNumber < (data.count - 1) * data.gap * 6e4) field = $("to");
      showEditorError(error.message, field);
    }
    return false;
  }
}
function submitEditorEdit(focusErrors) {
  clearEditorError();
  const data = readEditor();
  if (!validateEditor(data, focusErrors)) return false;
  const draft = JSON.stringify(data);
  if (draft !== submittedEditorDraft) {
    submittedEditorDraft = draft;
    queueExperimentEdit(data);
  }
  return true;
}
editorForm.onsubmit = async (event) => {
  event.preventDefault();
  if ($("eid").value) {
    if (!deletingExperiment) submitEditorEdit(true);
    return;
  }
  const save2 = $("saveExperiment");
  if (save2.disabled) return;
  clearEditorError();
  const data = readEditor();
  if (!validateEditor(data, true)) return;
  save2.disabled = true;
  try {
    await request("experiments", "POST", data);
    await sync();
    closeEditor();
    notice("Experiment saved.");
  } catch (error) {
    showEditorError(error.message);
  } finally {
    save2.disabled = false;
  }
};
async function pushStatus() {
  const native2 = Capacitor.isNativePlatform();
  $("pushControls").hidden = $("pushHelp").hidden = !native2;
  $("pushStatus").textContent = native2 ? await notificationStatus() : "Background notifications are available in the Android app.";
}
$("enablePush").onclick = () => enableNotifications().then(pushStatus).catch((e) => notice(e.message));
$("disablePush").onclick = () => disableNotifications().then(pushStatus).catch((e) => notice(e.message));
$("testPush").onclick = () => testNotification().then(() => notice("Test scheduled in 10 seconds. Lock your phone now.")).catch((e) => notice(e.message));
$("zoneForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await request("settings", "POST", { zone: $("zone").value.trim() });
    await sync();
    notice("Time zone saved.");
  } catch (e2) {
    notice(e2.message);
  }
};
$("refresh").onclick = () => sync().catch((e) => notice(e.message));
$("export").onclick = async () => {
  try {
    const { zone, categories, experiments, history: history2 } = await request("state");
    const backup = JSON.stringify({ zone, categories, experiments, history: history2 }, null, 2);
    const url = URL.createObjectURL(new Blob([backup], { type: "application/json" }));
    const link = elem("a");
    link.href = url;
    link.download = "lifelab-backup.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1e3);
  } catch (error) {
    notice(error.message);
  }
};
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
  $("install").hidden = false;
});
$("install").onclick = async () => {
  if (installEvent) {
    await installEvent.prompt();
    installEvent = null;
    $("install").hidden = true;
  }
};
window.addEventListener("appinstalled", () => $("install").hidden = true);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) sync().catch((e) => notice(e.message));
});
window.addEventListener("storage", () => sync().catch((e) => notice(e.message)));
$("restore").onclick = () => $("import").click();
$("import").onchange = async (ev) => {
  try {
    const file = ev.target.files[0];
    if (!file) return;
    if (file.size > 2e6) throw Error("Backup is too large.");
    const data = JSON.parse(await file.text());
    if (!confirm("Replace local experiments, categories, and history with this backup?")) return;
    await request("import", "POST", data);
    await sync();
    notice("Backup restored.");
  } catch (e) {
    notice(e.message);
  } finally {
    ev.target.value = "";
  }
};
async function start() {
  await sync();
  $("app").hidden = false;
  if (history.state?.experimentEditor) {
    tab(history.state.returnTab || "today");
    edit(state.experiments.find((experiment) => experiment.id === history.state.experimentId), true);
  }
  consumeAction();
  await setupNotifications(markReminder);
}
start().catch((error) => notice(error.message));
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
