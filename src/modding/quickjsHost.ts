import {
  newQuickJSWASMModuleFromVariant,
  newVariant,
  shouldInterruptAfterDeadline,
  type QuickJSHandle,
  type QuickJSWASMModule,
} from "quickjs-emscripten-core";
import RELEASE_SYNC from "@jitl/quickjs-wasmfile-release-sync";
import type { HookResult, HookRunner } from "../engine/types.js";
import { HookReturnSchemas, sanitizeHookValue } from "./schemas.js";

export interface QuickJSHostOptions {
  timeoutMs?: number;
  memoryLimitBytes?: number;
  maxStackSizeBytes?: number;
  wasmLocation?: string;
}

const DEFAULT_TIMEOUT_MS = 50;
const DEFAULT_MEMORY_LIMIT = 16 * 1024 * 1024; // 16 MB
const DEFAULT_MAX_STACK = 512 * 1024; // 512 KB

const wasmModuleCache = new Map<string, Promise<QuickJSWASMModule>>();

function getCachedQuickJS(wasmLocation?: string): Promise<QuickJSWASMModule> {
  const key = wasmLocation ?? "__default__";
  let pending = wasmModuleCache.get(key);
  if (!pending) {
    pending = wasmLocation
      ? newQuickJSWASMModuleFromVariant(
          newVariant(RELEASE_SYNC, { wasmLocation }),
        )
      : newQuickJSWASMModuleFromVariant(RELEASE_SYNC);
    wasmModuleCache.set(key, pending);
  }
  return pending;
}

export function parseScriptRef(scriptRef: string): {
  file: string;
  exportName: string;
} {
  const hashIdx = scriptRef.indexOf("#");
  if (hashIdx === -1) {
    return { file: scriptRef, exportName: "default" };
  }
  return {
    file: scriptRef.slice(0, hashIdx),
    exportName: scriptRef.slice(hashIdx + 1) || "default",
  };
}

export class QuickJSHost implements HookRunner {
  private readonly wasm: QuickJSWASMModule;
  private readonly timeoutMs: number;
  private readonly memoryLimitBytes: number;
  private readonly maxStackSizeBytes: number;
  private readonly packScripts = new Map<string, Map<string, string>>();

  private constructor(
    wasm: QuickJSWASMModule,
    options: QuickJSHostOptions = {},
  ) {
    this.wasm = wasm;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.memoryLimitBytes = options.memoryLimitBytes ?? DEFAULT_MEMORY_LIMIT;
    this.maxStackSizeBytes = options.maxStackSizeBytes ?? DEFAULT_MAX_STACK;
  }

  static async create(options: QuickJSHostOptions = {}): Promise<QuickJSHost> {
    const wasm = await getCachedQuickJS(options.wasmLocation);
    return new QuickJSHost(wasm, options);
  }

