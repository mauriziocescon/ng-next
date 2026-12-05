import {
  HostAttributeToken,
  InjectionToken,
  type InjectOptions,
  type InputOptionsWithTransform,
  type InputOptionsWithoutTransform,
  type InputSignal,
  type InputSignalWithTransform,
  type ModelOptions,
  type ModelSignal,
  type OutputEmitterRef,
  type Provider,
  type Signal,
} from '@angular/core';

// Legend:
// - Unmarked: the API contract.
// - Emulated compiler check: a rule the .ng compiler enforces anyway (see the
//   D-codes in the spec), mirrored here for plain-tsc feedback; optional and
//   approximate.
// - tsc-only: an inference workaround that a real compiler would not need (§2).

// ────────────────────────────────────────────────────────────────
// 1. TEMPLATE MARKUP
//
// Branded type so the compiler can distinguish a raw template
// return (shorthand) from an object return (full form).
// The AST payload is phantom type metadata: the compiler produces
// TemplateMarkup<TAst> from the DSL, while public APIs can accept
// the default TemplateMarkup alias when they do not inspect the tree.
//
// TemplateAST is nominal and opaque here. The shape of a parsed `@{ }`
// literal is the compiler's concern; this layer only needs a distinct
// token so a specific markup type cannot be mistaken for the generic
// one.
// ────────────────────────────────────────────────────────────────

declare const TEMPLATE: unique symbol;
declare const TEMPLATE_AST: unique symbol;
declare const TEMPLATE_AST_BRAND: unique symbol;

export interface TemplateAST {
  readonly [TEMPLATE_AST_BRAND]: true;
}

export type TemplateMarkup<TAst extends TemplateAST = TemplateAST> = {
  readonly [TEMPLATE]: true;
  readonly [TEMPLATE_AST]: TAst;
};

export type TemplateAstOf<T extends TemplateMarkup> =
  T extends TemplateMarkup<infer TAst> ? TAst : never;

// ────────────────────────────────────────────────────────────────
// 2. INFERENCE SCAFFOLDING (plain tsc only)
//
// This section exists so that plain TypeScript infers the
// contract from a config object literal. A real .ng compiler reads `bindings`
// statically and would not need any of it. Each piece guards a specific
// inference failure and has regression tests in ng-types.spec.ts.
//
// - BindingDecl / input / model: Angular's own overloads, re-declared to
//   return an intersection. TypeScript's first inference pass skips generic
//   calls returning a callable type, so `bindings: { a: input(0) }` would
//   otherwise widen B to its constraint. Unbrand strips the brand wherever a
//   binding value is handed to user code. The one part that is contract, not
//   scaffolding: the brand records required-ness, which Angular's InputSignal
//   erases (spec §3.5). A real compiler would carry that as metadata instead.
// - ValidateDirectiveBindings: an identity mapping, but not a no-op. Without
//   it, the bare constraint becomes the contextual type and untyped
//   primitives infer `any`.
// - DECLARATION: a brand on every declaration instance, so `generic`'s
//   constraint gives return-type inference nothing to flow back into the
//   inner declaration.
// ────────────────────────────────────────────────────────────────

declare const BINDING: unique symbol;

export type BindingDecl<S, Required extends boolean> = S & {
  readonly [BINDING]: { readonly signal: S; readonly required: Required };
};

type Unbrand<V> = V extends {
  readonly [BINDING]: { readonly signal: infer S };
}
  ? S
  : V;

