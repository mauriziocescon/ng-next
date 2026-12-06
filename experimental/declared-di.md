# Declared Dependencies

Components, directives, derivations, and factories declare what they inject as
data. Two kinds of dependency exist: app-wide `service`s and tree-scoped
`context`s. There is no `inject()` function in user code, so the dependency graph
is statically known.

> Status: proposal. This would replace `injectionToken`, `inject`, and `provide`
> in `types/ng-types.ts` §11–§13 and the readme's DI section; it is not
> implemented. Template checking in `types/ng-dsl-type-checking-spec.md` is
> unchanged except where §7 adds rules. `MUST` and `MUST NOT` below identify
> required behavior.

## 1. Surface

```ts
service({ injects?, setup })      // app singleton, created on first use
service<T>()                      // abstract service: bootstrap must provide it
service.multi<T>()                // contributions collected into T[] (bootstrap only)

context({ injects?, setup? })     // tree-scoped; setup is the default factory
context<T>()                      // abstract context: every provide supplies a factory

provide(X)                        // context: a new instance here, using its setup
provide(X, Impl)                  // a compatible service/context replaces X
provide(X, (deps) => value)       // custom factory; receives X's declared injects
optional(X)                       // in injects: value | undefined
```

Components, directives, and derivations receive resolved values as the second
`setup` argument; services and contexts receive them as the first. A context
also receives `{ parent }` as the second (§3):

```ts
import { component, directive, context, service, provide, signal, ref, afterRenderEffect } from '@angular/core';

// Service: one instance for the whole app.
export const Logger = service({
  setup: () => ({
    log: (msg: string) => console.log(msg),
  }),
});

// Context: one instance per place that provides it.
export const Counter = context({
  injects: { logger: Logger },
  setup: ({ logger }) => {
    const count = signal(0);
    return {
      count,
      increment: () => {
        count.update((c) => c + 1);
        logger.log(`count is ${count()}`);
      },
    };
  },
});

// Directive: shows the count as a tooltip on its host element.
// Gets the Counter from the nearest ancestor that provides one.
export const countTitle = directive({
  host: ref<HTMLElement>(),
  injects: { counter: Counter },
  setup: (_, { host, counter }) => {
    afterRenderEffect(() => {
      const el = host();
      if (el) el.title = `Count: ${counter.count()}`;
    });
  },
});

// Component: also gets the Counter from the nearest ancestor that provides one.
export const IncrementButton = component({
  injects: { counter: Counter },
  setup: (_, { counter }) => @{
    <button use:countTitle() on:click={() => counter.increment()}>+1</button>
  },
});

// Creates a new Counter for each <CounterPanel>, and uses that instance itself.
export const CounterPanel = component({
  providers: () => [provide(Counter)],
  injects: { counter: Counter },
  setup: (_, { counter }) => @{
    <p>Count: {counter.count()}</p>
    <IncrementButton />
  },
});
```

Two `<CounterPanel>`s on a page each have their own `Counter`, and both share
the same `Logger`. The `countTitle` directive inside each panel sees that
panel's `Counter`, and receives it next to `host` as `{ host, counter }`.

`injects` is data, not code: it states what a declaration needs. `providers`
remains a function because it receives inputs and builds values.

## 2. Services

A service is one instance per application (per request during SSR). It is
created on first use and destroyed with the application.

- A service's `injects` MUST name services only. Injecting a context is an
  error: an app-lifetime value cannot depend on tree position.
- A service MUST NOT appear in component, directive, or route `providers`.
  Overrides happen at bootstrap and in test harnesses only. A scoped instance
  is a context.
- An abstract service (`service<T>()`) MUST be provided at bootstrap of every
  entry point that reaches it.
- `service.multi<T>()` collects contributions from bootstrap `providers` in
  declaration order. Each contribution is a service or a factory receiving no
  dependencies. Nobody contributing yields `[]`.

```ts
export const HttpInterceptors = service.multi<Interceptor>();

export const AuthInterceptor = service({         // an interceptor with dependencies
  injects: { auth: AuthToken },
  setup: ({ auth }): Interceptor => (req, next) => next(withToken(req, auth.token())),
});

bootstrap(App, {
  providers: [
    provide(AppConfig, () => ({ apiUrl: '/api' })), // abstract service
    provide(HttpInterceptors, AuthInterceptor),     // multi contribution
    provide(Storage, MemoryStorage),                // platform override
  ],
});
```

Guards, resolvers, and interceptors that need dependencies are services whose
value is the function. Third-party classes are constructed inside a service's
`setup`.

## 3. Contexts

A context is a value scoped to the tree. Each provision point creates one
instance, which lives as long as that point:

