# Declared Dependencies

Components, directives, derivations, and factories declare what they inject as
data. Two kinds of dependency exist: app-wide `service`s and tree-scoped
`context`s. There is no `inject()` function in user code, so the dependency graph
is statically known.

> Status: proposal. This would replace `injectionToken`, `inject`, and `provide`
> in `types/ng-types.ts` §11–§13 and the readme's DI section; it is not
> implemented. It also extends the component, directive, and derivation
> signatures in `types/ng-types.ts` §8–§10 with `injects`, and supersedes the
> DI-specific provider rules in `types/ng-dsl-type-checking-spec.md` as described
> in §7. The existing readme, types, and experimental runtime sketches still
> describe the baseline API. Fragment resolution and fragment-related `requires`
> checking remain open design questions; §§5 and 7 are provisional on those
> points. `MUST` and `MUST NOT` below identify required behavior.

## 1. Surface

```ts
service({ injects?, setup })      // app singleton, created on first use
service<T>()                      // abstract service: bootstrap must provide it
service.multi<T>()                // contributions collected into T[] (bootstrap only)

context({ injects?, setup? })     // tree-scoped; setup is the default factory
context<T>()                      // abstract context: provide a factory or implementation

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
| Component `providers` | Component instance | The component itself, same-node directives, and its template subtree |
| Directive `providers` | Directive instance | The directive itself, same-node declarations, and the host element's subtree |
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

- `provide(C)` on an abstract context is an error. Supply a factory or a concrete
  context implementation.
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

Services always resolve from the application's service registry: an explicit
bootstrap binding wins over the service's own `setup`. A service's dependencies
resolve there too, regardless of which declaration first requests it.

A component's or directive's context `injects` resolve in this order; the first
match wins:

1. its own `providers`;
2. providers of directives on the same element;
3. ancestor components and directives along the render tree;
4. route `providers`, innermost first;
5. bootstrap `providers`;

For a directive, step 1 is its own `providers`; step 2 includes the component
and other directives on its host node. A derivation starts at its enclosing
template location and has no providers of its own.

A context MUST NOT be registered more than once on the same logical host node,
including across a component and its directives. For a native-root component,
this includes both call-site directives and directives on its native root.
Conflicts are errors, so lookup never depends on directive setup order. A
context's `parent` lookup skips the entire current host node and starts at its
ancestor; route and bootstrap provision points similarly start outside their
own scope.

The provider layout for the whole host node MUST be known before dependency
resolution. Before a provider is instantiated, its declaring component or
directive's inputs MUST be seeded and its provider callback completed. Lookup
MUST NOT treat a known but not-yet-ready provider as absent or fall back to an
ancestor. Creation follows these prerequisites; a dependency on unfinished
setup needed to compute an input seed is an initialization-cycle error. This
also covers root-local directive inputs that capture component setup locals.
Provider callbacks retain the baseline inputs-only, synchronous,
once-per-instance contract, without injection context or reactive tracking.

Fragments resolve at their **definition site**, not where they are rendered.
This keeps Angular's existing behavior for `ng-template` and keeps resolution
statically determinable.

`provide(X, Impl)` requires `Impl` to be the same kind as `X` and its value to be
assignable to `X`'s value. For `service.multi<T>()`, each contribution's value
MUST be assignable to `T`; the collected value is `T[]`.
The selected implementation supplies its own declared `injects`; `X`'s default
factory and dependencies are not also run. A service replacement resolves
`Impl` through the application registry and shares its cached instance. A
context replacement uses `Impl`'s default factory at `X`'s provision point,
requires `Impl` to have a `setup`, and does not also register the `Impl` token.
`parent` lookup is keyed by token for `provide(C)`: the nearest ancestor
registration of `C`, whatever factory created it. For a context replacement it
is keyed by implementation identity: the nearest ancestor instance created by
`Impl`'s default factory, whether registered by `provide(Impl)` or by
`provide(Y, Impl)` for any token `Y`. Ancestor instances of `X` created by other
factories are skipped. This preserves that setup's declared parent type. Both
lookups follow the host-node and scope rules above.
`provide(X, (deps) => value)` receives exactly `X`'s declared `injects`.
Providing the same context twice at one provision point is an error.
Duplicate bindings for a non-multi service in the effective bootstrap list are
also errors; a test harness replaces the selected binding before graph checking.

## 6. Lifetime and the implicit owner

Every instance is destroyed with its provision point: services with the
application, contexts with their bootstrap, route, component, directive, or
created view. Destruction MUST dispose effects and subscriptions owned by the
instance's `setup` or custom provider factory.

The framework keeps an implicit lifecycle owner during synchronous execution of
`setup` and custom provider factories, so `effect`,
`toSignal`, `takeUntilDestroyed`, `afterRenderEffect`, and `resource` keep
working without arguments. This owner never selects a dependency; it only ties
cleanup to the instance's lifetime. A factory runs under the owner of its
provision point, never the owner of whichever consumer first requests it.
Each multi factory contribution uses the application lifetime. Resolving a
dependency temporarily enters that dependency's owner and restores the previous
owner on return. Provider-list callbacks do not establish this owner.

`onDestroy(fn)` replaces `DestroyRef`. Like `effect`, it MUST be called during
`setup` or a custom provider factory and registers `fn` with the implicit owner;
a directive's cleanup runs when the directive is destroyed, even if its host
survives.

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
  a context implementation without a default factory; factory parameters not
  matching `X`'s `injects`;
- a context naming itself in `injects`; cycles provable within the file;
- duplicate context registrations within a declaration or on a statically
  known host node.

Static, per entry point:

- abstract services reachable in the effective graph but not provided at
  bootstrap;
- duplicate non-multi service bindings; context conflicts on host nodes after
  combining component, root-local, and call-site directive registrations;
- cycles in the effective dependency graph after selecting bootstrap/test
  bindings, context implementations, and multi contributions;
- `overlay.open` / `createComponent` / test harness `providers` missing a
  context the target requires (typed via `requires`, below).

The effective graph includes the selected implementation's dependencies for
`provide(X, Impl)`, and `X`'s declared dependencies for a custom factory. Context
edges resolve at their actual provision points; repeated declarations at
different points are distinct instances. For example, an abstract service `A`,
a service `B` injecting `A`, and `provide(A, B)` form a cycle even though their
declarations alone are acyclic. Whole-graph checking MUST catch it. Optional
dependencies still participate in cycle checking when a binding is present.

For this experiment, `PROVIDERS-STATIC` (D007) retains its inline callback,
array-literal, fixed registration count/order, and inputs-only requirements.
Its accepted tokens become module-level `service`/`context` declarations in
place of class and injection-token declarations. The second argument may be a
direct implementation reference as well as a factory; the selected form and
implementation identity MUST be statically known. Factories remain ordinary
TypeScript and may capture input signals. The `bindings`, `rootNode`, `host`,
and template-return rules are unchanged. The additional `injects` shape and
setup-argument rules are defined in §4.

Path check — a context injected but not provided on some path to the
declaration. A missing `optional(C)` resolves to `undefined` instead of failing
the check. If `C` is provided, its dependencies are still checked. It is static
when three conditions hold:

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
`optional`, by the declaration, its template subtree, or the factories selected
for the contexts it provides, minus those provided along the way. A selected
factory's dependencies are the implementation's `injects` for
`provide(X, Impl)`, and `X`'s `injects` for `provide(X)` or a custom factory,
as in the effective graph above.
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
| `DestroyRef` | `onDestroy(fn)` during `setup` or a custom provider factory (§6) |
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
| Directive provides and injects a context | Receives its own instance; peers can resolve it after all registrations are published |
| Component and/or directives provide the same context on one host node | Static error, including combined call-site and native-root directives |
| A provider needs an input seed that depends on setup waiting for that provider | Initialization-cycle error; no fallback to an ancestor provider |
| Context reads `parent` | The nearest instance above its provision point, or `undefined` |
| Nested `provide(X, Impl)` reads `parent` | The nearest ancestor instance created by `Impl`'s default factory, under any token; ancestor `X` instances from other factories are skipped |
| Context names itself in `injects` | Static error |
| Nested providers of the same context | Nearest provider wins |
| Fragment rendered by another component | Resolves contexts at its definition site |
| Route `providers` with child routes | One instance shared by child routes; destroyed when the subtree deactivates |
| `overlay.open` without a required context | Type error listing the missing contexts |
| Input-driven provider, input changes | Factory not re-run; signal contents update |
| `@if` view destroyed and recreated | Context instances and their effects disposed; fresh instances created |
| `multi` contributions | Collected in bootstrap order; `[]` when none |
| `provide(A, B)` where service `B` injects `A` | Entry-point cycle error after applying bindings |
| Service replacement and direct injection of its implementation | Same cached implementation instance |
| Custom provider factory creates an effect or registers `onDestroy` | Cleanup follows the provider's provision point, independent of its first consumer |
| Missing context with the path check disabled | Dev-mode error at creation, naming the path |