export interface InputFunction {
  <T>(): BindingDecl<InputSignal<T | undefined>, false>;
  <T>(
    initialValue: T,
    opts?: InputOptionsWithoutTransform<T>,
  ): BindingDecl<InputSignal<T>, false>;
  <T>(
    initialValue: undefined,
    opts: InputOptionsWithoutTransform<T>,
  ): BindingDecl<InputSignal<T | undefined>, false>;
  <T, TransformT>(
    initialValue: T,
    opts: InputOptionsWithTransform<T, TransformT>,
  ): BindingDecl<InputSignalWithTransform<T, TransformT>, false>;
  <T, TransformT>(
    initialValue: undefined,
    opts: InputOptionsWithTransform<T | undefined, TransformT>,
  ): BindingDecl<InputSignalWithTransform<T | undefined, TransformT>, false>;
  <T>(
    initialValue: T,
    opts: InputOptionsWithTransform<T, unknown>,
  ): BindingDecl<InputSignalWithTransform<T, unknown>, false>;
  <T>(
    initialValue: undefined,
    opts: InputOptionsWithTransform<T | undefined, unknown>,
  ): BindingDecl<InputSignalWithTransform<T | undefined, unknown>, false>;
  required: {
    <T>(opts?: InputOptionsWithoutTransform<T>): BindingDecl<InputSignal<T>, true>;
    <T, TransformT>(
      opts: InputOptionsWithTransform<T, TransformT>,
    ): BindingDecl<InputSignalWithTransform<T, TransformT>, true>;
  };
}

export declare const input: InputFunction;

export interface ModelFunction {
  <T>(): BindingDecl<ModelSignal<T | undefined>, false>;
  <T>(initialValue: T, opts?: ModelOptions): BindingDecl<ModelSignal<T>, false>;
  required: {
    <T>(opts?: ModelOptions): BindingDecl<ModelSignal<T>, true>;
  };
}

export declare const model: ModelFunction;

type ValidateDirectiveBindings<
  B extends Record<string, DirectiveBindingValue>,
> = {
  [K in keyof B]: B[K];
};

declare const DECLARATION: unique symbol;

type Declaration = { readonly [DECLARATION]: true };

// ────────────────────────────────────────────────────────────────
// 3. BRANDED BINDING TYPES
//
// These do not exist in Angular today. They use unique symbols
// so TypeScript treats each as a distinct nominal type rather
// than a plain object.
//
// Emulated compiler checks: FragmentSignatureProblem (and its helpers), ElementError.
// ────────────────────────────────────────────────────────────────

declare const FRAGMENT: unique symbol;
declare const FRAGMENT_OPTIONAL: unique symbol;
declare const FRAGMENT_REQUIRED: unique symbol;
declare const FRAGMENT_SOURCE: unique symbol;

export type FragmentSignature = (...args: any[]) => void;

declare const MISSING_FRAGMENT_SIGNATURE: unique symbol;
type MissingFragmentSignature = FragmentSignature & {
  readonly [MISSING_FRAGMENT_SIGNATURE]: true;
};

type FragmentParamsAreFixed<P extends unknown[]> =
  number extends P['length']
    ? false // rest parameter
    : [P['length']] extends [Required<P>['length']]
      ? true
      : false; // optional parameter

declare const FRAGMENT_SIGNATURE_ERROR: unique symbol;
export type FragmentSignatureError<Message extends string> = {
  readonly [FRAGMENT_SIGNATURE_ERROR]: Message;
};

type FragmentSignatureProblem<F extends FragmentSignature> =
  [F] extends [MissingFragmentSignature]
    ? FragmentSignatureError<'fragment signature required: write fragment<() => void>() or fragment<(item: Item) => void>()'>
    : [ReturnType<F>] extends [void]
      ? FragmentParamsAreFixed<Parameters<F>> extends true
        ? never
        : FragmentSignatureError<'fragment parameters cannot be optional or rest'>
      : FragmentSignatureError<'fragment signature must return void'>;

type CheckedFragmentBinding<F extends FragmentSignature, Binding> =
  [FragmentSignatureProblem<F>] extends [never]
    ? Binding
    : FragmentSignatureProblem<F>;

export type Fragment<F extends FragmentSignature> = {
  (...args: Parameters<F>): TemplateMarkup;
  readonly [FRAGMENT_SOURCE]: true;
};

export type OptionalFragmentBinding<F extends FragmentSignature> = {
  readonly [FRAGMENT]: F;
  readonly [FRAGMENT_OPTIONAL]: true;
};
export type RequiredFragmentBinding<F extends FragmentSignature> = {
  readonly [FRAGMENT]: F;
  readonly [FRAGMENT_REQUIRED]: true;
};
export type FragmentBinding<F extends FragmentSignature> =
  | OptionalFragmentBinding<F>
  | RequiredFragmentBinding<F>;

