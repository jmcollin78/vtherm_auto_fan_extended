// node_modules/@vtherm/dashboard-sdk/dist/types.js
var un = [
	"top_tab",
	"tab_page",
	"global_page",
	"global_widget",
	"general_config",
	"thermostat_config",
	"thermostat_widget"
], dn = [
	1,
	2,
	3,
	"full"
], tr = [
	1,
	2,
	3
], 
// node_modules/@vtherm/dashboard-sdk/dist/validation.js
ar = class extends Error {
	issues;
	constructor(e) {
		super(`The plugin definition is not valid:
${e.map((e) => `  ${e.path}: ${e.message}`).join("\n")}`), this.name = "UiPluginValidationError", this.issues = e;
	}
}, i = [
	"top_tab",
	"tab_page",
	"global_page",
	"general_config",
	"thermostat_config"
], a = [
	"tab_page",
	"global_page",
	"global_widget",
	"general_config",
	"thermostat_config",
	"thermostat_widget"
], o = [
	"first",
	"last",
	"before",
	"after",
	"replace",
	"remove"
], s = [
	"order",
	"priority",
	"position",
	"weight"
];
function c(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function l(e) {
	return typeof e == "string" && e.trim() !== "";
}
function u(e) {
	return typeof e == "string" ? JSON.stringify(e) : String(e);
}
function d(e, t, n, r) {
	t in e && !l(e[t]) && r.push({
		path: `${n}.${t}`,
		message: `'${t}' must be a non-empty string, got ${u(e[t])}`
	});
}
function ee(e, t, n, r, i) {
	l(e[t]) || r.push({
		path: `${n}.${t}`,
		message: `'${t}' is required: ${i}`
	});
}
var f = ["general_config", "thermostat_config"];
function te(e, t, n, r, i) {
	f.includes(e) ? i !== void 0 && r.push({
		path: `${n}.${t}`,
		message: i
	}) : r.push({
		path: `${n}.${t}`,
		message: `'${t}' is only accepted by the contributions of ${f.join(" and ")}`
	});
}
var ne = ["global_widget", "thermostat_widget"], re = ["columns", "rows"];
function p(e, t, n, r, p) {
	if (!c(n)) {
		p.push({
			path: r,
			message: "A contribution must be an object"
		});
		return;
	}
	let m = `${e}.`, h = n.id;
	l(h) ? h.startsWith(m) && h.length !== m.length || p.push({
		path: `${r}.id`,
		message: `The identifier ${u(h)} must start with the identifier of the plugin and a dot, followed by a name (${m}<name>)`
	}) : p.push({
		path: `${r}.id`,
		message: "'id' is required and must be a non-empty string"
	});
	for (let e of s) e in n && p.push({
		path: `${r}.${e}`,
		message: "A numeric order is not supported, declare the position with 'placement'"
	});
	let g = !1;
	return "placement" in n && (function(e, t, n) {
		if (!c(e)) return n.push({
			path: t,
			message: "The placement must be an object with one form: first, last, before, after, replace or remove"
		}), !1;
		let r = Object.keys(e), i = r.filter((e) => !o.includes(e));
		for (let e of i) n.push({
			path: `${t}.${e}`,
			message: `Unknown placement form '${e}', expected one of ${o.join(", ")}. A numeric order is not supported`
		});
		let a = r.filter((e) => o.includes(e));
		if (a.length !== 1) return n.push({
			path: t,
			message: `A placement has exactly one form, found ${a.length === 0 ? "none" : a.join(" and ")}`
		}), !1;
		let s = a[0], d = e[s];
		return (s === "first" || s === "last") && d !== !0 ? (n.push({
			path: `${t}.${s}`,
			message: `The value of '${s}' must be true, got ${u(d)}`
		}), !1) : s !== "first" && s !== "last" && !l(d) ? (n.push({
			path: `${t}.${s}`,
			message: `The value of '${s}' must be the identifier of a contribution, got ${u(d)}`
		}), !1) : i.length === 0;
	}(n.placement, `${r}.placement`, p), g = c(n.placement) && "remove" in n.placement), "on_missing" in n && n.on_missing !== "last" && n.on_missing !== "skip" && p.push({
		path: `${r}.on_missing`,
		message: `'on_missing' must be "last" or "skip", got ${u(n.on_missing)}`
	}), "visible" in n && typeof n.visible != "function" && p.push({
		path: `${r}.visible`,
		message: "'visible' must be a function"
	}), g || (i.includes(t) && ee(n, "title", r, p, "the key of the title in the translation catalog of the plugin"), a.includes(t) && ee(n, "component", r, p, "the tag name of the custom element"), t === "tab_page" && ee(n, "tab", r, p, "the identifier of the top tab where the entry is shown"), t === "top_tab" && "zone" in n && n.zone !== "start" && n.zone !== "end" && p.push({
		path: `${r}.zone`,
		message: `'zone' must be "start" or "end", got ${u(n.zone)}`
	}), "save_actions" in n && function(e, t, n, r) {
		f.includes(e) ? t !== "component" && t !== "dashboard" && r.push({
			path: n,
			message: `'save_actions' must be "component" or "dashboard", got ${u(t)}`
		}) : r.push({
			path: n,
			message: `'save_actions' is only accepted by the contributions of ${f.join(" and ")}`
		});
	}(t, n.save_actions, `${r}.save_actions`, p), "status" in n && te(t, "status", r, p, typeof n.status == "function" ? void 0 : "'status' must be a function"), "feature" in n && te(t, "feature", r, p, l(n.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in n && function(e, t, n, r) {
		if (!ne.includes(e)) r.push({
			path: n,
			message: `'size' is only accepted by the contributions of ${ne.join(" and ")}`
		});
		else if (!c(t)) r.push({
			path: n,
			message: `'size' must be an object with 'columns' and 'rows', got ${u(t)}`
		});
		else {
			for (let e of Object.keys(t).filter((e) => !re.includes(e))) r.push({
				path: `${n}.${e}`,
				message: `Unknown key '${e}' of 'size', expected ${re.join(" or ")}`
			});
			"columns" in t && !dn.includes(t.columns) && r.push({
				path: `${n}.columns`,
				message: `'columns' must be 1, 2, 3 or "full", got ${u(t.columns)}`
			}), "rows" in t && !tr.includes(t.rows) && r.push({
				path: `${n}.rows`,
				message: `'rows' must be 1, 2 or 3, got ${u(t.rows)}`
			});
		}
	}(t, n.size, `${r}.size`, p), d(n, "icon", r, p), d(n, "group", r, p)), l(h) ? h : void 0;
}
// node_modules/@vtherm/dashboard-sdk/dist/registry.js
var m = class extends Error {
	constructor() {
		super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
	}
};
// node_modules/@vtherm/dashboard-sdk/dist/translations.js
function h(e) {
	return e.trim().toLowerCase().replace(/_/g, "-");
}
function g(e) {
	let t = h(e), n = t.split("-")[0] ?? t;
	return [...new Set([
		t,
		n,
		"en"
	].filter((e) => e !== ""))];
}
function ie(e) {
	return typeof e == "function";
}
function ae(e) {
	let t = Object.keys(e), n = e.default, r = Object.prototype.toString.call(e) === "[object Module]" && "default" in e, i = t.length === 1 && t[0] === "default" && typeof n == "object" && !!n && typeof n.other != "string";
	return r || i ? n : e;
}
function oe(e, t, n) {
	return e[new Intl.PluralRules(t).select(n)] ?? e.other;
}
var se = Object.freeze({
	deviceId: void 0,
	entities: Object.freeze([]),
	climate: void 0,
	byKey: Object.freeze({})
});
function ce(e, t) {
	let n = e.devices, r = e.entities;
	if (n === void 0 || r === void 0 || typeof t != "string" || t === "") return se;
	let i = Object.values(n).find((e) => (e.identifiers ?? []).some((e) => e[0] === "versatile_thermostat" && e[1] === t));
	if (i === void 0) return se;
	let a = [], o = {}, s;
	for (let e of Object.values(r)) {
		if (e.device_id !== i.id) continue;
		let t = e.entity_id.slice(0, Math.max(0, e.entity_id.indexOf("."))), n = typeof e.translation_key == "string" && e.translation_key !== "" ? e.translation_key : void 0;
		a.push({
			entityId: e.entity_id,
			domain: t,
			translationKey: n,
			platform: e.platform
		}), n !== void 0 && !(n in o) && (o[n] = e.entity_id), t === "climate" && s === void 0 && (s = e.entity_id);
	}
	return {
		deviceId: i.id,
		entities: a,
		climate: s,
		byKey: o
	};
}
// node_modules/@vtherm/dashboard-sdk/dist/fields.js
var le = ["sensor", "binary_sensor"];
function ue(e) {
	let t = e.domains ?? [], n = e.device_classes ?? [];
	if (n.length === 0) return t.length === 0 ? void 0 : [{ domain: [...t] }];
	let r = e.device_class_domains ?? le, i = t.length === 0 ? [...r] : t.filter((e) => r.includes(e)), a = t.filter((e) => !r.includes(e));
	return [...i.length === 0 ? [] : [{
		domain: i,
		device_class: [...n]
	}], ...a.length === 0 ? [] : [{ domain: a }]];
}
function _(e, t) {
	return t === void 0 ? {} : { [e]: t };
}
// node_modules/@vtherm/dashboard-sdk/dist/ha-controls.js
var de = [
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
], et = /* @__PURE__ */ new Set([
	"ha-progress-button",
	"ha-list-base",
	"ha-list-item-button"
]), tt = () => de.filter((e) => !et.has(e)), nt = ["ha-spinner", "ha-circular-progress"], rt = [
	"home-assistant",
	"home-assistant-main",
	"partial-panel-resolver"
], it;
function v(e = customElements) {
	let t = [...de, ...nt], n = Object.fromEntries(t.map((t) => [t, e.get(t) !== void 0]));
	return {
		loaded: n["ha-selector"],
		defined: n,
		spinner: nt.find((e) => n[e])
	};
}
var at = (e) => tt().every((t) => e.defined[t]) && e.spinner !== void 0, ot = (e) => new Promise((t) => setTimeout(t, e));
async function st(e) {
	try {
		let t = document.createElement("partial-panel-resolver");
		if (typeof t.getRoutes != "function") return;
		await t.getRoutes([{
			component_name: "config",
			url_path: "a"
		}]).routes?.a?.load?.(), await e.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
	} catch {}
}
async function ct(e, t) {
	let n = v(e);
	if (at(n) || !rt.some((t) => e.get(t) !== void 0)) return n;
	let r = tt().filter((e) => !n.defined[e]), i = Promise.all(r.map((t) => e.whenDefined(t)));
	return await Promise.race([i, ot(t)]), v(e).loaded || (await st(e), await Promise.race([e.whenDefined("ha-selector"), ot(t / 2)])), v(e);
}
// node_modules/@lit/reactive-element/css-tag.js
var y = globalThis, b = y.ShadowRoot && (y.ShadyCSS === void 0 || y.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, x = Symbol(), lt = /* @__PURE__ */ new WeakMap(), ut = class {
	constructor(e, t, n) {
		if (this._$cssResult$ = !0, n !== x) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, t = this.t;
		if (b && e === void 0) {
			let n = t !== void 0 && t.length === 1;
			n && (e = lt.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && lt.set(t, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, dt = (e) => new ut(typeof e == "string" ? e : e + "", void 0, x), en = (e, ...t) => new ut(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, x), tn = (e, t) => {
	if (b) e.adoptedStyleSheets = t.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let n of t) {
		let t = document.createElement("style"), r = y.litNonce;
		r !== void 0 && t.setAttribute("nonce", r), t.textContent = n.cssText, e.appendChild(t);
	}
}, nn = b ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return dt(t);
})(e) : e, 
// node_modules/@lit/reactive-element/reactive-element.js
{ is: rn, defineProperty: an, getOwnPropertyDescriptor: on, getOwnPropertyNames: sn, getOwnPropertySymbols: cn, getPrototypeOf: ln } = Object, e = globalThis, t = e.trustedTypes, er = t ? t.emptyScript : "", n = e.reactiveElementPolyfillSupport, S = (e, t) => e, nr = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? er : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, rr = (e, t) => !rn(e, t), ir = {
	attribute: !0,
	type: String,
	converter: nr,
	reflect: !1,
	useDefault: !1,
	hasChanged: rr
};
Symbol.metadata ??= Symbol("metadata"), e.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var C = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = ir) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && an(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = on(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? ir;
	}
	static _$Ei() {
		if (this.hasOwnProperty(S("elementProperties"))) return;
		let e = ln(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(S("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(S("properties"))) {
			let e = this.properties, t = [...sn(e), ...cn(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(nn(e));
		} else e !== void 0 && t.push(nn(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return tn(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? nr : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? nr : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? rr)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			(e = this.shouldUpdate(t)) ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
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
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
C.elementStyles = [], C.shadowRootOptions = { mode: "open" }, C[S("elementProperties")] = /* @__PURE__ */ new Map(), C[S("finalized")] = /* @__PURE__ */ new Map(), n?.({ ReactiveElement: C }), (e.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var r = globalThis, or = (e) => e, w = r.trustedTypes, sr = w ? w.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, cr = "$lit$", T = `lit$${Math.random().toFixed(9).slice(2)}$`, lr = "?" + T, ur = `<${lr}>`, E = document, D = () => E.createComment(""), O = (e) => e === null || typeof e != "object" && typeof e != "function", dr = Array.isArray, ei = "[ 	\n\f\r]", k = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ti = /-->/g, ni = />/g, A = RegExp(`>|${ei}(?:([^\\s"'>=/]+)(${ei}*=${ei}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), ri = /'/g, ii = /"/g, ai = /^(?:script|style|textarea|title)$/i, j = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), M = Symbol.for("lit-noChange"), N = Symbol.for("lit-nothing"), oi = /* @__PURE__ */ new WeakMap(), P = E.createTreeWalker(E, 129);
function si(e, t) {
	if (!dr(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return sr === void 0 ? t : sr.createHTML(t);
}
var ci = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = k;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, (c = o.exec(n)) !== null);) u = o.lastIndex, o === k ? c[1] === "!--" ? o = ti : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = A) : (ai.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = A) : o = ni : o === A ? c[0] === ">" ? (o = i ?? k, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? A : c[3] === "\"" ? ii : ri) : o === ii || o === ri ? o = A : o === ti || o === ni ? o = k : (o = A, i = void 0);
		let d = o === A && e[t + 1].startsWith("/>") ? " " : "";
		a += o === k ? n + ur : l >= 0 ? (r.push(s), n.slice(0, l) + cr + n.slice(l) + T + d) : n + T + (l === -2 ? t : d);
	}
	return [si(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, F = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = ci(t, n);
		if (this.el = e.createElement(l, r), P.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = P.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(cr)) {
					let t = u[o++], n = i.getAttribute(e).split(T), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? ui : r[1] === "?" ? di : r[1] === "@" ? ea : R
					}), i.removeAttribute(e);
				} else e.startsWith(T) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (ai.test(i.tagName)) {
					let e = i.textContent.split(T), t = e.length - 1;
					if (t > 0) {
						i.textContent = w ? w.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], D()), P.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], D());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === lr) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(T, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += T.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = E.createElement("template");
		return n.innerHTML = e, n;
	}
};
function I(e, t, n = e, r) {
	if (t === M) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = O(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e))._$AT(e, n, r), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = I(e, i._$AS(e, t.values), i, r)), t;
}
var li = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? E).importNode(t, !0);
		P.currentNode = r;
		let i = P.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new L(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new ta(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = P.nextNode(), a++);
		}
		return P.currentNode = E, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, L = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = N, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = I(this, e, t), O(e) ? e === N || e == null || e === "" ? (this._$AH !== N && this._$AR(), this._$AH = N) : e !== this._$AH && e !== M && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? ((e) => dr(e) || typeof e?.[Symbol.iterator] == "function")(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== N && O(this._$AH) ? this._$AA.nextSibling.data = e : this.T(E.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = F.createElement(si(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new li(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = oi.get(e.strings);
		return t === void 0 && oi.set(e.strings, t = new F(e)), t;
	}
	k(t) {
		dr(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(D()), this.O(D()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = or(e).nextSibling;
			or(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, R = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = N, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = N;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = I(this, e, t, 0), (a = !O(e) || e !== this._$AH && e !== M) && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) (s = I(this, r[n + o], t, o)) === M && (s = this._$AH[o]), a ||= !O(s) || s !== this._$AH[o], s === N ? e = N : e !== N && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === N ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, ui = class extends R {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === N ? void 0 : e;
	}
}, di = class extends R {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== N);
	}
}, ea = class extends R {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = I(this, e, t, 0) ?? N) === M) return;
		let n = this._$AH, r = e === N && n !== N || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== N && (n === N || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, ta = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		I(this, e);
	}
};
(0, r.litHtmlPolyfillSupport)?.(F, L), (r.litHtmlVersions ??= []).push("3.3.3");
var na = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new L(t.insertBefore(D(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, 
// node_modules/lit-element/lit-element.js
z = globalThis, B = class extends C {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = na(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return M;
	}
};
B._$litElement$ = !0, B.finalized = !0, z.litElementHydrateSupport?.({ LitElement: B }), (0, z.litElementPolyfillSupport)?.({ LitElement: B }), (z.litElementVersions ??= []).push("4.2.2");
// src/translations.ts
var ra = {
	"contribution.card.title": "Auto fan",
	"widget.title": "Auto fan",
	"widget.disabled": "The auto fan is switched off.",
	"widget.waiting": "No evaluation yet.",
	"widget.current_temperature": "Current temperature",
	"widget.target_temperature": "Target temperature",
	"widget.gap": "Gap",
	"widget.selected": "Selected mode",
	"widget.sent": "Sent mode",
	"widget.withheld": "Withheld mode",
	"widget.withheld_wait": "in {seconds} s",
	"widget.rest": "Rest mode",
	"widget.hysteresis": "Hysteresis",
	"widget.min_delay": "Minimum delay",
	"widget.thresholds": "Thresholds",
	"widget.inactive": "inactive",
	"config.title": "Auto fan",
	"config.scope": "Configuration scope",
	"config.scope.global": "This thermostat uses the central configuration. Create a dedicated configuration to customise its settings.",
	"config.scope.dedicated": "These settings come from a configuration dedicated to this thermostat.",
	"config.scope.enable": "Personalise this thermostat",
	"config.scope.disable": "Use the central configuration",
	"config.scope.pending": "Switching scope…",
	"config.scope.immediate": "The scope change takes effect immediately, without waiting for a save.",
	"config.readonly": "The fields are read-only while using the central configuration.",
	"config.group.thresholds": "Thresholds",
	"config.group.control": "Control",
	"config.group.general": "Settings",
	"config.threshold.label": "Threshold “{mode}”",
	"config.field.enabled": "Enable the auto fan",
	"config.field.rest_mode": "Rest mode",
	"config.field.exclusion_patterns": "Exclusion patterns",
	"config.field.fan_mode_select_entity": "Fan-mode source entity",
	"config.field.hysteresis": "Hysteresis",
	"config.field.min_delay": "Minimum delay between changes (minutes)",
	"config.pattern.label": "Exclusion pattern {index}",
	"config.action.save": "Save",
	"config.action.saving": "Saving…",
	"config.action.discard": "Discard",
	"config.action.retry": "Retry",
	"config.action.add_pattern": "Add a pattern",
	"config.action.remove_pattern": "Remove",
	"config.notice.saved": "The configuration was saved.",
	"config.notice.unsaved": "There are unsaved changes.",
	"config.notice.save_to_apply": "Save to refresh the fan modes. Until then the settings below still describe the saved configuration.",
	"config.notice.draft_modes": "This choice offers: {modes}.",
	"config.empty": "This thermostat has no auto fan.",
	"config.loading": "Loading…",
	"error.invalid_regex": "This is not a valid regular expression.",
	"error.unknown_field": "This field is not known to the integration.",
	"error.invalid_type": "This value has the wrong type.",
	"error.out_of_range": "This value is outside the allowed range.",
	"error.not_applied": "This setting has no control to be applied to yet.",
	"error.no_config_entry": "No dedicated configuration entry owns the settings of this thermostat.",
	"error.last_config_entry": "This is the only Auto Fan configuration entry and cannot be removed from here.",
	"error.unauthorized": "Only an administrator may change this configuration.",
	"error.unknown": "The configuration could not be saved."
}, V = function(e, t = {}) {
	let n = /* @__PURE__ */ new Map([["en", e]]), r = /* @__PURE__ */ new Map();
	for (let [e, i] of Object.entries(t)) ie(i) ? r.set(h(e), i) : n.set(h(e), i);
	let i = [], a = /* @__PURE__ */ new Set(), o = "en", s = (e) => {
		let t = `${e.code}|${e.language}|${e.key}|${e.detail ?? ""}`;
		a.has(t) || (a.add(t), i.push(e));
	}, c = (e, t, r = {}) => {
		let i = g(e);
		for (let a of i) {
			let o = n.get(a)?.[t], c;
			if (o !== void 0) {
				if (a === "en" && i.some((e) => e !== "en" && n.has(e)) && s({
					code: "fallback",
					language: e,
					key: t
				}), typeof o == "string") c = o;
				else {
					let n = r.count;
					typeof n != "number" && s({
						code: "missing_param",
						language: e,
						key: t,
						detail: "count"
					}), c = oe(o, a, typeof n == "number" ? n : NaN);
				}
				return c.replace(/\{(\w+)\}/g, (n, i) => {
					let a = r[i];
					return a === void 0 ? (s({
						code: "missing_param",
						language: e,
						key: t,
						detail: i
					}), n) : String(a);
				});
			}
		}
		return s({
			code: "missing_key",
			language: e,
			key: t
		}), t;
	};
	return {
		english: e,
		catalogs: t,
		t: (e, t) => c(o, e, t),
		get language() {
			return o;
		},
		async setLanguage(e) {
			o = e, await Promise.all(g(e).filter((e) => r.has(e) && !n.has(e)).map(async (e) => {
				try {
					let t = await r.get(e)();
					n.set(e, ae(t));
				} catch (t) {
					r.delete(e), s({
						code: "load_failed",
						language: e,
						key: "",
						detail: t instanceof Error ? t.message : String(t)
					});
				}
			}));
		},
		resolve: c,
		get warnings() {
			return i;
		}
	};
}(ra, { fr: {
	"contribution.card.title": "Ventilateur auto",
	"widget.title": "Ventilateur auto",
	"widget.disabled": "Le ventilateur auto est désactivé.",
	"widget.waiting": "Aucune évaluation pour l'instant.",
	"widget.current_temperature": "Température actuelle",
	"widget.target_temperature": "Température cible",
	"widget.gap": "Écart",
	"widget.selected": "Mode retenu",
	"widget.sent": "Mode envoyé",
	"widget.withheld": "Mode retenu par le délai",
	"widget.withheld_wait": "dans {seconds} s",
	"widget.rest": "Mode de repos",
	"widget.hysteresis": "Hystérésis",
	"widget.min_delay": "Délai minimum",
	"widget.thresholds": "Seuils",
	"widget.inactive": "inactif",
	"config.title": "Ventilateur auto",
	"config.scope": "Provenance de la configuration",
	"config.scope.global": "Ce thermostat utilise la configuration centrale. Créez une configuration dédiée pour personnaliser ses réglages.",
	"config.scope.dedicated": "Ces réglages viennent d'une configuration dédiée à ce thermostat.",
	"config.scope.enable": "Personnaliser ce thermostat",
	"config.scope.disable": "Revenir à la configuration centrale",
	"config.scope.pending": "Bascule en cours…",
	"config.scope.immediate": "La bascule prend effet immédiatement, sans attendre un enregistrement.",
	"config.readonly": "Les champs sont en lecture seule tant que la configuration centrale est utilisée.",
	"config.group.thresholds": "Seuils",
	"config.group.control": "Pilotage",
	"config.group.general": "Réglages",
	"config.threshold.label": "Seuil « {mode} »",
	"config.field.enabled": "Activer le ventilateur auto",
	"config.field.rest_mode": "Mode de repos",
	"config.field.exclusion_patterns": "Motifs d'exclusion",
	"config.field.fan_mode_select_entity": "Entité source des modes de ventilation",
	"config.field.hysteresis": "Hystérésis",
	"config.field.min_delay": "Délai minimum entre deux changements (minutes)",
	"config.pattern.label": "Motif d'exclusion {index}",
	"config.action.save": "Enregistrer",
	"config.action.saving": "Enregistrement…",
	"config.action.discard": "Annuler",
	"config.action.retry": "Réessayer",
	"config.action.add_pattern": "Ajouter un motif",
	"config.action.remove_pattern": "Supprimer",
	"config.notice.saved": "La configuration a été enregistrée.",
	"config.notice.unsaved": "Des modifications ne sont pas enregistrées.",
	"config.notice.save_to_apply": "Enregistrez pour actualiser les modes de ventilation. D'ici là, les réglages ci-dessous décrivent toujours la configuration enregistrée.",
	"config.notice.draft_modes": "Ce choix propose : {modes}.",
	"config.empty": "Ce thermostat n'a pas de ventilateur auto.",
	"config.loading": "Chargement…",
	"error.invalid_regex": "Ce n'est pas une expression régulière valide.",
	"error.unknown_field": "Ce champ n'est pas connu de l'intégration.",
	"error.invalid_type": "Cette valeur n'a pas le bon type.",
	"error.out_of_range": "Cette valeur est hors de la plage autorisée.",
	"error.not_applied": "Ce réglage n'a pas encore de contrôle auquel s'appliquer.",
	"error.no_config_entry": "Aucune entrée de configuration dédiée ne porte les réglages de ce thermostat.",
	"error.last_config_entry": "C'est la seule entrée de configuration Auto Fan ; elle ne peut pas être supprimée depuis cette page.",
	"error.unauthorized": "Seul un administrateur peut modifier cette configuration.",
	"error.unknown": "La configuration n'a pas pu être enregistrée."
} }), H = V.t;
function U(e, t) {
	return e in ra ? H(e) : H(t);
}
// src/base.ts
var W = class extends B {
	static {
		this.properties = {
			hass: { attribute: !1 },
			narrow: {
				attribute: !1,
				type: Boolean
			}
		};
	}
	constructor() {
		super(), this.narrow = !1;
	}
	connectedCallback() {
		super.connectedCallback(), this._syncLanguage();
	}
	updated(e) {
		super.updated(e), e.has("hass") && this._syncLanguage();
	}
	_syncLanguage() {
		let e = this.hass?.language;
		e !== void 0 && e !== V.language && V.setLanguage(e).then(() => {
			this.requestUpdate();
		});
	}
}, 
// src/keys.ts
G = "auto_fan", K = "vtherm_auto_fan_extended", ia = "auto_fan", aa = "threshold.", oa = "enabled", sa = "rest_mode", q = "exclusion_patterns", ca = "fan_mode_select_entity", la = "number", ua = "select", da = "entity", eo = "boolean", to = "text_list", no = `${K}/config/get`, ro = `${K}/config/save`, io = `${K}/config/scope`, ao = "global", oo = "dedicated";
function J(e) {
	return e.startsWith(aa);
}
function so(e) {
	return J(e) ? e.slice(10) : e;
}
var co = "group.thresholds", lo = "group.control", uo = "group.general", es = "group.exclusions", ts = /* @__PURE__ */ new Set([oa, sa]), ns = /* @__PURE__ */ new Set([q]);
function rs(e) {
	return J(e) ? co : ts.has(e) ? lo : ns.has(e) ? es : uo;
}
var is = {
	[oa]: 0,
	[sa]: 1
};
function as(e) {
	return is[e] ?? 0;
}
var os = {
	[lo]: "config.group.control",
	[co]: "config.group.thresholds",
	[uo]: "config.group.general"
};
// src/config-api.ts
async function ss(e, t) {
	return e.callWS({
		type: no,
		thermostat: t
	});
}
async function cs(e, t, n) {
	return e.callWS({
		type: ro,
		thermostat: t,
		values: n
	});
}
async function ls(e, t, n) {
	return e.callWS({
		type: io,
		thermostat: t,
		scope: n
	});
}
function us(e) {
	if (typeof e != "object" || !e) return;
	let t = e.code;
	if (typeof t == "string" && t !== "") return t;
	let n = e.data;
	if (typeof n == "object" && n) {
		let e = n.code;
		if (typeof e == "string" && e !== "") return e;
	}
}
// src/entities.ts
function ds(e, t) {
	return e.states[t];
}
function Y(e, t) {
	try {
		return ce(e, t);
	} catch {
		return {
			deviceId: void 0,
			entities: [],
			climate: void 0,
			byKey: {}
		};
	}
}
function ec(e, t) {
	return Y(e, t).climate;
}
function tc(e) {
	let t = e?.[ia];
	if (typeof t == "object" && t && !Array.isArray(t)) return t;
}
function nc(e, t) {
	let { entities: n, climate: r } = Y(e, t);
	if (r !== void 0) {
		let t = tc(e.states[r]?.attributes);
		if (t !== void 0) return t;
	}
	for (let t of n) {
		if (t.entityId === r) continue;
		let n = tc(e.states[t.entityId]?.attributes);
		if (n !== void 0) return n;
	}
}
function X(e) {
	if (typeof e == "number" && Number.isFinite(e)) return e;
	if (typeof e == "string" && e.trim() !== "") {
		let t = Number(e);
		return Number.isFinite(t) ? t : void 0;
	}
}
function Z(e) {
	return typeof e == "string" && e !== "" ? e : void 0;
}
function rc(e, t) {
	return t === "" ? !1 : nc(e, t) !== void 0 || t !== "" && Y(e, t).entities.some((e) => e.platform === K);
}
function ic(e, t) {
	let n = Y(e, t).deviceId, r = n === void 0 ? void 0 : e.devices?.[n]?.name;
	if (typeof r == "string" && r !== "") return r;
	let i = ec(e, t), a = i === void 0 ? void 0 : e.states[i]?.attributes.friendly_name;
	return typeof a == "string" && a !== "" ? a : t;
}
function ac(e) {
	return (e.options ?? []).map((e) => ({
		value: e,
		label: e
	}));
}
// src/config-card.ts
var oc = { text: {} };
function sc(e) {
	return J(e.key) ? H("config.threshold.label", { mode: so(e.key) }) : U(`config.field.${e.key}`, "config.title");
}
function cc(e, t) {
	return Array.isArray(e) && Array.isArray(t) ? e.length === t.length && e.every((e, n) => e === t[n]) : e === t;
}
function Q(e) {
	let t = e[q];
	return Array.isArray(t) ? t.filter((e) => typeof e == "string") : [];
}
function lc(e) {
	return e.filter((e) => e !== "");
}
function uc(e) {
	let t = e[ca];
	return typeof t == "string" && t !== "" ? t : null;
}
var dc = class extends W {
	static {
		this.properties = {
			...W.properties,
			thermostatId: {
				attribute: !1,
				type: String
			}
		};
	}
	constructor() {
		super(), this._draft = {}, this._errors = {}, this._busy = !1, this.thermostatId = "";
	}
	static {
		this.styles = en`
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
            /* A grid item defaults to min-width: auto, which keeps it as wide
               as its content: a control that is wide by nature would then
               stretch the whole column instead of shrinking to it. */
            min-width: 0;
        }
        .field-title {
            /* A boxed number floats its label inside its box, where an entity
               picker draws one above its own. The card draws that leading line
               for the boxed numbers so that the controls of a row start at the
               same offset. The text stays as Home Assistant writes it: no
               uppercase and no letter spacing, unlike the headings. The
               metrics below are the ones of Home Assistant's own label, so a
               titled field and a self-labelled one line up to the pixel. */
            display: block;
            margin: 0 0 8px;
        }
        .pattern-row {
            /* The patterns are a list, so they are drawn as blocks on their own
               line rather than as one control in a column of the settings row:
               a multi-line list control stretches its column to its own height
               and leaves the other settings floating beside it. auto-fit with a
               floor width keeps three blocks per line on a wide card and drops
               to fewer rather than squeezing one below a usable width. */
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
            column-gap: 16px;
            align-items: start;
            margin: 12px 0 0;
        }
        .pattern {
            display: flex;
            align-items: center;
            gap: 4px;
            margin: 0 0 12px;
            min-width: 0;
        }
        .pattern ha-selector {
            flex: 1 1 auto;
            min-width: 0;
        }
        .pattern-remove {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex: 0 0 auto;
            width: 32px;
            height: 32px;
            padding: 0;
            border: none;
            border-radius: 50%;
            font-size: 1.25rem;
            line-height: 1;
            color: var(--secondary-text-color);
        }
        .pattern-remove:hover:not(:disabled) {
            background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
            color: var(--primary-text-color);
        }
        .pattern-row-actions {
            margin: 0 0 12px;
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
        .notice.info {
            background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
            color: var(--primary-text-color);
        }
        .empty {
            margin: 0;
            color: var(--secondary-text-color);
        }
        .scope-text {
            margin: 8px 0 4px;
            color: var(--secondary-text-color);
        }
        .scope-hint {
            margin: 0 0 8px;
            color: var(--secondary-text-color);
            font-size: 0.875rem;
        }
        .scope-actions {
            margin: 8px 0 12px;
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
	}
	connectedCallback() {
		super.connectedCallback(), this._load();
	}
	updated(e) {
		super.updated(e), (e.has("thermostatId") && this.thermostatId !== "" || e.has("hass") && this._payload === void 0 && this._loadError === void 0) && this._load();
	}
	render() {
		if (this.hass === void 0) return N;
		if (this._loadError !== void 0) return this._renderLoadError();
		let e = this._payload;
		return e === void 0 ? j`<ha-card>
                <div class="card-content"><p class="empty">${H("config.loading")}</p></div>
            </ha-card>` : e.fields.length === 0 ? j`<ha-card>
                <div class="card-content"><p class="empty">${H("config.empty")}</p></div>
            </ha-card>` : j`
            <ha-card>
                <div class="card-content">
                    <h2>${H("config.title")}</h2>
                    ${this._renderScope(e)} ${this._renderNotice()}
                    ${this._renderGroups(e)}
                </div>
                ${this._renderActions(e)}
            </ha-card>
        `;
	}
	get _target() {
		return this.thermostatId === "" ? null : this.thermostatId;
	}
	get _readOnly() {
		return this._payload === void 0 || this._payload.entry_id === null || this._payload.scope === "global";
	}
	get _values() {
		return this._payload?.values ?? {};
	}
	get _sourceChanged() {
		return uc(this._draft) !== uc(this._values);
	}
	get _draftModes() {
		let e = uc(this._draft);
		if (e !== null && this.hass !== void 0) {
			let t = ds(this.hass, e);
			if (t !== void 0 && t.state !== "unavailable" && t.state !== "unknown") {
				let e = function(e) {
					let t = e?.options;
					return Array.isArray(t) ? t.filter((e) => typeof e == "string") : [];
				}(t.attributes);
				if (e.length > 0) return e;
			}
			let n = ec(this.hass, this.thermostatId);
			if (n !== void 0) {
				let e = ds(this.hass, n)?.attributes.fan_modes;
				if (Array.isArray(e)) {
					let t = e.filter((e) => typeof e == "string");
					if (t.length > 0) return t;
				}
			}
		}
		return this._savedModes();
	}
	_savedModes() {
		let e = this._payload?.fields ?? [], t = e.find((e) => e.key === sa);
		return t?.options !== void 0 && t.options.length > 0 ? t.options : e.filter((e) => J(e.key)).map((e) => so(e.key));
	}
	get _changes() {
		let e = {};
		for (let [t, n] of Object.entries(this._draft)) {
			let r = t === "exclusion_patterns" ? lc(Q(this._draft)) : n;
			r !== void 0 && !cc(r, this._values[t]) && (e[t] = r);
		}
		return e;
	}
	get _dirty() {
		return Object.keys(this._changes).length > 0;
	}
	async _load() {
		let e = this.hass;
		if (e !== void 0) {
			try {
				let t = await ss(e, this._target);
				this._apply(t), this._notice = void 0, this._loadError = void 0;
			} catch (e) {
				this._loadError = U(`error.${us(e) ?? ""}`, "error.unknown");
			}
			this.requestUpdate();
		}
	}
	_apply(e) {
		this._payload = e, this._draft = { ...e.values }, this._errors = {};
	}
	async _save() {
		let e = this.hass;
		if (e === void 0 || this._busy) return;
		let t = this._changes;
		if (Object.keys(t).length !== 0) {
			this._busy = !0, this._notice = void 0, this.requestUpdate();
			try {
				let n = await cs(e, this._target, t);
				this._afterSave(n);
			} catch (e) {
				this._notice = {
					kind: "error",
					text: U(`error.${us(e) ?? ""}`, "error.unknown")
				};
			}
			this._busy = !1, this.requestUpdate();
		}
	}
	_afterSave(e) {
		e.saved ? (this._apply(e), this._notice = {
			kind: "success",
			text: H("config.notice.saved")
		}) : (this._payload = e, this._errors = e.errors, this._notice = void 0);
	}
	_discard() {
		this._draft = { ...this._values }, this._errors = {}, this._notice = void 0, this.requestUpdate();
	}
	async _toggleScope(e) {
		let t = this.hass, n = this._payload?.thermostat ?? this._target;
		if (!(t === void 0 || n === null || this._busy)) {
			this._busy = !0, this._notice = void 0, this.requestUpdate();
			try {
				let r = await ls(t, n, e);
				this._apply(r);
			} catch (e) {
				this._notice = {
					kind: "error",
					text: U(`error.${us(e) ?? ""}`, "error.unknown")
				};
			}
			this._busy = !1, this.requestUpdate();
		}
	}
	_renderScope(e) {
		let t = e.entry_id === null || e.scope === "global", n = H(t ? "config.scope.global" : "config.scope.dedicated"), r = e.thermostat !== null && (t || e.can_revert === !0), i = t ? oo : ao;
		return j`
            <h3>${H("config.scope")}</h3>
            <p class="scope-text">${n}</p>
            ${t ? j`<p class="scope-hint">${H("config.readonly")}</p>` : N}
            ${r ? j`
                      <div class="scope-actions">
                          <button
                              class=${t ? "primary scope-toggle" : "scope-toggle"}
                              ?disabled=${this._busy}
                              @click=${() => void this._toggleScope(i)}
                          >
                              ${this._busy ? H("config.scope.pending") : H(t ? "config.scope.enable" : "config.scope.disable")}
                          </button>
                      </div>
                      <p class="scope-hint">${H("config.scope.immediate")}</p>
                  ` : N}
        `;
	}
	_renderLoadError() {
		return j`
            <ha-card>
                <div class="card-content">
                    <p class="notice error">${this._loadError}</p>
                </div>
                <div class="card-actions">
                    <button class="primary" @click=${() => void this._reload()}>
                        ${H("config.action.retry")}
                    </button>
                </div>
            </ha-card>
        `;
	}
	async _reload() {
		this._loadError = void 0, await this._load();
	}
	_renderNotice() {
		let e = this._notice;
		return e === void 0 ? N : j`<p class="notice ${e.kind}">${e.text}</p>`;
	}
	_renderGroups(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of e.fields) {
			let e = rs(n.key), r = t.get(e);
			r === void 0 ? t.set(e, [n]) : r.push(n);
		}
		return j`${[
			lo,
			co,
			...t.keys()
		].filter((e, n, r) => t.has(e) && r.indexOf(e) === n).map((e) => {
			let n = (t.get(e) ?? []).slice().sort((e, t) => as(e.key) - as(t.key));
			return this._renderGroup(e, n);
		})}`;
	}
	_renderGroup(e, t) {
		if (e === "group.exclusions") return this._renderPatterns();
		let n = os[e];
		return j`
            ${n === void 0 ? N : j`<h3>${H(n)}</h3>`}
            <div class="fields">${t.map((e) => this._renderField(e))}</div>
        `;
	}
	_renderPatterns() {
		let e = Q(this._draft), t = e.length === 0 ? [""] : e, n = this._errors[q];
		return j`
            <div class="pattern-row">
                ${t.map((e, t) => this._renderPattern(e, t))}
            </div>
            <div class="pattern-row-actions">
                <button
                    ?disabled=${this._readOnly || this._busy}
                    @click=${() => this._onPatternAdded()}
                >
                    ${H("config.action.add_pattern")}
                </button>
            </div>
            ${n === void 0 ? N : j`<span class="error"
                      >${U(`error.${n}`, "error.unknown")}</span
                  >`}
        `;
	}
	_renderPattern(e, t) {
		return j`
            <div class="pattern">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${oc}
                    .value=${e}
                    .label=${H("config.pattern.label", { index: t + 1 })}
                    .disabled=${this._readOnly || this._busy}
                    .required=${!1}
                    @value-changed=${(e) => this._onPatternChanged(t, e.detail.value)}
                ></ha-selector>
                <button
                    type="button"
                    class="pattern-remove"
                    aria-label=${H("config.action.remove_pattern")}
                    title=${H("config.action.remove_pattern")}
                    ?disabled=${this._readOnly || this._busy}
                    @click=${() => this._onPatternRemoved(t)}
                >
                    ×
                </button>
            </div>
        `;
	}
	_onPatternChanged(e, t) {
		let n = [...Q(this._draft)];
		n[e] = typeof t == "string" ? t : "", this._writePatterns(n);
	}
	_onPatternAdded() {
		this._writePatterns([...Q(this._draft), ""]);
	}
	_onPatternRemoved(e) {
		let t = [...Q(this._draft)];
		t.splice(e, 1), this._writePatterns(t);
	}
	_writePatterns(e) {
		if (this._draft = {
			...this._draft,
			[q]: e
		}, this._errors.exclusion_patterns !== void 0) {
			let e = { ...this._errors };
			delete e[q], this._errors = e;
		}
		this._notice = void 0, this.requestUpdate();
	}
	_renderField(e) {
		let t = this._errors[e.key], n = this._draft[e.key], r = e.kind === "number" && rs(e.key) === "group.general" ? sc(e) : void 0;
		return j`
            <div class="field">
                ${r === void 0 ? N : j`<span class="field-title">${r}</span>`}
                <ha-selector
                    .hass=${this.hass}
                    .selector=${function(e) {
			return function(e) {
				switch (e.type) {
					case "boolean": return { boolean: {} };
					case "number":
					case "integer": return { number: {
						..._("min", e.min),
						..._("max", e.max),
						step: e.step ?? (e.type === "integer" ? 1 : "any"),
						mode: "box",
						..._("unit_of_measurement", e.unit)
					} };
					case "text": return { text: e.multiline === !0 ? { multiline: !0 } : {} };
					case "text_list": return { text: { multiple: !0 } };
					case "entity": return { entity: { ..._("filter", ue(e)) } };
					case "entity_list": return { entity: {
						multiple: !0,
						reorder: e.reorder ?? !0,
						..._("filter", ue(e))
					} };
					case "select": return { select: {
						options: e.options.map((e) => ({
							value: e.value,
							label: e.label
						})),
						mode: e.mode ?? "dropdown"
					} };
					case "duration": return { duration: {} };
					case "time": return { time: {} };
					case "template": return { template: {} };
				}
			}((
			// src/fields.ts
			function(e) {
				switch (e.kind) {
					case la: return {
						type: "number",
						key: e.key,
						...e.min === void 0 ? {} : { min: e.min },
						...e.max === void 0 ? {} : { max: e.max },
						...e.step === void 0 ? {} : { step: e.step },
						...e.unit === void 0 ? {} : { unit: e.unit }
					};
					case eo: return {
						type: "boolean",
						key: e.key
					};
					case to: return {
						type: "text_list",
						key: e.key
					};
					case ua: return {
						type: "select",
						key: e.key,
						options: ac(e)
					};
					case da: return {
						type: "entity",
						key: e.key,
						...e.domains === void 0 ? {} : { domains: e.domains }
					};
					default: return {
						type: "text",
						key: e.key
					};
				}
			})(e));
		}(e)}
                    .value=${n}
                    .label=${sc(e)}
                    .disabled=${this._readOnly || this._busy}
                    .required=${!1}
                    @value-changed=${(t) => this._onFieldChanged(e, t.detail.value)}
                ></ha-selector>
                ${e.key === "fan_mode_select_entity" ? this._renderStaleModes() : N}
                ${t === void 0 ? N : j`<span class="error">${U(`error.${t}`, "error.unknown")}</span>`}
            </div>
        `;
	}
	_renderStaleModes() {
		if (!this._sourceChanged) return N;
		let e = this._draftModes;
		return j`
            <p class="notice info">${H("config.notice.save_to_apply")}</p>
            ${e.length === 0 ? N : j`<p class="notice info">
                      ${H("config.notice.draft_modes", { modes: e.join(", ") })}
                  </p>`}
        `;
	}
	_onFieldChanged(e, t) {
		if (this._draft = {
			...this._draft,
			[e.key]: function(e, t) {
				if (e.kind !== "number") return t === void 0 ? null : t;
				if (t === "" || t == null) return null;
				let n = typeof t == "number" ? t : Number(t);
				return Number.isFinite(n) ? Number.isInteger(e.step) ? Math.round(n) : n : null;
			}(e, t)
		}, this._errors[e.key] !== void 0) {
			let t = { ...this._errors };
			delete t[e.key], this._errors = t;
		}
		this._notice = void 0, this.requestUpdate();
	}
	_renderActions(e) {
		let t = this._dirty && !this._busy && !this._readOnly && e.thermostat !== null;
		return j`
            <div class="card-actions">
                ${this._dirty ? j`<span class="unsaved">${H("config.notice.unsaved")}</span>` : N}
                <button
                    class="discard"
                    ?disabled=${!this._dirty || this._busy || this._readOnly}
                    @click=${() => this._discard()}
                >
                    ${H("config.action.discard")}
                </button>
                <button
                    class="primary save"
                    ?disabled=${!t}
                    @click=${() => void this._save()}
                >
                    ${this._busy ? H("config.action.saving") : H("config.action.save")}
                </button>
            </div>
        `;
	}
}, 
// src/widget.ts
$ = "—", el = class extends W {
	static {
		this.properties = {
			...W.properties,
			thermostatId: {
				attribute: !1,
				type: String
			}
		};
	}
	constructor() {
		super(), this.thermostatId = "";
	}
	static {
		this.styles = en`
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
	}
	render() {
		let e = this.hass;
		if (e === void 0 || this.thermostatId === "") return N;
		let t = function(e, t) {
			var n;
			let r = nc(e, t);
			if (r !== void 0) return {
				enabled: typeof (n = r.enabled) == "boolean" ? n : void 0,
				currentTemperature: X(r.current_temperature),
				targetTemperature: X(r.target_temperature),
				currentGap: X(r.current_gap),
				selectedFanMode: Z(r.selected_fan_mode),
				sentFanMode: Z(r.sent_fan_mode),
				restMode: Z(r.rest_mode),
				thresholds: function(e) {
					let t = e?.thresholds;
					if (typeof t != "object" || !t) return {};
					let n = {};
					for (let [e, r] of Object.entries(t)) n[e] = X(r);
					return n;
				}(r),
				effectiveHysteresis: X(r.effective_hysteresis),
				effectiveMinDelay: X(r.effective_min_delay),
				withheldFanMode: Z(r.withheld_fan_mode),
				withheldRemainingSeconds: X(r.withheld_remaining_seconds)
			};
		}(e, this.thermostatId);
		return t === void 0 ? this._renderUnavailable(e) : j`
            <h2>${H("widget.title")}</h2>
            <p class="subtitle">${ic(e, this.thermostatId)}</p>
            ${this._renderBody(t)}
        `;
	}
	_renderUnavailable(e) {
		return j`
            <h2>${H("widget.title")}</h2>
            <p class="subtitle">${ic(e, this.thermostatId)}</p>
            <p class="empty">${H("widget.waiting")}</p>
        `;
	}
	_renderBody(e) {
		let t = this._renderThresholds(e);
		return e.enabled === !1 ? j`<p class="notice">${H("widget.disabled")}</p>${t}` : j`${this._renderDecision(e)}${t}`;
	}
	_renderDecision(e) {
		return j`
            <table>
                <tbody>
                    <tr>
                        <th scope="row">${H("widget.current_temperature")}</th>
                        <td class="value ${this._classOf(e.currentTemperature)}">
                            ${this._renderTemperature(e.currentTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${H("widget.target_temperature")}</th>
                        <td class="value ${this._classOf(e.targetTemperature)}">
                            ${this._renderTemperature(e.targetTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${H("widget.gap")}</th>
                        <td class="value ${this._classOf(e.currentGap)}">
                            ${this._renderGap(e.currentGap)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${H("widget.selected")}</th>
                        <td class="value ${e.selectedFanMode === void 0 ? "missing" : ""}">
                            ${e.selectedFanMode ?? $}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${H("widget.sent")}</th>
                        <td class="value ${e.sentFanMode === void 0 ? "missing" : ""}">
                            ${e.sentFanMode ?? $}
                        </td>
                    </tr>
                    ${this._renderWithheld(e)}
                    <tr>
                        <th scope="row">${H("widget.rest")}</th>
                        <td class="value ${e.restMode === void 0 ? "missing" : ""}">
                            ${e.restMode ?? $}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${H("widget.hysteresis")}</th>
                        <td class="value ${this._classOf(e.effectiveHysteresis)}">
                            ${this._renderHysteresis(e.effectiveHysteresis)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${H("widget.min_delay")}</th>
                        <td class="value ${this._classOf(e.effectiveMinDelay)}">
                            ${this._renderMinDelay(e.effectiveMinDelay)}
                        </td>
                    </tr>
                </tbody>
            </table>
        `;
	}
	_renderWithheld(e) {
		if (e.withheldFanMode === void 0) return "";
		let t = e.withheldRemainingSeconds;
		return j`
            <tr>
                <th scope="row">${H("widget.withheld")}</th>
                <td class="value withheld">
                    ${e.withheldFanMode}${t === void 0 ? "" : ` (${this._renderSeconds(t)})`}
                </td>
            </tr>
        `;
	}
	_renderThresholds(e) {
		let t = function(e) {
			return Object.entries(e).filter((e) => e[1] !== void 0);
		}(e.thresholds);
		return t.length === 0 ? j`` : j`
            <table>
                <thead>
                    <tr>
                        <th scope="col">${H("widget.thresholds")}</th>
                        <th scope="col"></th>
                    </tr>
                </thead>
                <tbody>
                    ${t.map(([e, t]) => this._renderThresholdRow(e, t))}
                </tbody>
            </table>
        `;
	}
	_renderThresholdRow(e, t) {
		return t === 0 ? j`
                <tr>
                    <th scope="row">${e}</th>
                    <td class="value inactive">${H("widget.inactive")}</td>
                </tr>
            ` : j`
            <tr>
                <th scope="row">${e}</th>
                <td class="value">${t}</td>
            </tr>
        `;
	}
	_renderTemperature(e) {
		if (e === void 0) return $;
		let t = this.hass?.config?.unit_system?.temperature, n = e.toFixed(1);
		return t === void 0 ? n : `${n} ${t}`;
	}
	_renderGap(e) {
		return this._renderTemperature(e);
	}
	_renderHysteresis(e) {
		return this._renderTemperature(e);
	}
	_renderMinDelay(e) {
		return e === void 0 ? $ : `${Number.isInteger(e) ? e : e.toFixed(1)} min`;
	}
	_renderSeconds(e) {
		return H("widget.withheld_wait", { seconds: String(e) });
	}
	_classOf(e) {
		return e === void 0 ? "missing" : "";
	}
}, 
// src/main.ts
tl = `${G}-widget`, nl = `${G}-config-card`;
function rl(e, t) {
	customElements.get(e) === void 0 && customElements.define(e, t);
}
rl(tl, el), rl(nl, dc), function(e = {}) {
	return it ??= ct(e.registry ?? customElements, e.timeout ?? 1e4);
}(), function(e) {
	(function(e) {
		let t = function(e) {
			let t = [];
			if (!c(e)) return [{
				path: "definition",
				message: "The definition must be an object with an 'id' and 'contributions'"
			}];
			let n = e.id;
			l(n) || t.push({
				path: "id",
				message: "'id' is required and must be a non-empty string"
			});
			let r = e.translations;
			c(r) && c(r.english) || t.push({
				path: "translations",
				message: "'translations' is required and must be made with defineTranslations: a plugin needs at least an English catalog"
			});
			let i = e.contributions;
			if (!c(i)) return t.push({
				path: "contributions",
				message: "'contributions' is required and must be an object with the contributions by hook"
			}), t;
			for (let [e, r] of Object.entries(i)) {
				if (!un.includes(e)) {
					t.push({
						path: `contributions.${e}`,
						message: `Unknown hook '${e}', expected one of ${un.join(", ")}`
					});
					continue;
				}
				if (!Array.isArray(r)) {
					t.push({
						path: `contributions.${e}`,
						message: "The contributions of a hook must be a list"
					});
					continue;
				}
				let i = /* @__PURE__ */ new Map();
				r.forEach((r, a) => {
					let o = `contributions.${e}[${a}]`, s = p(l(n) ? n : "", e, r, o, t);
					if (s !== void 0) {
						let n = i.get(s);
						n === void 0 ? i.set(s, a) : t.push({
							path: `${o}.id`,
							message: `The identifier ${u(s)} is already used by contributions.${e}[${n}]`
						});
					}
				});
			}
			return t;
		}(e);
		if (t.length > 0) throw new ar(t);
	})(e), function() {
		let e = globalThis.VThermUiPluginRegistry;
		if (e === void 0) throw new m();
		return e;
	}().register(e);
}({
	id: G,
	translations: V,
	contributions: {
		thermostat_widget: [{
			id: `${G}.widget.overview`,
			component: tl,
			size: { columns: 1 },
			placement: { last: !0 },
			visible: ({ hass: e, thermostatId: t }) => rc(e, t)
		}],
		thermostat_config: [{
			id: `${G}.config.auto_fan`,
			component: nl,
			title: "contribution.card.title",
			icon: "mdi:fan-auto",
			group: "core:features",
			save_actions: "component",
			placement: { last: !0 },
			visible: ({ hass: e, thermostatId: t }) => rc(e, t)
		}]
	}
});