  registerPackScripts(packId: string, scripts: Map<string, string>): void {
    const copy = new Map<string, string>();
    for (const [k, v] of scripts.entries()) {
      copy.set(k.replace(/\\/g, "/").replace(/^\.\//, ""), v);
    }
    this.packScripts.set(packId, copy);
  }

  clearPackScripts(packId: string): void {
    this.packScripts.delete(packId);
  }

  dryRunValidateScript(
    code: string,
    filename: string,
    siblingScripts?: Map<string, string>,
  ): { ok: boolean; exports: string[]; error?: string } {
    const runtime = this.wasm.newRuntime();
    runtime.setMemoryLimit(this.memoryLimitBytes);
    runtime.setMaxStackSize(this.maxStackSizeBytes);
    runtime.setInterruptHandler(
      shouldInterruptAfterDeadline(Date.now() + this.timeoutMs),
    );
    runtime.setModuleLoader((moduleName) => {
      const normalized = moduleName.replace(/\\/g, "/").replace(/^\.\//, "");
      const src = siblingScripts?.get(normalized);
      if (src !== undefined) return src;
      return { error: new Error(`Module not found in pack: ${moduleName}`) };
    });

    const vm = runtime.newContext();
    let moduleHandle: QuickJSHandle | undefined;
    try {
      const evalRes = vm.evalCode(code, filename, { type: "module" });
      if (evalRes.error) {
        const dumped = vm.dump(evalRes.error);
        evalRes.error.dispose();
        return {
          ok: false,
          exports: [],
          error:
            typeof dumped === "object" && dumped && "message" in dumped
              ? String((dumped as { message: unknown }).message)
              : String(dumped),
        };
      }
      moduleHandle = evalRes.value;
      const keysFnRes = vm.evalCode("(m) => Object.getOwnPropertyNames(m)");
      let exportNames: string[] = [];
      if (keysFnRes.error) {
        keysFnRes.error.dispose();
      } else {
        const callRes = vm.callFunction(keysFnRes.value, vm.undefined, moduleHandle);
        if (callRes.error) {
          callRes.error.dispose();
        } else {
          const dumpedKeys = vm.dump(callRes.value);
          if (Array.isArray(dumpedKeys)) {
            exportNames = dumpedKeys.map(String);
          }
          callRes.value.dispose();
        }
        keysFnRes.value.dispose();
      }
      return { ok: true, exports: exportNames };
    } catch (err) {
      return {
        ok: false,
        exports: [],
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      if (moduleHandle) moduleHandle.dispose();
      runtime.removeInterruptHandler();
      vm.dispose();
      runtime.dispose();
    }
  }

  runHook<TResult>(
    packId: string,
    scriptRef: string,
    ctx: Record<string, unknown>,
    rngCallback?: () => number,
  ): HookResult<TResult> {
    const scripts = this.packScripts.get(packId);
    if (!scripts) {
      return { ok: false, error: `No scripts registered for pack '${packId}'.` };
    }
    const { file, exportName } = parseScriptRef(scriptRef);
    const normalizedFile = file.replace(/\\/g, "/").replace(/^\.\//, "");
    const code = scripts.get(normalizedFile);
    if (code === undefined) {
      return {
        ok: false,
        error: `Script '${normalizedFile}' not found in pack '${packId}'.`,
      };
    }

    const runtime = this.wasm.newRuntime();
    runtime.setMemoryLimit(this.memoryLimitBytes);
    runtime.setMaxStackSize(this.maxStackSizeBytes);
    runtime.setInterruptHandler(
      shouldInterruptAfterDeadline(Date.now() + this.timeoutMs),
    );
    runtime.setModuleLoader((moduleName) => {
      const normalized = moduleName.replace(/\\/g, "/").replace(/^\.\//, "");
      const src = scripts.get(normalized);
      if (src !== undefined) return src;
      return { error: new Error(`Module not found in pack '${packId}': ${moduleName}`) };
    });

    const vm = runtime.newContext();
    const disposables: QuickJSHandle[] = [];
    const track = (h: QuickJSHandle): QuickJSHandle => {
      disposables.push(h);
      return h;
    };

    try {
      // Deterministic Math.random override using host seeded PRNG
      const rngFn = rngCallback ?? (() => 0.5);
      const mathObj = track(vm.getProp(vm.global, "Math"));
      const randomHandle = track(
        vm.newFunction("random", () => vm.newNumber(rngFn())),
      );
      vm.setProp(mathObj, "random", randomHandle);

      // Evaluate ES module
      const evalRes = vm.evalCode(code, normalizedFile, { type: "module" });
      if (evalRes.error) {
        return this.formatError(vm, evalRes.error);
      }
      const modHandle = track(evalRes.value);
      const fnHandle = track(vm.getProp(modHandle, exportName));

      if (vm.typeof(fnHandle) !== "function") {
        return {
          ok: false,
          error: `Export '${exportName}' in '${normalizedFile}' is not a function.`,
        };
      }

      // Deep-clone context snapshot via JSON inside QuickJS (zero shared mutable refs)
      const jsonStr = JSON.stringify(ctx);
      const jsonStrHandle = track(vm.newString(jsonStr));
      const jsonObj = track(vm.getProp(vm.global, "JSON"));
      const parseFn = track(vm.getProp(jsonObj, "parse"));
      const parsedRes = vm.callFunction(parseFn, jsonObj, jsonStrHandle);
      if (parsedRes.error) {
        return this.formatError(vm, parsedRes.error);
      }
      const ctxHandle = track(parsedRes.value);

      // Provide deterministic ctx.rng() inside sandbox
      const ctxRngHandle = track(
        vm.newFunction("rng", () => vm.newNumber(rngFn())),
      );
      vm.setProp(ctxHandle, "rng", ctxRngHandle);

      const callRes = vm.callFunction(fnHandle, vm.undefined, ctxHandle);
      if (callRes.error) {
        return this.formatError(vm, callRes.error);
      }
      const returnHandle = track(callRes.value);

      const rawValue = vm.dump(returnHandle);
      const sanitized = sanitizeHookValue(rawValue);

      // Validate known hook return shapes strictly
      const schema =
        HookReturnSchemas[exportName as keyof typeof HookReturnSchemas];
      if (schema) {
        const checked = schema.safeParse(sanitized);
        if (!checked.success) {
          return {
            ok: false,
            error: `Invalid return shape from '${scriptRef}': ${checked.error.message}`,
          };
        }
        return { ok: true, value: checked.data as TResult };
      }

      return { ok: true, value: sanitized as TResult };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        error: msg,
        timedOut: msg.toLowerCase().includes("interrupted"),
        outOfMemory: msg.toLowerCase().includes("out of memory"),
      };
    } finally {
      // Dispose in reverse order before tearing down vm/runtime
      for (let i = disposables.length - 1; i >= 0; i -= 1) {
        disposables[i]!.dispose();
      }
      runtime.removeInterruptHandler();
      vm.dispose();
      runtime.dispose();
    }
  }

  private formatError<TResult>(
    vm: ReturnType<QuickJSWASMModule["newContext"]>,
    errorHandle: QuickJSHandle,
  ): HookResult<TResult> {
    const dumped = vm.dump(errorHandle);
    errorHandle.dispose();
    const message =
      typeof dumped === "object" && dumped && "message" in dumped
        ? String((dumped as { message: unknown }).message)
        : String(dumped);
    const name =
      typeof dumped === "object" && dumped && "name" in dumped
        ? String((dumped as { name: unknown }).name)
        : "";
    const lower = `${name} ${message}`.toLowerCase();
    return {
      ok: false,
      error: name ? `${name}: ${message}` : message,
      timedOut: lower.includes("interrupted"),
      outOfMemory: lower.includes("out of memory") || lower.includes("allocation"),
    };
  }

  dispose(): void {
    this.packScripts.clear();
  }
}