export declare function fragment<
  F extends FragmentSignature = MissingFragmentSignature,
>(): CheckedFragmentBinding<F, OptionalFragmentBinding<F>>;
export declare namespace fragment {
  export function required<
    F extends FragmentSignature = MissingFragmentSignature,
  >(): CheckedFragmentBinding<F, RequiredFragmentBinding<F>>;
}

declare const ELEMENT: unique symbol;

export type ElementBinding<T extends HTMLElement | SVGElement> = {
  readonly [ELEMENT]: T;
};

declare const ELEMENT_ERROR: unique symbol;
export type ElementError<Message extends string> = {
  readonly [ELEMENT_ERROR]: Message;
};

export declare function element<T extends HTMLElement | SVGElement>(): [
  T,
] extends [never]
  ? ElementError<'element<never>() is not a root type: omit rootNode for the RootNode default'>
  : ElementBinding<T>;

// ────────────────────────────────────────────────────────────────
// 4. REF
//
// Read-only signal populated by the framework. Extends Signal<T>
// with a branded symbol so the template compiler can distinguish
// ref targets from regular signals.
//
// Also used as the directive host declaration: host: ref<H>().
// ────────────────────────────────────────────────────────────────

declare const REF: unique symbol;

export interface Ref<T> extends Signal<T> {
  readonly [REF]: true;
}

// ────────────────────────────────────────────────────────────────
// 5. BINDING SURFACES
//
// One constraint per surface, each narrowed further by a mapped validator
// that names the offending key (mapping it to `never`). Components and
// directives accept every binding kind; derivations accept inputs only, and
// their validator additionally rejects models (ModelSignal ⊑ InputSignal).
// - Component: ValidateComponentBindings — reserves `children` / `ref`
// - Directive: ValidateDirectiveBindings — identity mapping (all four kinds
//   allowed, no reserved names); keeps untyped primitives from inferring `any`
// - Derivation: ValidateDerivationBindings — inputs only
//
// The three aliases are exported so consumers can write the interface
// conformance checks of `satisfies` against the right surface, e.g.
// `satisfies Sortable & Record<string, ComponentBindingValue>`.
// ────────────────────────────────────────────────────────────────

type AnyBindingValue =
  | InputSignal<any>
  | ModelSignal<any>
  | OutputEmitterRef<any>
  | FragmentBinding<any>;

export type DirectiveBindingValue = AnyBindingValue;
export type ComponentBindingValue = AnyBindingValue;
// Inputs only. InputSignal also covers ModelSignal (a subtype), so the
// derivation validator still rejects models by key.
export type DerivationBindingValue = InputSignal<any>;

// ────────────────────────────────────────────────────────────────
// 6. INSTANCE TYPES & SHARED HELPERS
//
// ComponentInstance carries bindings + expose + template markup + the declared
// root type R. DirectiveInstance mirrors this: it carries a host type H, which
// is a DirectiveHostType, i.e. `HTMLElement | SVGElement | RootNode`.
//
// Every component has a root type R. Omit `rootNode` and R defaults to
// RootNode; set it to element<HTMLElement>() (or a subtype, or element<SVGElement>()
// / an SVG subtype) and R becomes that native element type. Directive-host
// compatibility is ordinary TypeScript
// assignability: a directive with host H fits a component when the component's
// root R is assignable to H (equivalently, `R extends DirectiveHost`).
// The template compiler checks the actual native root against R at declaration
// time. Call-site compatibility uses R, even when the actual root is narrower.
//
// ExposeOf<T> works for components and directives thanks to structural match
// on EXPOSE. ComponentTemplateOf<T> exposes the template markup metadata and
// ComponentRootOf<C> exposes the declared root type that component(...)
// inferred from rootNode (or defaulted to RootNode when omitted).
//
// InputsOnly<B> filters a bindings record to InputSignal keys
// only (excluding ModelSignal, which extends InputSignal in
// Angular's type hierarchy) and unwraps their BindingDecl brand.
// Used by `providers`.
//
// Emulated compiler checks: ValidateComponentBindings. tsc-only: StoredRoot.
// ────────────────────────────────────────────────────────────────

