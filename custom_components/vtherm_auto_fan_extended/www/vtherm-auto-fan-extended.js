const yt = ["top_tab", "tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], le = [1, 2, 3, "full"], he = [1, 2, 3];
class ue extends Error {
  /** The problems of the definition. */
  issues;
  /**
   * @param issues - The problems of the definition.
   */
  constructor(t) {
    super(`The plugin definition is not valid:
${t.map((e) => `  ${e.path}: ${e.message}`).join(`
`)}`), this.name = "UiPluginValidationError", this.issues = t;
  }
}
const pe = ["top_tab", "tab_page", "global_page", "general_config", "thermostat_config"], fe = ["tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], X = ["first", "last", "before", "after", "replace", "remove"], ge = ["order", "priority", "position", "weight"];
function b(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s);
}
function w(s) {
  return typeof s == "string" && s.trim() !== "";
}
function _(s) {
  return typeof s == "string" ? JSON.stringify(s) : String(s);
}
function me(s, t, e) {
  if (!b(s))
    return e.push({ path: t, message: "The placement must be an object with one form: first, last, before, after, replace or remove" }), !1;
  const n = Object.keys(s), r = n.filter((a) => !X.includes(a));
  for (const a of r)
    e.push({ path: `${t}.${a}`, message: `Unknown placement form '${a}', expected one of ${X.join(", ")}. A numeric order is not supported` });
  const i = n.filter((a) => X.includes(a));
  if (i.length !== 1)
    return e.push({ path: t, message: `A placement has exactly one form, found ${i.length === 0 ? "none" : i.join(" and ")}` }), !1;
  const o = i[0], l = s[o];
  return (o === "first" || o === "last") && l !== !0 ? (e.push({ path: `${t}.${o}`, message: `The value of '${o}' must be true, got ${_(l)}` }), !1) : o !== "first" && o !== "last" && !w(l) ? (e.push({ path: `${t}.${o}`, message: `The value of '${o}' must be the identifier of a contribution, got ${_(l)}` }), !1) : r.length === 0;
}
function vt(s, t, e, n) {
  t in s && !w(s[t]) && n.push({ path: `${e}.${t}`, message: `'${t}' must be a non-empty string, got ${_(s[t])}` });
}
function Q(s, t, e, n, r) {
  w(s[t]) || n.push({ path: `${e}.${t}`, message: `'${t}' is required: ${r}` });
}
const F = ["general_config", "thermostat_config"];
function _e(s, t, e, n) {
  F.includes(s) ? t !== "component" && t !== "dashboard" && n.push({ path: e, message: `'save_actions' must be "component" or "dashboard", got ${_(t)}` }) : n.push({ path: e, message: `'save_actions' is only accepted by the contributions of ${F.join(" and ")}` });
}
function bt(s, t, e, n, r) {
  F.includes(s) ? r !== void 0 && n.push({ path: `${e}.${t}`, message: r }) : n.push({ path: `${e}.${t}`, message: `'${t}' is only accepted by the contributions of ${F.join(" and ")}` });
}
const wt = ["global_widget", "thermostat_widget"], At = ["columns", "rows"];
function $e(s, t, e, n) {
  if (!wt.includes(s)) {
    n.push({ path: e, message: `'size' is only accepted by the contributions of ${wt.join(" and ")}` });
    return;
  }
  if (!b(t)) {
    n.push({ path: e, message: `'size' must be an object with 'columns' and 'rows', got ${_(t)}` });
    return;
  }
  for (const r of Object.keys(t).filter((i) => !At.includes(i)))
    n.push({ path: `${e}.${r}`, message: `Unknown key '${r}' of 'size', expected ${At.join(" or ")}` });
  "columns" in t && !le.includes(t.columns) && n.push({ path: `${e}.columns`, message: `'columns' must be 1, 2, 3 or "full", got ${_(t.columns)}` }), "rows" in t && !he.includes(t.rows) && n.push({ path: `${e}.rows`, message: `'rows' must be 1, 2 or 3, got ${_(t.rows)}` });
}
function ye(s, t, e, n, r) {
  if (!b(e)) {
    r.push({ path: n, message: "A contribution must be an object" });
    return;
  }
  const i = `${s}.`, o = e.id;
  w(o) ? (!o.startsWith(i) || o.length === i.length) && r.push({ path: `${n}.id`, message: `The identifier ${_(o)} must start with the identifier of the plugin and a dot, followed by a name (${i}<name>)` }) : r.push({ path: `${n}.id`, message: "'id' is required and must be a non-empty string" });
  for (const a of ge)
    a in e && r.push({ path: `${n}.${a}`, message: "A numeric order is not supported, declare the position with 'placement'" });
  let l = !1;
  return "placement" in e && (me(e.placement, `${n}.placement`, r), l = b(e.placement) && "remove" in e.placement), "on_missing" in e && e.on_missing !== "last" && e.on_missing !== "skip" && r.push({ path: `${n}.on_missing`, message: `'on_missing' must be "last" or "skip", got ${_(e.on_missing)}` }), "visible" in e && typeof e.visible != "function" && r.push({ path: `${n}.visible`, message: "'visible' must be a function" }), l || (pe.includes(t) && Q(e, "title", n, r, "the key of the title in the translation catalog of the plugin"), fe.includes(t) && Q(e, "component", n, r, "the tag name of the custom element"), t === "tab_page" && Q(e, "tab", n, r, "the identifier of the top tab where the entry is shown"), t === "top_tab" && "zone" in e && e.zone !== "start" && e.zone !== "end" && r.push({ path: `${n}.zone`, message: `'zone' must be "start" or "end", got ${_(e.zone)}` }), "save_actions" in e && _e(t, e.save_actions, `${n}.save_actions`, r), "status" in e && bt(t, "status", n, r, typeof e.status == "function" ? void 0 : "'status' must be a function"), "feature" in e && bt(t, "feature", n, r, w(e.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in e && $e(t, e.size, `${n}.size`, r), vt(e, "icon", n, r), vt(e, "group", n, r)), w(o) ? o : void 0;
}
function ve(s) {
  const t = [];
  if (!b(s))
    return [{ path: "definition", message: "The definition must be an object with an 'id' and 'contributions'" }];
  const e = s.id;
  w(e) || t.push({ path: "id", message: "'id' is required and must be a non-empty string" });
  const n = s.translations;
  (!b(n) || !b(n.english)) && t.push({ path: "translations", message: "'translations' is required and must be made with defineTranslations: a plugin needs at least an English catalog" });
  const r = s.contributions;
  if (!b(r))
    return t.push({ path: "contributions", message: "'contributions' is required and must be an object with the contributions by hook" }), t;
  for (const [i, o] of Object.entries(r)) {
    if (!yt.includes(i)) {
      t.push({ path: `contributions.${i}`, message: `Unknown hook '${i}', expected one of ${yt.join(", ")}` });
      continue;
    }
    if (!Array.isArray(o)) {
      t.push({ path: `contributions.${i}`, message: "The contributions of a hook must be a list" });
      continue;
    }
    const l = /* @__PURE__ */ new Map();
    o.forEach((a, d) => {
      const c = `contributions.${i}[${d}]`, h = ye(w(e) ? e : "", i, a, c, t);
      if (h !== void 0) {
        const g = l.get(h);
        g !== void 0 ? t.push({ path: `${c}.id`, message: `The identifier ${_(h)} is already used by contributions.${i}[${g}]` }) : l.set(h, d);
      }
    });
  }
  return t;
}
function be(s) {
  const t = ve(s);
  if (t.length > 0)
    throw new ue(t);
}
class we extends Error {
  constructor() {
    super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
  }
}
const Ae = "VThermUiPluginRegistry";
function Ee() {
  const s = globalThis[Ae];
  if (s === void 0)
    throw new we();
  return s;
}
function xe(s) {
  be(s), Ee().register(s);
}
function nt(s) {
  return s.trim().toLowerCase().replace(/_/g, "-");
}
function Et(s) {
  const t = nt(s), e = t.split("-")[0] ?? t;
  return [...new Set([t, e, "en"].filter((n) => n !== ""))];
}
function Se(s) {
  return typeof s == "function";
}
function Oe(s) {
  const t = Object.keys(s), e = s.default, n = Object.prototype.toString.call(s) === "[object Module]" && "default" in s, r = t.length === 1 && t[0] === "default" && typeof e == "object" && e !== null && typeof e.other != "string";
  return n || r ? e : s;
}
function Te(s, t, e) {
  const n = new Intl.PluralRules(t).select(e);
  return s[n] ?? s.other;
}
function ke(s, t = {}) {
  const e = /* @__PURE__ */ new Map([["en", s]]), n = /* @__PURE__ */ new Map();
  for (const [d, c] of Object.entries(t))
    Se(c) ? n.set(nt(d), c) : e.set(nt(d), c);
  const r = [], i = /* @__PURE__ */ new Set();
  let o = "en";
  const l = (d) => {
    const c = `${d.code}|${d.language}|${d.key}|${d.detail ?? ""}`;
    i.has(c) || (i.add(c), r.push(d));
  }, a = (d, c, h = {}) => {
    const g = Et(d);
    for (const m of g) {
      const $ = e.get(m)?.[c];
      if ($ === void 0)
        continue;
      m === "en" && g.some((y) => y !== "en" && e.has(y)) && l({ code: "fallback", language: d, key: c });
      let J;
      if (typeof $ == "string")
        J = $;
      else {
        const y = h.count;
        typeof y != "number" && l({ code: "missing_param", language: d, key: c, detail: "count" }), J = Te($, m, typeof y == "number" ? y : Number.NaN);
      }
      return J.replace(/\{(\w+)\}/g, (y, _t) => {
        const $t = h[_t];
        return $t === void 0 ? (l({ code: "missing_param", language: d, key: c, detail: _t }), y) : String($t);
      });
    }
    return l({ code: "missing_key", language: d, key: c }), c;
  };
  return {
    english: s,
    catalogs: t,
    t: (d, c) => a(o, d, c),
    get language() {
      return o;
    },
    async setLanguage(d) {
      o = d, await Promise.all(Et(d).filter((c) => n.has(c) && !e.has(c)).map(async (c) => {
        try {
          const h = await n.get(c)();
          e.set(c, Oe(h));
        } catch (h) {
          n.delete(c), l({ code: "load_failed", language: c, key: "", detail: h instanceof Error ? h.message : String(h) });
        }
      }));
    },
    resolve: a,
    get warnings() {
      return r;
    }
  };
}
const Ce = {
  features: "core:features"
}, Ne = "versatile_thermostat", xt = Object.freeze({ deviceId: void 0, entities: Object.freeze([]), climate: void 0, byKey: Object.freeze({}) });
function Pe(s, t) {
  const e = s.devices, n = s.entities;
  if (e === void 0 || n === void 0 || typeof t != "string" || t === "")
    return xt;
  const r = Object.values(e).find((a) => (a.identifiers ?? []).some((d) => d[0] === Ne && d[1] === t));
  if (r === void 0)
    return xt;
  const i = [], o = {};
  let l;
  for (const a of Object.values(n)) {
    if (a.device_id !== r.id)
      continue;
    const d = a.entity_id.slice(0, Math.max(0, a.entity_id.indexOf("."))), c = typeof a.translation_key == "string" && a.translation_key !== "" ? a.translation_key : void 0;
    i.push({ entityId: a.entity_id, domain: d, translationKey: c, platform: a.platform }), c !== void 0 && !(c in o) && (o[c] = a.entity_id), d === "climate" && l === void 0 && (l = a.entity_id);
  }
  return { deviceId: r.id, entities: i, climate: l, byKey: o };
}
const Me = ["sensor", "binary_sensor"];
function St(s) {
  const t = s.domains ?? [], e = s.device_classes ?? [];
  if (e.length === 0)
    return t.length === 0 ? void 0 : [{ domain: [...t] }];
  const n = s.device_class_domains ?? Me, r = t.length === 0 ? [...n] : t.filter((o) => n.includes(o)), i = t.filter((o) => !n.includes(o));
  return [
    ...r.length === 0 ? [] : [{ domain: r, device_class: [...e] }],
    ...i.length === 0 ? [] : [{ domain: i }]
  ];
}
function C(s, t) {
  return t === void 0 ? {} : { [s]: t };
}
function Re(s) {
  switch (s.type) {
    case "boolean":
      return { boolean: {} };
    case "number":
    case "integer":
      return {
        number: {
          ...C("min", s.min),
          ...C("max", s.max),
          step: s.step ?? (s.type === "integer" ? 1 : "any"),
          mode: "box",
          ...C("unit_of_measurement", s.unit)
        }
      };
    case "text":
      return { text: s.multiline === !0 ? { multiline: !0 } : {} };
    case "text_list":
      return { text: { multiple: !0 } };
    case "entity":
      return { entity: { ...C("filter", St(s)) } };
    case "entity_list":
      return { entity: { multiple: !0, reorder: s.reorder ?? !0, ...C("filter", St(s)) } };
    case "select":
      return { select: { options: s.options.map((t) => ({ value: t.value, label: t.label })), mode: s.mode ?? "dropdown" } };
    case "duration":
      return { duration: {} };
    case "time":
      return { time: {} };
    case "template":
      return { template: {} };
  }
}
const Bt = [
  "ha-selector",
  "ha-switch",
  "ha-button",
  "ha-icon",
  "ha-alert",
  "ha-card",
  "ha-dialog",
  "ha-expansion-panel",
  "ha-service-picker",
  "ha-data-table",
  "ha-list-base",
  "ha-list-item-button",
  "ha-progress-button"
], Ue = /* @__PURE__ */ new Set(["ha-progress-button", "ha-list-base", "ha-list-item-button"]), qt = () => Bt.filter((s) => !Ue.has(s)), Ot = ["ha-spinner", "ha-circular-progress"], Ie = ["home-assistant", "home-assistant-main", "partial-panel-resolver"];
let Tt;
function tt(s = customElements) {
  const t = [...Bt, ...Ot], e = Object.fromEntries(t.map((n) => [n, s.get(n) !== void 0]));
  return { loaded: e["ha-selector"], defined: e, spinner: Ot.find((n) => e[n]) };
}
const Le = (s) => qt().every((t) => s.defined[t]) && s.spinner !== void 0, kt = (s) => new Promise((t) => setTimeout(t, s));
async function je(s) {
  try {
    const t = document.createElement("partial-panel-resolver");
    if (typeof t.getRoutes != "function")
      return;
    await t.getRoutes([{ component_name: "config", url_path: "a" }]).routes?.a?.load?.(), await s.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
  } catch {
  }
}
async function De(s, t) {
  const e = tt(s);
  if (Le(e) || !Ie.some((i) => s.get(i) !== void 0))
    return e;
  const n = qt().filter((i) => !e.defined[i]), r = Promise.all(n.map((i) => s.whenDefined(i)));
  return await Promise.race([r, kt(t)]), tt(s).loaded || (await je(s), await Promise.race([s.whenDefined("ha-selector"), kt(t / 2)])), tt(s);
}
function He(s = {}) {
  return Tt ??= De(s.registry ?? customElements, s.timeout ?? 1e4), Tt;
}
const H = globalThis, at = H.ShadowRoot && (H.ShadyCSS === void 0 || H.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, ct = /* @__PURE__ */ Symbol(), Ct = /* @__PURE__ */ new WeakMap();
let Wt = class {
  constructor(t, e, n) {
    if (this._$cssResult$ = !0, n !== ct) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = t, this.t = e;
  }
  get styleSheet() {
    let t = this.o;
    const e = this.t;
    if (at && t === void 0) {
      const n = e !== void 0 && e.length === 1;
      n && (t = Ct.get(e)), t === void 0 && ((this.o = t = new CSSStyleSheet()).replaceSync(this.cssText), n && Ct.set(e, t));
    }
    return t;
  }
  toString() {
    return this.cssText;
  }
};
const ze = (s) => new Wt(typeof s == "string" ? s : s + "", void 0, ct), Yt = (s, ...t) => {
  const e = s.length === 1 ? s[0] : t.reduce((n, r, i) => n + ((o) => {
    if (o._$cssResult$ === !0) return o.cssText;
    if (typeof o == "number") return o;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + o + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(r) + s[i + 1], s[0]);
  return new Wt(e, s, ct);
}, Ge = (s, t) => {
  if (at) s.adoptedStyleSheets = t.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
  else for (const e of t) {
    const n = document.createElement("style"), r = H.litNonce;
    r !== void 0 && n.setAttribute("nonce", r), n.textContent = e.cssText, s.appendChild(n);
  }
}, Nt = at ? (s) => s : (s) => s instanceof CSSStyleSheet ? ((t) => {
  let e = "";
  for (const n of t.cssRules) e += n.cssText;
  return ze(e);
})(s) : s;
const { is: Fe, defineProperty: Ke, getOwnPropertyDescriptor: Ve, getOwnPropertyNames: Be, getOwnPropertySymbols: qe, getPrototypeOf: We } = Object, W = globalThis, Pt = W.trustedTypes, Ye = Pt ? Pt.emptyScript : "", Ze = W.reactiveElementPolyfillSupport, P = (s, t) => s, rt = { toAttribute(s, t) {
  switch (t) {
    case Boolean:
      s = s ? Ye : null;
      break;
    case Object:
    case Array:
      s = s == null ? s : JSON.stringify(s);
  }
  return s;
}, fromAttribute(s, t) {
  let e = s;
  switch (t) {
    case Boolean:
      e = s !== null;
      break;
    case Number:
      e = s === null ? null : Number(s);
      break;
    case Object:
    case Array:
      try {
        e = JSON.parse(s);
      } catch {
        e = null;
      }
  }
  return e;
} }, Zt = (s, t) => !Fe(s, t), Mt = { attribute: !0, type: String, converter: rt, reflect: !1, useDefault: !1, hasChanged: Zt };
Symbol.metadata ??= /* @__PURE__ */ Symbol("metadata"), W.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let S = class extends HTMLElement {
  static addInitializer(t) {
    this._$Ei(), (this.l ??= []).push(t);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(t, e = Mt) {
    if (e.state && (e.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(t) && ((e = Object.create(e)).wrapped = !0), this.elementProperties.set(t, e), !e.noAccessor) {
      const n = /* @__PURE__ */ Symbol(), r = this.getPropertyDescriptor(t, n, e);
      r !== void 0 && Ke(this.prototype, t, r);
    }
  }
  static getPropertyDescriptor(t, e, n) {
    const { get: r, set: i } = Ve(this.prototype, t) ?? { get() {
      return this[e];
    }, set(o) {
      this[e] = o;
    } };
    return { get: r, set(o) {
      const l = r?.call(this);
      i?.call(this, o), this.requestUpdate(t, l, n);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(t) {
    return this.elementProperties.get(t) ?? Mt;
  }
  static _$Ei() {
    if (this.hasOwnProperty(P("elementProperties"))) return;
    const t = We(this);
    t.finalize(), t.l !== void 0 && (this.l = [...t.l]), this.elementProperties = new Map(t.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(P("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(P("properties"))) {
      const e = this.properties, n = [...Be(e), ...qe(e)];
      for (const r of n) this.createProperty(r, e[r]);
    }
    const t = this[Symbol.metadata];
    if (t !== null) {
      const e = litPropertyMetadata.get(t);
      if (e !== void 0) for (const [n, r] of e) this.elementProperties.set(n, r);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [e, n] of this.elementProperties) {
      const r = this._$Eu(e, n);
      r !== void 0 && this._$Eh.set(r, e);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(t) {
    const e = [];
    if (Array.isArray(t)) {
      const n = new Set(t.flat(1 / 0).reverse());
      for (const r of n) e.unshift(Nt(r));
    } else t !== void 0 && e.push(Nt(t));
    return e;
  }
  static _$Eu(t, e) {
    const n = e.attribute;
    return n === !1 ? void 0 : typeof n == "string" ? n : typeof t == "string" ? t.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    this._$ES = new Promise((t) => this.enableUpdating = t), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((t) => t(this));
  }
  addController(t) {
    (this._$EO ??= /* @__PURE__ */ new Set()).add(t), this.renderRoot !== void 0 && this.isConnected && t.hostConnected?.();
  }
  removeController(t) {
    this._$EO?.delete(t);
  }
  _$E_() {
    const t = /* @__PURE__ */ new Map(), e = this.constructor.elementProperties;
    for (const n of e.keys()) this.hasOwnProperty(n) && (t.set(n, this[n]), delete this[n]);
    t.size > 0 && (this._$Ep = t);
  }
  createRenderRoot() {
    const t = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return Ge(t, this.constructor.elementStyles), t;
  }
  connectedCallback() {
    this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((t) => t.hostConnected?.());
  }
  enableUpdating(t) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((t) => t.hostDisconnected?.());
  }
  attributeChangedCallback(t, e, n) {
    this._$AK(t, n);
  }
  _$ET(t, e) {
    const n = this.constructor.elementProperties.get(t), r = this.constructor._$Eu(t, n);
    if (r !== void 0 && n.reflect === !0) {
      const i = (n.converter?.toAttribute !== void 0 ? n.converter : rt).toAttribute(e, n.type);
      this._$Em = t, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
    }
  }
  _$AK(t, e) {
    const n = this.constructor, r = n._$Eh.get(t);
    if (r !== void 0 && this._$Em !== r) {
      const i = n.getPropertyOptions(r), o = typeof i.converter == "function" ? { fromAttribute: i.converter } : i.converter?.fromAttribute !== void 0 ? i.converter : rt;
      this._$Em = r;
      const l = o.fromAttribute(e, i.type);
      this[r] = l ?? this._$Ej?.get(r) ?? l, this._$Em = null;
    }
  }
  requestUpdate(t, e, n, r = !1, i) {
    if (t !== void 0) {
      const o = this.constructor;
      if (r === !1 && (i = this[t]), n ??= o.getPropertyOptions(t), !((n.hasChanged ?? Zt)(i, e) || n.useDefault && n.reflect && i === this._$Ej?.get(t) && !this.hasAttribute(o._$Eu(t, n)))) return;
      this.C(t, e, n);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(t, e, { useDefault: n, reflect: r, wrapped: i }, o) {
    n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(t) && (this._$Ej.set(t, o ?? e ?? this[t]), i !== !0 || o !== void 0) || (this._$AL.has(t) || (this.hasUpdated || n || (e = void 0), this._$AL.set(t, e)), r === !0 && this._$Em !== t && (this._$Eq ??= /* @__PURE__ */ new Set()).add(t));
  }
  async _$EP() {
    this.isUpdatePending = !0;
    try {
      await this._$ES;
    } catch (e) {
      Promise.reject(e);
    }
    const t = this.scheduleUpdate();
    return t != null && await t, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
        for (const [r, i] of this._$Ep) this[r] = i;
        this._$Ep = void 0;
      }
      const n = this.constructor.elementProperties;
      if (n.size > 0) for (const [r, i] of n) {
        const { wrapped: o } = i, l = this[r];
        o !== !0 || this._$AL.has(r) || l === void 0 || this.C(r, void 0, i, l);
      }
    }
    let t = !1;
    const e = this._$AL;
    try {
      t = this.shouldUpdate(e), t ? (this.willUpdate(e), this._$EO?.forEach((n) => n.hostUpdate?.()), this.update(e)) : this._$EM();
    } catch (n) {
      throw t = !1, this._$EM(), n;
    }
    t && this._$AE(e);
  }
  willUpdate(t) {
  }
  _$AE(t) {
    this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(t)), this.updated(t);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(t) {
    return !0;
  }
  update(t) {
    this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
  }
  updated(t) {
  }
  firstUpdated(t) {
  }
};
S.elementStyles = [], S.shadowRootOptions = { mode: "open" }, S[P("elementProperties")] = /* @__PURE__ */ new Map(), S[P("finalized")] = /* @__PURE__ */ new Map(), Ze?.({ ReactiveElement: S }), (W.reactiveElementVersions ??= []).push("2.1.2");
const dt = globalThis, Rt = (s) => s, K = dt.trustedTypes, Ut = K ? K.createPolicy("lit-html", { createHTML: (s) => s }) : void 0, Jt = "$lit$", v = `lit$${Math.random().toFixed(9).slice(2)}$`, Xt = "?" + v, Je = `<${Xt}>`, x = document, U = () => x.createComment(""), I = (s) => s === null || typeof s != "object" && typeof s != "function", lt = Array.isArray, Xe = (s) => lt(s) || typeof s?.[Symbol.iterator] == "function", et = `[ 	
\f\r]`, N = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, It = /-->/g, Lt = />/g, A = RegExp(`>|${et}(?:([^\\s"'>=/]+)(${et}*=${et}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), jt = /'/g, Dt = /"/g, Qt = /^(?:script|style|textarea|title)$/i, Qe = (s) => (t, ...e) => ({ _$litType$: s, strings: t, values: e }), f = Qe(1), O = /* @__PURE__ */ Symbol.for("lit-noChange"), p = /* @__PURE__ */ Symbol.for("lit-nothing"), Ht = /* @__PURE__ */ new WeakMap(), E = x.createTreeWalker(x, 129);
function te(s, t) {
  if (!lt(s) || !s.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Ut !== void 0 ? Ut.createHTML(t) : t;
}
const ts = (s, t) => {
  const e = s.length - 1, n = [];
  let r, i = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = N;
  for (let l = 0; l < e; l++) {
    const a = s[l];
    let d, c, h = -1, g = 0;
    for (; g < a.length && (o.lastIndex = g, c = o.exec(a), c !== null); ) g = o.lastIndex, o === N ? c[1] === "!--" ? o = It : c[1] !== void 0 ? o = Lt : c[2] !== void 0 ? (Qt.test(c[2]) && (r = RegExp("</" + c[2], "g")), o = A) : c[3] !== void 0 && (o = A) : o === A ? c[0] === ">" ? (o = r ?? N, h = -1) : c[1] === void 0 ? h = -2 : (h = o.lastIndex - c[2].length, d = c[1], o = c[3] === void 0 ? A : c[3] === '"' ? Dt : jt) : o === Dt || o === jt ? o = A : o === It || o === Lt ? o = N : (o = A, r = void 0);
    const m = o === A && s[l + 1].startsWith("/>") ? " " : "";
    i += o === N ? a + Je : h >= 0 ? (n.push(d), a.slice(0, h) + Jt + a.slice(h) + v + m) : a + v + (h === -2 ? l : m);
  }
  return [te(s, i + (s[e] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), n];
};
class L {
  constructor({ strings: t, _$litType$: e }, n) {
    let r;
    this.parts = [];
    let i = 0, o = 0;
    const l = t.length - 1, a = this.parts, [d, c] = ts(t, e);
    if (this.el = L.createElement(d, n), E.currentNode = this.el.content, e === 2 || e === 3) {
      const h = this.el.content.firstChild;
      h.replaceWith(...h.childNodes);
    }
    for (; (r = E.nextNode()) !== null && a.length < l; ) {
      if (r.nodeType === 1) {
        if (r.hasAttributes()) for (const h of r.getAttributeNames()) if (h.endsWith(Jt)) {
          const g = c[o++], m = r.getAttribute(h).split(v), $ = /([.?@])?(.*)/.exec(g);
          a.push({ type: 1, index: i, name: $[2], strings: m, ctor: $[1] === "." ? ss : $[1] === "?" ? ns : $[1] === "@" ? rs : Y }), r.removeAttribute(h);
        } else h.startsWith(v) && (a.push({ type: 6, index: i }), r.removeAttribute(h));
        if (Qt.test(r.tagName)) {
          const h = r.textContent.split(v), g = h.length - 1;
          if (g > 0) {
            r.textContent = K ? K.emptyScript : "";
            for (let m = 0; m < g; m++) r.append(h[m], U()), E.nextNode(), a.push({ type: 2, index: ++i });
            r.append(h[g], U());
          }
        }
      } else if (r.nodeType === 8) if (r.data === Xt) a.push({ type: 2, index: i });
      else {
        let h = -1;
        for (; (h = r.data.indexOf(v, h + 1)) !== -1; ) a.push({ type: 7, index: i }), h += v.length - 1;
      }
      i++;
    }
  }
  static createElement(t, e) {
    const n = x.createElement("template");
    return n.innerHTML = t, n;
  }
}
function T(s, t, e = s, n) {
  if (t === O) return t;
  let r = n !== void 0 ? e._$Co?.[n] : e._$Cl;
  const i = I(t) ? void 0 : t._$litDirective$;
  return r?.constructor !== i && (r?._$AO?.(!1), i === void 0 ? r = void 0 : (r = new i(s), r._$AT(s, e, n)), n !== void 0 ? (e._$Co ??= [])[n] = r : e._$Cl = r), r !== void 0 && (t = T(s, r._$AS(s, t.values), r, n)), t;
}
class es {
  constructor(t, e) {
    this._$AV = [], this._$AN = void 0, this._$AD = t, this._$AM = e;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(t) {
    const { el: { content: e }, parts: n } = this._$AD, r = (t?.creationScope ?? x).importNode(e, !0);
    E.currentNode = r;
    let i = E.nextNode(), o = 0, l = 0, a = n[0];
    for (; a !== void 0; ) {
      if (o === a.index) {
        let d;
        a.type === 2 ? d = new j(i, i.nextSibling, this, t) : a.type === 1 ? d = new a.ctor(i, a.name, a.strings, this, t) : a.type === 6 && (d = new is(i, this, t)), this._$AV.push(d), a = n[++l];
      }
      o !== a?.index && (i = E.nextNode(), o++);
    }
    return E.currentNode = x, r;
  }
  p(t) {
    let e = 0;
    for (const n of this._$AV) n !== void 0 && (n.strings !== void 0 ? (n._$AI(t, n, e), e += n.strings.length - 2) : n._$AI(t[e])), e++;
  }
}
class j {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(t, e, n, r) {
    this.type = 2, this._$AH = p, this._$AN = void 0, this._$AA = t, this._$AB = e, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
  }
  get parentNode() {
    let t = this._$AA.parentNode;
    const e = this._$AM;
    return e !== void 0 && t?.nodeType === 11 && (t = e.parentNode), t;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(t, e = this) {
    t = T(this, t, e), I(t) ? t === p || t == null || t === "" ? (this._$AH !== p && this._$AR(), this._$AH = p) : t !== this._$AH && t !== O && this._(t) : t._$litType$ !== void 0 ? this.$(t) : t.nodeType !== void 0 ? this.T(t) : Xe(t) ? this.k(t) : this._(t);
  }
  O(t) {
    return this._$AA.parentNode.insertBefore(t, this._$AB);
  }
  T(t) {
    this._$AH !== t && (this._$AR(), this._$AH = this.O(t));
  }
  _(t) {
    this._$AH !== p && I(this._$AH) ? this._$AA.nextSibling.data = t : this.T(x.createTextNode(t)), this._$AH = t;
  }
  $(t) {
    const { values: e, _$litType$: n } = t, r = typeof n == "number" ? this._$AC(t) : (n.el === void 0 && (n.el = L.createElement(te(n.h, n.h[0]), this.options)), n);
    if (this._$AH?._$AD === r) this._$AH.p(e);
    else {
      const i = new es(r, this), o = i.u(this.options);
      i.p(e), this.T(o), this._$AH = i;
    }
  }
  _$AC(t) {
    let e = Ht.get(t.strings);
    return e === void 0 && Ht.set(t.strings, e = new L(t)), e;
  }
  k(t) {
    lt(this._$AH) || (this._$AH = [], this._$AR());
    const e = this._$AH;
    let n, r = 0;
    for (const i of t) r === e.length ? e.push(n = new j(this.O(U()), this.O(U()), this, this.options)) : n = e[r], n._$AI(i), r++;
    r < e.length && (this._$AR(n && n._$AB.nextSibling, r), e.length = r);
  }
  _$AR(t = this._$AA.nextSibling, e) {
    for (this._$AP?.(!1, !0, e); t !== this._$AB; ) {
      const n = Rt(t).nextSibling;
      Rt(t).remove(), t = n;
    }
  }
  setConnected(t) {
    this._$AM === void 0 && (this._$Cv = t, this._$AP?.(t));
  }
}
class Y {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(t, e, n, r, i) {
    this.type = 1, this._$AH = p, this._$AN = void 0, this.element = t, this.name = e, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(new String()), this.strings = n) : this._$AH = p;
  }
  _$AI(t, e = this, n, r) {
    const i = this.strings;
    let o = !1;
    if (i === void 0) t = T(this, t, e, 0), o = !I(t) || t !== this._$AH && t !== O, o && (this._$AH = t);
    else {
      const l = t;
      let a, d;
      for (t = i[0], a = 0; a < i.length - 1; a++) d = T(this, l[n + a], e, a), d === O && (d = this._$AH[a]), o ||= !I(d) || d !== this._$AH[a], d === p ? t = p : t !== p && (t += (d ?? "") + i[a + 1]), this._$AH[a] = d;
    }
    o && !r && this.j(t);
  }
  j(t) {
    t === p ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t ?? "");
  }
}
class ss extends Y {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(t) {
    this.element[this.name] = t === p ? void 0 : t;
  }
}
class ns extends Y {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(t) {
    this.element.toggleAttribute(this.name, !!t && t !== p);
  }
}
class rs extends Y {
  constructor(t, e, n, r, i) {
    super(t, e, n, r, i), this.type = 5;
  }
  _$AI(t, e = this) {
    if ((t = T(this, t, e, 0) ?? p) === O) return;
    const n = this._$AH, r = t === p && n !== p || t.capture !== n.capture || t.once !== n.once || t.passive !== n.passive, i = t !== p && (n === p || r);
    r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, t), this._$AH = t;
  }
  handleEvent(t) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, t) : this._$AH.handleEvent(t);
  }
}
class is {
  constructor(t, e, n) {
    this.element = t, this.type = 6, this._$AN = void 0, this._$AM = e, this.options = n;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(t) {
    T(this, t);
  }
}
const os = dt.litHtmlPolyfillSupport;
os?.(L, j), (dt.litHtmlVersions ??= []).push("3.3.3");
const as = (s, t, e) => {
  const n = e?.renderBefore ?? t;
  let r = n._$litPart$;
  if (r === void 0) {
    const i = e?.renderBefore ?? null;
    n._$litPart$ = r = new j(t.insertBefore(U(), i), i, void 0, e ?? {});
  }
  return r._$AI(s), r;
};
const ht = globalThis;
class M extends S {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const t = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= t.firstChild, t;
  }
  update(t) {
    const e = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t), this._$Do = as(e, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return O;
  }
}
M._$litElement$ = !0, M.finalized = !0, ht.litElementHydrateSupport?.({ LitElement: M });
const cs = ht.litElementPolyfillSupport;
cs?.({ LitElement: M });
(ht.litElementVersions ??= []).push("4.2.2");
const ee = {
  "contribution.card.title": "Auto fan",
  "widget.title": "Auto fan",
  "widget.disabled": "The auto fan is switched off.",
  "widget.waiting": "No evaluation yet.",
  "widget.current_temperature": "Current temperature",
  "widget.target_temperature": "Target temperature",
  "widget.gap": "Gap",
  "widget.selected": "Selected mode",
  "widget.sent": "Sent mode",
  "widget.rest": "Rest mode",
  "widget.thresholds": "Thresholds",
  "widget.inactive": "inactive",
  "config.title": "Auto fan",
  "config.group.thresholds": "Thresholds",
  "config.group.control": "Control",
  "config.group.general": "Settings",
  "config.threshold.label": "Threshold “{mode}”",
  "config.field.enabled": "Enable the auto fan",
  "config.field.rest_mode": "Rest mode",
  "config.field.exclusion_patterns": "Exclusion patterns",
  "config.action.save": "Save",
  "config.action.saving": "Saving…",
  "config.action.discard": "Discard",
  "config.action.retry": "Retry",
  "config.notice.saved": "The configuration was saved.",
  "config.notice.unsaved": "There are unsaved changes.",
  "config.empty": "This thermostat has no auto fan.",
  "config.loading": "Loading…",
  "error.invalid_regex": "This is not a valid regular expression.",
  "error.unknown_field": "This field is not known to the integration.",
  "error.invalid_type": "This value has the wrong type.",
  "error.out_of_range": "This value is outside the allowed range.",
  "error.unauthorized": "Only an administrator may change this configuration.",
  "error.unknown": "The configuration could not be saved."
}, ds = {
  "contribution.card.title": "Ventilateur auto",
  "widget.title": "Ventilateur auto",
  "widget.disabled": "Le ventilateur auto est désactivé.",
  "widget.waiting": "Aucune évaluation pour l'instant.",
  "widget.current_temperature": "Température actuelle",
  "widget.target_temperature": "Température cible",
  "widget.gap": "Écart",
  "widget.selected": "Mode retenu",
  "widget.sent": "Mode envoyé",
  "widget.rest": "Mode de repos",
  "widget.thresholds": "Seuils",
  "widget.inactive": "inactif",
  "config.title": "Ventilateur auto",
  "config.group.thresholds": "Seuils",
  "config.group.control": "Pilotage",
  "config.group.general": "Réglages",
  "config.threshold.label": "Seuil « {mode} »",
  "config.field.enabled": "Activer le ventilateur auto",
  "config.field.rest_mode": "Mode de repos",
  "config.field.exclusion_patterns": "Motifs d'exclusion",
  "config.action.save": "Enregistrer",
  "config.action.saving": "Enregistrement…",
  "config.action.discard": "Annuler",
  "config.action.retry": "Réessayer",
  "config.notice.saved": "La configuration a été enregistrée.",
  "config.notice.unsaved": "Des modifications ne sont pas enregistrées.",
  "config.empty": "Ce thermostat n'a pas de ventilateur auto.",
  "config.loading": "Chargement…",
  "error.invalid_regex": "Ce n'est pas une expression régulière valide.",
  "error.unknown_field": "Ce champ n'est pas connu de l'intégration.",
  "error.invalid_type": "Cette valeur n'a pas le bon type.",
  "error.out_of_range": "Cette valeur est hors de la plage autorisée.",
  "error.unauthorized": "Seul un administrateur peut modifier cette configuration.",
  "error.unknown": "La configuration n'a pas pu être enregistrée."
}, V = ke(ee, { fr: ds }), u = V.t;
function ls(s) {
  return s in ee;
}
function z(s, t) {
  return ls(s) ? u(s) : u(t);
}
const mt = class mt extends M {
  constructor() {
    super(), this.narrow = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this._syncLanguage();
  }
  updated(t) {
    super.updated(t), t.has("hass") && this._syncLanguage();
  }
  /**
   * Adopt the language of the dashboard.
   *
   * `setLanguage` is asynchronous, so that a catalog declared as a lazy loader
   * is fetched, which is why the redraw waits for it.
   */
  _syncLanguage() {
    const t = this.hass?.language;
    t === void 0 || t === V.language || V.setLanguage(t).then(() => {
      this.requestUpdate();
    });
  }
};
mt.properties = {
  hass: { attribute: !1 },
  narrow: { attribute: !1, type: Boolean }
};
let k = mt;
const R = "auto_fan", ut = "vtherm_auto_fan_extended", hs = "auto_fan", se = "threshold.", ne = "enabled", re = "rest_mode", us = "number", ps = "select", fs = "boolean", gs = "text_list", ms = `${ut}/config/get`, _s = `${ut}/config/save`;
function pt(s) {
  return s.startsWith(se);
}
function $s(s) {
  return pt(s) ? s.slice(se.length) : s;
}
const ft = "group.thresholds", gt = "group.control", ie = "group.general", ys = /* @__PURE__ */ new Set([ne, re]);
function vs(s) {
  return pt(s) ? ft : ys.has(s) ? gt : ie;
}
const bs = {
  [ne]: 0,
  [re]: 1
};
function zt(s) {
  return bs[s] ?? 0;
}
const ws = {
  [gt]: "config.group.control",
  [ft]: "config.group.thresholds",
  [ie]: "config.group.general"
};
async function As(s, t) {
  return s.callWS({
    type: ms,
    thermostat: t
  });
}
async function Es(s, t, e) {
  return s.callWS({
    type: _s,
    thermostat: t,
    values: e
  });
}
function Gt(s) {
  if (typeof s != "object" || s === null)
    return;
  const t = s.code;
  if (typeof t == "string" && t !== "")
    return t;
  const e = s.data;
  if (typeof e == "object" && e !== null) {
    const n = e.code;
    if (typeof n == "string" && n !== "")
      return n;
  }
}
function xs(s) {
  switch (s.kind) {
    case us:
      return {
        type: "number",
        key: s.key,
        // `exactOptionalPropertyTypes` forbids writing `min: undefined`,
        // so each optional bound is spread only when it is known.
        ...s.min === void 0 ? {} : { min: s.min },
        ...s.max === void 0 ? {} : { max: s.max },
        ...s.step === void 0 ? {} : { step: s.step },
        ...s.unit === void 0 ? {} : { unit: s.unit }
      };
    case fs:
      return { type: "boolean", key: s.key };
    case gs:
      return { type: "text_list", key: s.key };
    case ps:
      return { type: "select", key: s.key, options: Ss(s) };
    default:
      return { type: "text", key: s.key };
  }
}
function Ss(s) {
  return (s.options ?? []).map((t) => ({ value: t, label: t }));
}
function Os(s) {
  return Re(xs(s));
}
function Ts(s) {
  if (pt(s.key))
    return u("config.threshold.label", { mode: $s(s.key) });
  const t = `config.field.${s.key}`;
  return z(t, "config.title");
}
function ks(s, t) {
  return Array.isArray(s) && Array.isArray(t) ? s.length === t.length && s.every((e, n) => e === t[n]) : s === t;
}
function Cs(s, t) {
  if (s.kind !== "number")
    return t === void 0 ? null : t;
  if (t === "" || t === void 0 || t === null)
    return null;
  const e = typeof t == "number" ? t : Number(t);
  return Number.isFinite(e) ? Number.isInteger(s.step) ? Math.round(e) : e : null;
}
const B = class B extends k {
  constructor() {
    super(), this._draft = {}, this._errors = {}, this._busy = !1, this.thermostatId = "";
  }
  connectedCallback() {
    super.connectedCallback(), this._load();
  }
  updated(t) {
    super.updated(t), t.has("thermostatId") && this.thermostatId !== "" ? this._load() : t.has("hass") && this._payload === void 0 && this._loadError === void 0 && this._load();
  }
  render() {
    if (this.hass === void 0)
      return p;
    if (this._loadError !== void 0)
      return this._renderLoadError();
    const e = this._payload;
    return e === void 0 ? f`<ha-card>
                <div class="card-content"><p class="empty">${u("config.loading")}</p></div>
            </ha-card>` : e.fields.length === 0 ? f`<ha-card>
                <div class="card-content"><p class="empty">${u("config.empty")}</p></div>
            </ha-card>` : f`
            <ha-card>
                <div class="card-content">
                    <h2>${u("config.title")}</h2>
                    ${this._renderNotice()} ${this._renderGroups(e)}
                </div>
                ${this._renderActions(e)}
            </ha-card>
        `;
  }
  // ---------------------------------------------------------------- state
  get _target() {
    return this.thermostatId === "" ? null : this.thermostatId;
  }
  get _values() {
    return this._payload?.values ?? {};
  }
  /**
   * The keys of the draft that differ from what was loaded.
   *
   * This is the boundary the batch crosses to become JSON, so no value may
   * leave as `undefined`: it would be dropped on the way and the integration
   * would answer a shorter batch with a success. `coerce` already turns an
   * empty control into `null`; this keeps that rule true for any field kind
   * added later.
   */
  get _changes() {
    const t = {};
    for (const [e, n] of Object.entries(this._draft))
      n !== void 0 && !ks(n, this._values[e]) && (t[e] = n);
    return t;
  }
  get _dirty() {
    return Object.keys(this._changes).length > 0;
  }
  async _load() {
    const t = this.hass;
    if (t !== void 0) {
      try {
        const e = await As(t, this._target);
        this._apply(e), this._notice = void 0, this._loadError = void 0;
      } catch (e) {
        this._loadError = z(
          `error.${Gt(e) ?? ""}`,
          "error.unknown"
        );
      }
      this.requestUpdate();
    }
  }
  /** Replace the loaded values and the draft with an answer of the integration. */
  _apply(t) {
    this._payload = t, this._draft = { ...t.values }, this._errors = {};
  }
  async _save() {
    const t = this.hass;
    if (t === void 0 || this._busy)
      return;
    const e = this._changes;
    if (Object.keys(e).length !== 0) {
      this._busy = !0, this._notice = void 0, this.requestUpdate();
      try {
        const n = await Es(t, this._target, e);
        this._afterSave(n);
      } catch (n) {
        this._notice = {
          kind: "error",
          text: z(`error.${Gt(n) ?? ""}`, "error.unknown")
        };
      }
      this._busy = !1, this.requestUpdate();
    }
  }
  /**
   * Take a save answer.
   *
   * The answer is authoritative: a written batch comes back with the values
   * that were applied, and a refused one with the values in effect plus the
   * codes. A refusal keeps the draft as it is typed, so the user corrects the
   * field that was refused instead of losing what they entered.
   */
  _afterSave(t) {
    if (t.saved) {
      this._apply(t), this._notice = { kind: "success", text: u("config.notice.saved") };
      return;
    }
    this._payload = t, this._errors = t.errors, this._notice = void 0;
  }
  _discard() {
    this._draft = { ...this._values }, this._errors = {}, this._notice = void 0, this.requestUpdate();
  }
  // --------------------------------------------------------------- render
  _renderLoadError() {
    return f`
            <ha-card>
                <div class="card-content">
                    <p class="notice error">${this._loadError}</p>
                </div>
                <div class="card-actions">
                    <button class="primary" @click=${() => {
      this._reload();
    }}>
                        ${u("config.action.retry")}
                    </button>
                </div>
            </ha-card>
        `;
  }
  async _reload() {
    this._loadError = void 0, await this._load();
  }
  _renderNotice() {
    const t = this._notice;
    return t === void 0 ? p : f`<p class="notice ${t.kind}">${t.text}</p>`;
  }
  /**
   * Draw the fields group by group.
   *
   * The group order is the card's, not the transport's: the two entities that
   * say whether the feature runs at all come first, then the thresholds that
   * tune it, then the stored configuration. Inside a group a key of `rankOf`
   * sorts before the others, so the switch precedes the rest mode the
   * integration serves first.
   */
  _renderGroups(t) {
    const e = /* @__PURE__ */ new Map();
    for (const r of t.fields) {
      const i = vs(r.key), o = e.get(i);
      o === void 0 ? e.set(i, [r]) : o.push(r);
    }
    const n = [gt, ft, ...e.keys()].filter(
      (r, i, o) => e.has(r) && o.indexOf(r) === i
    );
    return f`${n.map((r) => {
      const o = (e.get(r) ?? []).slice().sort((l, a) => zt(l.key) - zt(a.key));
      return this._renderGroup(r, o);
    })}`;
  }
  _renderGroup(t, e) {
    const n = ws[t];
    return f`
            ${n === void 0 ? p : f`<h3>${u(n)}</h3>`}
            <div class="fields">${e.map((r) => this._renderField(r))}</div>
        `;
  }
  _renderField(t) {
    const e = this._errors[t.key], n = this._draft[t.key];
    return f`
            <div class="field ${t.kind === "text_list" ? "wide" : ""}">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${Os(t)}
                    .value=${n}
                    .label=${Ts(t)}
                    .disabled=${this._busy}
                    @value-changed=${(r) => this._onFieldChanged(t, r.detail.value)}
                ></ha-selector>
                ${e === void 0 ? p : f`<span class="error">${z(`error.${e}`, "error.unknown")}</span>`}
            </div>
        `;
  }
  _onFieldChanged(t, e) {
    if (this._draft = { ...this._draft, [t.key]: Cs(t, e) }, this._errors[t.key] !== void 0) {
      const n = { ...this._errors };
      delete n[t.key], this._errors = n;
    }
    this._notice = void 0, this.requestUpdate();
  }
  /**
   * Draw the action row: aligned to the end, the save action last.
   *
   * The order and the alignment are asserted by a test, because the row is the
   * only place that says whether the draft has been written.
   */
  _renderActions(t) {
    const e = this._dirty && !this._busy && t.thermostat !== null;
    return f`
            <div class="card-actions">
                ${this._dirty ? f`<span class="unsaved">${u("config.notice.unsaved")}</span>` : p}
                <button
                    class="discard"
                    ?disabled=${!this._dirty || this._busy}
                    @click=${() => this._discard()}
                >
                    ${u("config.action.discard")}
                </button>
                <button
                    class="primary save"
                    ?disabled=${!e}
                    @click=${() => {
      this._save();
    }}
                >
                    ${this._busy ? u("config.action.saving") : u("config.action.save")}
                </button>
            </div>
        `;
  }
};
B.properties = {
  ...k.properties,
  thermostatId: { attribute: !1, type: String }
}, B.styles = Yt`
        /* The section sits where a native configuration section sits: the same
           margin around it, and a card of the same width. The dashboard adds no
           frame around a plugin's contribution, so this element draws the
           surface that a native section draws around its own. */
        :host {
            display: block;
            box-sizing: border-box;
            padding: 16px;
            color: var(--primary-text-color);
        }
        /* The frame is a ha-card, as in the configuration sections of the
           dashboard. An environment without ha-card still renders the children,
           only without the frame. */
        ha-card {
            display: block;
            max-width: 1240px;
            background-color: var(--vtherm-surface, var(--card-background-color));
            border: 1px solid var(--vtherm-border, var(--divider-color));
            border-radius: var(--ha-card-border-radius, 12px);
        }
        .card-content {
            padding: 16px;
        }
        h2 {
            margin: 0 0 12px;
            font-size: 1.125rem;
            font-weight: 500;
        }
        h3 {
            margin: 16px 0 0;
            font-size: 0.875rem;
            font-weight: 500;
            letter-spacing: 0.04em;
            text-transform: uppercase;
            color: var(--secondary-text-color);
        }
        .fields {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
            column-gap: 16px;
            align-items: start;
            margin: 12px 0 0;
        }
        .field {
            display: block;
            margin: 0 0 12px;
        }
        .field.wide {
            grid-column: 1 / -1;
        }
        .error {
            display: block;
            margin: 4px 0 0;
            color: var(--error-color);
            font-size: 0.75rem;
        }
        .notice {
            margin: 0 0 12px;
            padding: 8px 12px;
            border-radius: 4px;
        }
        .notice.success {
            background: var(--success-color);
            color: var(--text-primary-color);
        }
        .notice.error {
            background: var(--error-color);
            color: var(--text-primary-color);
        }
        .empty {
            margin: 0;
            color: var(--secondary-text-color);
        }
        .card-actions {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 8px;
            padding: 8px 16px 16px;
        }
        button {
            padding: 6px 16px;
            border: 1px solid var(--divider-color);
            border-radius: 4px;
            background: none;
            color: var(--primary-text-color);
            font: inherit;
            cursor: pointer;
        }
        button.primary {
            border-color: var(--primary-color);
            background: var(--primary-color);
            color: var(--text-primary-color);
        }
        button:disabled {
            opacity: 0.5;
            cursor: default;
        }
    `;
let it = B;
function Z(s, t) {
  try {
    return Pe(s, t);
  } catch {
    return { deviceId: void 0, entities: [], climate: void 0, byKey: {} };
  }
}
function Ns(s, t) {
  return Z(s, t).climate;
}
function Ps(s, t) {
  return t === "" ? !1 : Z(s, t).entities.some(
    (e) => e.platform === ut
  );
}
function Ft(s) {
  const t = s?.[hs];
  if (!(typeof t != "object" || t === null || Array.isArray(t)))
    return t;
}
function oe(s, t) {
  const { entities: e, climate: n } = Z(s, t);
  if (n !== void 0) {
    const r = Ft(s.states[n]?.attributes);
    if (r !== void 0)
      return r;
  }
  for (const r of e) {
    if (r.entityId === n)
      continue;
    const i = Ft(s.states[r.entityId]?.attributes);
    if (i !== void 0)
      return i;
  }
}
function G(s) {
  if (typeof s == "number" && Number.isFinite(s))
    return s;
  if (typeof s == "string" && s.trim() !== "") {
    const t = Number(s);
    return Number.isFinite(t) ? t : void 0;
  }
}
function st(s) {
  return typeof s == "string" && s !== "" ? s : void 0;
}
function Ms(s) {
  return typeof s == "boolean" ? s : void 0;
}
function Rs(s) {
  const t = s?.thresholds;
  if (typeof t != "object" || t === null)
    return {};
  const e = {};
  for (const [n, r] of Object.entries(t))
    e[n] = G(r);
  return e;
}
function Us(s, t) {
  const e = oe(s, t);
  if (e !== void 0)
    return {
      enabled: Ms(e.enabled),
      currentTemperature: G(e.current_temperature),
      targetTemperature: G(e.target_temperature),
      currentGap: G(e.current_gap),
      selectedFanMode: st(e.selected_fan_mode),
      sentFanMode: st(e.sent_fan_mode),
      restMode: st(e.rest_mode),
      thresholds: Rs(e)
    };
}
function Kt(s, t) {
  return t === "" ? !1 : oe(s, t) !== void 0 ? !0 : Ps(s, t);
}
function Vt(s, t) {
  const e = Z(s, t).deviceId, n = e === void 0 ? void 0 : s.devices?.[e]?.name;
  if (typeof n == "string" && n !== "")
    return n;
  const r = Ns(s, t), i = r === void 0 ? void 0 : s.states[r]?.attributes.friendly_name;
  return typeof i == "string" && i !== "" ? i : t;
}
const D = "—";
function Is(s) {
  return Object.entries(s).filter(
    (t) => t[1] !== void 0
  );
}
const q = class q extends k {
  constructor() {
    super(), this.thermostatId = "";
  }
  render() {
    const t = this.hass;
    if (t === void 0 || this.thermostatId === "")
      return p;
    const e = Us(t, this.thermostatId);
    return e === void 0 ? this._renderUnavailable(t) : f`
            <h2>${u("widget.title")}</h2>
            <p class="subtitle">${Vt(t, this.thermostatId)}</p>
            ${this._renderBody(e)}
        `;
  }
  _renderUnavailable(t) {
    return f`
            <h2>${u("widget.title")}</h2>
            <p class="subtitle">${Vt(t, this.thermostatId)}</p>
            <p class="empty">${u("widget.waiting")}</p>
        `;
  }
  _renderBody(t) {
    const e = this._renderThresholds(t);
    return t.enabled === !1 ? f`<p class="notice">${u("widget.disabled")}</p>${e}` : f`${this._renderDecision(t)}${e}`;
  }
  _renderDecision(t) {
    return f`
            <table>
                <tbody>
                    <tr>
                        <th scope="row">${u("widget.current_temperature")}</th>
                        <td class="value ${this._classOf(t.currentTemperature)}">
                            ${this._renderTemperature(t.currentTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.target_temperature")}</th>
                        <td class="value ${this._classOf(t.targetTemperature)}">
                            ${this._renderTemperature(t.targetTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.gap")}</th>
                        <td class="value ${this._classOf(t.currentGap)}">
                            ${this._renderGap(t.currentGap)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.selected")}</th>
                        <td class="value ${t.selectedFanMode === void 0 ? "missing" : ""}">
                            ${t.selectedFanMode ?? D}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.sent")}</th>
                        <td class="value ${t.sentFanMode === void 0 ? "missing" : ""}">
                            ${t.sentFanMode ?? D}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${u("widget.rest")}</th>
                        <td class="value ${t.restMode === void 0 ? "missing" : ""}">
                            ${t.restMode ?? D}
                        </td>
                    </tr>
                </tbody>
            </table>
        `;
  }
  /**
   * Draw the thresholds, in the order Python published them.
   *
   * A `fan_mode` whose threshold is unknown is left out rather than drawn as a
   * dash: a mode without a threshold never participates in the selection, so
   * listing it would read as a mode the regulation may pick while it cannot.
   * A key this bundle does not know is drawn as it is rather than dropped: a
   * newer integration may publish a `fan_mode` that did not exist at build
   * time, and hiding it would make the dashboard disagree with the runtime.
   */
  _renderThresholds(t) {
    const e = Is(t.thresholds);
    return e.length === 0 ? f`` : f`
            <table>
                <thead>
                    <tr>
                        <th scope="col">${u("widget.thresholds")}</th>
                        <th scope="col"></th>
                    </tr>
                </thead>
                <tbody>
                    ${e.map(
      ([n, r]) => this._renderThresholdRow(n, r)
    )}
                </tbody>
            </table>
        `;
  }
  _renderThresholdRow(t, e) {
    return e === 0 ? f`
                <tr>
                    <th scope="row">${t}</th>
                    <td class="value inactive">${u("widget.inactive")}</td>
                </tr>
            ` : f`
            <tr>
                <th scope="row">${t}</th>
                <td class="value">${e}</td>
            </tr>
        `;
  }
  _renderTemperature(t) {
    if (t === void 0)
      return D;
    const e = this.hass?.config?.unit_system?.temperature, n = t.toFixed(1);
    return e === void 0 ? n : `${n} ${e}`;
  }
  _renderGap(t) {
    return this._renderTemperature(t);
  }
  _classOf(t) {
    return t === void 0 ? "missing" : "";
  }
};
q.properties = {
  ...k.properties,
  thermostatId: { attribute: !1, type: String }
}, q.styles = Yt`
        :host {
            display: block;
            padding: 16px;
        }
        h2 {
            margin: 0 0 4px;
            font-size: 1rem;
            font-weight: 500;
        }
        .subtitle {
            margin: 0 0 12px;
            color: var(--secondary-text-color);
            font-size: 0.875rem;
        }
        .empty {
            margin: 0;
            color: var(--secondary-text-color);
        }
        .notice {
            margin: 0 0 12px;
            padding: 8px 12px;
            border-radius: var(--ha-card-border-radius, 8px);
            background: var(--secondary-background-color);
            color: var(--secondary-text-color);
        }
        table {
            width: 100%;
            border-collapse: collapse;
            font-size: 0.875rem;
        }
        th,
        td {
            padding: 6px 8px;
            text-align: start;
            border-bottom: 1px solid var(--divider-color);
        }
        th {
            color: var(--secondary-text-color);
            font-weight: 500;
        }
        td.value {
            text-align: end;
            font-variant-numeric: tabular-nums;
        }
        td.missing {
            color: var(--secondary-text-color);
        }
        td.inactive {
            color: var(--secondary-text-color);
            font-style: italic;
        }
    `;
let ot = q;
const ae = `${R}-widget`, ce = `${R}-config-card`;
function de(s, t) {
  customElements.get(s) === void 0 && customElements.define(s, t);
}
de(ae, ot);
de(ce, it);
He();
xe({
  id: R,
  translations: V,
  contributions: {
    thermostat_widget: [
      {
        id: `${R}.widget.overview`,
        component: ae,
        size: { columns: 1 },
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: t }) => Kt(s, t)
      }
    ],
    thermostat_config: [
      {
        id: `${R}.config.auto_fan`,
        component: ce,
        title: "contribution.card.title",
        icon: "mdi:fan-auto",
        group: Ce.features,
        // The card owns its cycle: the dashboard cannot write our fields,
        // so it must draw no save bar of its own.
        save_actions: "component",
        placement: { last: !0 },
        visible: ({ hass: s, thermostatId: t }) => Kt(s, t)
      }
    ]
  }
});
