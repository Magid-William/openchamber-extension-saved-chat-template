(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // node_modules/@openchamber/sdk/dist/api-version.js
  var OPENCHAMBER_SDK_CHANNEL = "openchamber.sdk";
  var OPENCHAMBER_SDK_API_VERSION = 1;

  // node_modules/@openchamber/sdk/dist/scrollbar-style.js
  var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
  var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
  function installGuestScrollbarActivity(doc) {
    const root = doc.documentElement;
    if (root.hasAttribute("data-oc-scrollbar-activity"))
      return;
    root.setAttribute("data-oc-scrollbar-activity", "");
    const timers = /* @__PURE__ */ new WeakMap();
    doc.addEventListener("scroll", (event) => {
      const target = event.target === doc ? root : event.target;
      if (!(target instanceof Element))
        return;
      if (!target.hasAttribute("data-oc-scrolling"))
        target.setAttribute("data-oc-scrolling", "");
      const pending = timers.get(target);
      if (pending !== void 0)
        clearTimeout(pending);
      timers.set(target, setTimeout(() => {
        timers.delete(target);
        target.removeAttribute("data-oc-scrolling");
      }, 1e3));
    }, { capture: true, passive: true });
  }
  var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;

  // node_modules/@openchamber/sdk/dist/workspace.js
  var GUEST_STORAGE_KEY_MAX = 128;
  var GUEST_STORAGE_VALUE_BYTES = 65536;

  // node_modules/@openchamber/sdk/dist/shells.js
  var GUEST_SHELL_ID_MAX = 128;
  var GUEST_SHELL_OUTPUT_TAIL_MAX = 65536;

  // node_modules/@openchamber/sdk/dist/knowledge.js
  var GUEST_KNOWLEDGE_ID_MAX = 1024;

  // node_modules/@openchamber/sdk/dist/workflows.js
  var GUEST_WORKFLOW_ID_MAX = 1024;

  // node_modules/@openchamber/sdk/dist/host-errors.js
  var HostRequestError = class extends Error {
    constructor(code, message) {
      super(message);
      __publicField(this, "code");
      this.name = "HostRequestError";
      this.code = code;
    }
  };
  var requireIdentity = (value, maximum = 1024) => {
    if (!value.trim() || value.length > maximum)
      throw new HostRequestError("HOST_REJECTED", `Identity must contain 1 to ${maximum} characters.`);
  };

  // node_modules/@openchamber/sdk/dist/microphone.js
  var GUEST_MICROPHONE_SAMPLE_RATE_MIN = 8e3;
  var GUEST_MICROPHONE_SAMPLE_RATE_MAX = 192e3;
  var GUEST_MICROPHONE_OPEN_TIMEOUT_MS = 12e4;
  var createSampleQueue = (capacity) => {
    const chunks = [];
    let offset = 0;
    let queued = 0;
    return {
      push: (samples) => {
        chunks.push(samples);
        queued += samples.length;
        while (queued - offset > capacity && chunks.length > 1) {
          const dropped = chunks.shift();
          queued -= dropped?.length ?? 0;
          offset = 0;
        }
      },
      pull: (out) => {
        let written = 0;
        while (written < out.length && chunks.length > 0) {
          const head = chunks[0];
          const count = Math.min(out.length - written, head.length - offset);
          out.set(head.subarray(offset, offset + count), written);
          written += count;
          offset += count;
          if (offset >= head.length) {
            chunks.shift();
            queued -= head.length;
            offset = 0;
          }
        }
        out.fill(0, written);
      },
      clear: () => {
        chunks.length = 0;
        offset = 0;
        queued = 0;
      }
    };
  };
  var createGuestMicrophoneHost = ({ isEnabled, envelope: envelope4, nextId: nextId2, send, postClose }) => {
    let microphone = null;
    const open = async () => {
      if (microphone)
        throw new HostRequestError("HOST_REJECTED", "The microphone is already open in this frame.");
      if (!isEnabled()) {
        throw new HostRequestError("UNSUPPORTED", "This OpenChamber cannot share the microphone with extensions.");
      }
      const AudioContextCtor = globalThis.AudioContext;
      if (!(AudioContextCtor instanceof Function))
        throw new HostRequestError("UNSUPPORTED", "This frame has no Web Audio.");
      const context = new AudioContextCtor();
      if (context.sampleRate < GUEST_MICROPHONE_SAMPLE_RATE_MIN || context.sampleRate > GUEST_MICROPHONE_SAMPLE_RATE_MAX) {
        void context.close().catch(() => void 0);
        throw new HostRequestError("UNSUPPORTED", `Audio at ${context.sampleRate} Hz is not supported.`);
      }
      const resumed = context.state === "suspended" ? context.resume().catch(() => void 0) : void 0;
      const queue = createSampleQueue(Math.round(context.sampleRate / 4));
      const processor = context.createScriptProcessor(1024, 1, 1);
      processor.onaudioprocess = (event) => queue.pull(event.outputBuffer.getChannelData(0));
      const destination = context.createMediaStreamDestination();
      processor.connect(destination);
      const endedListeners = /* @__PURE__ */ new Set();
      const open2 = {
        queue,
        endedListeners,
        release: () => {
          processor.onaudioprocess = null;
          processor.disconnect();
          queue.clear();
          for (const track of destination.stream.getTracks())
            track.stop();
          void context.close().catch(() => void 0);
        }
      };
      microphone = open2;
      try {
        const result = await send({ ...envelope4, type: "microphone-open", id: nextId2(), payload: { sampleRate: context.sampleRate } }, GUEST_MICROPHONE_OPEN_TIMEOUT_MS);
        if (!result || !("opened" in result) || result.opened !== true) {
          throw new HostRequestError("HOST_REJECTED", "Host did not open the microphone.");
        }
        await resumed;
        if (microphone !== open2)
          throw new HostRequestError("DISCONNECTED", "The microphone closed while it was opening.");
      } catch (error) {
        if (microphone === open2)
          microphone = null;
        open2.release();
        postClose();
        throw error;
      }
      return {
        stream: destination.stream,
        close: () => {
          if (microphone !== open2)
            return;
          microphone = null;
          open2.release();
          postClose();
        },
        onEnded: (listener) => {
          endedListeners.add(listener);
          return () => {
            endedListeners.delete(listener);
          };
        }
      };
    };
    const handleMessage = (message) => {
      if (message.type === "microphone-audio") {
        microphone?.queue.push(message.payload.samples);
        return;
      }
      const open2 = microphone;
      if (!open2)
        return;
      microphone = null;
      open2.release();
      for (const listener of open2.endedListeners) {
        try {
          listener(message.payload.reason);
        } catch (error) {
          console.error(error);
        }
      }
    };
    const release = () => {
      if (!microphone)
        return;
      postClose();
      microphone.release();
      microphone = null;
    };
    return { open, handleMessage, release };
  };

  // node_modules/@openchamber/sdk/dist/status-controls.js
  var GUEST_STATUS_CONTROLS_MAX = 4;
  var GUEST_STATUS_CONTROL_ID = /^[a-z][a-z0-9-]{0,39}$/;
  var GUEST_STATUS_CONTROL_LABEL_MAX = 60;
  var GUEST_STATUS_CONTROL_OPTIONS_MAX = 16;
  var GUEST_STATUS_CONTROL_VALUE_MAX = 80;
  var isControlObject = (value) => Object(value) === value && !Array.isArray(value);
  var hasOnlyKeys = (value, keys) => Object.keys(value).every((key) => keys.includes(key));
  var isLabel = (value) => String(value) === value && value.length >= 1 && value.length <= GUEST_STATUS_CONTROL_LABEL_MAX;
  var isValue = (value) => String(value) === value && value.length >= 1 && value.length <= GUEST_STATUS_CONTROL_VALUE_MAX;
  var isGuestStatusControls = (controls) => {
    if (!Array.isArray(controls) || controls.length > GUEST_STATUS_CONTROLS_MAX)
      return false;
    const ids = /* @__PURE__ */ new Set();
    for (const control of controls) {
      if (!isControlObject(control) || !GUEST_STATUS_CONTROL_ID.test(control.id) || !isLabel(control.label))
        return false;
      if (control.disabled !== void 0 && control.disabled !== true && control.disabled !== false)
        return false;
      if (ids.has(control.id))
        return false;
      ids.add(control.id);
      if (control.kind === "button") {
        if (!hasOnlyKeys(control, ["kind", "id", "label", "disabled"]))
          return false;
        continue;
      }
      if (control.kind !== "select" || !hasOnlyKeys(control, ["kind", "id", "label", "value", "options", "disabled"]))
        return false;
      if (!isValue(control.value) || !Array.isArray(control.options) || control.options.length < 1 || control.options.length > GUEST_STATUS_CONTROL_OPTIONS_MAX)
        return false;
      const values = /* @__PURE__ */ new Set();
      for (const option of control.options) {
        if (!isControlObject(option) || !hasOnlyKeys(option, ["value", "label"]) || !isValue(option.value) || !isLabel(option.label) || values.has(option.value))
          return false;
        values.add(option.value);
      }
      if (!values.has(control.value))
        return false;
    }
    return true;
  };

  // node_modules/@openchamber/sdk/dist/status-summary.js
  var GUEST_STATUS_SUMMARY_MAX = 60;
  var normalizeGuestStatusSummary = (summary) => {
    if (summary === null || summary === void 0) {
      return { ok: true, summary: null };
    }
    if (typeof summary !== "string") {
      return {
        ok: false,
        message: `Status summary must be a string of 1 to ${GUEST_STATUS_SUMMARY_MAX} characters, or null.`
      };
    }
    const trimmed = summary.trim();
    if (trimmed.length === 0) {
      return { ok: true, summary: null };
    }
    if (trimmed.length > GUEST_STATUS_SUMMARY_MAX) {
      return {
        ok: false,
        message: `Status summary must be at most ${GUEST_STATUS_SUMMARY_MAX} characters.`
      };
    }
    return { ok: true, summary: trimmed };
  };
  var guestStatusSummaryCalls = (request, nextId2, refuse, currentScope) => ({
    setStatusSummary: (summary) => {
      const scope = currentScope();
      if (scope === void 0) {
        return refuse("UNSUPPORTED", "This host does not support status summaries.");
      }
      const normalized = normalizeGuestStatusSummary(summary);
      if (!normalized.ok) {
        return refuse("HOST_REJECTED", normalized.message);
      }
      return request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "status-summary",
        id: nextId2(),
        payload: { summary: normalized.summary, scope }
      });
    }
  });

  // node_modules/@openchamber/sdk/dist/manifest.js
  var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
  var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
  var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);

  // node_modules/@openchamber/sdk/dist/session-events.js
  var GUEST_SESSION_EVENT_TYPES = [
    "turn-finished",
    "turn-failed",
    "permission-asked",
    "question-asked",
    "turn-started",
    "session-created",
    "session-archived",
    "session-deleted"
  ];
  var SESSION_EVENTS_IDLE_MS = 10 * 6e4;
  var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);

  // node_modules/@openchamber/sdk/dist/service-host.js
  var SERVICE_SCHEDULE_IDLE_MS = 10 * 6e4;
  var MENTIONS_IDLE_MS = 10 * 6e4;

  // node_modules/@openchamber/sdk/dist/file-editor.js
  var GUEST_FILE_EDITOR_CONTENT_MAX = 2e7;
  var GUEST_FILE_EDITOR_VERSION_MAX = 256;
  var fileEditorPayloadSize = (value) => "bytes" in value ? value.bytes.byteLength : value.content.length;
  var sameFileEditorDocument = (left, right) => {
    if (left.path !== right.path || left.readOnly !== right.readOnly)
      return false;
    if (left.encoding === "text" || right.encoding === "text") {
      return left.encoding === "text" && right.encoding === "text" && left.content === right.content;
    }
    if (left.bytes.byteLength !== right.bytes.byteLength)
      return false;
    for (let index = 0; index < left.bytes.byteLength; index += 1) {
      if (left.bytes[index] !== right.bytes[index])
        return false;
    }
    return true;
  };
  var createFileSaveTracker = (initialVersion) => {
    let saved = initialVersion;
    let live = initialVersion;
    return {
      observe: (version) => {
        const edited = version !== live;
        live = version;
        return { edited, dirty: version !== saved };
      },
      markSaved: (version) => {
        saved = version;
        return live !== version;
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/model-picker.js
  var GUEST_MODEL_PROVIDER_ID_MAX = 128;
  var GUEST_MODEL_ID_MAX = 256;
  var GUEST_MODEL_PICK_TIMEOUT_MS = 864e5;
  var isBoundedText = (value, max) => String(value) === value && value.length > 0 && value.length <= max;
  var isGuestModelRef = (value) => value !== null && value !== void 0 && Object(value) === value && isBoundedText(value.providerID, GUEST_MODEL_PROVIDER_ID_MAX) && isBoundedText(value.modelID, GUEST_MODEL_ID_MAX);
  var isPickModelResult = (value) => Boolean(value && "model" in value && (value.model === null || isGuestModelRef(value.model)));
  var guestModelPickerCalls = (send, nextId2, refuse, hostHasPicker) => ({
    pickModel: async (request = {}) => {
      if (!hostHasPicker())
        return refuse("UNSUPPORTED", "This OpenChamber cannot show its model picker to extensions.");
      const current = request.current;
      if (current !== void 0 && !isGuestModelRef(current))
        return refuse("HOST_REJECTED", "current needs a providerID and a modelID.");
      const result = await send({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "pick-model",
        id: nextId2(),
        payload: current ? { current: { providerID: current.providerID, modelID: current.modelID } } : {}
      }, GUEST_MODEL_PICK_TIMEOUT_MS);
      if (!isPickModelResult(result))
        return refuse("HOST_REJECTED", "Host did not return a model choice.");
      return result.model;
    }
  });

  // node_modules/@openchamber/sdk/dist/notify.js
  var GUEST_NOTIFY_TITLE_MAX = 120;
  var GUEST_NOTIFY_BODY_MAX = 500;
  var GUEST_NOTIFY_TAG_MAX = 128;
  var isGuestNotifyResult = (value) => Boolean(value && "delivered" in value && (value.delivered === true || value.delivered === false && "reason" in value && value.reason === "extension-disabled"));
  var guestNotifyCalls = (send, nextId2, refuse, hostSupportsNotify) => ({
    notify: async (payload) => {
      if (!hostSupportsNotify()) {
        return refuse("UNSUPPORTED", "This host does not support extension notifications.");
      }
      const title = payload.title.trim();
      if (!title || title.length > GUEST_NOTIFY_TITLE_MAX) {
        return refuse("HOST_REJECTED", `Notification title must contain 1 to ${GUEST_NOTIFY_TITLE_MAX} characters.`);
      }
      const next = { title };
      if (payload.body !== void 0) {
        const body = payload.body.trim();
        if (!body || body.length > GUEST_NOTIFY_BODY_MAX) {
          return refuse("HOST_REJECTED", `Notification body must contain 1 to ${GUEST_NOTIFY_BODY_MAX} characters.`);
        }
        next.body = body;
      }
      if (payload.tag !== void 0) {
        const tag = payload.tag.trim();
        if (!tag || tag.length > GUEST_NOTIFY_TAG_MAX) {
          return refuse("HOST_REJECTED", `Notification tag must contain 1 to ${GUEST_NOTIFY_TAG_MAX} characters.`);
        }
        next.tag = tag;
      }
      if (payload.showWhenFocused !== void 0) {
        next.showWhenFocused = payload.showWhenFocused;
      }
      const result = await send({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "notify",
        id: nextId2(),
        payload: next
      });
      if (!isGuestNotifyResult(result)) {
        return refuse("HOST_REJECTED", "Host did not return a notification result.");
      }
      return result;
    }
  });

  // node_modules/@openchamber/sdk/dist/opencode-plugin.js
  var GUEST_OPENCODE_PLUGIN_OPTIONS_MAX = 32;
  var GUEST_OPENCODE_PLUGIN_OPTION_ID = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
  var GUEST_OPENCODE_PLUGIN_OPTIONS_BYTES_MAX = 65536;
  var RESERVED_OPTION_KEYS = /* @__PURE__ */ new Set(["prototype", "constructor"]);
  var isStringPrimitive = (value) => value !== null && value !== void 0 && Object(value) !== value && String(value) === value;
  var isBooleanPrimitive = (value) => value === true || value === false;
  var isOptionValue = (value) => isStringPrimitive(value) || Number.isFinite(value) || isBooleanPrimitive(value);
  var isSafePluginOptionKey = (key) => isStringPrimitive(key) && GUEST_OPENCODE_PLUGIN_OPTION_ID.test(key) && !RESERVED_OPTION_KEYS.has(key);
  var isPlainObject = (value) => {
    if (value === null || value === void 0 || Array.isArray(value) || Object(value) !== value)
      return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === null || prototype === Object.prototype;
  };
  var isOpenCodePluginOptionsObject = (value) => {
    if (!isPlainObject(value))
      return false;
    const entries = Object.entries(Object.getOwnPropertyDescriptors(value)).filter(([, descriptor]) => descriptor.enumerable);
    if (entries.length > GUEST_OPENCODE_PLUGIN_OPTIONS_MAX)
      return false;
    if (!entries.every(([key, descriptor]) => "value" in descriptor && isSafePluginOptionKey(key) && isOptionValue(descriptor.value))) {
      return false;
    }
    return new TextEncoder().encode(JSON.stringify(value)).byteLength <= GUEST_OPENCODE_PLUGIN_OPTIONS_BYTES_MAX;
  };
  var isOpenCodePluginOptionsUpdate = (value) => {
    if (!isPlainObject(value))
      return false;
    const descriptors = Object.entries(Object.getOwnPropertyDescriptors(value)).filter(([, descriptor]) => descriptor.enumerable);
    for (const [key, descriptor] of descriptors) {
      if (!("value" in descriptor))
        return false;
      if (key === "options") {
        if (descriptor.value !== void 0 && !isOpenCodePluginOptionsObject(descriptor.value))
          return false;
      } else if (key === "unset") {
        if (descriptor.value !== void 0) {
          if (!Array.isArray(descriptor.value) || descriptor.value.length > GUEST_OPENCODE_PLUGIN_OPTIONS_MAX)
            return false;
          if (!descriptor.value.every((entry) => isStringPrimitive(entry) && isSafePluginOptionKey(entry)))
            return false;
        }
      } else if (key === "replace") {
        if (descriptor.value !== void 0 && !isBooleanPrimitive(descriptor.value))
          return false;
      } else {
        return false;
      }
    }
    return true;
  };
  var isSecretsSet = (value) => Array.isArray(value) && value.length <= GUEST_OPENCODE_PLUGIN_OPTIONS_MAX && value.every((entry) => isStringPrimitive(entry) && isSafePluginOptionKey(entry));
  var isOpenCodePluginOptionsResult = (value) => Boolean(value && "kind" in value && value.kind === "opencode-plugin-options" && isOpenCodePluginOptionsObject(value.options) && isSecretsSet(value.secretsSet) && (value.applied === void 0 || isBooleanPrimitive(value.applied)));

  // node_modules/@openchamber/sdk/dist/opencode-plugin-client.js
  var envelope = { channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION };
  var toSnapshot = (result) => result.applied === void 0 ? { options: result.options, secretsSet: result.secretsSet } : { options: result.options, secretsSet: result.secretsSet, applied: result.applied };
  var isPlainUpdateRecord = (value) => {
    if (Array.isArray(value))
      return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === null || prototype === Object.prototype;
  };
  var isStringPrimitive2 = (value) => Object(value) !== value && String(value) === value;
  var guestOpenCodePluginOptionsCalls = ({ send, nextId: nextId2, refuse, hostSupportsOptions, emit }) => {
    const listeners = /* @__PURE__ */ new Set();
    let lastSnapshot = null;
    const calls = {
      getOpenCodePluginOptions: async () => {
        if (!hostSupportsOptions()) {
          return refuse("UNSUPPORTED", "This OpenChamber does not support OpenCode plugin options.");
        }
        const result = await send({
          ...envelope,
          type: "opencode-plugin-options-get",
          id: nextId2()
        });
        if (!isOpenCodePluginOptionsResult(result)) {
          return refuse("HOST_REJECTED", "Host did not return OpenCode plugin options.");
        }
        return toSnapshot(result);
      },
      setOpenCodePluginOptions: async (options, update) => {
        if (!hostSupportsOptions()) {
          return refuse("UNSUPPORTED", "This OpenChamber does not support OpenCode plugin options.");
        }
        if (!isOpenCodePluginOptionsObject(options)) {
          return refuse("HOST_REJECTED", "Plugin options must be a bounded JSON object with safe keys.");
        }
        const payload = { options };
        if (update !== void 0) {
          if (update === null || Object(update) !== update || !isPlainUpdateRecord(update)) {
            return refuse("HOST_REJECTED", "Plugin options update settings must be a plain object.");
          }
          const updateEntries = Object.entries(Object.getOwnPropertyDescriptors(update)).filter(([, descriptor]) => descriptor.enumerable);
          for (const [key, descriptor] of updateEntries) {
            if (!("value" in descriptor) || key !== "unset" && key !== "replace") {
              return refuse("HOST_REJECTED", "Plugin options update only supports unset and replace.");
            }
          }
          if (update.unset !== void 0)
            payload.unset = update.unset;
          if (update.replace !== void 0)
            payload.replace = update.replace;
        }
        if (!isOpenCodePluginOptionsUpdate(payload)) {
          return refuse("HOST_REJECTED", "Plugin options update is invalid.");
        }
        const result = await send({
          ...envelope,
          type: "opencode-plugin-options-set",
          id: nextId2(),
          payload
        });
        if (!isOpenCodePluginOptionsResult(result)) {
          return refuse("HOST_REJECTED", "Host did not return updated OpenCode plugin options.");
        }
        return toSnapshot(result);
      },
      onOpenCodePluginOptions: (listener) => {
        listeners.add(listener);
        if (lastSnapshot)
          listener(lastSnapshot);
        return () => {
          listeners.delete(listener);
        };
      }
    };
    return {
      calls,
      push: ({ payload }) => {
        if (!isOpenCodePluginOptionsObject(payload.options) || !Array.isArray(payload.secretsSet) || !payload.secretsSet.every((entry) => isStringPrimitive2(entry) && isSafePluginOptionKey(entry))) {
          return;
        }
        const snapshot = payload.applied === void 0 ? { options: payload.options, secretsSet: payload.secretsSet } : { options: payload.options, secretsSet: payload.secretsSet, applied: payload.applied };
        lastSnapshot = snapshot;
        emit(listeners, snapshot);
      },
      dispose: () => {
        listeners.clear();
        lastSnapshot = null;
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/host-ready.js
  var guestReadyCalls = (listeners, lastReady) => {
    const onReady = (listener) => {
      listeners.add(listener);
      const ready = lastReady();
      if (ready)
        listener(ready);
      return () => {
        listeners.delete(listener);
      };
    };
    const onLocale = (listener) => {
      let delivered = null;
      return onReady((context) => {
        if (context.locale === delivered)
          return;
        delivered = context.locale;
        listener(context.locale);
      });
    };
    return { onReady, onLocale };
  };

  // node_modules/@openchamber/sdk/dist/popover.js
  var GUEST_POPOVER_ID = /^[A-Za-z0-9_-]{1,80}$/;
  var GUEST_POPOVER_COORDINATE_MAX = 1e5;
  var GUEST_POPOVER_WIDTH_MIN = 160;
  var GUEST_POPOVER_WIDTH_MAX = 640;
  var GUEST_POPOVER_HEIGHT_MIN = 48;
  var GUEST_POPOVER_HEIGHT_MAX = 480;
  var GUEST_POPOVER_DATA_MAX = 16e3;
  var GUEST_POPOVER_DATA_DEPTH_MAX = 32;
  var GUEST_POPOVER_SIDES = ["left", "right", "top", "bottom"];
  var hasBoundedJsonTree = (value, depth = 0, budget = { remaining: GUEST_POPOVER_DATA_MAX }) => {
    if (--budget.remaining < 0 || depth >= GUEST_POPOVER_DATA_DEPTH_MAX)
      return false;
    if (value === null)
      return true;
    const children = Array.isArray(value) ? value : Object(value) === value ? Object.values(value) : [];
    for (const item of children) {
      if (!hasBoundedJsonTree(item, depth + 1, budget))
        return false;
    }
    return true;
  };
  var isFiniteJson = (value) => {
    if (value === null || value === true || value === false)
      return true;
    if (Array.isArray(value))
      return Object.keys(value).every((key) => /^(0|[1-9]\d*)$/.test(key) && Number(key) < value.length) && value.every(isFiniteJson);
    if (Object(value) === value) {
      const prototype = Object.getPrototypeOf(value);
      return (prototype === null || prototype === Object.prototype) && Object.values(value).every(isFiniteJson);
    }
    return String(value) === value || Number.isFinite(value);
  };
  var isGuestPopoverRequest = (request) => {
    try {
      if (String(request.id) !== request.id || !GUEST_POPOVER_ID.test(request.id) || !Number.isFinite(request.anchor.x) || Math.abs(request.anchor.x) > GUEST_POPOVER_COORDINATE_MAX || !Number.isFinite(request.anchor.y) || Math.abs(request.anchor.y) > GUEST_POPOVER_COORDINATE_MAX || !Number.isFinite(request.anchor.width) || !Number.isFinite(request.anchor.height) || request.anchor.width <= 0 || request.anchor.height <= 0 || request.anchor.width > GUEST_POPOVER_COORDINATE_MAX || request.anchor.height > GUEST_POPOVER_COORDINATE_MAX || !Number.isInteger(request.width) || request.width < GUEST_POPOVER_WIDTH_MIN || request.width > GUEST_POPOVER_WIDTH_MAX || !Number.isInteger(request.height) || request.height < GUEST_POPOVER_HEIGHT_MIN || request.height > GUEST_POPOVER_HEIGHT_MAX || request.side !== void 0 && !GUEST_POPOVER_SIDES.includes(request.side) || request.focus !== void 0 && request.focus !== true && request.focus !== false || !hasBoundedJsonTree(request.data) || !isFiniteJson(request.data))
        return false;
      return JSON.stringify(request.data).length <= GUEST_POPOVER_DATA_MAX;
    } catch {
      return false;
    }
  };
  var guestPopoverBlockName = (ready) => ready?.surface === "block" && ready.block?.placement === "popover" ? ready.block.name : null;
  var guestPopoverEscapeHandler = (ready, close) => (event) => {
    if (!("key" in event) || event.key !== "Escape")
      return;
    const frame = ready();
    const id = frame?.surface === "popover" ? frame.popover?.id : guestPopoverBlockName(frame);
    if (!id)
      return;
    event.preventDefault();
    close(id);
  };

  // node_modules/@openchamber/sdk/dist/navigation.js
  var GUEST_COMMIT_SHA = /^[0-9a-f]{7,64}$/i;
  var isGuestCommitSha = (value) => GUEST_COMMIT_SHA.test(value);
  var GUEST_WALKTHROUGH_BASE_MAX = 255;
  var guestNavigationCalls = (request, nextId2, refuse) => ({
    openSurface: (surfaceId, options) => request({
      channel: OPENCHAMBER_SDK_CHANNEL,
      v: OPENCHAMBER_SDK_API_VERSION,
      type: "open-surface",
      id: nextId2(),
      payload: options === void 0 ? { surfaceId } : { surfaceId, options }
    }),
    openCommit: (sha) => isGuestCommitSha(sha) ? request({ channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION, type: "open-commit", id: nextId2(), payload: { sha } }) : refuse("Commit id must be 7 to 64 hex characters."),
    openWalkthrough: ({ base }) => {
      const trimmed = base.trim();
      if (!trimmed || trimmed.length > GUEST_WALKTHROUGH_BASE_MAX)
        return refuse(`Base must contain 1 to ${GUEST_WALKTHROUGH_BASE_MAX} characters.`);
      return request({ channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION, type: "open-walkthrough", id: nextId2(), payload: { base: trimmed } });
    }
  });

  // node_modules/@openchamber/sdk/dist/page-dirty.js
  var GUEST_PAGE_DIRTY_REASON_MAX = 200;
  var isUnsafeReasonCode = (code) => code <= 31 || code >= 127 && code <= 159 || code === 1564 || code === 8206 || code === 8207 || code >= 8234 && code <= 8238 || code >= 8294 && code <= 8297;
  var normalizePageDirtyReason = (value) => {
    if (value === void 0 || String(value) !== value)
      return void 0;
    let scrubbed = "";
    for (let index = 0; index < value.length; index += 1) {
      const code = value.charCodeAt(index);
      scrubbed += isUnsafeReasonCode(code) ? " " : value[index];
    }
    const cleaned = scrubbed.replace(/\s+/g, " ").trim().slice(0, GUEST_PAGE_DIRTY_REASON_MAX).trim();
    return cleaned.length > 0 ? cleaned : void 0;
  };
  var normalizePageDirtyState = (state) => {
    if (!state.dirty)
      return { dirty: false };
    const reason = normalizePageDirtyReason(state.reason);
    return reason ? { dirty: true, reason } : { dirty: true };
  };
  var createPageDirtyClient = (options) => {
    let pending = null;
    let lastSent = null;
    const transmit = (normalized) => {
      if (!options.canPost() || !options.isSupported())
        return;
      if (lastSent && lastSent.dirty === normalized.dirty && lastSent.reason === normalized.reason)
        return;
      lastSent = { dirty: normalized.dirty, reason: normalized.reason };
      options.post({ ...options.envelope, type: "page-dirty", payload: normalized });
    };
    return {
      report: (state) => {
        if (!options.canPost() || !state || state.dirty !== true && state.dirty !== false)
          return;
        const normalized = normalizePageDirtyState(state);
        if (!options.hasReady()) {
          pending = normalized;
          return;
        }
        transmit(normalized);
      },
      onReady: (supported) => {
        if (!supported) {
          pending = null;
          lastSent = null;
          return;
        }
        if (pending !== null) {
          const queued = pending;
          pending = null;
          transmit(queued);
        }
      },
      dispose: () => {
        pending = null;
        lastSent = null;
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/contract.js
  var GUEST_BLOCK_ANSWER_MAX = 2e3;
  var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
  var isStartSessionResult = (value) => Boolean(value && "sessionId" in value);
  var isPromptResult = (value) => Boolean(value && "sent" in value && !("sessionId" in value));
  var GUEST_TOAST_MAX = 500;
  var GUEST_CLIPBOARD_TEXT_MAX = 32e3;
  var GUEST_COMPOSE_TEXT_MAX = 16e3;
  var GUEST_ATTACH_ID_MAX = 128;
  var GUEST_ATTACH_TITLE_MAX = 200;
  var GUEST_ATTACH_URL_MAX = 2e3;
  var GUEST_ATTACH_TEXT_MAX = 16e3;
  var GUEST_ATTACH_AUTHOR_MAX = 80;
  var GUEST_ATTACH_BRANCH_MAX = 200;
  var GUEST_ATTACH_DATA_MAX = 16e3;
  var GUEST_REQUEST_PATH_MAX = 2e3;
  var GUEST_REQUEST_TIMEOUT_MS = 2e4;
  var GUEST_FILE_PATH_MAX = 1024;
  var GUEST_FILE_CONTENT_MAX = 2e6;
  var GUEST_GENERATE_PROMPT_MAX = 64e3;
  var GUEST_GENERATE_SYSTEM_MAX = 8e3;
  var GUEST_GENERATE_OUTPUT_TOKENS_MAX = 4e3;
  var GUEST_GENERATE_TIMEOUT_MS = 96e4;
  var GUEST_GENERATE_LATE_KEEP_MS = 60 * 6e4;
  var GUEST_BADGE_MAX = 999;
  var GUEST_FRAME_HEIGHT_MAX = 1e4;
  var GUEST_RESOLVE_ERROR_MAX = 500;
  var GUEST_TRACKER_ID_MAX = 1024;
  var GUEST_TRACKER_QUERY_MAX = 512;
  var GUEST_TRACKER_CURSOR_MAX = 2048;
  var GUEST_TRACKER_STATE_MAX = 32;
  var GUEST_TRACKER_TIMEOUT_MS = 12e4;
  var HOST_REQUEST_ERROR_CODES = [
    "HOST_UNAVAILABLE",
    "HOST_TIMEOUT",
    "HOST_REJECTED",
    "DISCONNECTED",
    "DISABLED",
    "BAD_PATH",
    "NO_INTEGRATION",
    "NO_SERVICE",
    "SERVICE_FAILED",
    "REQUEST_FAILED",
    "RESPONSE_TOO_LARGE",
    "NO_SESSION",
    "SESSION_BUSY",
    "NOT_GRANTED",
    "NO_DIRECTORY",
    "NOT_FOUND",
    "FILE_TOO_LARGE",
    "DENIED",
    "NO_MODEL",
    "MODEL_FAILED",
    "TOO_MANY_NOTIFICATIONS",
    "UNSUPPORTED"
  ];
  var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
  var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
  var isHostRequestErrorCode = (value) => hostRequestErrorCodeSet.has(value);
  var resolveHostRequestErrorCode = (value) => value && isHostRequestErrorCode(value) ? value : "HOST_REJECTED";
  var isJsonValue = (value) => {
    if (value === void 0)
      return false;
    if (value === null || value === true || value === false)
      return true;
    if (String(value) === value)
      return true;
    if (Number(value) === value)
      return Number.isFinite(value);
    if (Array.isArray(value))
      return value.every(isJsonValue);
    if (Object(value) === value)
      return Object.values(value).every(isJsonValue);
    return false;
  };
  var isAttachData = (value) => isJsonValue(value) && JSON.stringify(value).length <= GUEST_ATTACH_DATA_MAX;
  var clampBranch = (value) => value?.trim().slice(0, GUEST_ATTACH_BRANCH_MAX) ?? "";
  var clampAttachRequest = (request) => {
    const id = request.id.trim().slice(0, GUEST_ATTACH_ID_MAX);
    const title = request.title.trim().slice(0, GUEST_ATTACH_TITLE_MAX);
    const url = request.url.trim().slice(0, GUEST_ATTACH_URL_MAX);
    const text = request.text?.trim().slice(0, GUEST_ATTACH_TEXT_MAX);
    const author = request.author?.trim().slice(0, GUEST_ATTACH_AUTHOR_MAX);
    const kind = request.kind === "pull" ? "pull" : "issue";
    const next = {
      providerId: request.providerId.trim(),
      id,
      title: title || id,
      url,
      kind
    };
    if (text) {
      next.text = text;
    }
    if (author) {
      next.author = author;
    }
    if (kind === "pull") {
      const head = clampBranch(request.branches?.head);
      const base = clampBranch(request.branches?.base);
      if (head && base) {
        next.branches = { head, base };
      }
    }
    if (isAttachData(request.data)) {
      next.data = request.data;
    }
    return next;
  };
  var clampStartSessionRequest = (request) => {
    const next = clampAttachRequest(request);
    if (request.projectId)
      next.projectId = request.projectId;
    if (request.navigation)
      next.navigation = request.navigation;
    if (request.worktree) {
      next.worktree = request.worktree;
    }
    return next;
  };
  var clampPromptRequest = (request) => {
    const next = {
      text: request.text.trim().slice(0, GUEST_COMPOSE_TEXT_MAX)
    };
    if (request.send) {
      next.send = true;
    }
    return next;
  };
  var clampBadgeCount = (count) => {
    if (count === null || !Number.isFinite(count))
      return null;
    return Math.min(GUEST_BADGE_MAX, Math.max(0, Math.round(count)));
  };
  var clampFrameHeight = (height) => {
    if (!Number.isFinite(height))
      return 0;
    return Math.min(GUEST_FRAME_HEIGHT_MAX, Math.max(0, Math.ceil(height)));
  };
  var isGuestFilePath = (value) => value.length > 0 && value.length <= GUEST_FILE_PATH_MAX && !value.includes("\0") && !value.includes("\\");
  var isGuestRequestPath = (value) => {
    if (!value.startsWith("/") || value.includes("\0") || value.includes("\\") || value.includes("://")) {
      return false;
    }
    if (value.length > GUEST_REQUEST_PATH_MAX) {
      return false;
    }
    const segments = value.split("/");
    return !segments.some((segment) => segment === "." || segment === "..");
  };
  var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
  var isServiceStatusResult = (value) => Boolean(value && "status" in value && serviceStatusSet.has(String(value.status)) && !("body" in value));
  var isFileReadResult = (value) => Boolean(value && "content" in value && String(value.content) === value.content);
  var isFileWriteResult = (value) => Boolean(value && "written" in value && value.written === true);
  var isFileListResult = (value) => Boolean(value && "entries" in value && Array.isArray(value.entries));
  var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);
  var isFileStatResult = (value) => Boolean(value && "kind" in value && "size" in value && fileStatKindSet.has(String(value.kind)) && Number.isFinite(value.size));
  var isGenerateResult = (value) => Boolean(value && "text" in value && String(value.text) === value.text && !("status" in value));
  var HOST_PUSH_TYPES = /* @__PURE__ */ new Set([
    "workspace",
    "shells",
    "knowledge",
    "workflow-runs",
    "ready",
    "directory",
    "session",
    "connection",
    "settings",
    "opencode-plugin-options",
    "session-lifecycle",
    "item",
    "resolve",
    "action",
    "service-event",
    "status-control-event",
    "popover-closed",
    "file-open",
    "file-snapshot",
    "file-saved",
    "generate-late",
    "microphone-audio",
    "microphone-ended"
  ]);
  var asWireRecord = (data) => Object(data) === data ? data : null;
  var isNonEmptyString = (value) => String(value) === value && value.length > 0;
  var readResultMessage = (wire) => {
    if (!isNonEmptyString(wire.id))
      return null;
    if (wire.ok === true) {
      const message = {
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "result",
        id: wire.id,
        ok: true
      };
      if (Object(wire.payload) === wire.payload) {
        message.payload = wire.payload;
      }
      return message;
    }
    if (wire.ok === false && isNonEmptyString(wire.error)) {
      return {
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "result",
        id: wire.id,
        ok: false,
        error: wire.error,
        code: resolveHostRequestErrorCode(isNonEmptyString(wire.code) ? wire.code : void 0)
      };
    }
    return null;
  };
  var readHostMessage = (data) => {
    const wire = asWireRecord(data);
    if (!wire || wire.channel !== OPENCHAMBER_SDK_CHANNEL || wire.v !== OPENCHAMBER_SDK_API_VERSION)
      return null;
    if (wire.type === "result")
      return readResultMessage(wire);
    if (!HOST_PUSH_TYPES.has(String(wire.type)) || Object(wire.payload) !== wire.payload)
      return null;
    return wire;
  };

  // node_modules/@openchamber/sdk/dist/session-links.js
  var guestSessionLinkCalls = (request, nextId2, refuse, hostSupportsTargets) => {
    const envelope4 = { channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION };
    const badTarget = (sessionId) => sessionId !== void 0 && (!sessionId.trim() || sessionId.length > 1024);
    const unsupported = () => refuse("UNSUPPORTED", "This OpenChamber cannot target a session or remove a link.");
    return {
      sessionLink: (payload) => {
        if (badTarget(payload.sessionId))
          return refuse("HOST_REJECTED", "Identity must contain 1 to 1024 characters.");
        if (payload.sessionId !== void 0 && !hostSupportsTargets())
          return unsupported();
        return request({ ...envelope4, type: "session-link", id: nextId2(), payload: { ...clampAttachRequest(payload), sessionId: payload.sessionId } });
      },
      sessionUnlink: ({ url, sessionId }) => {
        if (badTarget(sessionId))
          return refuse("HOST_REJECTED", "Identity must contain 1 to 1024 characters.");
        if (!hostSupportsTargets())
          return unsupported();
        const address = url.trim().slice(0, GUEST_ATTACH_URL_MAX);
        if (!address)
          return refuse("BAD_PATH", "A link URL is required.");
        return request({ ...envelope4, type: "session-unlink", id: nextId2(), payload: { url: address, sessionId } });
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/service-bytes.js
  var GUEST_SERVICE_BYTES_MAX = 67108864;
  var GUEST_SERVICE_BYTES_TIMEOUT_MS = 3e5;
  var isGuestRequestResult = (value) => Boolean(value && "status" in value && "body" in value && Number.isInteger(value.status));
  var isGuestServiceBytesResult = (value) => Boolean(value && "status" in value && "bytes" in value && Number.isInteger(value.status) && value.bytes instanceof Uint8Array);
  var guestServiceRequestCall = (send, nextId2, refuse, rejectBadPath2, hostMovesBytes) => {
    async function serviceRequest(payload) {
      if (!isGuestRequestPath(payload.path))
        return rejectBadPath2();
      const wantsBytes = payload.responseType === "bytes";
      const binary = payload.bytes !== void 0 || wantsBytes;
      if (binary && !hostMovesBytes()) {
        return refuse("UNSUPPORTED", "This OpenChamber cannot move bytes between a panel and its service.");
      }
      if (payload.bytes !== void 0) {
        if (!(payload.bytes instanceof Uint8Array) || payload.body !== void 0 || payload.method === "GET") {
          return refuse("HOST_REJECTED", "Send bytes as a Uint8Array, without a body, on a method other than GET.");
        }
        if (payload.bytes.byteLength > GUEST_SERVICE_BYTES_MAX) {
          return refuse("FILE_TOO_LARGE", `Bytes are over ${GUEST_SERVICE_BYTES_MAX}.`);
        }
      }
      const message = {
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "service-request",
        id: nextId2(),
        payload
      };
      const result = await (binary ? send(message, GUEST_SERVICE_BYTES_TIMEOUT_MS) : send(message));
      if (wantsBytes) {
        if (isGuestServiceBytesResult(result))
          return result;
      } else if (isGuestRequestResult(result)) {
        return result;
      }
      return refuse("HOST_REJECTED", "Host service request result was empty.");
    }
    return serviceRequest;
  };

  // node_modules/@openchamber/sdk/dist/project-icon.js
  var isGuestProjectIcon = (value) => {
    if (!value || Object(value) !== value)
      return false;
    const icon2 = value;
    if (icon2.kind === "image") {
      const mime = String(icon2.mime);
      const dataUrl = String(icon2.dataUrl);
      const background = icon2.background === null ? null : String(icon2.background);
      return mime === icon2.mime && mime.length > 0 && dataUrl === icon2.dataUrl && dataUrl.startsWith("data:") && (background === null || background === icon2.background);
    }
    if (icon2.kind === "symbol") {
      const symbol = String(icon2.symbol);
      const color = icon2.color === null ? null : String(icon2.color);
      return symbol === icon2.symbol && symbol.length > 0 && (color === null || color === icon2.color);
    }
    return false;
  };

  // node_modules/@openchamber/sdk/dist/workspace-client.js
  var guestWorkspaceCalls = (send, nextId2, requireIdentity2, refuse) => {
    const envelope4 = { channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION };
    const readWorkspace = async (query) => {
      if (query.kind !== "projects")
        requireIdentity2(query.projectId);
      const result = await send({ ...envelope4, type: "workspace-read", id: nextId2(), payload: query });
      if (!result || !("kind" in result) || !("state" in result) || result.kind !== query.kind)
        return refuse("Host did not return workspace data.");
      return result;
    };
    return {
      listProjects: async () => {
        const result = await readWorkspace({ kind: "projects" });
        if (result.kind !== "projects")
          return refuse("Expected projects.");
        return result;
      },
      getProjectIcon: async (projectId) => {
        requireIdentity2(projectId);
        const result = await send({ ...envelope4, type: "project-icon", id: nextId2(), payload: { projectId } });
        if (!isGuestProjectIcon(result))
          return refuse("Host did not return a project icon.");
        return result;
      },
      listWorktrees: async (projectId) => {
        const result = await readWorkspace({ kind: "worktrees", projectId });
        if (result.kind !== "worktrees")
          return refuse("Expected worktrees.");
        return result;
      },
      listSessions: async (projectId) => {
        const result = await readWorkspace({ kind: "sessions", projectId });
        if (result.kind !== "sessions")
          return refuse("Expected sessions.");
        return result;
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/knowledge-client.js
  var envelope2 = { channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION };
  var isCount = (value) => Number.isSafeInteger(value) && value >= 0;
  var validSnapshot = (snapshot) => Array.isArray(snapshot.plans) && Array.isArray(snapshot.todos) && isCount(snapshot.plansTotal) && isCount(snapshot.todosTotal) && (snapshot.complete === true || snapshot.complete === false) && ["ready", "loading", "error"].includes(snapshot.state);
  var guestKnowledgeCalls = ({ send, post, nextId: nextId2, isDisposed, emit }) => {
    const listeners = /* @__PURE__ */ new Map();
    const calls = {
      listKnowledge: async (projectId, options) => {
        requireIdentity(projectId, GUEST_KNOWLEDGE_ID_MAX);
        const { plansOffset, todosOffset } = options ?? {};
        if ([plansOffset, todosOffset].some((offset) => offset !== void 0 && !isCount(offset))) {
          throw new HostRequestError("HOST_REJECTED", "Knowledge offsets must be non-negative safe integers.");
        }
        const result = await send({ ...envelope2, type: "knowledge-list", id: nextId2(), payload: { projectId, plansOffset, todosOffset } });
        if (!result || !("kind" in result) || result.kind !== "knowledge" || result.projectId !== projectId || !validSnapshot(result)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return project knowledge.");
        }
        return result;
      },
      onKnowledge: async (projectId, listener) => {
        requireIdentity(projectId, GUEST_KNOWLEDGE_ID_MAX);
        const subscriptionId = nextId2();
        const unsubscribe = () => {
          if (!listeners.delete(subscriptionId) || isDisposed())
            return;
          post({ ...envelope2, type: "knowledge-unsubscribe", id: nextId2(), payload: { subscriptionId } });
        };
        listeners.set(subscriptionId, (snapshot) => {
          if (snapshot?.kind === "knowledge" && snapshot.projectId === projectId && validSnapshot(snapshot))
            listener(snapshot);
        });
        try {
          await send({ ...envelope2, type: "knowledge-subscribe", id: nextId2(), payload: { subscriptionId, projectId } });
        } catch (error) {
          unsubscribe();
          throw error;
        }
        return unsubscribe;
      },
      readKnowledgePlan: async (projectId, planId) => {
        requireIdentity(projectId, GUEST_KNOWLEDGE_ID_MAX);
        requireIdentity(planId, GUEST_KNOWLEDGE_ID_MAX);
        const result = await send({ ...envelope2, type: "knowledge-read-plan", id: nextId2(), payload: { projectId, planId } });
        if (!result || !("id" in result) || result.id !== planId || !("title" in result) || String(result.title) !== result.title || !("body" in result) || String(result.body) !== result.body) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return a project plan.");
        }
        return { id: result.id, title: result.title, body: result.body };
      },
      openKnowledgePlan: async (projectId, planId) => {
        requireIdentity(projectId, GUEST_KNOWLEDGE_ID_MAX);
        requireIdentity(planId, GUEST_KNOWLEDGE_ID_MAX);
        await send({ ...envelope2, type: "knowledge-open-plan", id: nextId2(), payload: { projectId, planId } });
      }
    };
    return {
      calls,
      push: ({ payload }) => {
        const listener = listeners.get(payload.subscriptionId);
        if (listener)
          emit([listener], payload.snapshot);
      },
      dispose: () => {
        for (const subscriptionId of listeners.keys()) {
          post({ ...envelope2, type: "knowledge-unsubscribe", id: nextId2(), payload: { subscriptionId } });
        }
        listeners.clear();
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/workflows-client.js
  var envelope3 = { channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION };
  var snapshotFor = (value, sessionId) => Boolean(value && "kind" in value && value.kind === "workflow-runs" && value.sessionId === sessionId && Array.isArray(value.runs) && Number.isSafeInteger(value.runsTotal) && value.runsTotal >= 0 && (value.complete === true || value.complete === false) && ["loading", "ready", "error", "unavailable"].includes(value.state));
  var guestWorkflowsCalls = ({ send, post, nextId: nextId2, isDisposed, emit }) => {
    const listeners = /* @__PURE__ */ new Map();
    const postUnsubscribe = (subscriptionId) => post({
      ...envelope3,
      type: "workflow-runs-unsubscribe",
      id: nextId2(),
      payload: { subscriptionId }
    });
    const calls = {
      listWorkflowRuns: async (sessionId, options) => {
        requireIdentity(sessionId, GUEST_WORKFLOW_ID_MAX);
        const { runsOffset } = options ?? {};
        if (runsOffset !== void 0 && (!Number.isSafeInteger(runsOffset) || runsOffset < 0)) {
          throw new HostRequestError("HOST_REJECTED", "Workflow run offset must be a non-negative safe integer.");
        }
        const result = await send({ ...envelope3, type: "workflow-runs-list", id: nextId2(), payload: { sessionId, runsOffset } });
        if (!snapshotFor(result, sessionId)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return workflow runs for that session.");
        }
        return result;
      },
      onWorkflowRuns: async (sessionId, listener) => {
        requireIdentity(sessionId, GUEST_WORKFLOW_ID_MAX);
        const subscriptionId = nextId2();
        const unsubscribe = () => {
          if (listeners.delete(subscriptionId) && !isDisposed())
            postUnsubscribe(subscriptionId);
        };
        listeners.set(subscriptionId, { sessionId, listener });
        try {
          await send({ ...envelope3, type: "workflow-runs-subscribe", id: nextId2(), payload: { subscriptionId, sessionId } });
        } catch (error) {
          unsubscribe();
          throw error;
        }
        return unsubscribe;
      },
      openWorkflowRun: async (sessionId, runId) => {
        requireIdentity(sessionId, GUEST_WORKFLOW_ID_MAX);
        requireIdentity(runId, GUEST_WORKFLOW_ID_MAX);
        await send({ ...envelope3, type: "workflow-run-open", id: nextId2(), payload: { sessionId, runId } });
      }
    };
    return {
      calls,
      push: ({ payload }) => {
        const entry = listeners.get(payload.subscriptionId);
        if (!entry || !snapshotFor(payload.snapshot, entry.sessionId))
          return;
        if (payload.terminal === true)
          listeners.delete(payload.subscriptionId);
        emit([entry.listener], payload.snapshot);
      },
      dispose: () => {
        for (const subscriptionId of listeners.keys())
          postUnsubscribe(subscriptionId);
        listeners.clear();
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/host-read-client.js
  var guestReadCalls = (transport) => {
    const knowledge = guestKnowledgeCalls(transport);
    const workflows = guestWorkflowsCalls(transport);
    return {
      calls: { ...knowledge.calls, ...workflows.calls },
      push: (message) => {
        if (message.type === "knowledge")
          knowledge.push(message);
        else
          workflows.push(message);
      },
      dispose: () => {
        knowledge.dispose();
        workflows.dispose();
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/tracker-provider-items.js
  var TRACKER_PROVIDER_LIST_MAX = 100;
  var TRACKER_PROVIDER_FIELDS_MAX = 20;
  var TRACKER_PROVIDER_FIELD_LABEL_MAX = 128;
  var TRACKER_PROVIDER_FIELD_VALUE_MAX = 1024;

  // node_modules/@openchamber/sdk/dist/tracker-reads.js
  var isPeopleFilter = (value) => value === "any" || value === "me" || value === "created";
  var isPriorityFilter = (value) => value === "all" || value === "none" || value === "urgent" || value === "high" || value === "medium" || value === "low";
  var readTrackerText = (value, maximum, label) => {
    const text = value.trim();
    if (!text || text.length > maximum) {
      throw new HostRequestError("HOST_REJECTED", `${label} must contain 1 to ${maximum} characters.`);
    }
    return text;
  };
  var readOptionalText = (value, maximum, label) => value === void 0 ? void 0 : readTrackerText(value, maximum, label);
  var clampListOptions = (options) => {
    const clamped = {};
    const query = readOptionalText(options.query, GUEST_TRACKER_QUERY_MAX, "Query");
    if (query !== void 0)
      clamped.query = query;
    const cursor = readOptionalText(options.cursor, GUEST_TRACKER_CURSOR_MAX, "Cursor");
    if (cursor !== void 0)
      clamped.cursor = cursor;
    const state = readOptionalText(options.state, GUEST_TRACKER_STATE_MAX, "State filter");
    if (state !== void 0)
      clamped.state = state;
    if (options.people !== void 0) {
      if (!isPeopleFilter(options.people))
        throw new HostRequestError("HOST_REJECTED", `Unknown people filter: ${String(options.people)}`);
      clamped.people = options.people;
    }
    if (options.priority !== void 0) {
      if (!isPriorityFilter(options.priority))
        throw new HostRequestError("HOST_REJECTED", `Unknown priority filter: ${String(options.priority)}`);
      clamped.priority = options.priority;
    }
    if (options.containerId === null)
      clamped.containerId = null;
    else if (options.containerId !== void 0)
      clamped.containerId = readTrackerText(options.containerId, GUEST_TRACKER_ID_MAX, "Container id");
    return clamped;
  };
  var isTrackerCategory = (value) => value === "triage" || value === "backlog" || value === "todo" || value === "in-progress" || value === "done" || value === "canceled";
  var isTrackerPriority = (value) => value === "none" || value === "urgent" || value === "high" || value === "medium" || value === "low";
  var isTrackerContainerKind = (value) => value === "project" || value === "board" || value === "sprint";
  var isText = (value, maximum) => String(value) === value && value.length >= 1 && value.length <= maximum;
  var isBoundedText2 = (value, maximum) => String(value) === value && value.length <= maximum;
  var isNullableText = (value, maximum) => value === null || value === void 0 || isBoundedText2(value, maximum);
  var isUrl = (value) => isText(value, 2048) && /^https?:\/\//i.test(value) && URL.canParse(value);
  var isTrackerPerson = (person) => Object(person) === person && !Array.isArray(person) && isNullableText(person.name, 256) && isNullableText(person.avatarUrl, 2048);
  var isTrackerState = (state) => Object(state) === state && !Array.isArray(state) && (state.id === null || isText(state.id, 1024)) && isBoundedText2(state.name, 256) && (state.category === null || isTrackerCategory(state.category));
  var isTrackerLabel = (label) => Object(label) === label && !Array.isArray(label) && isText(label.id, 1024) && isText(label.name, 256) && isNullableText(label.color, 32);
  var isTrackerField = (field2) => Object(field2) === field2 && !Array.isArray(field2) && isText(field2.id, 1024) && isText(field2.label, TRACKER_PROVIDER_FIELD_LABEL_MAX) && isBoundedText2(field2.value, TRACKER_PROVIDER_FIELD_VALUE_MAX);
  var isTrackerProgress = (progress) => Object(progress) === progress && !Array.isArray(progress) && Number.isInteger(progress.total) && progress.total >= 0 && Number.isInteger(progress.done) && progress.done >= 0 && (progress.more === true || progress.more === false);
  var isTrackerContainerParent = (parent) => Object(parent) === parent && !Array.isArray(parent) && isText(parent.id, 1024) && isNullableText(parent.key, 64) && isText(parent.name, 256);
  var isTrackerContainer = (container) => Object(container) === container && !Array.isArray(container) && isText(container.id, 1024) && isNullableText(container.key, 64) && isText(container.name, 256) && (container.kind === void 0 || isTrackerContainerKind(container.kind)) && (container.parent === void 0 || container.parent === null || isTrackerContainerParent(container.parent));
  var isTrackerItemSummary = (item) => Object(item) === item && !Array.isArray(item) && isText(item.provider, 256) && isText(item.id, 1024) && isText(item.identifier, 128) && isBoundedText2(item.title, 4096) && isUrl(item.url) && (item.state === null || isTrackerState(item.state)) && (item.priority === void 0 || item.priority === null || isTrackerPriority(item.priority)) && (item.labels === void 0 || Array.isArray(item.labels) && item.labels.length <= TRACKER_PROVIDER_LIST_MAX && item.labels.every(isTrackerLabel)) && (item.fields === void 0 || Array.isArray(item.fields) && item.fields.length <= TRACKER_PROVIDER_FIELDS_MAX && item.fields.every(isTrackerField)) && (item.assignee === void 0 || item.assignee === null || isTrackerPerson(item.assignee)) && (item.container === void 0 || item.container === null || isTrackerContainer(item.container)) && (item.progress === void 0 || item.progress === null || isTrackerProgress(item.progress)) && isNullableText(item.updatedAt, 64) && (item.parent === void 0 || item.parent === null || isTrackerItemSummary(item.parent));
  var isTrackerComment = (comment) => Object(comment) === comment && !Array.isArray(comment) && isText(comment.id, 1024) && isBoundedText2(comment.body, 65536) && isNullableText(comment.createdAt, 64) && (comment.author === null || isTrackerPerson(comment.author));
  var isTrackerItem = (item) => isTrackerItemSummary(item) && isNullableText(item.description, 262144) && (item.comments === void 0 || Array.isArray(item.comments) && item.comments.length <= TRACKER_PROVIDER_LIST_MAX && item.comments.every(isTrackerComment)) && (item.children === void 0 || Array.isArray(item.children) && item.children.length <= TRACKER_PROVIDER_LIST_MAX && item.children.every(isTrackerItemSummary)) && (item.childrenMore === void 0 || item.childrenMore === true || item.childrenMore === false);
  var isTrackerListResult = (result) => {
    if (Object(result) !== result || Array.isArray(result))
      return false;
    if (result.connected === false)
      return true;
    return result.connected === true && Array.isArray(result.items) && result.items.length <= TRACKER_PROVIDER_LIST_MAX && result.items.every(isTrackerItemSummary) && isNullableText(result.cursor, GUEST_TRACKER_CURSOR_MAX) && (result.hasMore === true || result.hasMore === false);
  };
  var isTrackerItemResult = (result) => {
    if (Object(result) !== result || Array.isArray(result))
      return false;
    if (result.connected === false)
      return true;
    return result.connected === true && (result.item === null || isTrackerItem(result.item));
  };
  var isTrackerFilterOptions = (result) => Object(result) === result && !Array.isArray(result) && isText(result.name, 256) && Array.isArray(result.stateFilters) && result.stateFilters.length <= GUEST_TRACKER_STATE_MAX && result.stateFilters.every((state) => isText(state, GUEST_TRACKER_STATE_MAX)) && (result.people === true || result.people === false) && (result.priority === true || result.priority === false);
  var isGuestTrackerResult = (value, op) => {
    if (!value || !("op" in value) || !("result" in value) || op !== void 0 && value.op !== op)
      return false;
    if (value.op === "list")
      return isTrackerListResult(value.result);
    if (value.op === "get")
      return isTrackerItemResult(value.result);
    if (value.op === "filters")
      return isTrackerFilterOptions(value.result);
    return false;
  };
  var createGuestTrackerReadClient = ({ envelope: envelope4, nextId: nextId2, send }) => {
    const call = async (payload) => {
      const answer = await send({ ...envelope4, type: "tracker", id: nextId2(), payload });
      if (!isGuestTrackerResult(answer, payload.op)) {
        throw new HostRequestError("HOST_REJECTED", "Host did not return tracker data.");
      }
      return answer;
    };
    return {
      list: async (options = {}) => {
        const answer = await call({ op: "list", options: clampListOptions(options) });
        if (answer.op !== "list")
          throw new HostRequestError("HOST_REJECTED", "Host did not return tracker items.");
        return answer.result;
      },
      get: async (id) => {
        const answer = await call({ op: "get", id: readTrackerText(id, GUEST_TRACKER_ID_MAX, "Item id") });
        if (answer.op !== "get")
          throw new HostRequestError("HOST_REJECTED", "Host did not return the tracker item.");
        return answer.result;
      },
      filters: async () => {
        const answer = await call({ op: "filters" });
        if (answer.op !== "filters")
          throw new HostRequestError("HOST_REJECTED", "Host did not return tracker filters.");
        return answer.result;
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/host.js
  var isKeyEvent = (event) => "key" in event && "metaKey" in event && "ctrlKey" in event;
  var isSaveShortcut = (event) => (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "s";
  var rejectBadPath = () => Promise.reject(new HostRequestError("BAD_PATH", 'Request path must start with "/" and stay on the declared origin.'));
  var rejectBadFilePath = () => Promise.reject(new HostRequestError("BAD_PATH", `File path must be 1 to ${GUEST_FILE_PATH_MAX} characters without NUL or backslash.`));
  var deviceStorageScope = (options) => {
    if (options === void 0)
      return void 0;
    if (Object(options) !== options || Array.isArray(options) || options.scope !== void 0 && options.scope !== "instance" && options.scope !== "device") {
      throw new HostRequestError("HOST_REJECTED", 'Storage scope must be "instance" or "device".');
    }
    return options.scope === "device" ? "device" : void 0;
  };
  var nextId = (n) => {
    n.value += 1;
    return `oc-${n.value}`;
  };
  var connectHost = (options = {}) => {
    const target = options.target ?? ("window" in globalThis ? window : null);
    if (!target) {
      throw new HostRequestError("HOST_UNAVAILABLE", "No window. connectHost runs in a browser frame.");
    }
    const acceptSource = options.acceptSource ?? ((source) => source === target.parent);
    const requestTimeoutMs = options.requestTimeoutMs ?? GUEST_REQUEST_TIMEOUT_MS;
    const trackerTimeoutMs = options.trackerTimeoutMs ?? GUEST_TRACKER_TIMEOUT_MS;
    const readyListeners = /* @__PURE__ */ new Set();
    const directoryListeners = /* @__PURE__ */ new Set();
    const sessionListeners = /* @__PURE__ */ new Set();
    const lifecycleListeners = /* @__PURE__ */ new Set();
    const connectionListeners = /* @__PURE__ */ new Set();
    const settingsListeners = /* @__PURE__ */ new Set();
    const itemListeners = /* @__PURE__ */ new Set();
    const blockListeners = /* @__PURE__ */ new Set();
    const serviceEventListeners = /* @__PURE__ */ new Set();
    const statusControlListeners = /* @__PURE__ */ new Set();
    const popoverClosedListeners = /* @__PURE__ */ new Set();
    const lateGenerateListeners = /* @__PURE__ */ new Set();
    const unclaimedLateGenerate = [];
    let resolveHandler = null;
    let actionHandler = null;
    const fileOpenListeners = /* @__PURE__ */ new Set();
    const fileSavedListeners = /* @__PURE__ */ new Set();
    let fileSnapshotHandler = null;
    let lastFile = null;
    let saveShortcutInstalled = false;
    const pending = /* @__PURE__ */ new Map();
    const workspaceListeners = /* @__PURE__ */ new Map();
    const shellsListeners = /* @__PURE__ */ new Map();
    let disposed = false;
    const ids = { value: 0 };
    let lastReady = null;
    let lastLifecycle = null;
    let popoverPointerActive = false;
    let popoverFocusActive = false;
    let popoverActivityReported = null;
    const lifecycleFromSession = (session) => {
      if (!session)
        return null;
      return {
        sessionId: session.id,
        phase: session.busy ? "started" : "completed"
      };
    };
    const post = (message) => {
      target.parent.postMessage(message, "*");
    };
    const listenForLateGenerate = () => {
      if (disposed || target.parent === target || lateGenerateListeners.size === 0 || lastReady?.features?.lateGenerateResults !== true)
        return;
      post({ channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION, type: "generate-late-listen" });
    };
    const emit = (listeners, value) => {
      for (const listener of listeners) {
        try {
          listener(value);
        } catch (error) {
          console.error(error);
        }
      }
    };
    const onMessage = (event) => {
      if (!(event instanceof MessageEvent))
        return;
      if (!acceptSource(event.source))
        return;
      const message = readHostMessage(event.data);
      if (!message)
        return;
      if (message.type === "workspace") {
        const listener = workspaceListeners.get(message.payload.subscriptionId);
        if (listener)
          emit([listener], message.payload.snapshot);
        return;
      }
      if (message.type === "shells") {
        const listener = shellsListeners.get(message.payload.subscriptionId);
        if (listener)
          emit([listener], message.payload.snapshot);
        return;
      }
      if (message.type === "knowledge" || message.type === "workflow-runs")
        return readers.push(message);
      if (message.type === "opencode-plugin-options")
        return opencodePluginOptions.push(message);
      if (message.type === "microphone-audio" || message.type === "microphone-ended") {
        microphone.handleMessage(message);
        return;
      }
      if (message.type === "ready") {
        lastReady = message.payload;
        lastLifecycle = lifecycleFromSession(message.payload.session);
        pageDirty.onReady(message.payload.features?.pageDirtyGuard === true);
        emit(readyListeners, message.payload);
        emit(directoryListeners, message.payload.directory);
        emit(sessionListeners, message.payload.session);
        if (lastLifecycle) {
          emit(lifecycleListeners, lastLifecycle);
        }
        emit(connectionListeners, message.payload.connection);
        emit(settingsListeners, message.payload.settings);
        emit(itemListeners, message.payload.item);
        if (message.payload.block)
          emit(blockListeners, message.payload.block);
        listenForLateGenerate();
        return;
      }
      if (message.type === "service-event") {
        emit(serviceEventListeners, message.payload);
        return;
      }
      if (message.type === "generate-late") {
        if (lateGenerateListeners.size === 0)
          unclaimedLateGenerate.push(message.payload);
        else
          emit(lateGenerateListeners, message.payload);
        return;
      }
      if (message.type === "directory") {
        if (lastReady) {
          lastReady = { ...lastReady, directory: message.payload.directory };
        }
        emit(directoryListeners, message.payload.directory);
        return;
      }
      if (message.type === "session") {
        if (lastReady) {
          lastReady = { ...lastReady, session: message.payload.session };
        }
        if (!message.payload.session) {
          lastLifecycle = null;
        } else if (lastLifecycle?.sessionId !== message.payload.session.id) {
          lastLifecycle = lifecycleFromSession(message.payload.session);
        }
        emit(sessionListeners, message.payload.session);
        return;
      }
      if (message.type === "session-lifecycle") {
        lastLifecycle = message.payload;
        emit(lifecycleListeners, message.payload);
        return;
      }
      if (message.type === "connection") {
        if (lastReady) {
          lastReady = { ...lastReady, connection: message.payload.connection };
        }
        emit(connectionListeners, message.payload.connection);
        return;
      }
      if (message.type === "settings") {
        if (lastReady) {
          lastReady = { ...lastReady, settings: message.payload.settings };
        }
        emit(settingsListeners, message.payload.settings);
        return;
      }
      if (message.type === "item") {
        if (lastReady) {
          lastReady = { ...lastReady, item: message.payload.item };
        }
        emit(itemListeners, message.payload.item);
        const receipt = event.ports[0];
        receipt?.postMessage(null);
        receipt?.close();
        return;
      }
      if (message.type === "status-control-event") {
        emit(statusControlListeners, message.payload);
        return;
      }
      if (message.type === "popover-closed") {
        emit(popoverClosedListeners, message.payload);
        return;
      }
      if (message.type === "action") {
        const answer = (payload) => {
          if (!disposed)
            post({
              channel: OPENCHAMBER_SDK_CHANNEL,
              v: OPENCHAMBER_SDK_API_VERSION,
              type: "action-result",
              id: message.id,
              payload
            });
        };
        const handler = actionHandler;
        if (!handler) {
          answer({ ok: false, error: "This extension does not handle background actions." });
          return;
        }
        Promise.resolve().then(() => handler(message.payload)).then(() => answer({ ok: true }), (error) => {
          const text = (error instanceof Error ? error.message : String(error)).trim();
          answer({ ok: false, error: (text || "Action failed.").slice(0, GUEST_RESOLVE_ERROR_MAX) });
        });
        return;
      }
      if (message.type === "file-open") {
        const next = message.payload;
        if (lastFile && sameFileEditorDocument(lastFile, next))
          return;
        lastFile = next;
        emit(fileOpenListeners, message.payload);
        return;
      }
      if (message.type === "file-saved") {
        emit(fileSavedListeners, message.payload.version);
        return;
      }
      if (message.type === "file-snapshot") {
        const answer = (payload) => {
          if (!disposed)
            post({
              channel: OPENCHAMBER_SDK_CHANNEL,
              v: OPENCHAMBER_SDK_API_VERSION,
              type: "file-snapshot-result",
              id: message.id,
              payload
            });
        };
        const fail = (text) => answer({ error: (text.trim() || "Could not read the edited file.").slice(0, GUEST_RESOLVE_ERROR_MAX) });
        const handler = fileSnapshotHandler;
        if (!handler) {
          fail("This extension does not edit files.");
          return;
        }
        Promise.resolve().then(() => handler(message.payload.purpose)).then((snapshot) => {
          if (fileEditorPayloadSize(snapshot) > GUEST_FILE_EDITOR_CONTENT_MAX) {
            fail(`The file is over ${GUEST_FILE_EDITOR_CONTENT_MAX} ${"bytes" in snapshot ? "bytes" : "characters"}.`);
            return;
          }
          if (snapshot.version.length > GUEST_FILE_EDITOR_VERSION_MAX) {
            fail(`The snapshot version is over ${GUEST_FILE_EDITOR_VERSION_MAX} characters.`);
            return;
          }
          answer({ snapshot: "bytes" in snapshot ? { bytes: snapshot.bytes, version: snapshot.version } : { content: snapshot.content, version: snapshot.version } });
        }, (error) => fail(error instanceof Error ? error.message : String(error)));
        return;
      }
      if (message.type === "resolve") {
        const answer = (payload) => {
          post({
            channel: OPENCHAMBER_SDK_CHANNEL,
            v: OPENCHAMBER_SDK_API_VERSION,
            type: "resolve-result",
            id: message.id,
            payload
          });
        };
        const handler = resolveHandler;
        if (!handler) {
          answer({ error: "This extension does not resolve commands." });
          return;
        }
        Promise.resolve().then(() => handler(message.payload)).then((item) => answer({ item: item ? clampAttachRequest(item) : null }), (error) => {
          const text = (error instanceof Error ? error.message : String(error)).trim();
          answer({ error: (text || "Command failed.").slice(0, GUEST_RESOLVE_ERROR_MAX) });
        });
        return;
      }
      const waiter = pending.get(message.id);
      if (!waiter)
        return;
      clearTimeout(waiter.timer);
      pending.delete(message.id);
      if (message.ok) {
        waiter.resolve(message.payload);
        return;
      }
      waiter.reject(new HostRequestError(message.code, message.error));
    };
    const send = (message, timeoutMs = requestTimeoutMs) => {
      if (disposed || target.parent === target) {
        return Promise.reject(new HostRequestError("HOST_UNAVAILABLE", "No host frame. This page is not in an iframe."));
      }
      return new Promise((resolve, reject) => {
        const timer2 = setTimeout(() => {
          pending.delete(message.id);
          reject(new HostRequestError("HOST_TIMEOUT", "Host did not answer in time."));
        }, timeoutMs);
        pending.set(message.id, { resolve, reject, timer: timer2 });
        post(message);
      });
    };
    const request = (message) => send(message).then(() => void 0);
    const envelope4 = { channel: OPENCHAMBER_SDK_CHANNEL, v: OPENCHAMBER_SDK_API_VERSION };
    const notify = (message) => {
      if (!disposed && target.parent !== target)
        post(message);
    };
    const pageDirty = createPageDirtyClient({ envelope: envelope4, canPost: () => !disposed && target.parent !== target, hasReady: () => lastReady !== null, isSupported: () => lastReady?.features?.pageDirtyGuard === true, post: notify });
    const requestFileSave = () => notify({ ...envelope4, type: "file-save" });
    const microphone = createGuestMicrophoneHost({
      isEnabled: () => lastReady?.features?.microphone === true,
      envelope: envelope4,
      nextId: () => nextId(ids),
      send,
      postClose: () => {
        if (!disposed && target.parent !== target)
          post({ ...envelope4, type: "microphone-close", id: nextId(ids) });
      }
    });
    const onSaveShortcut = (event) => {
      if (!isKeyEvent(event) || !isSaveShortcut(event))
        return;
      event.preventDefault();
      requestFileSave();
    };
    const onPopoverEscape = guestPopoverEscapeHandler(() => lastReady, (id) => {
      void closePopover(id, "escape").catch(() => void 0);
    });
    const reportPopoverActivity = () => {
      const popover = lastReady?.surface === "popover" ? lastReady.popover : void 0;
      if (!popover)
        return;
      const active = popoverPointerActive || popoverFocusActive;
      if (popoverActivityReported === active)
        return;
      popoverActivityReported = active;
      void setPopoverAnchorActive(popover.id, active).catch(() => void 0);
    };
    const onPopoverPointerOver = () => {
      if (lastReady?.surface !== "popover" || popoverPointerActive)
        return;
      popoverPointerActive = true;
      reportPopoverActivity();
    };
    const onPopoverPointerOut = (event) => {
      if (lastReady?.surface !== "popover" || event.relatedTarget !== null || !popoverPointerActive)
        return;
      popoverPointerActive = false;
      reportPopoverActivity();
    };
    const onPopoverFocus = () => {
      if (lastReady?.surface !== "popover" || popoverFocusActive)
        return;
      popoverFocusActive = true;
      reportPopoverActivity();
    };
    const onPopoverBlur = () => {
      if (lastReady?.surface !== "popover" || !popoverFocusActive)
        return;
      popoverFocusActive = false;
      reportPopoverActivity();
    };
    const subscribeWorkspace = async (query, listener) => {
      if (query.kind !== "projects")
        requireIdentity(query.projectId);
      const subscriptionId = nextId(ids);
      workspaceListeners.set(subscriptionId, listener);
      try {
        await request({ ...envelope4, type: "workspace-subscribe", id: nextId(ids), payload: { subscriptionId, query } });
      } catch (error) {
        workspaceListeners.delete(subscriptionId);
        if (!disposed)
          post({ ...envelope4, type: "workspace-unsubscribe", id: nextId(ids), payload: { subscriptionId } });
        throw error;
      }
      return () => {
        if (!workspaceListeners.delete(subscriptionId) || disposed)
          return;
        post({ ...envelope4, type: "workspace-unsubscribe", id: nextId(ids), payload: { subscriptionId } });
      };
    };
    const subscribeShells = async (scope, listener) => {
      if (scope.kind === "session")
        requireIdentity(scope.sessionId);
      if (scope.kind === "project")
        requireIdentity(scope.projectId);
      const subscriptionId = nextId(ids);
      shellsListeners.set(subscriptionId, listener);
      try {
        await request({ ...envelope4, type: "shells-subscribe", id: nextId(ids), payload: { subscriptionId, scope } });
      } catch (error) {
        shellsListeners.delete(subscriptionId);
        if (!disposed)
          post({ ...envelope4, type: "shells-unsubscribe", id: nextId(ids), payload: { subscriptionId } });
        throw error;
      }
      return () => {
        if (!shellsListeners.delete(subscriptionId) || disposed)
          return;
        post({ ...envelope4, type: "shells-unsubscribe", id: nextId(ids), payload: { subscriptionId } });
      };
    };
    const storage = async (payload) => {
      if ("key" in payload && (payload.key.length === 0 || payload.key.length > GUEST_STORAGE_KEY_MAX)) {
        throw new HostRequestError("HOST_REJECTED", "Storage key must contain 1 to 128 characters.");
      }
      if (payload.op === "set" && !isJsonValue(payload.value)) {
        throw new HostRequestError("HOST_REJECTED", "Storage values must be JSON.");
      }
      if (payload.op === "set" && new TextEncoder().encode(JSON.stringify(payload.value)).length > GUEST_STORAGE_VALUE_BYTES) {
        throw new HostRequestError("HOST_REJECTED", "Storage value exceeds 64 KiB.");
      }
      if (payload.scope === "device" && lastReady?.features?.deviceStorage !== true) {
        throw new HostRequestError("UNSUPPORTED", "This host does not support device storage.");
      }
      const result = await send({ ...envelope4, type: "storage", id: nextId(ids), payload });
      if (!result || !("storage" in result) || result.op !== payload.op)
        throw new HostRequestError("HOST_REJECTED", "Host did not return storage data.");
      return result;
    };
    const closePopover = (id, reason) => lastReady?.features?.popovers !== true && !(lastReady?.surface === "popover" && lastReady.popover?.id === id) && guestPopoverBlockName(lastReady) !== id ? Promise.reject(new HostRequestError("UNSUPPORTED", "This host does not support popovers.")) : request({ ...envelope4, type: "popover-close", id: nextId(ids), payload: reason ? { id, reason } : { id } });
    const setPopoverAnchorActive = (id, active) => lastReady?.features?.popovers !== true && !(lastReady?.surface === "popover" && lastReady.popover?.id === id) ? Promise.reject(new HostRequestError("UNSUPPORTED", "This host does not support popovers.")) : request({ ...envelope4, type: "popover-anchor", id: nextId(ids), payload: { id, active } });
    const readers = guestReadCalls({ send, post, emit, nextId: () => nextId(ids), isDisposed: () => disposed });
    const opencodePluginOptions = guestOpenCodePluginOptionsCalls({ send, emit, nextId: () => nextId(ids), refuse: (code, message) => Promise.reject(new HostRequestError(code, message)), hostSupportsOptions: () => lastReady?.features?.opencodePluginOptions === true });
    target.addEventListener("message", onMessage);
    post({ ...envelope4, type: "hello" });
    target.addEventListener("keydown", onPopoverEscape, true);
    target.addEventListener("pointerover", onPopoverPointerOver);
    target.addEventListener("pointermove", onPopoverPointerOver);
    target.addEventListener("pointerout", onPopoverPointerOut);
    target.addEventListener("focus", onPopoverFocus);
    target.addEventListener("blur", onPopoverBlur);
    return {
      onAction: (handler) => {
        actionHandler = handler;
        return () => {
          if (actionHandler === handler)
            actionHandler = null;
        };
      },
      ...guestWorkspaceCalls(send, () => nextId(ids), requireIdentity, (message) => Promise.reject(new HostRequestError("HOST_REJECTED", message))),
      onProjects: (listener) => subscribeWorkspace({ kind: "projects" }, (snapshot) => {
        if (snapshot.kind === "projects")
          listener(snapshot);
      }),
      onWorktrees: (projectId, listener) => subscribeWorkspace({ kind: "worktrees", projectId }, (snapshot) => {
        if (snapshot.kind === "worktrees")
          listener(snapshot);
      }),
      onSessions: (projectId, listener) => subscribeWorkspace({ kind: "sessions", projectId }, (snapshot) => {
        if (snapshot.kind === "sessions")
          listener(snapshot);
      }),
      onRunningShells: (scope, listener) => subscribeShells(scope, listener),
      ...readers.calls,
      readShellOutput: async (shellId, options2) => {
        requireIdentity(shellId, GUEST_SHELL_ID_MAX);
        const cursor = options2?.cursor;
        if (cursor !== void 0 && (!Number.isInteger(cursor) || cursor < 0)) {
          throw new HostRequestError("HOST_REJECTED", "Shell output cursor must be a non-negative integer.");
        }
        const tailBytes = options2?.tailBytes;
        if (tailBytes !== void 0 && (!Number.isInteger(tailBytes) || tailBytes < 1 || tailBytes > GUEST_SHELL_OUTPUT_TAIL_MAX)) {
          throw new HostRequestError("HOST_REJECTED", `Shell output tailBytes must be an integer between 1 and ${GUEST_SHELL_OUTPUT_TAIL_MAX}.`);
        }
        const result = await send({ ...envelope4, type: "shell-output", id: nextId(ids), payload: { shellId, cursor, tailBytes } });
        const output = result;
        if (!output || typeof output.output !== "string" || !Number.isFinite(output.cursor)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return shell output.");
        }
        return output;
      },
      stopShell: async (shellId) => {
        requireIdentity(shellId, GUEST_SHELL_ID_MAX);
        const result = await send({ ...envelope4, type: "shell-stop", id: nextId(ids), payload: { shellId } });
        if (result?.stopped !== true)
          throw new HostRequestError("HOST_REJECTED", "Host did not stop the shell.");
        return { stopped: true };
      },
      openSession: async (sessionId, options2) => {
        requireIdentity(sessionId);
        await request({ ...envelope4, type: "open-session", id: nextId(ids), payload: { sessionId, messageId: options2?.messageId } });
      },
      storage: {
        get: async (key, options2) => {
          const scope = deviceStorageScope(options2);
          const payload = { op: "get", key };
          if (scope)
            payload.scope = scope;
          const result = await storage(payload);
          return result.op === "get" && result.found ? result.value : void 0;
        },
        set: async (key, value, options2) => {
          const scope = deviceStorageScope(options2);
          const payload = { op: "set", key, value };
          if (scope)
            payload.scope = scope;
          await storage(payload);
        },
        delete: async (key, options2) => {
          const scope = deviceStorageScope(options2);
          const payload = { op: "delete", key };
          if (scope)
            payload.scope = scope;
          await storage(payload);
        },
        keys: async (options2) => {
          const scope = deviceStorageScope(options2);
          const payload = { op: "keys" };
          if (scope)
            payload.scope = scope;
          const result = await storage(payload);
          if (result.op !== "keys")
            throw new HostRequestError("HOST_REJECTED", "Expected storage keys.");
          return result.keys;
        }
      },
      ...guestReadyCalls(readyListeners, () => lastReady),
      onDirectory: (listener) => {
        directoryListeners.add(listener);
        if (lastReady)
          listener(lastReady.directory);
        return () => {
          directoryListeners.delete(listener);
        };
      },
      onSession: (listener) => {
        sessionListeners.add(listener);
        if (lastReady)
          listener(lastReady.session);
        return () => {
          sessionListeners.delete(listener);
        };
      },
      onSessionLifecycle: (listener) => {
        lifecycleListeners.add(listener);
        if (lastLifecycle)
          listener(lastLifecycle);
        return () => {
          lifecycleListeners.delete(listener);
        };
      },
      onConnection: (listener) => {
        connectionListeners.add(listener);
        if (lastReady)
          listener(lastReady.connection);
        return () => {
          connectionListeners.delete(listener);
        };
      },
      onSettings: (listener) => {
        settingsListeners.add(listener);
        if (lastReady)
          listener(lastReady.settings);
        return () => {
          settingsListeners.delete(listener);
        };
      },
      onItem: (listener) => {
        itemListeners.add(listener);
        if (lastReady)
          listener(lastReady.item);
        return () => {
          itemListeners.delete(listener);
        };
      },
      onBlock: (listener) => {
        blockListeners.add(listener);
        if (lastReady?.block)
          listener(lastReady.block);
        return () => {
          blockListeners.delete(listener);
        };
      },
      onServiceEvent: (listener) => {
        serviceEventListeners.add(listener);
        return () => {
          serviceEventListeners.delete(listener);
        };
      },
      onStatusControl: (listener) => {
        statusControlListeners.add(listener);
        return () => {
          statusControlListeners.delete(listener);
        };
      },
      onPopoverClosed: (listener) => {
        popoverClosedListeners.add(listener);
        return () => {
          popoverClosedListeners.delete(listener);
        };
      },
      setStatusControls: (controls) => {
        if (lastReady?.features?.statusControls !== true) {
          return Promise.reject(new HostRequestError("UNSUPPORTED", "This host does not support status controls."));
        }
        if (!isGuestStatusControls(controls)) {
          return Promise.reject(new HostRequestError("HOST_REJECTED", "Status controls must have unique bounded ids and valid selected options."));
        }
        return request({ ...envelope4, type: "status-controls", id: nextId(ids), payload: { controls } });
      },
      openPopover: (payload) => {
        if (lastReady?.features?.popovers !== true) {
          return Promise.reject(new HostRequestError("UNSUPPORTED", "This host does not support popovers."));
        }
        if (!isGuestPopoverRequest(payload)) {
          return Promise.reject(new HostRequestError("HOST_REJECTED", "Popover requests need bounded geometry and JSON data."));
        }
        return request({ ...envelope4, type: "popover-open", id: nextId(ids), payload });
      },
      closePopover,
      setPopoverAnchorActive,
      onResolve: (handler) => {
        resolveHandler = handler;
        return () => {
          if (resolveHandler === handler)
            resolveHandler = null;
        };
      },
      toast: (payload) => {
        const message = payload.message.trim();
        if (!message || message.length > GUEST_TOAST_MAX) {
          return Promise.reject(new HostRequestError("HOST_REJECTED", `Toast message must contain 1 to ${GUEST_TOAST_MAX} characters.`));
        }
        if (payload.copy && payload.copy !== true && (!payload.copy.text.length || payload.copy.text.length > GUEST_CLIPBOARD_TEXT_MAX)) {
          return Promise.reject(new HostRequestError("HOST_REJECTED", `Toast copy text must contain 1 to ${GUEST_CLIPBOARD_TEXT_MAX} characters.`));
        }
        return request({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "toast",
          id: nextId(ids),
          payload: { ...payload, message }
        });
      },
      openUrl: (url) => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "open-url",
        id: nextId(ids),
        payload: { url }
      }),
      ...guestNavigationCalls(request, () => nextId(ids), (message) => Promise.reject(new HostRequestError("HOST_REJECTED", message))),
      answerBlock: (text) => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "block-answer",
        id: nextId(ids),
        payload: { text: text.trim().slice(0, GUEST_BLOCK_ANSWER_MAX) }
      }),
      writeClipboard: (text) => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "clipboard-write",
        id: nextId(ids),
        payload: { text }
      }),
      compose: (payload) => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "compose",
        id: nextId(ids),
        payload
      }),
      attach: (payload) => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "attach",
        id: nextId(ids),
        payload: clampAttachRequest(payload)
      }),
      startSession: async (payload) => {
        if (payload.projectId !== void 0)
          requireIdentity(payload.projectId);
        const worktree = payload.worktree;
        if (worktree && worktree !== true) {
          if (worktree.kind === "existing")
            requireIdentity(worktree.directory);
          else {
            if (worktree.name !== void 0)
              requireIdentity(worktree.name, 200);
            if (worktree.baseBranch !== void 0)
              requireIdentity(worktree.baseBranch, 200);
          }
        }
        const result = await send({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "start-session",
          id: nextId(ids),
          payload: clampStartSessionRequest(payload)
        }, options.requestTimeoutMs ?? 18e4);
        if (!isStartSessionResult(result)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return a session.");
        }
        return result;
      },
      prompt: (payload) => send({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "prompt",
        id: nextId(ids),
        payload: clampPromptRequest(payload)
      }).then((result) => {
        if (!isPromptResult(result)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return a prompt result.");
        }
        return result;
      }),
      ...guestSessionLinkCalls(request, () => nextId(ids), (code, message) => Promise.reject(new HostRequestError(code, message)), () => lastReady?.features?.sessionLinks === true),
      ...guestModelPickerCalls(send, () => nextId(ids), (code, message) => Promise.reject(new HostRequestError(code, message)), () => lastReady?.features?.modelPicker === true),
      ...guestNotifyCalls(send, () => nextId(ids), (code, message) => Promise.reject(new HostRequestError(code, message)), () => lastReady?.features?.notify === true),
      ...guestStatusSummaryCalls(request, () => nextId(ids), (code, message) => Promise.reject(new HostRequestError(code, message)), () => lastReady?.features?.statusSummary === true ? lastReady.statusScope : void 0),
      ...opencodePluginOptions.calls,
      close: () => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "close",
        id: nextId(ids)
      }),
      oauthStart: () => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "oauth-start",
        id: nextId(ids)
      }),
      oauthDisconnect: () => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "oauth-disconnect",
        id: nextId(ids)
      }),
      request: (payload) => (isGuestRequestPath(payload.path) ? send({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "request",
        id: nextId(ids),
        payload
      }) : rejectBadPath()).then((result) => {
        if (!isGuestRequestResult(result)) {
          throw new HostRequestError("HOST_REJECTED", "Host request result was empty.");
        }
        return result;
      }),
      serviceRequest: guestServiceRequestCall(send, () => nextId(ids), (code, message) => Promise.reject(new HostRequestError(code, message)), rejectBadPath, () => lastReady?.features?.serviceBytes === true),
      serviceStatus: () => send({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "service-status",
        id: nextId(ids)
      }).then((result) => {
        if (!isServiceStatusResult(result)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return service status.");
        }
        return result;
      }),
      tracker: createGuestTrackerReadClient({
        envelope: envelope4,
        nextId: () => nextId(ids),
        send: (message) => send(message, trackerTimeoutMs)
      }),
      readFile: (path) => (isGuestFilePath(path) ? send({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "file-read",
        id: nextId(ids),
        payload: { path }
      }) : rejectBadFilePath()).then((result) => {
        if (!isFileReadResult(result)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return file content.");
        }
        return result;
      }),
      writeFile: (path, content) => {
        if (!isGuestFilePath(path)) {
          return rejectBadFilePath();
        }
        if (content.length > GUEST_FILE_CONTENT_MAX) {
          return Promise.reject(new HostRequestError("FILE_TOO_LARGE", `Content is over ${GUEST_FILE_CONTENT_MAX} characters.`));
        }
        return send({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "file-write",
          id: nextId(ids),
          payload: { path, content }
        }).then((result) => {
          if (!isFileWriteResult(result)) {
            throw new HostRequestError("HOST_REJECTED", "Host did not confirm the write.");
          }
          return result;
        });
      },
      listDir: (path) => (isGuestFilePath(path) ? send({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "file-list",
        id: nextId(ids),
        payload: { path }
      }) : rejectBadFilePath()).then((result) => {
        if (!isFileListResult(result)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return directory entries.");
        }
        return result;
      }),
      stat: (path) => (isGuestFilePath(path) ? send({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "file-stat",
        id: nextId(ids),
        payload: { path }
      }) : rejectBadFilePath()).then((result) => {
        if (!isFileStatResult(result)) {
          throw new HostRequestError("HOST_REJECTED", "Host did not return file status.");
        }
        return result;
      }),
      generate: (input) => {
        const prompt = input.prompt.trim();
        const system = input.system?.trim();
        if (prompt.length === 0 || prompt.length > GUEST_GENERATE_PROMPT_MAX) {
          return Promise.reject(new HostRequestError("HOST_REJECTED", `Prompt must be 1 to ${GUEST_GENERATE_PROMPT_MAX} characters.`));
        }
        if (system !== void 0 && (system.length === 0 || system.length > GUEST_GENERATE_SYSTEM_MAX)) {
          return Promise.reject(new HostRequestError("HOST_REJECTED", `System prompt must be 1 to ${GUEST_GENERATE_SYSTEM_MAX} characters.`));
        }
        const maxOutputTokens = input.maxOutputTokens === void 0 ? void 0 : Math.min(GUEST_GENERATE_OUTPUT_TOKENS_MAX, Math.max(1, Math.floor(input.maxOutputTokens)));
        if (maxOutputTokens !== void 0 && !Number.isFinite(maxOutputTokens)) {
          return Promise.reject(new HostRequestError("HOST_REJECTED", "maxOutputTokens must be a number."));
        }
        const payload = { prompt };
        if (system !== void 0)
          payload.system = system;
        if (maxOutputTokens !== void 0)
          payload.maxOutputTokens = maxOutputTokens;
        return send({
          channel: OPENCHAMBER_SDK_CHANNEL,
          v: OPENCHAMBER_SDK_API_VERSION,
          type: "generate",
          id: nextId(ids),
          payload
        }, options.requestTimeoutMs ?? GUEST_GENERATE_TIMEOUT_MS).then((result) => {
          if (!isGenerateResult(result)) {
            throw new HostRequestError("HOST_REJECTED", "Host did not return generated text.");
          }
          return result;
        });
      },
      onLateGenerateResult: (listener) => {
        lateGenerateListeners.add(listener);
        for (const result of unclaimedLateGenerate.splice(0))
          emit([listener], result);
        listenForLateGenerate();
        return () => {
          lateGenerateListeners.delete(listener);
        };
      },
      openMicrophone: microphone.open,
      setBadge: (count) => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "badge",
        id: nextId(ids),
        payload: { count: clampBadgeCount(count) }
      }),
      setHeight: (height) => request({
        channel: OPENCHAMBER_SDK_CHANNEL,
        v: OPENCHAMBER_SDK_API_VERSION,
        type: "resize",
        id: nextId(ids),
        payload: { height: clampFrameHeight(height) }
      }),
      onFileOpen: (listener) => {
        fileOpenListeners.add(listener);
        if (!saveShortcutInstalled) {
          saveShortcutInstalled = true;
          target.addEventListener("keydown", onSaveShortcut, true);
        }
        if (lastFile)
          listener(lastFile);
        return () => {
          fileOpenListeners.delete(listener);
        };
      },
      onFileSnapshot: (handler) => {
        fileSnapshotHandler = handler;
        return () => {
          if (fileSnapshotHandler === handler)
            fileSnapshotHandler = null;
        };
      },
      onFileSaved: (listener) => {
        fileSavedListeners.add(listener);
        return () => {
          fileSavedListeners.delete(listener);
        };
      },
      reportFileChange: (change) => notify({ ...envelope4, type: "file-change", payload: { dirty: change.dirty, edited: change.edited } }),
      requestFileSave,
      reportFileUnsupported: () => notify({ ...envelope4, type: "file-unsupported" }),
      reportPageDirty: pageDirty.report,
      dispose: () => {
        pageDirty.dispose();
        for (const subscriptionId of workspaceListeners.keys())
          post({ ...envelope4, type: "workspace-unsubscribe", id: nextId(ids), payload: { subscriptionId } });
        workspaceListeners.clear();
        for (const subscriptionId of shellsListeners.keys())
          post({ ...envelope4, type: "shells-unsubscribe", id: nextId(ids), payload: { subscriptionId } });
        shellsListeners.clear();
        readers.dispose();
        opencodePluginOptions.dispose();
        microphone.release();
        disposed = true;
        resolveHandler = null;
        actionHandler = null;
        fileSnapshotHandler = null;
        fileOpenListeners.clear();
        fileSavedListeners.clear();
        if (saveShortcutInstalled)
          target.removeEventListener("keydown", onSaveShortcut, true);
        target.removeEventListener("message", onMessage);
        target.removeEventListener("keydown", onPopoverEscape, true);
        target.removeEventListener("pointerover", onPopoverPointerOver);
        target.removeEventListener("pointermove", onPopoverPointerOver);
        target.removeEventListener("pointerout", onPopoverPointerOut);
        target.removeEventListener("focus", onPopoverFocus);
        target.removeEventListener("blur", onPopoverBlur);
        for (const waiter of pending.values()) {
          clearTimeout(waiter.timer);
          waiter.reject(new HostRequestError("HOST_UNAVAILABLE", "Host client was disposed."));
        }
        pending.clear();
        readyListeners.clear();
        directoryListeners.clear();
        sessionListeners.clear();
        lifecycleListeners.clear();
        connectionListeners.clear();
        settingsListeners.clear();
        itemListeners.clear();
        blockListeners.clear();
        serviceEventListeners.clear();
        statusControlListeners.clear();
        popoverClosedListeners.clear();
        lateGenerateListeners.clear();
        unclaimedLateGenerate.length = 0;
      }
    };
  };

  // node_modules/@openchamber/sdk/dist/service-providers.js
  var BROWSER_CONTROL_ACTIONS = [
    "browser.open",
    "browser.snapshot",
    "browser.click",
    "browser.type",
    "browser.select",
    "browser.scroll",
    "browser.back",
    "browser.forward",
    "browser.inspect",
    "browser.capture",
    "browser.resize",
    "browser.close"
  ];
  var BROWSER_PROVIDER_IDLE_MS = 10 * 6e4;
  var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
  var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 6e4;
  var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 6e4;
  var TRACKER_PROVIDER_IDLE_MS = 10 * 6e4;
  var QUOTA_PROVIDER_IDLE_MS = 10 * 6e4;

  // node_modules/@openchamber/sdk/dist/service-surface.js
  var SURFACE_CONTROLLERS = ["none", "agent", "user"];
  var CONTROLLERS = new Set(SURFACE_CONTROLLERS);

  // node_modules/@openchamber/sdk/dist/ui/theme.js
  var TOKEN_VARS = [
    ["--oc-bg", "background"],
    ["--oc-elevated", "elevated"],
    ["--oc-fg", "foreground"],
    ["--oc-muted", "muted"],
    ["--oc-subtle", "subtle"],
    ["--oc-border", "border"],
    ["--oc-hover", "hover"],
    ["--oc-selection", "selection"],
    ["--oc-focus", "focus"],
    ["--oc-primary", "primary"],
    ["--oc-muted-surface", "mutedSurface"],
    ["--oc-elevated-fg", "elevatedForeground"],
    ["--oc-active", "active"],
    ["--oc-selection-fg", "selectionForeground"],
    ["--oc-primary-fg", "primaryForeground"],
    ["--oc-primary-text", "primaryText"],
    ["--oc-success-text", "successText"],
    ["--oc-warning-text", "warningText"],
    ["--oc-error-text", "errorText"],
    ["--oc-info-text", "infoText"],
    ["--oc-success", "success"],
    ["--oc-warning", "warning"],
    ["--oc-error", "error"],
    ["--oc-info", "info"],
    ["--oc-font", "font"],
    ["--oc-mono", "mono"],
    ["--oc-radius", "radius"],
    ["--surface-background", "background"],
    ["--surface-elevated", "elevated"],
    ["--surface-foreground", "foreground"],
    ["--surface-muted-foreground", "muted"],
    ["--surface-subtle", "subtle"],
    ["--interactive-border", "border"],
    ["--interactive-hover", "hover"],
    ["--interactive-selection", "selection"],
    ["--interactive-focus-ring", "focus"],
    ["--primary", "primary"],
    ["--surface-muted", "mutedSurface"],
    ["--surface-elevated-foreground", "elevatedForeground"],
    ["--interactive-active", "active"],
    ["--interactive-selection-foreground", "selectionForeground"],
    ["--primary-foreground", "primaryForeground"],
    ["--primary-text", "primaryText"],
    ["--success-text", "successText"],
    ["--warning-text", "warningText"],
    ["--error-text", "errorText"],
    ["--info-text", "infoText"],
    ["--status-success", "success"],
    ["--status-warning", "warning"],
    ["--status-error", "error"],
    ["--status-info", "info"],
    ["--font-sans", "font"],
    ["--font-mono", "mono"],
    ["--radius", "radius"]
  ];
  var SYNTAX_TOKEN_VARS = [
    ["--oc-syntax-keyword", "--syntax-keyword", "syntaxKeyword"],
    ["--oc-syntax-string", "--syntax-string", "syntaxString"],
    ["--oc-syntax-number", "--syntax-number", "syntaxNumber"],
    ["--oc-syntax-function", "--syntax-function", "syntaxFunction"],
    ["--oc-syntax-type", "--syntax-type", "syntaxType"],
    ["--oc-syntax-comment", "--syntax-comment", "syntaxComment"],
    ["--oc-syntax-variable", "--syntax-variable", "syntaxVariable"],
    ["--oc-syntax-operator", "--syntax-operator", "syntaxOperator"]
  ];
  var applyHostTheme = (theme, root) => {
    root.style.colorScheme = theme.mode;
    for (const [name, key] of TOKEN_VARS) {
      root.style.setProperty(name, theme.tokens[key]);
    }
    for (const [alias, hostName, key] of SYNTAX_TOKEN_VARS) {
      const value = theme.tokens[key] ?? "";
      root.style.setProperty(alias, value);
      root.style.setProperty(hostName, value);
    }
    root.style.setProperty("font-family", theme.tokens.font);
    root.style.setProperty("font-size", theme.tokens.fontSize ?? "0.875rem");
    root.style.setProperty("line-height", "1.45");
    root.style.setProperty("color", theme.tokens.foreground);
  };
  var applyHostReady = (ctx, root) => {
    applyHostTheme(ctx.theme, root);
    if (root.dataset) {
      root.dataset.ocSurface = ctx.surface;
      root.dataset.ocTheme = ctx.theme.mode;
    }
  };

  // node_modules/@openchamber/sdk/dist/ui/style.js
  var OC_ALIAS = {
    "surface-background": "bg",
    "surface-elevated": "elevated",
    "surface-elevated-foreground": "elevated-fg",
    "surface-foreground": "fg",
    "surface-muted-foreground": "muted",
    "surface-muted": "muted-surface",
    "interactive-border": "border",
    "interactive-hover": "hover",
    "interactive-active": "active",
    "interactive-selection": "selection",
    "interactive-selection-foreground": "selection-fg",
    "primary": "primary",
    "primary-text": "primary-text",
    "success-text": "success-text",
    "warning-text": "warning-text",
    "error-text": "error-text",
    "info-text": "info-text",
    "status-success": "success",
    "status-warning": "warning",
    "status-error": "error",
    "status-info": "info",
    "font-sans": "font",
    "font-mono": "mono",
    "radius": "radius"
  };
  var v = (name, fallback) => `var(--${name}, var(--oc-${OC_ALIAS[name]}, ${fallback}))`;
  var bg = v("surface-background", "transparent");
  var elevated = v("surface-elevated", "transparent");
  var elevatedFg = v("surface-elevated-foreground", "inherit");
  var fg = v("surface-foreground", "inherit");
  var muted = v("surface-muted-foreground", "gray");
  var border = v("interactive-border", "currentColor");
  var hover = v("interactive-hover", "transparent");
  var selection = v("interactive-selection", "transparent");
  var selectionFg = v("interactive-selection-foreground", "inherit");
  var primary = v("primary", "currentColor");
  var primaryText = v("primary-text", "inherit");
  var errorText = v("error-text", "inherit");
  var font = v("font-sans", "inherit");
  var mono = v("font-mono", "monospace");
  var radius = v("radius", "9px");
  var controlRadius = `calc(${radius} - 2px)`;
  var smallRadius = `calc(${radius} - 4px)`;
  var scaledRadius = (px) => `calc(${radius} * ${px} / 9)`;
  var mixAmount = (color, amount, base = "transparent") => `color-mix(in srgb, ${color} ${amount}, ${base})`;
  var mix = (color, pct, base) => mixAmount(color, `${pct}%`, base);
  var ink = "var(--oc-sdk-ink)";
  var danger = v("status-error", "red");
  var field = (edge, width = "0.5px") => `box-shadow: inset 0 0 0 ${width} ${edge};`;
  var focusLine = `outline: 1.5px solid ${mix(fg, 60)}; outline-offset: -1.5px;`;
  var flat = "border-color: transparent; box-shadow: none;";
  var dangerInk = (when) => `color(from ${danger} xyz-d65 calc(clamp(0, (${when}) * 99999, 1) * 0.9505) clamp(0, (${when}) * 99999, 1) calc(clamp(0, (${when}) * 99999, 1) * 1.089))`;
  var THEME_VARS = `
:where(:root) { accent-color: ${fg}; caret-color: ${primary}; }
:root {
  --oc-sdk-ink: ${bg};
  --oc-sdk-danger-ink: ${bg};
  --oc-sdk-danger-away: ${danger};
  --oc-sdk-edge: ${mix(fg, 8)};
  --oc-sdk-field-bg: ${elevated};
  --oc-sdk-raised-bg: ${bg};
  --oc-sdk-raised-lift: 0 1px 2px 0 rgb(0 0 0 / 0.07);
  --oc-sdk-trigger: 6%;
  --oc-sdk-trigger-hover: 9%;
  --oc-sdk-trigger-open: 11%;
  --oc-sdk-float-surface: ${bg};
  --oc-sdk-float-fg: ${fg};
  --oc-sdk-float-muted: ${mix(fg, 25, muted)};
  --oc-sdk-float-opacity: 86%;
  --oc-sdk-float-filter: blur(22px) brightness(1.15) saturate(1.2);
  --oc-sdk-float-edge: rgb(0 0 0 / 0.09);
  --oc-sdk-float: 0 2px 6px -2px rgb(0 0 0 / 0.07), 0 16px 36px -10px rgb(0 0 0 / 0.16);
}
:root[data-oc-theme="dark"] {
  --oc-sdk-edge: ${mix(fg, 8)};
  --oc-sdk-field-bg: ${mix(bg, 50, elevated)};
  --oc-sdk-raised-bg: ${elevated};
  --oc-sdk-raised-lift: 0 1px 2px 0 rgb(0 0 0 / 0.2);
  --oc-sdk-trigger: 7%;
  --oc-sdk-trigger-hover: 10%;
  --oc-sdk-trigger-open: 12%;
  --oc-sdk-float-surface: ${elevated};
  --oc-sdk-float-fg: ${elevatedFg};
  --oc-sdk-float-muted: ${mix(elevatedFg, 25, muted)};
  --oc-sdk-float-opacity: 78%;
  --oc-sdk-float-filter: blur(26px) brightness(0.56) saturate(1.65);
  --oc-sdk-float-edge: rgb(255 255 255 / 0.07);
  --oc-sdk-float: 0 2px 6px 0 rgb(0 0 0 / 0.18), 0 18px 44px -10px rgb(0 0 0 / 0.5);
}
@supports (color: rgb(from red r g b / 1)) {
  :root { --oc-sdk-ink: rgb(from ${bg} r g b / 1); --oc-sdk-float-surface: rgb(from ${bg} r g b / 1); }
  :root[data-oc-theme="dark"] { --oc-sdk-float-surface: rgb(from ${elevated} r g b / 1); }
}
@supports (color: color(from red xyz-d65 calc(x * 1) y z)) {
  :root { --oc-sdk-danger-ink: ${dangerInk("0.179 - y")}; --oc-sdk-danger-away: ${dangerInk("y - 0.179")}; }
}`;
  var tone = (name) => {
    const color = v(`status-${name}`, "currentColor");
    return `
.oc-sdk[data-tone="${name}"], .oc-sdk [data-tone="${name}"] { --oc-sdk-tone: ${color}; --oc-sdk-tone-text: ${v(`${name}-text`, "inherit")}; }`;
  };
  var len = (px) => `calc(${px}rem / 14)`;
  var UI_SIZE_CSS = `
.oc-sdk { box-sizing: border-box; font-size: 0.875rem; line-height: 1.45; }
.oc-sdk *, .oc-sdk *::before, .oc-sdk *::after { box-sizing: border-box; }
.oc-sdk [hidden] { display: none; }
/* :where() keeps the reset at zero specificity so every primitive class below overrides it. */
:where(.oc-sdk) :where(button, input, textarea), :where(button.oc-sdk, input.oc-sdk, textarea.oc-sdk) { font: inherit; color: inherit; margin: 0; }
:where(.oc-sdk) :where(button), :where(button.oc-sdk) { cursor: pointer; background: none; border: 0; padding: 0; }
.oc-sdk button:disabled, button.oc-sdk:disabled, .oc-sdk[aria-disabled="true"], .oc-sdk [aria-disabled="true"] { opacity: .5; pointer-events: none; }

.oc-sdk-btn { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: ${len(8)}; height: ${len(32)}; padding: 0 ${len(12)}; border: 1px solid transparent; font-size: 0.875rem; font-weight: 500; line-height: 1; white-space: nowrap; }
.oc-sdk-btn[data-size="sm"] { gap: ${len(6)}; height: ${len(28)}; padding: 0 ${len(10)}; font-size: 0.8125rem; }
.oc-sdk-btn[data-size="xs"] { gap: ${len(4)}; height: ${len(24)}; padding: 0 ${len(8)}; font-size: 0.75rem; }
.oc-sdk-btn[data-loading="true"] { opacity: .5; pointer-events: none; }
.oc-sdk-btn .oc-sdk-spinner-ring { width: ${len(14)}; height: ${len(14)}; }
.oc-sdk-btn-state { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; }
.oc-sdk-btn[data-feedback] > .oc-sdk-btn-label { opacity: 0; }
.oc-sdk-announcer { position: fixed; inset: 0 auto auto 0; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.oc-sdk-field { display: flex; flex-direction: column; gap: ${len(4)}; min-width: 0; }
.oc-sdk-field-label { font-size: 0.8125rem; font-weight: 500; }
.oc-sdk-field-note { font-size: 0.75rem; }
.oc-sdk-input { display: block; width: 100%; min-width: 0; height: ${len(32)}; padding: 0 ${len(10)}; border: 0; font-size: 0.875rem; line-height: 1.45; appearance: none; }
textarea.oc-sdk-input { height: auto; padding: ${len(8)} ${len(10)}; resize: vertical; }

.oc-sdk-search { position: relative; min-width: 0; }
.oc-sdk-search .oc-sdk-input { padding-inline: ${len(34)}; }
.oc-sdk-search-icon { position: absolute; inset-inline-start: ${len(11)}; top: 50%; transform: translateY(-50%); pointer-events: none; }
.oc-sdk-search-clear { position: absolute; inset-inline-end: ${len(4)}; top: 50%; transform: translateY(-50%); display: none; align-items: center; justify-content: center; width: ${len(24)}; height: ${len(24)}; }
.oc-sdk-search[data-active="true"] .oc-sdk-search-clear { display: inline-flex; }

.oc-sdk-select { position: relative; display: flex; flex-direction: column; gap: ${len(4)}; min-width: 0; }
.oc-sdk-trigger { display: inline-flex; align-items: center; gap: ${len(6)}; align-self: flex-start; width: auto; max-width: 100%; min-width: 0; height: ${len(28)}; padding: 0 ${len(10)}; border: 1px solid transparent; font-size: 0.8125rem; text-align: start; }
.oc-sdk-trigger-value { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-trigger-chevron { flex: 0 0 auto; }
.oc-sdk-popup { position: fixed; z-index: 50; display: flex; flex-direction: column; min-width: ${len(160)}; max-width: calc(100vw - ${len(16)}); max-height: min(${len(320)}, calc(100vh - ${len(16)})); overflow: auto; padding: ${len(4)}; border: 1px solid transparent; }
.oc-sdk-popup-search { flex: 0 0 auto; padding: ${len(2)} ${len(2)} ${len(4)}; }
.oc-sdk-popup-search .oc-sdk-input { height: ${len(28)}; font-size: 0.8125rem; }
.oc-sdk-option { display: flex; align-items: center; gap: ${len(8)}; width: 100%; min-height: ${len(28)}; padding: ${len(4)} ${len(8)}; font-size: 0.8125rem; text-align: start; }
.oc-sdk-option-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-option-hint { flex: 0 0 auto; font-size: 0.75rem; }
.oc-sdk-option-check { flex: 0 0 auto; display: inline-flex; width: ${len(14)}; visibility: hidden; }
.oc-sdk-option[aria-selected="true"] > .oc-sdk-option-check { visibility: visible; }
.oc-sdk-popup-empty { padding: ${len(8)}; font-size: 0.8125rem; }

.oc-sdk-check { display: inline-flex; align-items: flex-start; gap: ${len(8)}; width: 100%; text-align: start; }
.oc-sdk-check-box { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: ${len(14)}; height: ${len(14)}; margin-top: ${len(3)}; border: 1px solid transparent; }
.oc-sdk-check-box > svg { display: none; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-box > svg { display: block; }
.oc-sdk-check-thumb { flex: 0 0 auto; position: relative; width: ${len(28)}; height: ${len(16)}; margin-top: ${len(2)}; --oc-sdk-thumb-travel: ${len(12)}; }
.oc-sdk-check-thumb:dir(rtl) { --oc-sdk-thumb-travel: ${len(-12)}; }
.oc-sdk-check-thumb::after { content: ""; position: absolute; top: ${len(2)}; inset-inline-start: ${len(2)}; width: ${len(12)}; height: ${len(12)}; }
.oc-sdk-check-text { display: flex; flex-direction: column; min-width: 0; }
.oc-sdk-check-label { font-size: 0.875rem; }
.oc-sdk-check-desc { font-size: 0.75rem; }

.oc-sdk-tabs { position: relative; display: inline-flex; gap: ${len(2)}; padding: ${len(2)}; max-width: 100%; overflow: auto; }
.oc-sdk-tab { display: inline-flex; align-items: center; gap: ${len(6)}; height: ${len(28)}; padding: 0 ${len(10)}; border: 1px solid transparent; font-size: 0.8125rem; font-weight: 500; white-space: nowrap; }
.oc-sdk-tabs[data-track="true"] > .oc-sdk-tab { position: relative; height: ${len(24)}; }
.oc-sdk-tabs-indicator { position: absolute; top: 0; left: 0; border: 1px solid transparent; pointer-events: none; }
.oc-sdk-tab-count { font-size: 0.75rem; font-variant-numeric: tabular-nums; }

.oc-sdk-badge { display: inline-flex; align-items: center; padding: ${len(1)} ${len(6)}; font-size: ${len(11)}; font-weight: 500; line-height: ${len(16)}; white-space: nowrap; }

.oc-sdk-list { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.oc-sdk-row { display: flex; align-items: center; gap: ${len(8)}; width: 100%; min-height: ${len(28)}; padding: ${len(4)} ${len(8)}; text-align: start; }
.oc-sdk-row-lead { flex: 0 0 auto; width: ${len(64)}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; }
.oc-sdk-row-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
.oc-sdk-row-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-row-sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; }
.oc-sdk-row-meta { flex: 0 0 auto; font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.oc-sdk-list-empty { padding: ${len(16)} ${len(8)}; text-align: center; font-size: 0.8125rem; }

.oc-sdk-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${len(4)}; padding: ${len(40)} ${len(16)}; text-align: center; }
.oc-sdk-empty-title { margin: 0; font-size: 0.8125rem; font-weight: 600; }
.oc-sdk-empty-body { margin: 0; max-width: 32rem; font-size: 0.8125rem; }
.oc-sdk-empty-action { margin-top: ${len(12)}; }

@keyframes oc-sdk-spin { to { transform: rotate(360deg); } }
.oc-sdk-spinner { display: inline-flex; align-items: center; gap: ${len(8)}; font-size: 0.8125rem; }
.oc-sdk-spinner-ring { width: ${len(16)}; height: ${len(16)}; border: 2px solid transparent; animation: oc-sdk-spin .8s linear infinite; }
.oc-sdk-spinner[data-size="sm"] .oc-sdk-spinner-ring { width: ${len(12)}; height: ${len(12)}; }

.oc-sdk-banner { display: flex; align-items: flex-start; gap: ${len(10)}; padding: ${len(10)} ${len(12)}; border: 1px solid transparent; }
.oc-sdk-banner-icon { flex: 0 0 auto; margin-top: ${len(1.5)}; }
.oc-sdk-banner-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: ${len(2)}; }
.oc-sdk-banner-title { font-size: 0.8125rem; font-weight: 500; }
.oc-sdk-banner-body { font-size: 0.8125rem; }
.oc-sdk-banner-action { flex: 0 0 auto; }

.oc-sdk-separator { display: flex; align-items: center; gap: ${len(8)}; width: 100%; margin: ${len(8)} 0; font-size: 0.75rem; }
.oc-sdk-separator::before, .oc-sdk-separator::after { content: ""; flex: 1 1 auto; height: 1px; }
.oc-sdk-separator[data-labeled="false"]::after { display: none; }
.oc-sdk-popup > .oc-sdk-separator { width: auto; margin: ${len(2)} ${len(-4)}; }

.oc-sdk-progress { display: flex; flex-direction: column; gap: ${len(4)}; min-width: 0; }
.oc-sdk-progress-label { display: flex; justify-content: space-between; font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.oc-sdk-progress-track { height: ${len(6)}; overflow: hidden; }
.oc-sdk-progress-fill { height: 100%; transform-origin: left; transition: transform 200ms ease-out; }
.oc-sdk-progress-fill:dir(rtl) { transform-origin: right; }
.oc-sdk-progress-value { display: inline-flex; align-items: center; gap: ${len(2)}; }
.oc-sdk-progress[data-done="true"] .oc-sdk-progress-value { font-weight: 600; }

.oc-sdk-menu { position: relative; display: inline-flex; }

.oc-sdk-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.oc-sdk-text img { display: block; max-width: 100%; margin: ${len(8)} 0; }

/* Under a finger the controls reach the app's touch sizes: rows and options 44px like its sheets, every other
   control at least 36px. Inputs keep 16px text, below which iOS zooms the page on focus. */
@media (pointer: coarse) {
  .oc-sdk-btn, .oc-sdk-input { height: ${len(40)}; }
  .oc-sdk-btn[data-size="sm"], .oc-sdk-btn[data-size="xs"], .oc-sdk-trigger, .oc-sdk-tab, .oc-sdk-tabs[data-track="true"] > .oc-sdk-tab, .oc-sdk-popup-search .oc-sdk-input { height: ${len(36)}; }
  .oc-sdk-input, .oc-sdk-popup-search .oc-sdk-input { font-size: max(16px, 0.875rem); }
  .oc-sdk-search-clear { width: ${len(36)}; height: ${len(36)}; inset-inline-end: 0; }
  .oc-sdk-row, .oc-sdk-option { min-height: ${len(44)}; }
  .oc-sdk-check { min-height: ${len(36)}; padding: ${len(8)} 0; }
  .oc-sdk-check-thumb { width: ${len(36)}; height: ${len(20)}; margin-top: 0; --oc-sdk-thumb-travel: ${len(16)}; }
  .oc-sdk-check-thumb:dir(rtl) { --oc-sdk-thumb-travel: ${len(-16)}; }
  .oc-sdk-check-thumb::after { width: ${len(16)}; height: ${len(16)}; }
}
`;
  var GUEST_UI_LOOK_CSS = `${THEME_VARS}
.oc-sdk { color: ${fg}; font-family: ${font}; }
.oc-sdk :focus-visible, .oc-sdk:focus-visible { outline: none; }
.oc-sdk :where(button, a[href], [role="button"], [role="tab"], [role="option"]):focus-visible, button.oc-sdk:focus-visible { background-image: none; ${focusLine} }
.oc-sdk-mono { font-family: ${mono}; }
.oc-sdk-muted { color: ${muted}; }
${tone("success")}${tone("warning")}${tone("error")}${tone("info")}
.oc-sdk[data-tone="primary"], .oc-sdk [data-tone="primary"] { --oc-sdk-tone: ${primary}; --oc-sdk-tone-text: ${primaryText}; }

.oc-sdk-btn { border-radius: ${controlRadius}; transition: background 150ms ease-out, color 150ms ease-out; }
.oc-sdk-btn[data-size="xs"] { border-radius: ${smallRadius}; }
.oc-sdk-btn[data-variant="default"] { color: ${ink}; background: ${fg}; ${flat} }
.oc-sdk-btn[data-variant="default"]:hover { background: ${mix(fg, 90, ink)}; }
.oc-sdk-btn[data-variant="default"]:active { background: ${mix(fg, 83, ink)}; }
.oc-sdk-btn[data-variant="secondary"], .oc-sdk-btn[data-variant="outline"] { background: ${mix(fg, 7)}; color: ${fg}; ${flat} }
.oc-sdk-btn[data-variant="outline"] { border-top-color: ${mix(fg, 4)}; }
.oc-sdk-btn[data-variant="secondary"]:hover, .oc-sdk-btn[data-variant="outline"]:hover { background: ${mix(fg, 11)}; }
.oc-sdk-btn[data-variant="secondary"]:active, .oc-sdk-btn[data-variant="outline"]:active, .oc-sdk-btn[data-variant="secondary"][aria-expanded="true"], .oc-sdk-btn[data-variant="outline"][aria-expanded="true"] { background: ${mix(fg, 15)}; }
.oc-sdk-btn[data-variant="ghost"] { background: transparent; color: ${muted}; }
.oc-sdk-btn[data-variant="ghost"]:hover, .oc-sdk-btn[data-variant="ghost"]:active, .oc-sdk-btn[data-variant="ghost"]:focus-visible, .oc-sdk-btn[data-variant="ghost"][aria-expanded="true"] { background: transparent; color: ${fg}; }
.oc-sdk-btn[data-variant="destructive"] { background: transparent; color: ${errorText}; ${flat} }
.oc-sdk-btn[data-variant="destructive"]:hover { background: transparent; color: ${mix(errorText, 78, fg)}; }
.oc-sdk-btn[data-variant="destructive"]:active { background: transparent; color: ${mix(errorText, 65, fg)}; }
.oc-sdk-btn[data-variant="destructive-confirm"] { color: var(--oc-sdk-danger-ink); background: ${danger}; ${flat} }
.oc-sdk-btn[data-variant="destructive-confirm"]:hover { background: ${mix(danger, 90, "var(--oc-sdk-danger-away)")}; }
.oc-sdk-btn[data-variant="destructive-confirm"]:active { background: ${mix(danger, 80, "var(--oc-sdk-danger-away)")}; }
.oc-sdk-btn[data-variant="default"]:focus-visible, .oc-sdk-btn[data-variant="destructive-confirm"]:focus-visible { outline-offset: 1.5px; }

.oc-sdk-field-note { color: ${muted}; }
.oc-sdk-field[data-invalid="true"] .oc-sdk-field-note { color: ${errorText}; }
.oc-sdk-input { border-radius: ${controlRadius}; background: var(--oc-sdk-field-bg); color: ${elevatedFg}; caret-color: ${primary}; ${field(mix(fg, 16))} }
.oc-sdk-input::placeholder { color: ${muted}; }
.oc-sdk-input:hover:not(:focus) { background-image: none; }
.oc-sdk-input:focus, .oc-sdk-input:focus-visible { ${field(mix(fg, 45), "1px")} }
.oc-sdk-field[data-invalid="true"] .oc-sdk-input, .oc-sdk-field[data-invalid="true"] .oc-sdk-input:focus { ${field(danger, "1px")} }
.oc-sdk-input[data-mono="true"] { font-family: ${mono}; }

.oc-sdk-search-icon, .oc-sdk-search[data-active="true"] .oc-sdk-search-icon { color: ${muted}; }
.oc-sdk-search-clear { border-radius: ${smallRadius}; color: ${muted}; transition: color 150ms ease-out; }
.oc-sdk-search-clear:hover { background: transparent; color: ${fg}; }

.oc-sdk-trigger { border-radius: ${controlRadius}; background: ${mixAmount(fg, "var(--oc-sdk-trigger)")}; color: ${fg}; ${flat} transition: background 150ms ease-out; }
.oc-sdk-trigger:hover { background: ${mixAmount(fg, "var(--oc-sdk-trigger-hover)")}; }
.oc-sdk-trigger[aria-expanded="true"] { background: ${mixAmount(fg, "var(--oc-sdk-trigger-open)")}; }
.oc-sdk-trigger-value[data-empty="true"] { color: ${muted}; }
.oc-sdk-trigger-chevron { color: ${muted}; }
.oc-sdk-popup { --surface-foreground: var(--oc-sdk-float-fg); --surface-muted-foreground: var(--oc-sdk-float-muted); border-color: var(--oc-sdk-float-edge); border-radius: ${scaledRadius(12)}; background: ${mixAmount("var(--oc-sdk-float-surface)", "var(--oc-sdk-float-opacity)")}; -webkit-backdrop-filter: var(--oc-sdk-float-filter); backdrop-filter: var(--oc-sdk-float-filter); color: var(--oc-sdk-float-fg); box-shadow: var(--oc-sdk-float); }
.oc-sdk-option { border-radius: ${controlRadius}; }
.oc-sdk-option[data-active="true"], .oc-sdk-option[data-destructive="true"][data-active="true"] { background: ${hover}; }
/* A selected option shows a check mark in the text colour, like the app's own pickers. Options without the mark come
   from bundles built before it existed and keep the selection fill as their only sign of the choice. */
.oc-sdk-option[aria-selected="true"]:not([data-mark]) { background: ${selection}; color: ${selectionFg}; }
.oc-sdk-option-check { color: ${fg}; }
.oc-sdk-option[data-destructive="true"] { color: ${errorText}; }
.oc-sdk-option-hint { color: ${muted}; }
.oc-sdk-popup-empty { color: ${muted}; }

.oc-sdk-check-box { border-color: ${mix(fg, 40, border)}; border-radius: ${scaledRadius(4)}; color: ${ink}; transition: background 150ms ease-out, border-color 150ms ease-out; }
.oc-sdk-check:hover .oc-sdk-check-box { border-color: ${mix(fg, 65, border)}; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-box { background: ${fg}; border-color: transparent; }
.oc-sdk-check-thumb { border-radius: 9999px; background: ${mix(fg, 16)}; transition: background 150ms ease-out; }
.oc-sdk-check:hover .oc-sdk-check-thumb { background: ${mix(fg, 22)}; }
.oc-sdk-check-thumb::after { border-radius: 9999px; background: ${muted}; transition: transform 160ms ease-out, background 150ms ease-out; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-thumb { background: ${fg}; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-thumb::after { background: ${ink}; transform: translateX(var(--oc-sdk-thumb-travel, 16px)); }
button.oc-sdk-check:focus-visible { box-shadow: none; outline: none; }
.oc-sdk-check:focus-visible .oc-sdk-check-box, .oc-sdk-check:focus-visible .oc-sdk-check-thumb { background-image: none; outline: 1.5px solid ${mix(fg, 60)}; outline-offset: 1.5px; }
.oc-sdk-check-desc { color: ${muted}; }

.oc-sdk-tabs { border-radius: ${radius}; }
.oc-sdk-tabs[data-track="true"] { background: ${mix(fg, 4)}; box-shadow: none; }
.oc-sdk-tab { border-radius: ${controlRadius}; color: ${muted}; transition: color 150ms ease-out; }
.oc-sdk-tab:hover { color: ${fg}; }
.oc-sdk-tab[aria-selected="true"] { color: ${selectionFg}; background: ${selection}; border-color: transparent; }
.oc-sdk-tabs[data-track="true"] .oc-sdk-tab[aria-selected="true"] { color: ${fg}; background: var(--oc-sdk-raised-bg); border-color: var(--oc-sdk-edge); box-shadow: var(--oc-sdk-raised-lift); }
.oc-sdk-tabs-indicator { border-radius: ${controlRadius}; background: var(--oc-sdk-raised-bg); border-color: var(--oc-sdk-edge); box-shadow: var(--oc-sdk-raised-lift); transition: transform 160ms ease-out, width 160ms ease-out; }
.oc-sdk-tabs[data-track="true"] > .oc-sdk-tabs-indicator:not([hidden]) ~ .oc-sdk-tab[aria-selected="true"] { background: transparent; ${flat} }
.oc-sdk-tab-count { color: ${muted}; }

/* The app's neutral badge: a step of the text colour, the same in every theme. */
.oc-sdk-badge { border-radius: 9999px; background: ${mix(fg, 6)}; color: ${muted}; }
.oc-sdk-badge[data-tone] { color: var(--oc-sdk-tone-text, var(--oc-sdk-tone)); background: ${mix("var(--oc-sdk-tone)", 15)}; }

.oc-sdk-row { border-radius: ${controlRadius}; transition: background 120ms ease-out; }
.oc-sdk-row:hover, .oc-sdk-row[data-active="true"] { background: ${hover}; }
.oc-sdk-row[aria-selected="true"] { background: ${selection}; color: ${selectionFg}; }
.oc-sdk-list { border-radius: ${controlRadius}; }
.oc-sdk-list:focus-visible:not(:has(> [data-active="true"])), .oc-sdk-list:focus-visible > .oc-sdk-row[data-active="true"] { ${focusLine} }
.oc-sdk-row-lead { font-family: ${mono}; color: ${muted}; }
.oc-sdk-row-sub { color: ${muted}; }
.oc-sdk-row-meta { color: ${muted}; }
.oc-sdk-row[aria-selected="true"] .oc-sdk-row-lead, .oc-sdk-row[aria-selected="true"] .oc-sdk-row-sub, .oc-sdk-row[aria-selected="true"] .oc-sdk-row-meta { color: inherit; opacity: .75; }
.oc-sdk-list-empty { color: ${muted}; }

.oc-sdk-empty-body { color: ${muted}; }

.oc-sdk-spinner { color: ${muted}; }
.oc-sdk-spinner-ring { border-color: ${mix("currentColor", 24)}; border-top-color: currentColor; border-radius: 9999px; }

.oc-sdk-banner { border-color: transparent; border-radius: ${radius}; background: ${mix("var(--oc-sdk-tone)", 8)}; }
.oc-sdk-banner-icon { color: var(--oc-sdk-tone); }
.oc-sdk-banner-title { color: var(--oc-sdk-tone-text, var(--oc-sdk-tone)); }
.oc-sdk-banner-icon ~ .oc-sdk-banner-text > .oc-sdk-banner-title { color: ${fg}; }
.oc-sdk-banner-body { color: ${muted}; }

.oc-sdk-separator { color: ${muted}; }
.oc-sdk-separator::before, .oc-sdk-separator::after { background: ${mix(border, 40)}; }

.oc-sdk-progress-label { color: ${muted}; }
/* The app's progress: a groove a step of the text colour, green once done. Older bundles mark done only through aria-valuenow. */
.oc-sdk-progress-track { border-radius: 9999px; background: ${mix(fg, 6)}; }
.oc-sdk-progress-fill { border-radius: 9999px; background: var(--oc-sdk-tone, ${primary}); }
.oc-sdk-progress-track[aria-valuenow="100"] > .oc-sdk-progress-fill:not([data-tone]) { background: ${v("status-success", "currentColor")}; }
.oc-sdk-progress[data-done="true"] .oc-sdk-progress-value { color: ${v("success-text", "inherit")}; }

.oc-sdk-text a { color: ${primaryText}; text-decoration: underline; text-underline-offset: 2px; }
.oc-sdk-text img { border-radius: ${controlRadius}; border: 1px solid ${mix(border, 60)}; }

@supports not ((-webkit-backdrop-filter: blur(1px)) or (backdrop-filter: blur(1px))) {
  .oc-sdk-popup { background: var(--oc-sdk-float-surface); }
}
@media (prefers-reduced-transparency: reduce) {
  .oc-sdk-popup { background: var(--oc-sdk-float-surface); -webkit-backdrop-filter: none; backdrop-filter: none; }
}
@keyframes oc-sdk-breathe { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) {
  .oc-sdk, .oc-sdk *, .oc-sdk *::after { transition: none !important; }
  .oc-sdk-spinner-ring { animation: oc-sdk-breathe 1.6s ease-in-out infinite; }
}
@media (forced-colors: active) {
  .oc-sdk :where(button, a[href], [role="button"], [role="tab"], [role="option"]):focus-visible, button.oc-sdk:focus-visible, .oc-sdk-check:focus-visible .oc-sdk-check-box, .oc-sdk-check:focus-visible .oc-sdk-check-thumb { outline: 2px solid Highlight; }
  button.oc-sdk-check:focus-visible { outline: none; }
  .oc-sdk-popup { background: Canvas; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .oc-sdk-input { outline: 1px solid CanvasText; outline-offset: -1px; }
  .oc-sdk-input:focus, .oc-sdk-input:focus-visible { outline: 2px solid Highlight; }
  .oc-sdk-option[data-active="true"], .oc-sdk-row[aria-selected="true"], .oc-sdk-list:focus-visible > .oc-sdk-row[data-active="true"] { outline: 1px solid Highlight; outline-offset: -1px; }
  .oc-sdk-tabs .oc-sdk-tab[aria-selected="true"], .oc-sdk-tabs[data-track="true"] > .oc-sdk-tabs-indicator:not([hidden]) ~ .oc-sdk-tab[aria-selected="true"] { border-color: Highlight; }
  .oc-sdk-spinner-ring { border-top-color: Highlight; }
  .oc-sdk-check-thumb { outline: 1px solid ButtonText; outline-offset: -1px; }
  .oc-sdk-check-thumb::after { forced-color-adjust: none; background: ButtonText; }
  .oc-sdk-check[aria-checked="true"] :is(.oc-sdk-check-box, .oc-sdk-check-thumb) { forced-color-adjust: none; background: Highlight; border-color: Highlight; color: HighlightText; }
  .oc-sdk-check[aria-checked="true"] .oc-sdk-check-thumb::after { background: HighlightText; }
  .oc-sdk-progress-track { outline: 1px solid CanvasText; }
  .oc-sdk-progress-fill { forced-color-adjust: none; background: Highlight; }
}
`;
  var UI_CSS = `
${GUEST_SCROLLBAR_CSS}
${UI_SIZE_CSS}
${GUEST_UI_LOOK_CSS}`;

  // panel/anchor.ts
  var esc = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  var QUADRANT_ORDER = ["top-left", "top-right", "bottom-left", "bottom-right"];
  function quadrantParts(anchor) {
    const parts = Array.isArray(anchor?.parts) ? anchor.parts : [];
    return QUADRANT_ORDER.map((position, index) => {
      const explicit = parts.find((part) => part?.position === position);
      return explicit ?? parts[index] ?? null;
    });
  }
  function activeIds(anchor, anchorView) {
    const all = (anchor?.parts ?? []).map((part) => part?.id).filter(Boolean);
    if (anchorView?.mode !== "focus") return new Set(all);
    const focus = Array.isArray(anchorView.focusPartIds) ? anchorView.focusPartIds.filter(Boolean) : [];
    return new Set(focus.length > 0 ? focus : all);
  }
  function partCard(part, activeSet, extraClass = "") {
    if (!part) return "";
    const active = activeSet.has(part.id);
    const classes = ["oc-part", extraClass, active ? "is-active" : "is-muted"].filter(Boolean).join(" ");
    const orientation = part.orientation ? `<div class="oc-orient">${esc(part.orientation)}</div>` : "";
    const summary = part.summary ? `<div class="oc-summary">${esc(part.summary)}</div>` : "";
    return `<div class="${classes}" data-part-id="${esc(part.id)}"${active ? ' data-active="true"' : ""}><div class="oc-label">${esc(part.label)}</div>${orientation}${summary}</div>`;
  }
  var BASE_STYLE = `
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:transparent}
  .oc-anchor{color:var(--foreground);font-family:var(--font-sans,system-ui,sans-serif);width:100%;margin:0;padding:0}
  .oc-part{background:var(--card);border:1px solid var(--border);border-radius:var(--radius,0.6rem);padding:0.8rem 0.9rem;transition:opacity .15s ease,border-color .15s ease}
  .oc-part.is-active{border-color:var(--warning);box-shadow:0 0 0 2px color-mix(in srgb,var(--warning) 16%,transparent)}
  .oc-part.is-muted{opacity:0.38}
  .oc-label{font-size:0.98rem;font-weight:700;letter-spacing:0.02em;line-height:1.25}
  .oc-orient{font-size:0.7rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--warning);margin-top:0.28rem;line-height:1.35}
  .oc-summary{font-size:0.8rem;color:var(--muted-foreground);line-height:1.4;margin-top:0.3rem}
  .oc-pill{display:inline-block;font-size:0.72rem;font-weight:600;line-height:1.25;padding:0.18rem 0.6rem;border-radius:999px;background:var(--card);border:1px solid var(--border);color:var(--muted-foreground);white-space:nowrap}
  .oc-pill.is-lit{color:var(--warning);border-color:var(--warning)}
  .oc-quadrant{position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto auto auto;column-gap:2.2rem;row-gap:0;padding:2rem 0.5rem 2rem 0.5rem}
  .oc-vline{position:absolute;left:50%;top:0.25rem;bottom:0.25rem;width:1.5px;background:var(--border);transform:translateX(-50%);pointer-events:none}
  .oc-vline-top,.oc-vline-bottom{position:absolute;left:50%;width:2px;transform:translateX(-50%);background:transparent;pointer-events:none}
  .oc-vline-top{top:0.25rem;height:calc(50% - 0.25rem)}
  .oc-vline-bottom{bottom:0.25rem;height:calc(50% - 0.25rem)}
  .oc-vline-top.is-lit,.oc-vline-bottom.is-lit{background:var(--warning)}
  .oc-y-top{position:absolute;top:0.1rem;left:50%;transform:translateX(-50%);z-index:2}
  .oc-y-bottom{position:absolute;bottom:0.1rem;left:50%;transform:translateX(-50%);z-index:2}
  .oc-hband{grid-column:1/-1;position:relative;display:grid;grid-template-columns:1fr 1fr;align-items:center;padding:0.7rem 0;margin:0.1rem 0}
  .oc-hline{position:absolute;left:0;right:0;top:50%;height:1.5px;background:var(--border);transform:translateY(-50%);pointer-events:none}
  .oc-hline-lit{position:absolute;top:50%;height:2px;transform:translateY(-50%);background:transparent;pointer-events:none}
  .oc-hline-left{left:0;width:50%}
  .oc-hline-right{right:0;width:50%}
  .oc-hline-lit.is-lit{background:var(--warning)}
  .oc-origin{position:absolute;left:50%;top:50%;width:9px;height:9px;border-radius:50%;background:var(--background);border:2px solid var(--muted-foreground);transform:translate(-50%,-50%);z-index:3}
  .oc-x-left{justify-self:start;margin-left:0.3rem;z-index:2}
  .oc-x-right{justify-self:end;margin-right:0.3rem;z-index:2}
  .oc-flow{display:flex;flex-direction:column;gap:0.55rem;margin:0;padding:0}
  .oc-row{display:flex;flex-wrap:wrap;gap:0.55rem;align-items:stretch}
  .oc-row .oc-part{flex:1 1 10rem;min-width:8rem}
  .oc-stack .oc-part{width:100%}
  .oc-arrow{align-self:center;color:var(--muted-foreground);font-size:0.9rem;line-height:1}
  @media (max-width:560px){
    .oc-quadrant{column-gap:0.75rem}
    .oc-pill{font-size:0.66rem;padding:0.14rem 0.4rem}
    .oc-label{font-size:0.86rem}
  }
`;
  function renderQuadrant(anchor, anchorView, activeSet) {
    const parts = quadrantParts(anchor);
    const axes = anchor.axes ?? {};
    const focus = anchorView?.mode === "focus";
    const activePositions = (anchor.parts ?? []).filter((part) => activeSet.has(part?.id)).map((part) => part?.position ?? "");
    const litTop = !focus || activePositions.some((pos) => pos === "top-left" || pos === "top-right");
    const litBottom = !focus || activePositions.some((pos) => pos === "bottom-left" || pos === "bottom-right");
    const litLeft = !focus || activePositions.some((pos) => pos === "top-left" || pos === "bottom-left");
    const litRight = !focus || activePositions.some((pos) => pos === "top-right" || pos === "bottom-right");
    const pill = (text, cls, lit) => text ? `<span class="oc-pill ${cls}${lit ? " is-lit" : ""}">${esc(text)}</span>` : "";
    const q = (part, extra = "") => partCard(part, activeSet, `oc-quad-part ${extra}`);
    return `<div class="oc-quadrant" data-anchor-kind="quadrant" data-mode="${esc(anchorView?.mode ?? "full")}"><div class="oc-vline" aria-hidden="true"></div><div class="oc-vline-top${litTop ? " is-lit" : ""}" aria-hidden="true"></div><div class="oc-vline-bottom${litBottom ? " is-lit" : ""}" aria-hidden="true"></div>` + pill(axes.yTop, "oc-y-top", litTop) + pill(axes.yBottom, "oc-y-bottom", litBottom) + q(parts[0]) + q(parts[1]) + `<div class="oc-hband"><div class="oc-hline" aria-hidden="true"></div><div class="oc-hline-lit oc-hline-left${litLeft ? " is-lit" : ""}" aria-hidden="true"></div><div class="oc-hline-lit oc-hline-right${litRight ? " is-lit" : ""}" aria-hidden="true"></div><div class="oc-origin" aria-hidden="true"></div><span class="oc-pill oc-x-left${litLeft ? " is-lit" : ""}">${axes.xLeft ? `&larr; ${esc(axes.xLeft)}` : ""}</span><span class="oc-pill oc-x-right${litRight ? " is-lit" : ""}">${axes.xRight ? `${esc(axes.xRight)} &rarr;` : ""}</span></div>` + q(parts[2]) + q(parts[3]) + `</div>`;
  }
  function renderPartsFlow(anchor, anchorView, activeSet) {
    const kind = anchor?.kind ?? "map";
    const parts = Array.isArray(anchor?.parts) ? anchor.parts : [];
    const cards = parts.map((part) => partCard(part, activeSet));
    if (kind === "layers" || kind === "stack") {
      const rows2 = [];
      cards.forEach((card, i) => {
        rows2.push(card);
        if (i < cards.length - 1) rows2.push(`<div class="oc-arrow" aria-hidden="true">\u2193</div>`);
      });
      return `<div class="oc-flow oc-stack" data-anchor-kind="${esc(kind)}" data-mode="${esc(anchorView?.mode ?? "full")}">${rows2.join("")}</div>`;
    }
    const rows = [];
    cards.forEach((card, i) => {
      rows.push(card);
      if (i < cards.length - 1) rows.push(`<div class="oc-arrow" aria-hidden="true">\u2192</div>`);
    });
    return `<div class="oc-flow" data-anchor-kind="${esc(kind)}" data-mode="${esc(anchorView?.mode ?? "full")}"><div class="oc-row">${rows.join("")}</div></div>`;
  }
  function renderAnchorHtml(anchor, anchorView = null) {
    if (!anchor || typeof anchor !== "object") return "";
    const activeSet = activeIds(anchor, anchorView);
    const inner = anchor.kind === "quadrant" ? renderQuadrant(anchor, anchorView, activeSet) : renderPartsFlow(anchor, anchorView, activeSet);
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${BASE_STYLE}</style></head><body><div class="oc-anchor">${inner}</div></body></html>`;
  }

  // panel/templateTree.ts
  var TEMPLATE_SUFFIX = ".template.md";
  var MAX_SCAN_DEPTH = 6;
  var MAX_SCAN_FOLDERS = 200;
  var LIST_CONCURRENCY = 4;
  var SKIP_FOLDERS = /* @__PURE__ */ new Set(["node_modules", ".git"]);
  function joinPath(parent, name) {
    return parent === "." ? name : parent + "/" + name;
  }
  function isSkippedFolder(name) {
    return SKIP_FOLDERS.has(name) || name.startsWith(".") && name !== "." && name !== "..";
  }
  function byName(a, b) {
    return a.name.localeCompare(b.name);
  }
  async function scanTemplates(listDir) {
    let scannedFolders = 0;
    let truncated = false;
    const root = { name: "", path: ".", files: [], sub: [] };
    let level = [{ raw: root, depth: 0 }];
    while (level.length) {
      const nextLevel = [];
      for (let i = 0; i < level.length; i += LIST_CONCURRENCY) {
        const batch = level.slice(i, i + LIST_CONCURRENCY);
        const results = await Promise.all(
          batch.map(async (job) => {
            try {
              return { job, entries: (await listDir(job.raw.path)).entries };
            } catch (e) {
              if (job.raw.path === ".") throw e;
              truncated = true;
              return { job, entries: null };
            }
          })
        );
        for (const { job, entries } of results) {
          if (!entries) continue;
          scannedFolders += 1;
          const subNames = [];
          for (const entry of entries) {
            const name = entry.name;
            if (!name || name === "." || name === ".." || name.includes("/") || name.includes("\\")) continue;
            if (entry.kind === "directory") {
              if (isSkippedFolder(name)) continue;
              if (job.depth >= MAX_SCAN_DEPTH) {
                truncated = true;
                continue;
              }
              subNames.push(name);
            } else if (entry.kind === "file" && name.endsWith(TEMPLATE_SUFFIX)) {
              job.raw.files.push({ name, path: joinPath(job.raw.path, name) });
            }
          }
          subNames.sort((a, b) => a.localeCompare(b));
          for (const name of subNames) {
            if (scannedFolders + nextLevel.length >= MAX_SCAN_FOLDERS) {
              truncated = true;
              continue;
            }
            const child = { name, path: joinPath(job.raw.path, name), files: [], sub: [] };
            job.raw.sub.push(child);
            nextLevel.push({ raw: child, depth: job.depth + 1 });
          }
        }
      }
      level = nextLevel;
    }
    function prune(raw) {
      const folders2 = [];
      for (const child of raw.sub) {
        const pruned = prune(child);
        if (pruned) folders2.push(pruned);
      }
      if (!raw.files.length && !folders2.length) return null;
      raw.files.sort(byName);
      folders2.sort(byName);
      return { name: raw.name, path: raw.path, files: raw.files, folders: folders2 };
    }
    const folders = [];
    for (const child of root.sub) {
      const pruned = prune(child);
      if (pruned) folders.push(pruned);
    }
    root.files.sort(byName);
    folders.sort(byName);
    return { rootFiles: root.files, folders, truncated, scannedFolders };
  }

  // panel/main.ts
  var SHARE_PAGE_DATA_ID = "oc-share-page";
  var SHARE_PAGE_ROOT_ID = "oc-share-root";
  var PAGE_TITLE = "OpenUI designer preview";
  var STARTER = 'root = Stack([card])\ncard = Card("Hello", [Text("Edit me, then switch to Preview.")])\n';
  function escapeHtml(v2) {
    return String(v2 ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function inlineScriptText(code) {
    return code.replace(/<(\/script|!--)/gi, "\\x3C$1");
  }
  var hostTokens = null;
  var hostMode = "dark";
  var TOKEN_VAR_MAP = [
    ["--background", "background"],
    ["--foreground", "foreground"],
    ["--card", "elevated"],
    ["--card-foreground", "elevatedForeground"],
    ["--muted", "mutedSurface"],
    ["--muted-foreground", "muted"],
    ["--border", "border"],
    ["--primary", "primary"],
    ["--primary-foreground", "primaryForeground"],
    ["--destructive", "error"],
    ["--warning", "warning"],
    ["--success", "success"],
    ["--info", "info"],
    ["--status-success", "success"],
    ["--status-warning", "warning"],
    ["--status-error", "error"],
    ["--status-info", "info"],
    ["--primary-text", "primaryText"],
    ["--success-text", "successText"],
    ["--warning-text", "warningText"],
    ["--error-text", "errorText"],
    ["--info-text", "infoText"],
    ["--radius", "radius"],
    ["--font-sans", "font"],
    ["--font-mono", "mono"]
  ];
  function safeCssValue(v2) {
    return v2.replace(/[<>{};]/g, "").trim();
  }
  function tokenCssText() {
    if (!hostTokens) return "";
    const parts = [];
    for (const [name, key] of TOKEN_VAR_MAP) {
      const v2 = hostTokens[key];
      if (typeof v2 === "string" && v2.trim()) parts.push(name + ":" + safeCssValue(v2) + "!important");
    }
    return parts.join(";");
  }
  function hostVariantStub() {
    const dark = hostMode === "dark";
    return "<script>(function(){var dark=" + dark + ",orig=window.matchMedia.bind(window);window.matchMedia=function(q){if(q&&q.indexOf('prefers-color-scheme')>=0)return{matches:dark,media:q,onchange:null,addEventListener:function(){},removeEventListener:function(){},addListener:function(){},removeListener:function(){}};return orig(q)}})();<\/script>";
  }
  var FRAME_REPORTER = "(function(){var lastH=0;function report(){var root=document.getElementById('oc-share-root')||document.querySelector('.oc-anchor');var h=0;if(root&&root.lastElementChild){var rr=root.getBoundingClientRect(),lr=root.lastElementChild.getBoundingClientRect();h=lr.bottom-rr.top;try{var cs=getComputedStyle(root);h+=parseFloat(cs.paddingBottom)||0;h+=parseFloat(getComputedStyle(root.lastElementChild).marginBottom)||0;}catch(e){}}var sh=Math.max(document.documentElement.scrollHeight,document.body?document.body.scrollHeight:0);if(h>window.innerHeight)h=Math.max(h,sh);if(!h||h<1)h=sh;if(h&&Math.abs(h-lastH)>1){lastH=h;parent.postMessage({ocDesigner:'fit',h:Math.ceil(h)},'*');}}window.addEventListener('load',function(){report();setTimeout(report,300);setTimeout(report,900);});if(window.ResizeObserver){try{new ResizeObserver(report).observe(document.documentElement);}catch(e){}}try{new MutationObserver(report).observe(document.body,{childList:true,subtree:true,attributes:true});}catch(e){}setInterval(report,700);document.addEventListener('wheel',function(e){parent.postMessage({ocDesigner:'wheel',dy:e.deltaY,mode:e.deltaMode},'*');if(e.cancelable)e.preventDefault();},{passive:false});document.addEventListener('keydown',function(e){var k=e.key;if(k==='PageDown'||k==='PageUp'||k==='Home'||k==='End'||k===' '||k.indexOf('Arrow')===0){var t=e.target;var form=!!(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.tagName==='BUTTON'||t.isContentEditable));parent.postMessage({ocDesigner:'key',key:k,form:form},'*');e.preventDefault();}});})();";
  function buildShareRendererDocument(page, bundle2, seamless) {
    const data = JSON.stringify(page).replace(/</g, "\\u003c");
    const tokens = tokenCssText();
    return [
      '<!doctype html><html><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      "<title>" + escapeHtml(page.title) + "</title>",
      // Response runs stack inside one column: drop the share root's own
      // padding/width/background so consecutive segments read as one page.
      seamless ? "<style>#oc-share-root{padding:10px 12px!important;max-width:none!important;margin:0!important}html,body{background:var(--background)!important}#oc-share-root .oc-ui-block:first-child .oc-box em{color:var(--muted-foreground);font-style:normal;font-size:.85em}</style>" : "",
      // html:root escalation: the bundle appends its own :root theme style at
      // runtime, after this document is parsed; equal-specificity :root rules
      // from the later stylesheet would win order over ours.
      tokens ? "<style>html:root{" + tokens + "}</style>" : "",
      '<script type="application/json" id="' + SHARE_PAGE_DATA_ID + '">' + data + "<\/script>",
      '</head><body><div id="' + SHARE_PAGE_ROOT_ID + '"></div>',
      hostVariantStub(),
      "<script>" + inlineScriptText(bundle2) + "<\/script>",
      "<script>" + FRAME_REPORTER + "<\/script>",
      "</body></html>"
    ].join("");
  }
  var srcEl = document.getElementById("src");
  var statusEl = document.getElementById("status");
  var framesEl = document.getElementById("frames");
  var toggleExplorerBtn = document.getElementById("toggle-explorer");
  var viewPreviewBtn = document.getElementById("view-preview");
  var viewEditBtn = document.getElementById("view-edit");
  var explorerEl = document.getElementById("explorer");
  var panelSource = document.getElementById("panel-source");
  var panelPreview = document.getElementById("panel-preview");
  var loadedPathEl = document.getElementById("loaded-path");
  var saveBtn = document.getElementById("save");
  var templateTreeEl = document.getElementById("template-tree");
  var templatesStatusEl = document.getElementById("templates-status");
  var templateSearchEl = document.getElementById("template-search");
  var loadedPath = null;
  var currentDirectory = null;
  var isFileSurface = false;
  var fileSurfaceRegistered = false;
  var fileReadOnly = false;
  var fileTracker = null;
  function contentVersion(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return text.length + ":" + (hash >>> 0).toString(36);
  }
  var bundle = null;
  var timer = null;
  var dirty = true;
  var hasRendered = false;
  var statusTimer = null;
  function setStatus(msg, isError) {
    if (statusTimer !== null) clearTimeout(statusTimer);
    statusEl.textContent = msg;
    statusEl.className = isError ? "is-error" : "";
    if (!isError) {
      statusTimer = window.setTimeout(() => {
        statusEl.className = "is-hidden";
      }, 2e3);
    }
  }
  var currentView = "source";
  function setView(which, skipRender) {
    currentView = which;
    const preview = which === "preview";
    viewPreviewBtn.setAttribute("aria-pressed", String(preview));
    viewEditBtn.setAttribute("aria-pressed", String(!preview));
    panelSource.hidden = preview;
    panelPreview.hidden = !preview;
    if (preview) {
      try {
        panelPreview.focus({ preventScroll: true });
      } catch (e) {
      }
    }
    if (preview && !skipRender) render();
  }
  function showPreview() {
    setView("preview", true);
    render(true);
  }
  viewPreviewBtn.addEventListener("click", () => setView("preview"));
  viewEditBtn.addEventListener("click", () => setView("source", true));
  var explorerOpen = !(window.matchMedia && window.matchMedia("(max-width: 500px)").matches);
  function setExplorerOpen(open) {
    explorerOpen = open;
    explorerEl.hidden = !open;
    toggleExplorerBtn.setAttribute("aria-pressed", String(open));
    if (open) void refreshTemplates(false);
  }
  toggleExplorerBtn.addEventListener("click", () => setExplorerOpen(!explorerOpen));
  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key === "1") {
      e.preventDefault();
      setView("source", true);
    } else if (e.key === "2") {
      e.preventDefault();
      setView("preview");
    } else if (e.key === "3") {
      e.preventDefault();
      setExplorerOpen(!explorerOpen);
    } else if ((e.key === "s" || e.key === "S") && loadedPath && !isFileSurface) {
      e.preventDefault();
      void saveLoadedFile();
    }
  });
  function scrollPreviewByKey(key, formTarget) {
    const sc = panelPreview;
    if (!sc || sc.hidden) return false;
    const maxTop = Math.max(0, sc.scrollHeight - sc.clientHeight);
    const page = Math.max(40, sc.clientHeight * 0.9);
    let handled = true;
    if (key === "PageDown") sc.scrollTop = Math.min(maxTop, sc.scrollTop + page);
    else if (key === "PageUp") sc.scrollTop = Math.max(0, sc.scrollTop - page);
    else if (key === "Home") sc.scrollTop = 0;
    else if (key === "End") sc.scrollTop = maxTop;
    else if (key === "ArrowDown" && !formTarget) sc.scrollTop = Math.min(maxTop, sc.scrollTop + 40);
    else if (key === "ArrowUp" && !formTarget) sc.scrollTop = Math.max(0, sc.scrollTop - 40);
    else if (key === " " && !formTarget) sc.scrollTop = Math.min(maxTop, sc.scrollTop + page);
    else handled = false;
    return handled;
  }
  panelPreview.addEventListener("keydown", (e) => {
    const t = e.target;
    const formTarget = !!(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.tagName === "BUTTON" || t.isContentEditable));
    if (scrollPreviewByKey(e.key, formTarget)) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (!d || typeof d !== "object" || typeof d.ocDesigner !== "string") return;
    if (d.ocDesigner === "fit" && typeof d.h === "number" && d.h > 0) {
      framesEl.querySelectorAll("iframe.oc-frame").forEach((f) => {
        const frame = f;
        if (frame.contentWindow === e.source) frame.style.height = d.h + "px";
      });
    } else if (d.ocDesigner === "wheel" && typeof d.dy === "number") {
      const sc = panelPreview;
      if (!sc || sc.hidden) return;
      const maxTop = sc.scrollHeight - sc.clientHeight;
      if (maxTop <= 0) return;
      const dy = d.dy * (d.mode === 1 ? 16 : d.mode === 2 ? sc.clientHeight : 1);
      let next = sc.scrollTop + dy;
      if (next < 0) next = 0;
      if (next > maxTop) next = maxTop;
      if (next !== sc.scrollTop) sc.scrollTop = next;
    } else if (d.ocDesigner === "key" && typeof d.key === "string") {
      scrollPreviewByKey(d.key, !!d.form);
    }
  });
  function makeFrame(page, seamless) {
    const f = document.createElement("iframe");
    f.className = "oc-frame";
    f.title = page.title;
    f.srcdoc = buildShareRendererDocument(page, bundle, seamless);
    return f;
  }
  function makeAnchorFrame(seg) {
    let doc = "";
    try {
      const parsed = JSON.parse(seg.code);
      doc = renderAnchorHtml(parsed.anchor, parsed.view ?? null);
    } catch (e) {
      doc = "";
    }
    if (!doc) {
      const note = document.createElement("p");
      note.className = "frame-note";
      note.textContent = "Anchor fence could not be rendered (expected JSON {anchor, view}).";
      return note;
    }
    const tokens = tokenCssText();
    if (tokens) doc = doc.replace("</head>", "<style>html:root{" + tokens + "}html,body{background:var(--background)!important}</style></head>");
    doc = doc.replace("</body>", "<script>" + inlineScriptText(FRAME_REPORTER) + "<\/script></body>");
    const f = document.createElement("iframe");
    f.className = "oc-frame";
    f.title = seg.title;
    f.srcdoc = doc;
    return f;
  }
  function bracketDepthDelta(line) {
    let d = 0, inStr = false, esc2 = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (inStr) {
        if (esc2) esc2 = false;
        else if (ch === "\\") esc2 = true;
        else if (ch === '"') inStr = false;
      } else if (ch === '"') inStr = true;
      else if (ch === "[" || ch === "(" || ch === "{") d += 1;
      else if (ch === "]" || ch === ")" || ch === "}") d -= 1;
    }
    return d;
  }
  function splitStatements(code) {
    const lines = String(code).split("\n"), stmts = [];
    let cur = null, depth = 0;
    lines.forEach((line) => {
      const m = line.match(/^([A-Za-z_]\w*)\s*=(?![=>])\s*([\s\S]*)$/);
      if (m && depth === 0) {
        cur = { name: m[1], expr: m[2] };
        stmts.push(cur);
      } else if (cur) cur.expr += "\n" + line;
      else if (line.trim()) {
        cur = { name: null, expr: line };
        stmts.push(cur);
      }
      depth += bracketDepthDelta(line);
      if (depth < 0) depth = 0;
    });
    return stmts;
  }
  function renameOutsideStrings(code, map) {
    let out = "", inStr = false, esc2 = false, i = 0;
    while (i < code.length) {
      const ch = code[i];
      if (inStr) {
        out += ch;
        if (esc2) esc2 = false;
        else if (ch === "\\") esc2 = true;
        else if (ch === '"') inStr = false;
        i += 1;
      } else if (ch === '"') {
        inStr = true;
        out += ch;
        i += 1;
      } else if (/[A-Za-z_]/.test(ch)) {
        let j = i;
        while (j < code.length && /[\w]/.test(code[j])) j += 1;
        const word = code.slice(i, j);
        out += map[word] || word;
        i = j;
      } else {
        out += ch;
        i += 1;
      }
    }
    return out;
  }
  function cleanMdChunk(text) {
    let t = String(text).replace(/<!--[\s\S]*?-->/g, "");
    t = t.replace(/<strong>([\s\S]*?)<\/strong>/g, "**$1**");
    t = t.replace(/<br\s*\/?>/g, "\n");
    t = t.replace(/<p[^>]*>/g, "\n\n").replace(/<\/p>/g, "\n\n");
    t = t.replace(/<\/?span[^>]*>/gi, " ");
    t = t.replace(/<[^>]+>/g, "");
    return t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function parseUnitProgressHeader(text) {
    function clean(s) {
      return s ? s.replace(/<[^>]+>/g, "").trim() : "";
    }
    const titleM = text.match(/up-line1[\s\S]*?<strong>([\s\S]*?)<\/strong>/);
    const lessonM = text.match(/up-line2[\s\S]*?<strong>([\s\S]*?)<\/strong>/);
    if (!titleM || !lessonM) return null;
    const statusM = text.match(/up-ready[^>]*>([^<]*)</);
    const timeM = text.match(/up-time[^>]*>([^<]*)</);
    return {
      title: clean(titleM[1]),
      lesson: clean(lessonM[1]),
      status: clean(statusM && statusM[1]),
      time: clean(timeM && timeM[1]),
      dot: /up-dot/.test(text)
    };
  }
  function segmentizeResponse(text) {
    let t = String(text).replace(/^\uFEFF/, "");
    const fm = t.match(/^---\n[\s\S]*?\n---\n/);
    if (fm) t = t.slice(fm[0].length);
    const segs = [];
    function pushMd(chunk) {
      if (chunk == null) return;
      if (/^\s*root\s*=/m.test(chunk) && !/^\s*#{1,6}\s/m.test(chunk)) segs.push({ kind: "ui", code: chunk });
      else segs.push({ kind: "md", text: chunk });
    }
    const re = /```([A-Za-z0-9_-]*)\n([\s\S]*?)```/g;
    let last = 0, m;
    while ((m = re.exec(t)) !== null) {
      pushMd(t.slice(last, m.index));
      if (m[1] === "openui-lang") segs.push({ kind: "ui", code: m[2] });
      else if (m[1] === "anchorhtml") segs.push({ kind: "anchor", code: m[2] });
      else if (m[1] === "tinyjs") {
      } else segs.push({ kind: "md", text: "```" + m[1] + "\n" + m[2] + "```" });
      last = m.index + m[0].length;
    }
    pushMd(t.slice(last));
    return segs;
  }
  function buildRunProgram(runSegs) {
    const decls = [], children = [];
    let counter = 0;
    function processUi(seg, counterNum) {
      const stmts = splitStatements(seg.code);
      const map = {};
      stmts.forEach((s) => {
        if (s.name) map[s.name] = s.name === "root" ? "seg" + counterNum : "f" + counterNum + "_" + s.name;
      });
      let rootExpr = null;
      stmts.forEach((s) => {
        if (!s.name) return;
        if (s.name === "root") rootExpr = renameOutsideStrings(s.expr, map);
        else decls.push(map[s.name] + " = " + renameOutsideStrings(s.expr, map));
      });
      if (rootExpr == null) return null;
      decls.push("seg" + counterNum + " = " + rootExpr);
      return "seg" + counterNum;
    }
    for (let idx = 0; idx < runSegs.length; idx++) {
      counter += 1;
      const seg = runSegs[idx];
      if (seg.kind === "md") {
        const header = /unit-progress/.test(seg.text) ? parseUnitProgressHeader(seg.text) : null;
        if (header) {
          const headerCounter = counter;
          const cardChildren = [];
          if (header.status) {
            const badgeName = "f" + counter + "_badge";
            decls.push(badgeName + " = Badge(" + JSON.stringify(header.status) + ', "success")');
            cardChildren.push(badgeName);
          }
          const lessonMd = "**" + header.lesson + "**" + (header.time ? " <em>" + header.time + "</em>" : "");
          const lessonName = "f" + counter + "_lesson";
          decls.push(lessonName + " = Text(" + JSON.stringify(lessonMd) + ")");
          cardChildren.push(lessonName);
          while (idx + 1 < runSegs.length && runSegs[idx + 1].kind === "ui") {
            idx += 1;
            counter += 1;
            const uiName = processUi(runSegs[idx], counter);
            if (uiName) cardChildren.push(uiName);
          }
          if (idx + 1 < runSegs.length && runSegs[idx + 1].kind === "md" && !cleanMdChunk(runSegs[idx + 1].text)) idx += 1;
          const cardTitle = header.title;
          const cardSeg = "seg" + headerCounter;
          decls.push(cardSeg + " = Card(" + JSON.stringify(cardTitle) + ", [" + cardChildren.join(", ") + "])");
          children.push(cardSeg);
          continue;
        }
        const clean = cleanMdChunk(seg.text);
        if (!clean) continue;
        const tn = "seg" + counter;
        decls.push(tn + " = Text(" + JSON.stringify(clean) + ")");
        children.push(tn);
        continue;
      }
      if (seg.kind === "anchor") continue;
      const rootName = processUi(seg, counter);
      if (rootName) children.push(rootName);
    }
    if (!children.length) return null;
    return "root = Stack([" + children.join(", ") + "])\n" + decls.join("\n") + "\n";
  }
  function responsePages(text, title) {
    const segs = segmentizeResponse(text);
    const pages = [];
    let run = [];
    function flush() {
      const prog = buildRunProgram(run);
      run = [];
      if (prog) pages.push({ kind: "share", seamless: true, page: { ui: prog, title, expectAnswer: false } });
    }
    segs.forEach((seg) => {
      if (seg.kind === "anchor") {
        flush();
        pages.push({ kind: "anchor", code: seg.code, title: title + " \u2014 anchor" });
      } else run.push(seg);
    });
    flush();
    return pages;
  }
  function isSingleProgram(text) {
    const t = String(text).trim();
    if (!t || t.indexOf("```") !== -1) return false;
    if ((t.match(/^root\s*=/gm) || []).length !== 1) return false;
    const lines = t.split("\n").filter((l) => {
      const s = l.trim();
      return s && s.indexOf("//") !== 0 && s.indexOf("/*") !== 0 && s.indexOf("*") !== 0;
    });
    return lines.length > 0 && /^root\s*=/.test(lines[0]);
  }
  function pagesForSource() {
    const text = srcEl.value;
    if (!text.trim()) return [];
    if (isSingleProgram(text)) {
      return [{ kind: "share", seamless: true, page: { ui: text, title: PAGE_TITLE, expectAnswer: false } }];
    }
    return responsePages(text, PAGE_TITLE);
  }
  function render(force) {
    if (!bundle) {
      setStatus("Renderer bundle not loaded yet.", true);
      return;
    }
    if (!force && hasRendered && !dirty) return;
    const pages = pagesForSource();
    framesEl.textContent = "";
    if (!pages.length) {
      const note = document.createElement("p");
      note.className = "frame-note";
      note.textContent = "Source is empty.";
      framesEl.appendChild(note);
      dirty = false;
      hasRendered = true;
      setStatus("Nothing to render.");
      return;
    }
    pages.forEach((seg) => {
      framesEl.appendChild(seg.kind === "anchor" ? makeAnchorFrame(seg) : makeFrame(seg.page, seg.seamless));
    });
    dirty = false;
    hasRendered = true;
    if (!panelPreview.hidden) {
      try {
        panelPreview.focus({ preventScroll: true });
      } catch (e) {
      }
    }
    setStatus(pages.length + " frame(s) rendered with the bundled OpenChamber share renderer (" + Math.round(bundle.length / 1024) + " KiB).");
  }
  function scheduleRender() {
    dirty = true;
    if (timer !== null) clearTimeout(timer);
    timer = window.setTimeout(() => {
      render();
    }, 800);
  }
  document.getElementById("render").addEventListener("click", showPreview);
  function reportFileEdit() {
    if (isFileSurface && fileTracker && host && !fileReadOnly) {
      host.reportFileChange(fileTracker.observe(contentVersion(srcEl.value)));
    }
  }
  srcEl.addEventListener("input", () => {
    scheduleRender();
    reportFileEdit();
  });
  srcEl.addEventListener("paste", () => {
    dirty = true;
  });
  srcEl.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      showPreview();
    }
    if (e.key === "Tab" && !srcEl.readOnly) {
      e.preventDefault();
      const s = srcEl.selectionStart;
      srcEl.setRangeText("  ", s, srcEl.selectionEnd, "end");
      scheduleRender();
      reportFileEdit();
    }
  });
  document.getElementById("copy").addEventListener("click", () => {
    function done() {
      setStatus("Source copied.");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(srcEl.value).then(done, () => {
        srcEl.select();
        document.execCommand("copy");
        done();
      });
    } else {
      srcEl.select();
      document.execCommand("copy");
      done();
    }
  });
  document.getElementById("download").addEventListener("click", () => {
    const blob = new Blob([srcEl.value], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "openui-source" + (isSingleProgram(srcEl.value) ? ".openui.txt" : ".md");
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
    }, 1e3);
  });
  window.addEventListener("resize", () => {
  });
  function normalizeGuestPath(path) {
    return path.replace(/\\/g, "/");
  }
  function errorText2(e) {
    if (e instanceof Error) {
      const code = e.code;
      return typeof code === "string" && code ? code + ": " + e.message : e.message;
    }
    return String(e);
  }
  function isLoadedFile(path) {
    return loadedPath !== null && (loadedPath === path || loadedPath.endsWith("/" + path));
  }
  function setLoadedPath(path) {
    loadedPath = path;
    loadedPathEl.textContent = path ?? "";
    loadedPathEl.title = path ?? "";
    loadedPathEl.hidden = !path || isFileSurface;
    saveBtn.hidden = !path || isFileSurface;
    templateTreeEl.querySelectorAll("button.tree-file").forEach((b) => {
      b.setAttribute("aria-current", String(!!b.dataset.path && isLoadedFile(b.dataset.path)));
    });
  }
  async function loadFileIntoPanel(rawPath) {
    const path = normalizeGuestPath(rawPath);
    if (!host) {
      setStatus("Files need the OpenChamber host; this preview has none.", true);
      return;
    }
    try {
      const result = await host.readFile(path);
      srcEl.value = result.content;
      setLoadedPath(path);
      dirty = true;
      if (window.matchMedia && window.matchMedia("(max-width: 500px)").matches) setExplorerOpen(false);
      showPreview();
    } catch (e) {
      setStatus("Could not read " + path + ": " + errorText2(e), true);
    }
  }
  async function saveLoadedFile() {
    if (!host || !loadedPath || isFileSurface) return;
    try {
      await host.writeFile(loadedPath, srcEl.value);
      setStatus("Saved " + loadedPath + ".");
    } catch (e) {
      setStatus("Save failed for " + loadedPath + ": " + errorText2(e), true);
    }
  }
  saveBtn.addEventListener("click", () => {
    void saveLoadedFile();
  });
  loadedPathEl.addEventListener("click", () => {
    if (!loadedPath) return;
    const done = () => setStatus("Path copied.");
    if (host?.writeClipboard) host.writeClipboard(loadedPath).then(done, () => setStatus("Could not copy the path.", true));
    else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(loadedPath).then(done, () => setStatus("Could not copy the path.", true));
  });
  function enterFileSurface() {
    isFileSurface = true;
    document.body.classList.add("oc-file-surface");
    toggleExplorerBtn.hidden = true;
    setExplorerOpen(false);
    setLoadedPath(loadedPath);
    if (fileSurfaceRegistered || !host) return;
    fileSurfaceRegistered = true;
    host.onFileOpen((doc) => {
      if (doc.encoding !== "text") {
        host.reportFileUnsupported();
        return;
      }
      fileReadOnly = doc.readOnly;
      srcEl.readOnly = doc.readOnly;
      fileTracker = createFileSaveTracker(contentVersion(doc.content));
      srcEl.value = doc.content;
      setLoadedPath(normalizeGuestPath(doc.path));
      dirty = true;
      showPreview();
    });
    host.onFileSnapshot(() => ({ content: srcEl.value, version: contentVersion(srcEl.value) }));
    host.onFileSaved((version) => {
      if (!fileTracker) return;
      const stillDirty = fileTracker.markSaved(version);
      host.reportFileChange({ dirty: stillDirty, edited: false });
    });
  }
  var templatesScannedFor = null;
  var templatesScanning = false;
  var lastScan = null;
  function setTemplatesMessage(text) {
    templatesStatusEl.textContent = text ?? "";
    templatesStatusEl.hidden = !text;
  }
  function templateFileButton(file) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tree-file";
    btn.textContent = file.name;
    btn.dataset.path = file.path;
    btn.title = file.path;
    btn.setAttribute("aria-current", String(isLoadedFile(file.path)));
    btn.addEventListener("click", () => {
      void loadFileIntoPanel(file.path);
    });
    return btn;
  }
  function folderListItem(folder) {
    const li = document.createElement("li");
    const ul = document.createElement("ul");
    const label = document.createElement("button");
    label.type = "button";
    label.className = "tree-folder";
    label.setAttribute("aria-expanded", "true");
    const chevron = document.createElement("span");
    chevron.className = "tree-chevron";
    chevron.textContent = "\u25BE";
    label.appendChild(chevron);
    label.appendChild(document.createTextNode(folder.name));
    label.addEventListener("click", () => {
      const expanded = label.getAttribute("aria-expanded") !== "false";
      label.setAttribute("aria-expanded", String(!expanded));
      chevron.textContent = expanded ? "\u25B8" : "\u25BE";
      ul.hidden = expanded;
    });
    li.appendChild(label);
    folder.files.forEach((f) => {
      const item = document.createElement("li");
      item.appendChild(templateFileButton(f));
      ul.appendChild(item);
    });
    folder.folders.forEach((sub) => ul.appendChild(folderListItem(sub)));
    li.appendChild(ul);
    return li;
  }
  function renderTemplateTree(rootFiles, folders, emptyText = "No *.template.md files found in this project. Name a file e.g. reply.template.md, then Refresh.") {
    templateTreeEl.textContent = "";
    if (!rootFiles.length && !folders.length) {
      if (emptyText) {
        const empty = document.createElement("p");
        empty.className = "tree-empty";
        empty.textContent = emptyText;
        templateTreeEl.appendChild(empty);
      }
      return;
    }
    const ul = document.createElement("ul");
    rootFiles.forEach((f) => {
      const item = document.createElement("li");
      item.appendChild(templateFileButton(f));
      ul.appendChild(item);
    });
    folders.forEach((folder) => ul.appendChild(folderListItem(folder)));
    templateTreeEl.appendChild(ul);
  }
  function filterFolder(folder, q) {
    if (folder.name.toLowerCase().includes(q)) return folder;
    const files = folder.files.filter((f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q));
    const folders = [];
    folder.folders.forEach((sub) => {
      const kept = filterFolder(sub, q);
      if (kept) folders.push(kept);
    });
    if (!files.length && !folders.length) return null;
    return { name: folder.name, path: folder.path, files, folders };
  }
  function renderFilteredTemplates() {
    if (!lastScan) return;
    const q = templateSearchEl.value.trim().toLowerCase();
    if (!q) {
      renderTemplateTree(lastScan.rootFiles, lastScan.folders);
      return;
    }
    const rootFiles = lastScan.rootFiles.filter((f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q));
    const folders = [];
    lastScan.folders.forEach((folder) => {
      const kept = filterFolder(folder, q);
      if (kept) folders.push(kept);
    });
    renderTemplateTree(rootFiles, folders, "No templates match \u201C" + templateSearchEl.value.trim() + "\u201D.");
  }
  templateSearchEl.addEventListener("input", renderFilteredTemplates);
  async function refreshTemplates(force) {
    if (templatesScanning) return;
    if (!host) {
      lastScan = null;
      renderTemplateTree([], [], null);
      setTemplatesMessage("Templates need the OpenChamber host; this preview has none.");
      return;
    }
    if (currentDirectory === null) {
      lastScan = null;
      renderTemplateTree([], [], null);
      setTemplatesMessage("No project is open. Open a project, then Refresh to look for *.template.md files.");
      return;
    }
    if (!force && templatesScannedFor === currentDirectory) return;
    templatesScanning = true;
    setTemplatesMessage("Scanning the project for *.template.md files\u2026");
    try {
      const scan = await scanTemplates((path) => host.listDir(path));
      templatesScannedFor = currentDirectory;
      lastScan = scan;
      renderFilteredTemplates();
      setTemplatesMessage(scan.truncated ? "Scan stopped early (" + scan.scannedFolders + " folders reached the scan limits); showing what was found." : null);
    } catch (e) {
      lastScan = null;
      renderTemplateTree([], [], null);
      setTemplatesMessage("Could not list templates: " + errorText2(e) + ". Allow the files capability for this extension, then Refresh.");
    } finally {
      templatesScanning = false;
    }
  }
  document.getElementById("templates-refresh").addEventListener("click", () => {
    void refreshTemplates(true);
  });
  var host = null;
  try {
    host = connectHost();
  } catch (e) {
    host = null;
  }
  if (host) {
    host.onReady((ctx) => {
      if (ctx?.surface === "file") enterFileSurface();
      try {
        applyHostReady(ctx, document.documentElement);
      } catch (e) {
      }
      const prevCss = tokenCssText();
      const prevMode = hostMode;
      if (ctx?.theme?.mode === "light" || ctx?.theme?.mode === "dark") hostMode = ctx.theme.mode;
      if (ctx?.theme?.tokens) hostTokens = ctx.theme.tokens;
      if (typeof ctx?.directory === "string" || ctx?.directory === null) {
        const prevDirectory = currentDirectory;
        currentDirectory = ctx.directory;
        if (ctx.directory !== prevDirectory && ctx.directory !== null && explorerOpen) void refreshTemplates(false);
      }
      if (bundle && hasRendered && (prevMode !== hostMode || prevCss !== tokenCssText())) render(true);
    });
    host.onDirectory((directory) => {
      const changed = directory !== currentDirectory;
      currentDirectory = directory;
      if (changed) {
        setLoadedPath(null);
        templatesScannedFor = null;
        lastScan = null;
        if (explorerOpen) void refreshTemplates(false);
      }
    });
    host.onItem((item) => {
      if (item?.kind === "file" && !item.isDirectory) {
        const path = normalizeGuestPath(item.path);
        if (path !== loadedPath) void loadFileIntoPanel(path);
      }
    });
  }
  explorerEl.hidden = !explorerOpen;
  toggleExplorerBtn.setAttribute("aria-pressed", String(explorerOpen));
  srcEl.value = STARTER;
  fetch("share-document.js").then((r) => {
    if (!r.ok) throw new Error("share-document.js HTTP " + r.status);
    return r.text();
  }).then((text) => {
    bundle = text;
    render();
  }).catch((e) => {
    setStatus("OpenChamber renderer bundle missing (" + e.message + "). Reinstall the extension.", true);
  });
})();