declare const ROOT_NODE: unique symbol;

export interface RootNode {
  readonly [ROOT_NODE]: true;
}

export type DirectiveHostType = HTMLElement | SVGElement | RootNode;

export declare function isRootNode(
  host: DirectiveHostType,
): host is RootNode;

declare const BINDINGS: unique symbol;
declare const EXPOSE: unique symbol;
declare const COMPONENT_TEMPLATE: unique symbol;
declare const COMPONENT_ROOT: unique symbol;
declare const HOST: unique symbol;

export type ComponentInstance<
  B,
  E = void,
  TMarkup extends TemplateMarkup = TemplateMarkup,
  R extends DirectiveHostType = RootNode,
> = {
  readonly [DECLARATION]: true;
  readonly [BINDINGS]: B;
  readonly [EXPOSE]: E;
  readonly [COMPONENT_TEMPLATE]: TMarkup;
  readonly [COMPONENT_ROOT]: R;
};

export type DirectiveInstance<H extends DirectiveHostType, B, E = void> = {
  readonly [HOST]: H;
  readonly [DECLARATION]: true;
  readonly [BINDINGS]: B;
  readonly [EXPOSE]: E;
};

type ExposeOf<T> =
  DeclarationOf<T> extends { readonly [EXPOSE]: infer E } ? E : never;

// A declaration without expose reads as undefined, through ref() and inject().
type ExposedValue<T> = [ExposeOf<T>] extends [void] ? undefined : ExposeOf<T>;

// A component, or a generic component (§14) read through DeclarationOf.
type AnyComponent =
  | ComponentInstance<any, any, any, any>
  | GenericDeclaration<() => ComponentInstance<any, any, any, any>>;

type AnyDirective =
  | DirectiveInstance<any, any, any>
  | GenericDeclaration<() => DirectiveInstance<any, any, any>>;

export type ComponentTemplateOf<T extends AnyComponent> =
  DeclarationOf<T> extends { readonly [COMPONENT_TEMPLATE]: infer TMarkup }
    ? TMarkup
    : never;

export type ComponentRootOf<C extends AnyComponent> =
  DeclarationOf<C> extends { readonly [COMPONENT_ROOT]: infer R } ? R : never;

type StoredRoot<R> = [R] extends [never] ? RootNode : R;

type InputKeys<B> = {
  [K in keyof B]: B[K] extends ModelSignal<any>
    ? never
    : B[K] extends InputSignal<any>
      ? K
      : never;
}[keyof B];

type InputsOnly<B> = { [K in InputKeys<B>]: Unbrand<B[K]> };

type SetupBindingValue<V> =
  V extends RequiredFragmentBinding<infer F extends FragmentSignature>
    ? Signal<Fragment<F>>
    : V extends OptionalFragmentBinding<infer F extends FragmentSignature>
      ? Signal<Fragment<F> | undefined>
      : Unbrand<V>;

type SetupBindings<B> = {
  [K in keyof B]: SetupBindingValue<B[K]>;
};

type ValidateComponentBindings<
  B extends Record<string, ComponentBindingValue>,
> = {
  [K in keyof B]: K extends 'ref'
    ? never
    : K extends 'children'
      ? B[K] extends FragmentBinding<() => void>
        ? B[K]
        : never
      : B[K];
};

// ────────────────────────────────────────────────────────────────
// 7. REF UTILITIES
//
// ref()  — single instance, resolves after afterNextRender.
// refMany() — multiple instances (e.g. inside @for).
//
// Each has overloads for native elements, components, and
// directives. The expose type is inferred from the target.
//
// Type resolution rules:
//   - Native element (ref<H>()): the template compiler checks
//     ref={x} against the tag's IntrinsicElements entry by
//     assignability: <div ref={el}> accepts Ref<HTMLDivElement> and
//     any broader element ref (Ref<HTMLElement>), never a narrower one.
//   - Component (ref<typeof Comp>()): resolves to
//     Signal<expose | undefined>, where expose is inferred from the
//     component's setup return. typeof is required because const
//     declarations only exist in the value namespace.
//   - Directive (ref<typeof dir>()): resolves to
//     Signal<expose | undefined>, where expose is the directive's
//     setup() return value.
//   - refMany<typeof Type>(): collects multiple instances
//     (e.g. inside @for) into Signal<expose[]>.
//   - refMany<H>(): collects multiple native element instances
//     into Signal<H[]>.
//   - Generic declarations (§14): ref<typeof Select<User>>() reads
//     the instantiated expose; ref<typeof Select>() reads it at the
//     type parameters' constraints.
// ────────────────────────────────────────────────────────────────