| Provision point | Lifetime | Visible to |
|:---|:---|:---|
| Bootstrap `providers` | Application | The whole tree |
| Route `providers` | While a route in that subtree is active | The route's component subtree and child routes |
| Component `providers` | Component instance | The component's own `injects` and its template subtree |
| Directive `providers` | Directive instance | The host element's subtree |
| `overlay.open` / `createComponent` `providers` | The created view | The created view |

- A context's `injects` MAY name services and contexts.
- A context's `injects` resolve from its provision point, so other contexts in
  the same `providers` list are visible (cycles are errors).
- A context's `setup` receives `{ parent }` as its second argument: the
  nearest instance of the same context above the provision point, or
  `undefined`. This is how recursive structures work without `skipSelf`. A
  context MUST NOT name itself in `injects`. Because the value type depends on
  itself, it is given as a type argument:

```ts
type NavLevelValue = { depth: number };

export const NavLevel = context<NavLevelValue>({
  setup: (_, { parent }) => ({ depth: (parent?.depth ?? 0) + 1 }),
});
```

- `provide(C)` on an abstract context is an error. Supply a factory.
- Reactivity comes from the value's contents (signals), not from re-providing.
  A factory runs once per provision point; input-driven providers pass signals:

```ts
providers: ({ c }) => [provide(CounterStore, () => createCounter(c))],
```

Parent-child coordination that today uses `inject(ParentComponent)` or
`inject(SiblingDirective)` becomes a context provided by the parent.

## 4. Declaring dependencies

`injects` MUST be an inline object literal. Each value MUST be a direct
reference to a module-level `service`/`context` declaration, or `optional(X)`
of one. The referenced declaration MUST be
initialized first: declared earlier in the module, or imported. Spreads,
computed keys, references, and conditional values are unsupported. This mirrors
the static rule for `bindings` (D004).

| Declaration | Second `setup` argument |
|:---|:---|
| `component` | Resolved `injects` |
| `directive` | `{ host, ...injects }`; an `injects` key named `host` is an error |
| `derivation` | Resolved `injects` |
| `service` / `context` | Resolved `injects` as the first argument (they have no bindings); a context's second is `{ parent }` |

`inject()` MUST NOT exist as a user-facing API. Code that needs a dependency is
either a declaration with `injects` or receives the value as an argument:

```ts
// helpers take dependencies as parameters
function logAll(logger: ValueOf<typeof Logger>, msgs: string[]) { /** ... **/ }
```

`ValueOf<typeof X>` names the value type of a service or context.

All `injects` are resolved before `setup` runs. Lazy or conditional resolution
is not supported; use `optional(X)` or a service exposing a lazy getter.

## 5. Resolution

A component's `injects` resolve in this order; the first match wins:

1. its own `providers`;
2. providers of directives on the same element;
3. ancestor components and directives along the render tree;
4. route `providers`, innermost first;
5. bootstrap `providers`;
6. for services only: the service's own `setup`.

Fragments resolve at their **definition site**, not where they are rendered.
This keeps Angular's existing behavior for `ng-template` and keeps resolution
statically determinable.

`provide(X, Impl)` requires `Impl` to be the same kind as `X` and its value to be
assignable to `X`'s value. For `service.multi<T>()`, each contribution's value
MUST be assignable to `T`; the collected value is `T[]`.
`provide(X, (deps) => value)` receives exactly `X`'s declared `injects`.
Providing the same context twice at one provision point is an error.

## 6. Lifetime and the implicit owner

Every instance is destroyed with its provision point: services with the
application, contexts with their bootstrap, route, component, directive, or
created view. Destruction MUST dispose effects and subscriptions owned by the
instance's `setup`.

The framework keeps an implicit lifecycle owner during `setup`, so `effect`,
`toSignal`, `takeUntilDestroyed`, `afterRenderEffect`, and `resource` keep
working without arguments. This owner never selects a dependency; it only ties
cleanup to the instance's lifetime.

`onDestroy(fn)` replaces `DestroyRef`. Like `effect`, it MUST be called during
`setup` and registers `fn` with the implicit owner; a directive's cleanup runs
when the directive is destroyed, even if its host survives.

The graph does not track values after injection. A service method that stores a
context value it received as an argument, or a dialog outliving the page that
passed it a context, can still leak. Lifetime rules apply to DI edges, not to
arbitrary references.

## 7. Checking

Static, per file:

- `injects` shape (§4); `inject()` usage;
- a service injecting a context; a service in component, directive, or route
  `providers`;
- `provide(C)` on an abstract context; incompatible `provide(X, Impl)`;
  factory parameters not matching `X`'s `injects`;
- cycles among services and contexts, including a context naming itself.

Static, per entry point:

