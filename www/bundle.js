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
    if (b < a || !Number.isInteger(e.count) || e.count < 1 || e.count > 24 || !Number.isInteger(e.gap) || e.gap < 1 || e.gap > 720 || (e.count - 1) * e.gap > b - a) throw Error("Random window cannot fit that many prompts with that gap.");
  } else throw Error("Choose a timing mode.");
  if (!Array.isArray(e.prompts) || !e.prompts.length || e.prompts.length > 100 || e.prompts.some((p) => typeof p !== "string" || !p.trim() || p.length > 500)) throw Error("Enter 1\u2013100 prompts, max 500 characters each.");
  return e;
}
function plan(e, date, day) {
  if (!e.enabled || date < e.start || e.end && date > e.end || !e.days.includes(day)) return [];
  const week = Math.floor((dateNum(date) - dateNum(e.start)) / 7) % e.cycle + 1;
  if (!e.weeks.includes(week)) return [];
  const random = rng(e.id + ":" + date);
  let times;
  if (e.mode === "fixed") times = [...new Set(e.times.map(minute))].sort((a, b) => a - b);
  else {
    const a = minute(e.from), b = minute(e.to), space = b - a - (e.count - 1) * e.gap;
    const offsets = Array.from({ length: e.count }, () => random(space + 1)).sort((a2, b2) => a2 - b2);
    times = offsets.map((v, i) => a + v + i * e.gap);
  }
  return times.map((m) => ({ id: `${e.id}:${date}:${m}`, experimentId: e.id, title: e.title, body: e.prompts[random(e.prompts.length)], minute: m, time: timeLabel(m), date }));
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
async function setupNotifications() {
  if (!native()) return;
  document.getElementById("previewNotice").hidden = true;
  await LocalNotifications.registerActionTypes({ types: [{ id: "PROMPT", actions: [{ id: "done", title: "Done" }, { id: "skipped", title: "Skip" }] }] });
  await LocalNotifications.addListener("localNotificationActionPerformed", async (e) => {
    if (["done", "skipped"].includes(e.actionId)) {
      await request("history", "POST", { id: e.notification.extra.reminderId, status: e.actionId });
      document.dispatchEvent(new Event("visibilitychange"));
    }
  });
  await reschedule(await load());
}
async function reschedule(db) {
  if (!native()) return;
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
  return `${db.notifications ? "Enabled" : "Disabled"} \xB7 permission: ${permission.display} \xB7 exact alarms: ${exact.exact_alarm} \xB7 ${pending.notifications.length} reminders scheduled. Reopen monthly to refresh the schedule.`;
}

// www/storage.js
var KEY = "lifelab-local-v2";
async function load() {
  const raw = Capacitor.isNativePlatform() ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : { zone: "Europe/Warsaw", experiments: [], history: [], notifications: false };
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
async function handle(path, method, data) {
  let db = await load();
  if (path === "state") {
    const now = localParts(/* @__PURE__ */ new Date(), db.zone);
    return { ...db, date: now.date, plan: db.experiments.flatMap((e) => plan(e, now.date, now.day)).sort((a, b) => a.minute - b.minute) };
  }
  if (path === "settings") {
    localParts(/* @__PURE__ */ new Date(), data.zone);
    db.zone = data.zone;
  } else if (path === "experiments") {
    const e = validate({ ...data, id: data.id || crypto.randomUUID() });
    const idx = db.experiments.findIndex((x) => x.id === e.id);
    if (idx < 0) db.experiments.push(e);
    else db.experiments[idx] = e;
  } else if (path.startsWith("experiments/") && method === "DELETE") db.experiments = db.experiments.filter((e) => e.id !== path.split("/")[1]);
  else if (path === "history") {
    if (!["done", "skipped"].includes(data.status)) throw Error("Invalid status");
    const date = data.id.split(":")[1];
    const now = localParts(/* @__PURE__ */ new Date(date + "T12:00Z"), db.zone);
    const item = db.experiments.flatMap((e) => plan(e, date, now.day)).find((p) => p.id === data.id) || db.history.find((p) => p.id === data.id);
    if (!item) throw Error("Reminder not found");
    db.history = db.history.filter((h) => h.id !== data.id);
    db.history.unshift({ ...item, status: data.status, at: (/* @__PURE__ */ new Date()).toISOString() });
  } else if (path === "notifications") db.notifications = data.enabled;
  else if (path === "import") {
    if (!Array.isArray(data.experiments) || !Array.isArray(data.history)) throw Error("Invalid backup");
    localParts(/* @__PURE__ */ new Date(), data.zone);
    const experiments = data.experiments.map((e) => {
      if (typeof e.id !== "string" || !e.id || e.id.includes(":")) throw Error("Invalid experiment ID");
      return validate(e);
    });
    const history2 = data.history.map((h) => {
      if (typeof h.id !== "string" || typeof h.title !== "string" || typeof h.body !== "string" || typeof h.date !== "string" || typeof h.time !== "string" || !["done", "skipped", "sent", "failed"].includes(h.status)) throw Error("Invalid history");
      return h;
    });
    db = { ...db, zone: data.zone, experiments, history: history2 };
  } else throw Error("Unknown local operation");
  await save(db);
  await reschedule(db);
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
function tab(t) {
  currentTab = t;
  document.querySelectorAll(".tab").forEach((x) => x.hidden = x.id !== t);
  document.querySelectorAll("nav button").forEach((x) => x.classList.toggle("selected", x.dataset.tab === t));
  if (t === "settings") pushStatus().catch((e) => notice(e.message));
}
document.querySelectorAll("nav button").forEach((x) => x.onclick = () => tab(x.dataset.tab));
async function sync() {
  state = await request("state");
  render();
}
function empty(text) {
  return elem("div", text, "panel muted");
}
function render() {
  if (!state) return;
  $("date").textContent = state.date;
  $("activeCount").textContent = state.experiments.filter((e) => e.enabled).length;
  $("plannedCount").textContent = state.plan.length;
  $("doneCount").textContent = state.history.filter((h) => h.date === state.date && h.status === "done").length;
  $("zone").value = state.zone;
  const today = $("todayList");
  today.replaceChildren();
  for (const p of state.plan) {
    const row = elem("div", void 0, "item"), info = elem("div"), h = state.history.find((x) => x.id === p.id);
    info.append(elem("span", p.time, "time"), elem("h3", p.title), elem("p", p.body));
    if (h) info.append(elem("span", h.status, "pill"));
    row.append(info);
    if (!h || !["done", "skipped"].includes(h.status)) {
      const a = elem("div", void 0, "buttons");
      a.append(btn("Done", () => mark(p.id, "done"), "secondary"), btn("Skip", () => mark(p.id, "skipped")));
      row.append(a);
    }
    today.append(row);
  }
  if (!state.plan.length) today.append(empty("No prompts planned today. Create an experiment to begin."));
  const lib = $("experimentList");
  lib.replaceChildren();
  for (const e of state.experiments) {
    const row = elem("div", void 0, "item"), info = elem("div");
    const header = elem("div", void 0, "experiment-header"), toggle = elem("label", void 0, "switch-row experiment-switch"), input = elem("input");
    input.type = "checkbox";
    input.setAttribute("role", "switch");
    input.setAttribute("aria-label", `Enable ${e.title}`);
    input.checked = e.enabled;
    input.onchange = async () => {
      const enabled = input.checked;
      input.disabled = true;
      try {
        await request("experiments", "POST", { ...e, enabled });
        await sync();
      } catch (error) {
        input.checked = e.enabled;
        notice(error.message);
      } finally {
        input.disabled = false;
      }
    };
    const track = elem("span", void 0, "switch-track");
    track.setAttribute("aria-hidden", "true");
    toggle.append(input, track);
    header.append(elem("h3", e.title), toggle);
    info.append(header, elem("p", e.mode === "fixed" ? e.times.join(" \xB7 ") : `${e.count} random prompts \xB7 ${e.from}\u2013${e.to}`), elem("p", `Weeks ${e.weeks.join(", ")} of ${e.cycle} \xB7 starts ${e.start}`, "muted"), elem("span", e.enabled ? "Enabled" : "Paused", e.enabled ? "pill status-enabled" : "pill status-paused"));
    const a = elem("div", void 0, "buttons");
    a.append(btn("Edit", () => edit(e)), btn("Delete", async () => {
      if (confirm(`Delete ${e.title}?`)) {
        await request("experiments/" + e.id, "DELETE");
        await sync();
      }
    }));
    row.append(info, a);
    lib.append(row);
  }
  if (!state.experiments.length) lib.append(empty("Your experiment library is empty."));
  const hist = $("historyList");
  hist.replaceChildren();
  for (const h of state.history) {
    const row = elem("div", void 0, "item"), info = elem("div");
    info.append(elem("h3", h.title), elem("p", h.body), elem("p", `${h.date} \xB7 ${h.time} \xB7 ${h.status}`, "muted"));
    row.append(info);
    const a = elem("div", void 0, "buttons");
    a.append(btn("Done", () => mark(h.id, "done"), "secondary"), btn("Skip", () => mark(h.id, "skipped")));
    row.append(a);
    hist.append(row);
  }
  if (!state.history.length) hist.append(empty("Your completed and skipped prompts will appear here."));
}
async function mark(id, status) {
  await request("history", "POST", { id, status });
  await sync();
  notice(status === "done" ? "Experiment logged." : "Reminder skipped.");
}
async function consumeAction() {
  const q = new URLSearchParams(location.search), id = q.get("reminder"), action = q.get("action");
  if (id && ["done", "skipped"].includes(action)) {
    try {
      await mark(id, action);
    } catch (e) {
      notice(e.message);
    }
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
    const row = elem("div", void 0, "time-row"), label = elem("label", `Time ${index + 1}`), input = elem("input");
    input.type = "time";
    input.value = value;
    input.required = $("mode").value === "fixed";
    label.append(input);
    const remove = btn("Remove", () => {
      const next = timeValues();
      next.splice(index, 1);
      renderTimes(next);
      const inputs = $("times").querySelectorAll("input");
      (inputs[Math.min(index, inputs.length - 1)] || $("addTime")).focus();
    });
    remove.setAttribute("aria-label", `Remove time ${index + 1}`);
    row.append(label, remove);
    $("times").append(row);
  });
  $("addTime").disabled = values.length >= 24;
}
$("addTime").onclick = () => {
  renderTimes([...timeValues(), ""]);
  $("times").querySelector("div:last-child input").focus();
};
function mode() {
  const random = $("mode").value === "random";
  $("fixedFields").hidden = random;
  $("randomFields").hidden = !random;
  $("times").querySelectorAll("input").forEach((input) => input.required = !random);
}
$("mode").onchange = mode;
$("cycle").oninput = () => {
  const n = Math.min(12, Math.max(1, Number($("cycle").value) || 1));
  const old = selected("weeks").filter((x) => x <= n);
  chips("weeks", Array.from({ length: n }, (_, i) => i + 1), old.length ? old : [1]);
};
var editorReturnFocus = null;
var editorScroll = 0;
function showEditorPage(open) {
  $("app").hidden = open;
  $("editor").hidden = !open;
  document.querySelector("main > header").hidden = open;
  document.querySelector("footer").hidden = open;
  window.scrollTo(0, open ? 0 : editorScroll);
  if (open) $("editHeading").focus({ preventScroll: true });
  else editorReturnFocus?.focus({ preventScroll: true });
}
function closeEditor() {
  if (!$("editor").hidden) history.back();
}
window.addEventListener("popstate", () => showEditorPage(Boolean(history.state?.experimentEditor)));
function edit(e, restore = false) {
  $("editHeading").textContent = e ? "Edit experiment" : "New experiment";
  $("eid").value = e?.id || "";
  $("title").value = e?.title || "";
  $("prompts").value = e?.prompts.join("\n") || "";
  $("mode").value = e?.mode || "fixed";
  renderTimes(e?.times?.length ? e.times : ["08:00"]);
  $("from").value = e?.from || "09:00";
  $("to").value = e?.to || "19:00";
  $("count").value = e?.count || 3;
  $("gap").value = e?.gap || 60;
  $("start").value = e?.start || state.date;
  $("end").value = e?.end || "";
  $("cycle").value = e?.cycle || 1;
  $("enabled").checked = e?.enabled ?? true;
  chips("days", [1, 2, 3, 4, 5, 6, 0], e?.days || [0, 1, 2, 3, 4, 5, 6], dayNames);
  chips("weeks", Array.from({ length: e?.cycle || 1 }, (_, i) => i + 1), e?.weeks || [1]);
  $("editError").textContent = "";
  mode();
  editorReturnFocus = document.activeElement;
  editorScroll = window.scrollY;
  history[restore ? "replaceState" : "pushState"]({ experimentEditor: true, experimentId: e?.id, returnTab: currentTab }, "", "#experiment-editor");
  showEditorPage(true);
}
$("newExperiment").onclick = $("newToday").onclick = () => edit();
$("closeEditor").onclick = $("cancelEditor").onclick = closeEditor;
$("editorForm").onsubmit = async (ev) => {
  ev.preventDefault();
  const data = { id: $("eid").value || void 0, title: $("title").value.trim(), prompts: $("prompts").value.split("\n").map((x) => x.trim()).filter(Boolean), mode: $("mode").value, times: timeValues(), from: $("from").value, to: $("to").value, count: Number($("count").value), gap: Number($("gap").value), start: $("start").value, end: $("end").value, cycle: Number($("cycle").value), weeks: selected("weeks"), days: selected("days"), enabled: $("enabled").checked };
  try {
    await request("experiments", "POST", data);
    closeEditor();
    await sync();
    notice("Experiment saved.");
  } catch (e) {
    $("editError").textContent = e.message;
  }
};
async function pushStatus() {
  $("pushStatus").textContent = await notificationStatus();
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
$("export").onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ zone: state.zone, experiments: state.experiments, history: state.history }, null, 2)], { type: "application/json" }));
  const a = elem("a");
  a.href = url;
  a.download = "lifelab-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1e3);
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
$("import").onchange = async (ev) => {
  try {
    const file = ev.target.files[0];
    if (!file) return;
    if (file.size > 2e6) throw Error("Backup is too large.");
    const data = JSON.parse(await file.text());
    if (!confirm("Replace local experiments and history with this backup?")) return;
    await request("import", "POST", data);
    await sync();
    notice("Backup restored.");
  } catch (e) {
    notice(e.message);
  } finally {
    ev.target.value = "";
  }
};
setupNotifications().then(async () => {
  await sync();
  await consumeAction();
  if (history.state?.experimentEditor) {
    tab(history.state.returnTab || "today");
    edit(state.experiments.find((e) => e.id === history.state.experimentId), true);
  }
}).catch((e) => notice(e.message));
$("app").hidden = false;
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