export declare function ref<H extends DirectiveHostType>(): Ref<H | undefined>;
// Component or Directive (expose inferred from type parameter)
export declare function ref<T extends AnyComponent | AnyDirective>(): Ref<
  ExposedValue<T> | undefined
>;

export declare function refMany<H extends DirectiveHostType>(): Ref<H[]>;
// Component or Directive (expose inferred from type parameter)
export declare function refMany<T extends AnyComponent | AnyDirective>(): Ref<
  ExposeOf<T> extends void ? [] : ExposeOf<T>[]
>;

// ────────────────────────────────────────────────────────────────
// 8. COMPONENT
//
// setup returns TemplateMarkup directly or { template, expose? }. The object
// form is exact: any other key is a type error (D008). E and TMarkup are read
// off the inferred return S (SetupExposeOf / SetupTemplateOf).
//
// component(...) declares every component. `bindings` is the public API;
// setup receives those binding objects; providers receive inputs only.
//
// `rootNode` declares the component's root node, typed via element<...>(). Its
// value is an ElementBinding<R> where R is a native element type, e.g.
// element<HTMLElement>() / any HTMLElement subtype, or element<SVGElement>() /
// any SVGElement subtype.
// RootNode is not a declarable root: element<RootNode>() and
// element<HTMLElement | RootNode>() are rejected. Omitting the key defaults the
// component root to RootNode; declaring element<HTMLElement>() (or a subtype, or
// an SVG element) gives the component a native element root.
// The template compiler requires the actual root element type to be assignable
// to the declared R. This is a template judgment, not a check performed
// by these TypeScript overloads, because TemplateAST is opaque here.
//
// The declaration is never visible to setup, but the declared root type R
// is inferred and carried in ComponentInstance so consumers can read it via ComponentRootOf.
//
// Static analyzability is a compiler rule, not a type: these overloads
// accept component(config) and spreads, but the compiler requires a
// module-level const initialized with an inline config, inline
// bindings/setup, and a literal providers list. The same applies to
// directive(...) and derivation(...).
//
// Emulated compiler checks: ExactSetupReturn, SyncDirectiveSetupReturn (used in §9).
// ────────────────────────────────────────────────────────────────

type SetupReturn =
  | TemplateMarkup // shorthand: raw template
  | { template: TemplateMarkup; expose?: unknown }; // full form

declare const SETUP_RETURN_ERROR: unique symbol;
export type SetupReturnError<Message extends string> = {
  readonly [SETUP_RETURN_ERROR]: Message;
};

type ExactSetupReturn<S> = S extends TemplateMarkup
  ? S
  : S & {
      [K in Exclude<keyof S, 'template' | 'expose'>]: SetupReturnError<'setup may return only { template } or { template, expose }'>;
    };

// `expose?: infer E` also matches an optional expose (inferring E without
// undefined); the keyof check keeps { template } (no expose key) at void.
type SetupExposeOf<S> = S extends { expose?: infer E }
  ? 'expose' extends keyof S
    ? E
    : void
  : void;
type SetupTemplateOf<S> = S extends TemplateMarkup
  ? S
  : S extends { template: infer M extends TemplateMarkup }
    ? M
    : never;