- abstract services not provided at bootstrap;
- `overlay.open` / `createComponent` / test harness `providers` missing a
  context the target requires (typed via `requires`, below).

Path check — a context injected but not provided on some path to the
declaration. `optional(C)` edges never fail the check; they resolve to
`undefined`. It is static when three conditions hold:

1. fragments resolve at their definition site (§5);
2. route configuration is a literal, with lazy routes using literal `import()`
   paths;
3. dynamic creation passes `requires` explicitly; a dynamically chosen
   component requires the union over its candidates.

Every `@if`/`@switch` branch and `@defer` block is checked conservatively. The
path check is whole-program; it MAY run as a separate build step while the
per-file checks stay incremental. Without it, the same check MUST run in dev
mode when the declaration is created, reporting the path.

Errors name the shortest failing path and a fix:

```
Counter is not provided on path
App → Shell → (route 'orders') → OrdersPage → <IncrementButton>
Fix: add provide(Counter) to OrdersPage or one of its ancestors
```

Diagnostic codes remain to be assigned.

**Contract card.** `requires` is the set of contexts injected, without
`optional`, by the declaration, its template subtree, or the contexts it
provides, minus those provided along the way.
Services never appear: they are always available.

```
component OrdersPage
injects   store: OrdersStore (context)   overlay: Overlay (service)
provides  ButtonDefaults (context)
requires  OrdersStore
```

## 8. Mapping from current APIs

| Current | Declared dependencies |
|:---|:---|
| `injectionToken({ factory })` | `context({ setup })` |
| `injectionToken({ factory, autoProvided: true })` / `providedIn: 'root'` | `service({ setup })` |
| `injectionToken<T>({})` | `service<T>()` or `context<T>()` |
| `injectionToken.multi(...)` | `service.multi<T>()` (bootstrap only) |
| `provide(Class, () => new Class(inject(A)))` | `service`/`context` with `injects: { a: A }` |
| `inject(X)` in setup, fields, factories, helpers | `injects: { x: X }`, or a parameter |
| `inject(X, { optional: true })` | `optional(X)` |
| `inject(X, { skipSelf: true })` | `parent` in a context's `setup` |
| `self` / `host` modifiers | not supported |
| `inject(ParentComponent)` / `inject(Directive)` | a context provided by the parent |
| Functional guard / interceptor calling `inject()` | a service whose value is the function |
| `Injector` / `runInInjectionContext` | not supported |
| `DestroyRef` | `onDestroy(fn)` during `setup` (§6) |
| `ElementRef` | `host` in a directive's `setup` |
| `ChangeDetectorRef`, `ViewContainerRef`, `Renderer2` | not needed with signals and `createComponent` |

## 9. Prior art and trade-offs

The model is established outside frontend: Dagger/Hilt (compile-time graph,
UI-tree scopes, singleton-cannot-depend-on-scoped as a compile error), Needle
(components declare dependencies verified against ancestors), Effect-TS and
ZIO (requirements tracked in types), and source-generated .NET containers.
AngularJS `$inject` arrays and Angular constructor parameters also declared
dependencies; `inject()` was the departure.

Lost or reduced, compared with current Angular:

| Capability | Replacement |
|:---|:---|
| Lazy or conditional injection | `optional(X)`, a lazy getter on a service |
| Per-feature service overrides (lazy-route environment injectors) | Model it as a context |
| Multi providers below bootstrap | An aggregating service, or a context holding a list |
| Runtime plugins / module federation with unknown dependencies | An explicit boundary: an abstract service or context at the entry point |
| `injectX()` helper composition | Plain functions with dependency parameters |
| Compatibility with libraries calling `inject()` internally | A bridge layer; outside this proposal |

## 10. Required behavioral checks

| Scenario | Required result |
| :--- | :--- |
| Two components inject the same service | Same instance; created on first use |
| Two SSR requests inject the same service | Distinct instances per request |
| Service injects a context | Static error |
| Service listed in component or route `providers` | Static error |
| Abstract service not provided at bootstrap | Static error naming the entry point |
| Component provides and injects the same context | Receives its own instance |
| Context reads `parent` | The nearest instance above its provision point, or `undefined` |
| Context names itself in `injects` | Static error |
| Nested providers of the same context | Nearest provider wins |
| Fragment rendered by another component | Resolves contexts at its definition site |
| Route `providers` with child routes | One instance shared by child routes; destroyed when the subtree deactivates |
| `overlay.open` without a required context | Type error listing the missing contexts |
| Input-driven provider, input changes | Factory not re-run; signal contents update |
| `@if` view destroyed and recreated | Context instances and their effects disposed; fresh instances created |
| `multi` contributions | Collected in bootstrap order; `[]` when none |
| Missing context with the path check disabled | Dev-mode error at creation, naming the path |