// Every value except a thenable. A constraint rather than a conditional on E:
// a conditional stays deferred for a type parameter return (setup returning a
// T from generic(<T extends string>() => ...)), while a constraint is checked
// through T's own constraint. An unconstrained T is rejected: it may be a Promise.
// Only a callable `then` makes a thenable, so `then` may hold any non-function
// value; functions are told apart from plain objects by their `call` member.
// `object & { then?: ... }` instead of `{ then?: ... }` avoids the weak type
// check, which would reject any object without a `then` key.
type Primitive = string | number | boolean | bigint | symbol | null | undefined;

type SyncDirectiveSetupReturn =
  | Primitive
  | void
  | (object & {
      readonly then?: Primitive | (object & { readonly call?: never });
    });

// With bindings
export declare function component<
  B extends Record<string, ComponentBindingValue>,
  S extends SetupReturn,
  R extends HTMLElement | SVGElement = never,
>(
  config: {
    bindings: B & ValidateComponentBindings<B>;
    rootNode?: ElementBinding<R>;
    setup: (bindings: SetupBindings<B>) => ExactSetupReturn<S>;
    providers?: (inputs: InputsOnly<B>) => Provider[];
    style?: string;
    styleUrl?: string;
  },
): ComponentInstance<B, SetupExposeOf<S>, SetupTemplateOf<S>, StoredRoot<R>>;

// No bindings
export declare function component<
  S extends SetupReturn,
  R extends HTMLElement | SVGElement = never,
>(config: {
  bindings?: never;
  rootNode?: ElementBinding<R>;
  setup: () => ExactSetupReturn<S>;
  providers?: () => Provider[];
  style?: string;
  styleUrl?: string;
}): ComponentInstance<{}, SetupExposeOf<S>, SetupTemplateOf<S>, StoredRoot<R>>;

// ────────────────────────────────────────────────────────────────
// 9. DIRECTIVE
//
// Single-call, all generics inferred:
//   H from host, B from bindings, E from setup return.
//
// host is a separate config property — not a binding — because
// it is framework-provided context, not something the consumer
// can bind to. setup receives bindings as the first argument and
// { host } as the second. Like components, directives can declare
// providers; their callback receives inputs only, not host or expose.
// setup must be synchronous: it runs in the injection context, so an
// async setup (a PromiseLike return) is a type error (D008).
// ────────────────────────────────────────────────────────────────

// With bindings
export declare function directive<
  H extends DirectiveHostType,
  B extends Record<string, DirectiveBindingValue>,
  E extends SyncDirectiveSetupReturn = void,
>(config: {
  host: Ref<H | undefined>;
  bindings: B & ValidateDirectiveBindings<B>;
  setup: (
    bindings: SetupBindings<B>,
    context: { host: Ref<H | undefined> },
  ) => E;
  providers?: (inputs: InputsOnly<B>) => Provider[];
}): DirectiveInstance<H, B, E>;

// No bindings
export declare function directive<
  H extends DirectiveHostType,
  E extends SyncDirectiveSetupReturn = void,
>(config: {
  host: Ref<H | undefined>;
  bindings?: never;
  providers?: () => Provider[];
  setup: (
    bindings: {},
    context: { host: Ref<H | undefined> },
  ) => E;
}): DirectiveInstance<H, {}, E>;

// ────────────────────────────────────────────────────────────────
// 10. DERIVATION
//
// Template-scoped reactive computation. Only InputSignal bindings
// are allowed (no host, no outputs, no models — a derivation has
// no DOM surface). setup must return Signal<T>.
//
// Scoped like @let — the name is not accessible outside the block
// it is declared in. Lifetime matches a pure pipe: created when
// the enclosing embedded view is created, destroyed when that view
// is destroyed, recomputed (not recreated) when signal inputs
// change. In a @for loop each iteration owns an independent
// instance with its own injection context.
//
// Emulated compiler checks: ValidateDerivationBindings.
// ────────────────────────────────────────────────────────────────

declare const RESULT: unique symbol;

export type DerivationInstance<B, T> = {
  readonly [DECLARATION]: true;
  readonly [BINDINGS]: B;
  readonly [RESULT]: T;
};

type ValidateDerivationBindings<
  B extends Record<string, DerivationBindingValue>,
> = {
  [K in keyof B]: B[K] extends ModelSignal<any> ? never : B[K];
};

export declare function derivation<
  B extends Record<string, DerivationBindingValue>,
  T,
>(config: {
  bindings: B & ValidateDerivationBindings<B>;
  setup: (bindings: SetupBindings<B>) => Signal<T>;
}): DerivationInstance<B, T>;

// No bindings
export declare function derivation<T>(config: {
  bindings?: never;
  setup: () => Signal<T>;
}): DerivationInstance<{}, T>;

// ────────────────────────────────────────────────────────────────
// 11. INJECTION TOKEN
//
// Branded DI tokens whose value types are derived from the token itself.
//
// DiTokenContract<Injects, Provides> is the internal source of
// truth for both injection and provider factory typing:
//   - Injects  is the value returned by inject(token)
//   - Provides is the value contributed by provide(token, factory)
//
// Single-value token:
//   DiToken<T> injects T and explicit providers contribute T.
//
// Multi-value token:
//   DiMultiToken<T> injects T[] and each provider contributes one T.
//
// Factory-bearing tokens are eligible for the provide(token)
// shorthand. Tokens without a factory must use provide(token, factory).
//
// autoProvided: true is only valid for single-value tokens with a
// factory. It registers that factory once at root scope.
// ────────────────────────────────────────────────────────────────

declare const TOKEN_INJECTS: unique symbol;
declare const TOKEN_PROVIDES: unique symbol;
declare const TOKEN_MULTI: unique symbol;
declare const TOKEN_WITH_FACTORY: unique symbol;

interface DiTokenContract<Injects, Provides> {
  readonly [TOKEN_INJECTS]: Injects;
  readonly [TOKEN_PROVIDES]: Provides;
}

export interface DiToken<T> extends DiTokenContract<T, T> {}

export interface DiMultiToken<T>
  extends DiTokenContract<T[], T> {
  readonly [TOKEN_MULTI]: T;
}

interface DiTokenWithFactory<T> extends DiToken<T> {
  readonly [TOKEN_WITH_FACTORY]: true;
}

interface DiMultiTokenWithFactory<T> extends DiMultiToken<T> {
  readonly [TOKEN_WITH_FACTORY]: true;
}

interface DiMultiTokenWithFactoryConfig<T> {
  debugName?: string;
  factory: () => T;
}

interface DiTokenWithFactoryConfig<T> {
  debugName?: string;
  factory: () => T;
  autoProvided?: boolean;
  multi?: never;
}

interface DiMultiTokenBaseConfig {
  debugName?: string;
}

interface DiTokenBaseConfig {
  debugName?: string;
  autoProvided?: false;
  multi?: never;
}

export declare function injectionToken<T>(
  config: DiTokenWithFactoryConfig<T>,
): DiTokenWithFactory<T>;
export declare function injectionToken<T>(
  config?: DiTokenBaseConfig,
): DiToken<T>;

export declare namespace injectionToken {
  function multi<T>(
    config: DiMultiTokenWithFactoryConfig<T>,
  ): DiMultiTokenWithFactory<T>;
  function multi<T>(
    config?: DiMultiTokenBaseConfig,
  ): DiMultiToken<T>;
}

// ────────────────────────────────────────────────────────────────
// 12. INJECT
//
// Strict token-derived injection. The generic parameter is the token
// type, not the injected value type, so inject<string>(token) is
// rejected.
//
// Result mapping:
//   inject(Component) → component expose type (undefined without expose)
//   inject(Directive) → directive expose type (undefined without expose)
//   (generic declarations read at their constraints, §14)
//   inject(DiToken)   → contract Injects type
//   inject(Class)     → class instance
//
// Optional injection follows Angular's native shape:
//   optional: true returns InjectResult<T> | null.
//   optional false/omitted returns InjectResult<T>.
// ────────────────────────────────────────────────────────────────

type AbstractCtor<T = any> = abstract new (...args: any[]) => T;

type StrictInjectionToken =
  | AnyComponent
  | AnyDirective
  | DiTokenContract<any, any>
  | InjectionToken<any>
  | AbstractCtor<any>;

// Distributes over T first, so a union of tokens maps member by member
// (DeclarationOf<T> is not a naked type parameter).
type InjectResult<T> = T extends unknown
  ? T extends AnyComponent | AnyDirective
    ? ExposedValue<T>
    : T extends DiTokenContract<infer V, any>
      ? V
      : T extends InjectionToken<infer V>
        ? V
        : T extends AbstractCtor<infer V>
          ? V
          : never
  : never;

export declare function inject<T extends StrictInjectionToken>(
  token: T,
): InjectResult<T>;
export declare function inject<T extends StrictInjectionToken>(
  token: T,
  options: InjectOptions & { optional?: false },
): InjectResult<T>;
export declare function inject<T extends StrictInjectionToken>(
  token: T,
  options: InjectOptions & { optional: true },
): InjectResult<T> | null;
export declare function inject(token: HostAttributeToken): string;
export declare function inject(
  token: HostAttributeToken,
  options: { optional: true },
): string | null;
export declare function inject(
  token: HostAttributeToken,
  options: { optional: false },
): string;

// ────────────────────────────────────────────────────────────────
// 13. PROVIDE
//
// Provider factory helper with token-derived return typing.
//
// Shorthand form:
//   provide(tokenWithFactory)
//   Uses the factory declared by injectionToken({ factory }) or
//   injectionToken.multi({ factory }). Factory-less tokens and classes
//   are intentionally rejected.
//
// Explicit form:
//   provide(tokenOrClass, factory)
//   Supplies or overrides the provider factory.
//
// The factory return type is the token contract's Provides type:
//   DiToken<T>      providers return T.
//   DiMultiToken<T> providers return one T item, not T[].
//   Class tokens    providers return an instance assignable to the class.
// ────────────────────────────────────────────────────────────────

type ProvideValue<T> =
  T extends DiTokenContract<any, infer V>
    ? V
    : T extends InjectionToken<infer V>
      ? V
      : T extends AbstractCtor<infer V>
        ? V
        : never;

type DiTokenWithAnyFactory = DiTokenContract<any, any> & {
  readonly [TOKEN_WITH_FACTORY]: true;
};

type ExplicitProviderToken =
  | DiTokenContract<any, any>
  | InjectionToken<any>
  | AbstractCtor<any>;

export declare function provide<T extends DiTokenWithAnyFactory>(
  token: T,
): Provider;
export declare function provide<T extends ExplicitProviderToken>(
  token: T,
  factory: () => ProvideValue<T>,
): Provider;

// ────────────────────────────────────────────────────────────────
// 14. GENERIC DECLARATION
//
// generic(<T extends C>() => component({ ... })) declares a generic
// component; directive(...) and derivation(...) work the same way. The
// inner call is an ordinary declaration: every rule of §8–§10 applies to
// it unchanged, and T is in scope everywhere inside it (bindings, setup,
// expose, providers' inputs, a directive's host).
//
// The wrapper is type-only: the compiler unwraps it, so the emitted
// definition is the inner declaration with T erased, exactly as for a
// non-generic declaration. Static rule (a compiler check): a
// module-level const, an inline parameterless arrow with at least one
// type parameter, whose body is a direct declaration call.
//
// The declaration keeps the factory's type, so T can be instantiated at
// the type level with an instantiation expression:
//   ref<typeof Select<User>>()
// An uninstantiated generic (ref<typeof Select>()) reads at T's
// constraint. At template use sites the type checker instantiates T by
// inference from the bound bindings.
//
// Keeping the factory's call signature is what makes `typeof Select<User>`
// work, but it also lets `Select<User>()` type-check. TypeScript cannot strip
// a generic call signature while preserving it for instantiation, so calling a
// generic declaration is rejected by the compiler (D008), not by these types.
// ────────────────────────────────────────────────────────────────

declare const GENERIC: unique symbol;

export type GenericDeclaration<F extends () => Declaration> = F & {
  readonly [GENERIC]: true;
};

export type DeclarationOf<T> = T extends { readonly [GENERIC]: true }
  ? T extends () => infer D
    ? D
    : never
  : T;

export declare function generic<F extends () => Declaration>(
  factory: F,
): GenericDeclaration<F>;
