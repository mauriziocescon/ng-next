import {
  type InputSignal,
  type InputSignalWithTransform,
  type ModelSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
  HostAttributeToken,
  InjectionToken,
  computed,
  output,
  signal,
} from '@angular/core';

import {
  type BindingDecl,
  type ComponentInstance,
  type ComponentBindingValue,
  type ComponentRootOf,
  type ComponentTemplateOf,
  type RootNode,
  type DerivationBindingValue,
  type DerivationInstance,
  type DirectiveHostType,
  type DirectiveInstance,
  type DeclarationOf,
  type FragmentBinding,
  type DiToken,
  type DiMultiToken,
  type Fragment,
  type FragmentSignatureError,
  type OptionalFragmentBinding,
  type Ref,
  type RequiredFragmentBinding,
  type TemplateAST,
  type TemplateAstOf,
  type TemplateMarkup,
  component,
  derivation,
  directive,
  element,
  fragment,
  generic,
  inject,
  injectionToken,
  input,
  isRootNode,
  model,
  provide,
  ref,
  refMany,
} from './ng-types';

declare const tmpl: TemplateMarkup;

interface User {
  id: string;
  name: string;
}
interface Item {
  id: string;
  desc: string;
}

interface SpecificTemplateAST extends TemplateAST {
  readonly __specificTemplate: true;
}

// ────────────────────────────────────────────────────────────────
// TEST HELPERS
//
// This file is compile-time only: most declarations exist solely to
// exercise type contracts and are intentionally not referenced at runtime.
// ────────────────────────────────────────────────────────────────

type IsEqual<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

// ────────────────────────────────────────────────────────────────
// 1. TEMPLATE MARKUP
//
// TemplateMarkup is a branded type — distinct from plain objects.
// ────────────────────────────────────────────────────────────────

const _tmplAssign: TemplateMarkup = tmpl;

declare const specificTmpl: TemplateMarkup<SpecificTemplateAST>;

const _specificTmplAssign: TemplateMarkup = specificTmpl;

type _SpecificTemplateAst = Assert<
  IsEqual<TemplateAstOf<typeof specificTmpl>, SpecificTemplateAST>
>;

// @ts-expect-error generic TemplateMarkup does not carry the specific AST
const _genericTmplNotSpecific: TemplateMarkup<SpecificTemplateAST> = tmpl;

// @ts-expect-error plain object is not TemplateMarkup
const _tmplNotPlain: TemplateMarkup = {};

// ────────────────────────────────────────────────────────────────
// 2. BRANDED BINDING TYPES — fragment nominality
//
// FragmentBinding optional/required forms are distinct.
// ────────────────────────────────────────────────────────────────

type ReqIsOpt =
  RequiredFragmentBinding<() => void> extends OptionalFragmentBinding<() => void>
    ? 'LEAK'
    : 'OK';
const _reqIsOpt: ReqIsOpt = 'OK';

type OptIsReq =
  OptionalFragmentBinding<() => void> extends RequiredFragmentBinding<() => void>
    ? 'LEAK'
    : 'OK';
const _optIsReq: OptIsReq = 'OK';

declare const voidFragmentSource: Fragment<() => void>;
declare const rowFragmentSource: Fragment<(item: Item) => void>;
declare const optionalFragmentDeclaration: OptionalFragmentBinding<() => void>;
declare const requiredFragmentDeclaration: RequiredFragmentBinding<() => void>;

// @ts-expect-error an ordinary function lacks the source brand
const _unbrandedFragment: Fragment<() => void> = () => tmpl;
// @ts-expect-error a declaration descriptor is not a callable source
optionalFragmentDeclaration();
// @ts-expect-error required declarations are not callable sources either
requiredFragmentDeclaration();
// @ts-expect-error source values cannot replace binding declaration metadata
const _sourceAsBinding: ComponentBindingValue = voidFragmentSource;
// @ts-expect-error ordinary signals cannot replace binding declarations
const _signalAsBinding: ComponentBindingValue = signal(voidFragmentSource);

declare const acceptsStringsOrNumbers: Fragment<(value: string | number) => void>;
// Callable source compatibility is contravariant in its arguments.
const _acceptsStringSource: Fragment<(value: string) => void> = acceptsStringsOrNumbers;

// ────────────────────────────────────────────────────────────────
// 3. INTRINSIC ELEMENT HOST CONTRACT
//
// The Angular DSL parser keeps native tag names as template syntax, but the
// type checker resolves them through an IntrinsicElements-like registry.
// These tests model the part of that registry used by directive hosts,
// component root types, and native refs.
// ────────────────────────────────────────────────────────────────

interface TestIntrinsicElements {
  div: HTMLDivElement;
  input: HTMLInputElement;
  button: HTMLButtonElement;
  svg: SVGSVGElement;
  circle: SVGCircleElement;
}

type TestHost<K extends keyof TestIntrinsicElements> = TestIntrinsicElements[K];

// @ts-expect-error an input intrinsic host is not a button host
const _negIntrinsicInputIsNotButton: HTMLButtonElement =
  undefined as unknown as TestHost<'input'>;

// @ts-expect-error an svg intrinsic host is not an html host
const _negIntrinsicSvgIsNotHtml: HTMLElement =
  undefined as unknown as TestHost<'svg'>;

type _ContainerRootIsNotHtml = Assert<
  IsEqual<RootNode extends HTMLElement ? true : false, false>
>;
type _HtmlIsNotContainerRoot = Assert<
  IsEqual<HTMLElement extends RootNode ? true : false, false>
>;
type _ContainerRootIsNotSvg = Assert<
  IsEqual<RootNode extends SVGElement ? true : false, false>
>;
type _SvgIsNotContainerRoot = Assert<
  IsEqual<SVGElement extends RootNode ? true : false, false>
>;

type _HtmlIsHostType = Assert<
  IsEqual<HTMLButtonElement extends DirectiveHostType ? true : false, true>
>;
type _SvgIsHostType = Assert<
  IsEqual<SVGSVGElement extends DirectiveHostType ? true : false, true>
>;
type _ContainerIsHostType = Assert<
  IsEqual<RootNode extends DirectiveHostType ? true : false, true>
>;

// @ts-expect-error a RootNode cannot stand in for a DOM element
const _negContainerAsElement: HTMLElement =
  undefined as unknown as RootNode;
// @ts-expect-error nor the reverse
const _negElementAsContainer: RootNode =
  undefined as unknown as HTMLElement;
// @ts-expect-error a RootNode cannot stand in for an SVG element
const _negContainerAsSvgElement: SVGElement =
  undefined as unknown as RootNode;
// @ts-expect-error nor the reverse
const _negSvgElementAsContainer: RootNode =
  undefined as unknown as SVGElement;

declare const containerHost: RootNode;
// @ts-expect-error RootNode exposes no DOM members
const _negContainerHasNoDomMembers = containerHost.tagName;

declare const someHost: DirectiveHostType;
if (isRootNode(someHost)) {
  type _NarrowedToContainer = Assert<IsEqual<typeof someHost, RootNode>>;
} else {
  type _NarrowedToElement = Assert<
    IsEqual<typeof someHost, HTMLElement | SVGElement>
  >;
  const _tagName: string = someHost.tagName;
}

declare const maybeHost: HTMLElement | RootNode | undefined;
// @ts-expect-error undefined is not a DirectiveHostType
const _negGuardOnMaybeHost = isRootNode(maybeHost);

// ────────────────────────────────────────────────────────────────
// 4. COMPONENT — basics
// ────────────────────────────────────────────────────────────────

const Minimal = component({
  setup: () => tmpl,
});

const StyledWithProviders = component({
  setup: () => tmpl,
  style: `.danger { color: red; }`,
  styleUrl: './my-comp.css',
  providers: () => [],
});

const MinimalFull = component({
  setup: () => ({ template: tmpl }),
});

const SpecificTemplateComponent = component({
  setup: () => specificTmpl,
});

type _SpecificComponentTemplateAst = Assert<
  IsEqual<
    TemplateAstOf<ComponentTemplateOf<typeof SpecificTemplateComponent>>,
    SpecificTemplateAST
  >
>;

const SpecificTemplateFullComponent = component({
  setup: () => ({ template: specificTmpl }),
});

type _SpecificFullComponentTemplateAst = Assert<
  IsEqual<
    TemplateAstOf<ComponentTemplateOf<typeof SpecificTemplateFullComponent>>,
    SpecificTemplateAST
  >
>;

// ────────────────────────────────────────────────────────────────
// 5. COMPONENT — bindings (input, model, output, fragment)
//
// Setup receives raw Angular types: InputSignal, ModelSignal,
// OutputEmitterRef, and read-only signals containing fragment sources.
// The public bindings record keeps input/model declarations wrapped in
// BindingDecl<S, Required>, so required-ness is part of the type.
// ────────────────────────────────────────────────────────────────

type UserDetailBindings = {
  user: BindingDecl<InputSignal<User>, true>;
  email: BindingDecl<ModelSignal<string>, true>;
  makeAdmin: OutputEmitterRef<void>;
  children: OptionalFragmentBinding<() => void>;
};

const UserDetail = component({
  bindings: {
    user: input.required<User>(),
    email: model.required<string>(),
    makeAdmin: output<void>(),
    children: fragment<() => void>(),
  },
  setup: ({ user, email, makeAdmin, children }) => {
    const _u: User = user();
    const _e: string = email();
    const _children: Signal<Fragment<() => void> | undefined> = children;
    type _OptionalFragmentSignal = Assert<
      IsEqual<typeof children, Signal<Fragment<() => void> | undefined>>
    >;
    const _rendered: TemplateMarkup | undefined = children()?.();
    email.set('new');
    makeAdmin.emit();
    return tmpl;
  },
});

type _UserDetailBindingsInferred = Assert<
  IsEqual<
    typeof UserDetail extends ComponentInstance<infer B, any, any>
      ? B
      : never,
    UserDetailBindings
  >
>;

const RequiredChildren = component({
  bindings: {
    children: fragment.required<() => void>(),
  },
  setup: ({ children }) => {
    const _c: Signal<Fragment<() => void>> = children;
    type _RequiredFragmentSignal = Assert<
      IsEqual<typeof children, Signal<Fragment<() => void>>>
    >;
    const _rendered: TemplateMarkup = children()();
    // Read-only required source signals safely fit optional source signals.
    const _optional: Signal<Fragment<() => void> | undefined> = children;
    return tmpl;
  },
});

const FragmentSignalContracts = component({
  bindings: {
    optional: fragment<() => void>(),
    required: fragment.required<() => void>(),
  },
  setup: ({ optional, required }) => {
    const optionalSource: Fragment<() => void> | undefined = optional();
    const requiredSource: Fragment<() => void> = required();
    const optionalMarkup: TemplateMarkup | undefined = optional()?.();
    const requiredMarkup: TemplateMarkup = required()();
    // @ts-expect-error optional source may be absent
    const _optionalAsRequiredSource: Fragment<() => void> = optional();
    // @ts-expect-error optional rendering may produce undefined
    const _optionalAsRequiredMarkup: TemplateMarkup = optional()?.();
    // @ts-expect-error optional receiver signals cannot satisfy required ones
    const _optionalAsRequiredSignal: Signal<Fragment<() => void>> = optional;
    // @ts-expect-error forwarding requires reading the source signal
    const _signalAsSource: Fragment<() => void> = required;
    // @ts-expect-error fragment arguments belong to the inner source call
    required('payload');
    // @ts-expect-error setup receives a read-only signal
    optional.set(voidFragmentSource);
    // @ts-expect-error setup receives a read-only signal
    optional.update(() => voidFragmentSource);
    // @ts-expect-error required fragment signals are also read-only
    required.set(voidFragmentSource);
    // @ts-expect-error required fragment signals are also read-only
    required.update(() => voidFragmentSource);
    // A captured read can be narrowed with ordinary TypeScript control flow.
    if (optionalSource) {
      const narrowedMarkup: TemplateMarkup = optionalSource();
    }
    if (optional()) {
      // @ts-expect-error one signal read does not narrow a subsequent call
      optional()();
    }
    return tmpl;
  },
});

const _NegChildrenMustBeFragment = component({
  // @ts-expect-error reserved name 'children' must use fragment(...)
  bindings: {
    children: input<string>(),
  },
  setup: () => tmpl,
});

const _NegRefReserved = component({
  // @ts-expect-error reserved name 'ref' cannot be a component binding
  bindings: {
    ref: input<string>(),
  },
  setup: () => tmpl,
});

const RenderItem = component({
  bindings: {
    itemTpl: fragment.required<(item: Item) => void>(),
  },
  setup: ({ itemTpl }) => {
    const _ok = itemTpl()({ id: '1', desc: 'A' });
    // @ts-expect-error missing required argument
    itemTpl()();
    return tmpl;
  },
});

const RenderVoidFragment = component({
  bindings: {
    emptyTpl: fragment<() => void>(),
  },
  setup: ({ emptyTpl }) => {
    const _args: Assert<
      IsEqual<Parameters<NonNullable<ReturnType<typeof emptyTpl>>>, []>
    > = true;
    const _ok = emptyTpl()?.();
    // @ts-expect-error void fragment does not accept payload arguments
    emptyTpl()?.({ id: '1', desc: 'A' });
    return tmpl;
  },
});

const RenderParamsFragment = component({
  bindings: {
    itemTpl: fragment.required<(item: Item) => void>(),
    indexedItemTpl: fragment.required<(item: Item, index: number) => void>(),
  },
  setup: ({ itemTpl, indexedItemTpl }) => {
    const item: Item = { id: '1', desc: 'A' };
    const _singleArgs: Assert<
      IsEqual<Parameters<ReturnType<typeof itemTpl>>, [item: Item]>
    > = true;
    const _multiArgs: Assert<
      IsEqual<Parameters<ReturnType<typeof indexedItemTpl>>, [item: Item, index: number]>
    > = true;

    itemTpl()(item);
    indexedItemTpl()(item, 0);
    // @ts-expect-error fragment requires the declared argument
    itemTpl()();
    // @ts-expect-error fragment does not accept extra arguments
    itemTpl()(item, 0);
    // @ts-expect-error fragment enforces argument order
    indexedItemTpl()(0, item);
    return tmpl;
  },
});

// An array payload is an ordinary parameter: (rows: Item[]) => void.
const RenderArrayPayloadFragment = component({
  bindings: {
    rowsTpl: fragment.required<(rows: Item[]) => void>(),
    readonlyRowsTpl: fragment.required<(rows: readonly Item[]) => void>(),
  },
  setup: ({ rowsTpl, readonlyRowsTpl }) => {
    const item: Item = { id: '1', desc: 'A' };
    const rows: Item[] = [item];
    const readonlyRows: readonly Item[] = rows;
    const _arrayArgs: Assert<
      IsEqual<Parameters<ReturnType<typeof rowsTpl>>, [rows: Item[]]>
    > = true;
    const _readonlyArrayArgs: Assert<
      IsEqual<Parameters<ReturnType<typeof readonlyRowsTpl>>, [rows: readonly Item[]]>
    > = true;

    rowsTpl()(rows);
    readonlyRowsTpl()(readonlyRows);
    // @ts-expect-error array payload requires the whole array
    rowsTpl()(item);
    // @ts-expect-error array payload is not variadic
    rowsTpl()(item, item);
    // @ts-expect-error array payload still requires its argument
    rowsTpl()();
    // @ts-expect-error readonly array payload still expects an array, not an item
    readonlyRowsTpl()(item);
    return tmpl;
  },
});

// A fragment is declared only by an explicit signature returning void.
// A malformed signature yields a FragmentSignatureError instead of a binding,
// so the bindings record (here: ComponentBindingValue) rejects it.
// @ts-expect-error the signature is required — write fragment<() => void>()
const _noSignature: ComponentBindingValue = fragment();
// @ts-expect-error required fragments need it too
const _noRequiredSignature: ComponentBindingValue = fragment.required();
// @ts-expect-error parameters must be named (TS7051 under strict)
const _unnamed: ComponentBindingValue = fragment<(Item) => void>();
// @ts-expect-error the return type is void — a source yields TemplateMarkup
const _returnsMarkup: ComponentBindingValue = fragment<(item: Item) => TemplateMarkup>();
// @ts-expect-error no optional parameters
const _optionalParam: ComponentBindingValue = fragment<(item: Item, index?: number) => void>();
// @ts-expect-error no rest parameters
const _restParam: ComponentBindingValue = fragment.required<(...items: Item[]) => void>();
// @ts-expect-error no void shorthand — write () => void
const _voidShorthand: ComponentBindingValue = fragment<void>();
// @ts-expect-error no tuple form — write (item: Item) => void
const _tupleForm: ComponentBindingValue = fragment<[item: Item]>();
// The message names the rule:
type _ReturnTypeMessage = Assert<IsEqual<
  ReturnType<typeof fragment<(item: Item) => TemplateMarkup>>,
  FragmentSignatureError<'fragment signature must return void'>
>>;
const _validSignature: ComponentBindingValue = fragment<(item: Item, index: number) => void>();
// @ts-expect-error Fragment<F> takes a signature, not a payload type
declare const _payloadSource: Fragment<Item>;

// A fragment binding has no default: fragment() / fragment.required() take
// no arguments. An optional fragment's fallback is written in the receiving
// template (@if (children(); as c) { ... } @else { ... }).
// @ts-expect-error no default fragment
const _defaultFragment = fragment<() => void>(() => {});
// @ts-expect-error no default fragment, even when it returns markup
const _defaultFragmentMarkup = fragment<() => void>(() => tmpl);
// @ts-expect-error no default fragment source either
const _defaultFragmentSource = fragment<() => void>(voidFragmentSource);
// @ts-expect-error required fragments take no default
const _defaultRequiredFragment = fragment.required<(item: Item) => void>(() => {});
// @ts-expect-error not even undefined
const _defaultUndefinedFragment = fragment<() => void>(undefined);

const _NegDefaultChildren = component({
  bindings: {
    // @ts-expect-error no default inside a bindings record either
    children: fragment<() => void>(() => {}),
  },
  setup: () => tmpl,
});

const _negDefaultDirectiveFragment = directive({
  host: ref<HTMLElement>(),
  bindings: {
    // @ts-expect-error directive fragment bindings take no default
    content: fragment.required<() => void>(voidFragmentSource),
  },
  setup: () => {},
});

const InputDefaults = component({
  bindings: {
    req: input.required<string>(),
    optional: input<'info' | 'warn'>(),
    defaulted: input<'info' | 'warn'>('info'),
  },
  setup: ({ req, optional, defaulted }) => {
    const _r: string = req();
    const _o: 'info' | 'warn' | undefined = optional();
    const _d: 'info' | 'warn' = defaulted();
    // @ts-expect-error an input without a default may be undefined
    const _oNarrowed: 'info' | 'warn' = optional();
    return tmpl;
  },
});

interface Row {
  id: string;
}

const DataTable = component({
  bindings: {
    rows: input.required<Row[]>(),
    selected: model<Row | null>(),
    sort: output<{ key: string }>(),
    rowTemplate: fragment<(row: Row) => void>(),
  },
  setup: ({ rows, selected, sort, rowTemplate }) => {
    const _rows: Row[] = rows();
    const _sel: Row | null | undefined = selected();
    sort.emit({ key: 'id' });

    const _frag: Signal<Fragment<(row: Row) => void> | undefined> = rowTemplate;
    const _args: Assert<
      IsEqual<Parameters<NonNullable<ReturnType<typeof rowTemplate>>>, [row: Row]>
    > = true;
    const _rendered: TemplateMarkup | undefined = rowTemplate()?.(rows()[0]);
    // @ts-expect-error optional parameterized fragment still requires its argument
    rowTemplate()?.();
    return tmpl;
  },
});

// ────────────────────────────────────────────────────────────────
// 5b. INFERRED BINDING TYPES — no explicit type arguments
//
// input(0) / model(false) infer as in Angular today. Regression guard:
// TypeScript skips generic calls returning callable types in its first
// inference pass, which used to widen the whole bindings record to its
// constraint (see BindingDecl in ng-types.ts).
// ────────────────────────────────────────────────────────────────

const InferredComp = component({
  bindings: {
    t: input(0),
  },
  setup: ({ t }) => {
    const y = t();
    type _Y = Assert<IsEqual<typeof y, number>>;
    // @ts-expect-error t reads as number, not string
    const _s: string = t();
    return tmpl;
  },
});

const InferredAllKinds = component({
  bindings: {
    count: input(0),
    flag: input(false),
    label: input(''),
    kind: input<'a' | 'b'>('a'),
    maybe: input<string>(),
    user: input.required<User>(),
    parsed: input(0, { transform: (v: string) => Number(v) }),
    value: model(0),
    text: model.required<string>(),
    changed: output<string>(),
    children: fragment<() => void>(),
  },
  setup: ({ count, flag, label, kind, maybe, user, parsed, value, text, changed }) => {
    type _Count = Assert<IsEqual<typeof count, InputSignal<number>>>;
    type _Flag = Assert<IsEqual<typeof flag, InputSignal<boolean>>>;
    type _Label = Assert<IsEqual<typeof label, InputSignal<string>>>;
    type _Kind = Assert<IsEqual<typeof kind, InputSignal<'a' | 'b'>>>;
    type _Maybe = Assert<IsEqual<typeof maybe, InputSignal<string | undefined>>>;
    type _User = Assert<IsEqual<typeof user, InputSignal<User>>>;
    type _Value = Assert<IsEqual<typeof value, ModelSignal<number>>>;
    type _Text = Assert<IsEqual<typeof text, ModelSignal<string>>>;
    const _parsed: number = parsed();
    value.set(count());
    changed.emit(text());
    return tmpl;
  },
  providers: (inputs) => {
    type _ProviderKeys = Assert<
      IsEqual<keyof typeof inputs, 'count' | 'flag' | 'label' | 'kind' | 'maybe' | 'user' | 'parsed'>
    >;
    type _ProviderCount = Assert<IsEqual<typeof inputs.count, InputSignal<number>>>;
    return [];
  },
});

// Required-ness is carried by the public bindings type
type InferredAllKindsBindings =
  typeof InferredAllKinds extends ComponentInstance<infer B, any, any, any> ? B : never;
type _CountOptional = Assert<
  IsEqual<InferredAllKindsBindings['count'], BindingDecl<InputSignal<number>, false>>
>;
type _UserRequired = Assert<
  IsEqual<InferredAllKindsBindings['user'], BindingDecl<InputSignal<User>, true>>
>;
type _TextRequired = Assert<
  IsEqual<InferredAllKindsBindings['text'], BindingDecl<ModelSignal<string>, true>>
>;

// Every Angular input overload, transform ones included, is mirrored
const _undefinedWithTransform = input<number, string>(undefined, { transform: Number });
type _UndefinedWithTransform = Assert<
  IsEqual<
    typeof _undefinedWithTransform,
    BindingDecl<InputSignalWithTransform<number | undefined, string>, false>
  >
>;
const _unknownTransform = input<number>(0, { transform: Number });
type _UnknownTransform = Assert<
  IsEqual<typeof _unknownTransform, BindingDecl<InputSignalWithTransform<number, unknown>, false>>
>;
const _undefinedUnknownTransform = input<number>(undefined, { transform: Number });
type _UndefinedUnknownTransform = Assert<
  IsEqual<
    typeof _undefinedUnknownTransform,
    BindingDecl<InputSignalWithTransform<number | undefined, unknown>, false>
  >
>;

const inferredDirective = directive({
  host: ref<HTMLElement>(),
  bindings: { delay: input(3000) },
  setup: ({ delay }) => ({ delay }),
});
const _inferredDirectiveRef = ref<typeof inferredDirective>();
type _InferredDirectiveExpose = Assert<
  IsEqual<typeof _inferredDirectiveRef, Ref<{ delay: InputSignal<number> } | undefined>>
>;

const InferredOutputs = component({
  bindings: {
    done: output(),
    picked: output<string>(),
    count: input(0),
  },
  setup: ({ done, picked, count }) => {
    type _Done = Assert<IsEqual<typeof done, OutputEmitterRef<void>>>;
    type _Picked = Assert<IsEqual<typeof picked, OutputEmitterRef<string>>>;
    type _Count = Assert<IsEqual<typeof count, InputSignal<number>>>;
    done.emit();
    picked.emit('a');
    // @ts-expect-error picked emits strings
    picked.emit(1);
    return tmpl;
  },
  providers: (inputs) => {
    type _OutputsExcluded = Assert<IsEqual<keyof typeof inputs, 'count'>>;
    return [];
  },
});
type InferredOutputsBindings =
  typeof InferredOutputs extends ComponentInstance<infer B, any, any, any> ? B : never;
type _PublicOutput = Assert<
  IsEqual<InferredOutputsBindings['picked'], OutputEmitterRef<string>>
>;

const untypedDirective = directive({
  host: ref<HTMLElement>(),
  bindings: { done: output(), raw: input(), value: model() },
  setup: ({ done, raw, value }) => {
    type _Done = Assert<IsEqual<typeof done, OutputEmitterRef<void>>>;
    type _Raw = Assert<IsEqual<typeof raw, InputSignal<unknown>>>;
    type _Value = Assert<IsEqual<typeof value, ModelSignal<unknown>>>;
    // @ts-expect-error void output takes no payload (would pass if T were any)
    done.emit(1);
  },
});

const UntypedComponent = component({
  bindings: { done: output(), raw: input(), value: model() },
  setup: ({ done, raw, value }) => {
    type _Done = Assert<IsEqual<typeof done, OutputEmitterRef<void>>>;
    type _Raw = Assert<IsEqual<typeof raw, InputSignal<unknown>>>;
    type _Value = Assert<IsEqual<typeof value, ModelSignal<unknown>>>;
    return tmpl;
  },
});

const inferredDerivation = derivation({
  bindings: { factor: input(2) },
  setup: ({ factor }) => computed(() => factor() * 2),
});
type _InferredDerivation = Assert<
  IsEqual<
    typeof inferredDerivation,
    DerivationInstance<{ factor: BindingDecl<InputSignal<number>, false> }, number>
  >
>;

const _NegInferredReservedRef = component({
  // @ts-expect-error reserved name 'ref' is still rejected with inferred inputs
  bindings: { ref: input(0) },
  setup: () => tmpl,
});

const _NegInferredDerivationModel = derivation({
  // @ts-expect-error derivations still reject models with inferred types
  bindings: { value: model(0) },
  setup: () => computed(() => 1),
});

// ────────────────────────────────────────────────────────────────
// 6. COMPONENT — bindings aliasing (TS destructuring in setup)
//
// Standard destructuring rename (e.g. { class: className }) lets
// developers alias bindings at the setup level without any
// framework-specific mechanism. Works the same in all setup
// contexts (component, directive, derivation).
// ────────────────────────────────────────────────────────────────

const AliasedInput = component({
  bindings: {
    class: input<string>(),
    style: input<string>(),
  },
  setup: ({ class: className, style: inlineStyle }) => {
    const _cls: string | undefined = className();
    const _sty: string | undefined = inlineStyle();
    return tmpl;
  },
});

const AliasedModelOutput = component({
  bindings: {
    value: model.required<number>(),
    change: output<number>(),
  },
  setup: ({ value: val, change: onChange }) => {
    const _v: number = val();
    val.set(42);
    onChange.emit(1);
    return tmpl;
  },
});

// ────────────────────────────────────────────────────────────────
// 7. COMPONENT — providers receive only inputs (not models/outputs)
// ────────────────────────────────────────────────────────────────

class Store { readonly __brand = 'Store' as const; }

const AllBindingKinds = component({
  bindings: {
    a: input.required<string>(),
    b: model<string>(),
    c: output<void>(),
    d: fragment<() => void>(),
  },
  setup: (b) => tmpl,
  providers: (inputs) => {
    const _a: InputSignal<string> = inputs.a;
    // @ts-expect-error b is model, excluded from providers
    inputs.b;
    // @ts-expect-error c is output, excluded from providers
    inputs.c;
    // @ts-expect-error d is fragment, excluded from providers
    inputs.d;
    return [];
  },
});

const Counter = component({
  bindings: {
    c: input.required<number>(),
  },
  setup: () => tmpl,
  providers: ({ c }) => {
    const _cInput: InputSignal<number> = c;
    return [provide(Store, () => new Store())];
  },
});

class CounterStore {
  readonly value: Signal<number>;

  constructor(initial: () => number) {
    this.value = computed(() => initial());
  }
}

const CounterWithStore = component({
  bindings: {
    c: input.required<number>(),
  },
  setup: () => tmpl,
  providers: ({ c }) => [provide(CounterStore, () => new CounterStore(c))],
});

const seedToken = injectionToken.multi({ factory: () => 0 });

const SeededFromInput = component({
  bindings: {
    initialValue: input<number>(),
  },
  setup: () => tmpl,
  providers: ({ initialValue }) => [
    // @ts-expect-error input<number>() reads as number | undefined; factory must return number
    provide(seedToken, () => initialValue()),
    provide(seedToken, () => initialValue() ?? 0),
  ],
});

// ────────────────────────────────────────────────────────────────
// 8. COMPONENT — expose
//
// expose defines the public interface accessible via ref and
// inject. Components without expose resolve to void / undefined.
// ────────────────────────────────────────────────────────────────

const Child = component({
  setup: () => {
    const text = signal('');
    const _internal = signal(0);

    return {
      template: tmpl,
      expose: { text: text.asReadonly() },
    };
  },
});

const NoExpose = component({
  setup: () => tmpl,
});

const MixedExpose = component({
  bindings: {
    label: input.required<string>(),
    count: model<number>(),
  },
  setup: ({ label, count }) => {
    const doubled = computed(() => (count() ?? 0) * 2);

    return {
      template: tmpl,
      expose: { label, doubled },
    };
  },
});

// setup returns exactly TemplateMarkup | { template } | { template, expose } (D008)
const _NegSetupExtraKey = component({
  setup: () => ({
    template: tmpl,
    expose: { text: '' },
    // @ts-expect-error a key other than template / expose is rejected
    extra: 1,
  }),
});

const _NegSetupExtraKeyWithBindings = component({
  // @ts-expect-error a key other than template / expose is rejected (with
  // no overload matching, TS also reports the no-bindings overload's mismatch)
  bindings: { label: input<string>() },
  // @ts-expect-error a key other than template / expose is rejected
  setup: () => {
    const extra = 1;
    return { template: tmpl, extra };
  },
});

const _NegSetupExposeOnly = component({
  // @ts-expect-error the object form requires template
  setup: () => ({ expose: {} }),
});

type ExposeOfTest<C> =
  C extends ComponentInstance<any, infer E, any, any> ? E : never;
type _ExposeInferredFromSetup = Assert<
  IsEqual<ExposeOfTest<typeof Child>, { text: Signal<string> }>
>;
type _NoExposeIsVoid = Assert<IsEqual<ExposeOfTest<typeof NoExpose>, void>>;

// An optional expose keeps its API type
type OptionalExposeApi = { text: Signal<string> };
const OptionalExpose = component({
  setup: (): { template: TemplateMarkup; expose?: OptionalExposeApi } => ({
    template: tmpl,
  }),
});
type _OptionalExposeInferred = Assert<
  IsEqual<ExposeOfTest<typeof OptionalExpose>, OptionalExposeApi>
>;
const _optionalExposeRef = ref<typeof OptionalExpose>();
const _optionalExposeRead: OptionalExposeApi | undefined = _optionalExposeRef();
const _optionalExposeInject: OptionalExposeApi = inject(OptionalExpose);

// A required expose that may be undefined keeps undefined
declare const maybeExposeApi: OptionalExposeApi | undefined;
const MaybeExpose = component({
  setup: () => ({ template: tmpl, expose: maybeExposeApi }),
});
type _MaybeExposeKeepsUndefined = Assert<
  IsEqual<ExposeOfTest<typeof MaybeExpose>, OptionalExposeApi | undefined>
>;
const _maybeExposeInject = inject(MaybeExpose);
// @ts-expect-error the injected expose may be undefined
_maybeExposeInject.text;

const TemplateOnly = component({ setup: () => ({ template: tmpl }) });
type _TemplateOnlyIsVoid = Assert<
  IsEqual<ExposeOfTest<typeof TemplateOnly>, void>
>;

const mixedRef = ref<typeof MixedExpose>();
const _mixedLabel: InputSignal<string> | undefined = mixedRef()?.label;
const _mixedDoubled: Signal<number> | undefined = mixedRef()?.doubled;

// ────────────────────────────────────────────────────────────────
// 9. DIRECTIVE — host as separate config, expose
//
// host is a top-level config property (not a binding) because it
// is framework-provided context, not consumer-bindable.
// setup receives bindings as first arg, { host } as second.
// ────────────────────────────────────────────────────────────────

const tooltip = directive({
  host: ref<HTMLElement>(),
  bindings: {
    message: input.required<string>(),
    dismiss: output<void>(),
  },
  setup: ({ message, dismiss }, { host }) => {
    const _hostEl: Ref<HTMLElement | undefined> = host;
    const _msg: string = message();
    dismiss.emit();

    return { toggle: () => {} };
  },
});

const ripple = directive({
  host: ref<HTMLElement>(),
  setup: ({}, { host }) => {
    const _hostEl: Ref<HTMLElement | undefined> = host;
  },
});

// A directive setup runs synchronously in the injection context
const _NegAsyncDirective = directive({
  host: ref<HTMLElement>(),
  // @ts-expect-error an async setup would expose a Promise
  setup: async () => ({ toggle: () => {} }),
});

// A non-callable then does not make a thenable
const _SyncDirectiveWithThenValue = directive({
  host: ref<HTMLElement>(),
  setup: () => ({ then: 1 }),
});

const _NegThenableDirective = directive({
  host: ref<HTMLElement>(),
  // @ts-expect-error a callable then makes the result a thenable
  setup: () => ({ then: (resolve: (value: number) => void) => resolve(1) }),
});

const _NegAsyncDirectiveWithBindings = directive({
  host: ref<HTMLElement>(),
  // @ts-expect-error an async setup leaves the injection context (with no
  // overload matching, TS also reports the no-bindings overload's mismatch)
  bindings: { message: input<string>() },
  // @ts-expect-error an async setup leaves the injection context
  setup: async () => {},
});

const typedDir = directive({
  host: ref<HTMLButtonElement>(),
  bindings: { label: input<string>() },
  setup: ({ label }, { host }) => ({ getLabel: () => label() }),
});
const typedDirRef = ref<typeof typedDir>();
const _typedDirRefCheck: Ref<
  { getLabel: () => string | undefined } | undefined
> = typedDirRef;

const buttonOnly = directive({
  host: ref<HTMLButtonElement>(),
  bindings: { label: input<string>() },
  setup: ({ label }, { host }) => {},
});

const inputOnly = directive({
  host: ref<HTMLInputElement>(),
  bindings: { label: input<string>() },
  setup: ({ label }, { host }) => {},
});

const svgOnly = directive({
  host: ref<SVGSVGElement>(),
  bindings: { label: input<string>() },
  setup: ({ label }, { host }) => {
    const _hostEl: Ref<SVGSVGElement | undefined> = host;
  },
});

const highlight = directive({
  host: ref<HTMLElement>(),
  bindings: {
    color: input.required<string>(),
  },
  setup: ({ color }, { host }) => ({ color }),
});

const highlightRef = ref<typeof highlight>();
const _highlightColor: InputSignal<string> | undefined = highlightRef()?.color;

const toggleOnly = directive({
  host: ref<HTMLElement>(),
  setup: () => ({ toggle: () => {} }),
});

const toggleOnlyRef = ref<typeof toggleOnly>();
const _toggleOnlyRefType: Ref<{ toggle: () => void } | undefined> =
  toggleOnlyRef;

const directiveWithFragment = directive({
  host: ref<HTMLElement>(),
  bindings: {
    content: fragment.required<() => void>(),
  },
  setup: ({ content }, { host }) => {
    const _content: Signal<Fragment<() => void>> = content;
    type _DirectiveRequiredFragmentSignal = Assert<
      IsEqual<typeof content, Signal<Fragment<() => void>>>
    >;
    const _rendered: TemplateMarkup = content()();
    const _host: Ref<HTMLElement | undefined> = host;
  },
});

const directiveWithOptionalFragment = directive({
  host: ref<HTMLElement>(),
  bindings: {
    content: fragment<(item: Item) => void>(),
  },
  setup: ({ content }) => {
    type _DirectiveOptionalFragmentSignal = Assert<
      IsEqual<typeof content, Signal<Fragment<(item: Item) => void> | undefined>>
    >;
    const _source: Fragment<(item: Item) => void> | undefined = content();
    const _rendered: TemplateMarkup | undefined = content()?.({
      id: '1', desc: 'A',
    });
    // @ts-expect-error the source requires its Item argument
    content()?.();
    // @ts-expect-error directive setup receives read-only fragment signals too
    content.set(rowFragmentSource);
  },
});

const containerOnly = directive({
  host: ref<RootNode>(),
  setup: ({}, { host }) => {
    const _hostRef: Ref<RootNode | undefined> = host;
  },
});

const logDirective = directive({
  host: ref<HTMLElement | SVGElement | RootNode>(),
  bindings: { tag: input<string>('') },
  setup: ({ tag }, { host }) => {
    const _hostRef: Ref<HTMLElement | SVGElement | RootNode | undefined> = host;
    const _tag: string = tag();
    const el = host();
    if (el !== undefined && !isRootNode(el)) {
      const _tagName: string = el.tagName;
    }
  },
});

// Directive providers use the same input-only contract as component providers.
const directiveWithProviders = directive({
  host: ref<HTMLButtonElement>(),
  bindings: {
    label: input.required<string>(),
    initialValue: input<number>(),
    selected: model<boolean>(false),
    dismissed: output<void>(),
    content: fragment.required<() => void>(),
    optionalContent: fragment<() => void>(),
  },
  providers: (inputs) => {
    type _ProviderKeys = Assert<
      IsEqual<keyof typeof inputs, 'label' | 'initialValue'>
    >;
    const _label: InputSignal<string> = inputs.label;
    const _initialValue: InputSignal<number | undefined> = inputs.initialValue;
    // @ts-expect-error models extend InputSignal but remain excluded
    inputs.selected;
    // @ts-expect-error outputs are excluded
    inputs.dismissed;
    // @ts-expect-error required fragments are excluded
    inputs.content;
    // @ts-expect-error optional fragments are excluded
    inputs.optionalContent;
    // @ts-expect-error the host is setup context, not provider input
    inputs.host;
    return [
      provide(CounterStore, () => new CounterStore(() => inputs.initialValue() ?? 0)),
      provide(seedToken),
      provide(seedToken, () => inputs.initialValue() ?? 0),
      // @ts-expect-error optional input cannot supply a required number unguarded
      provide(seedToken, () => inputs.initialValue()),
    ];
  },
  setup: ({ label, selected, dismissed, content }, { host }) => {
    const _host: Ref<HTMLButtonElement | undefined> = host;
    const _model: ModelSignal<boolean> = selected;
    const _output: OutputEmitterRef<void> = dismissed;
    const _fragment: Signal<Fragment<() => void>> = content;
    const _store: CounterStore = inject(CounterStore);
    return { label };
  },
});
type _DirectiveProviderHost = Assert<
  IsEqual<
    typeof directiveWithProviders extends DirectiveInstance<infer H, any, any>
      ? H : never,
    HTMLButtonElement
  >
>;
const _directiveProviderExpose: Ref<{ label: InputSignal<string> } | undefined> =
  ref<typeof directiveWithProviders>();

// Providers do not require bindings or a native DOM host.
const inertDirectiveWithProviders = directive({
  host: ref<RootNode>(),
  providers: () => [provide(Store, () => new Store())],
  setup: () => ({ store: inject(Store) }),
});
const _inertProviderExpose: Ref<{ store: Store } | undefined> =
  ref<typeof inertDirectiveWithProviders>();

const outputOnlyDirectiveWithProviders = directive({
  host: ref<HTMLElement>(),
  bindings: { dismissed: output<void>() },
  providers: (inputs) => {
    type _NoProviderInputs = Assert<IsEqual<keyof typeof inputs, never>>;
    return [];
  },
  setup: () => {},
});

// @ts-expect-error providers must be a callback, not a provider array
directive({ host: ref<HTMLElement>(), providers: [], setup: () => {} });
// @ts-expect-error the callback must return valid Angular providers
directive({ host: ref<HTMLElement>(), providers: () => ['invalid'], setup: () => {} });
// @ts-expect-error the no-bindings callback receives no input argument
directive({ host: ref<HTMLElement>(), providers: (inputs: {}) => [], setup: () => {} });

// ────────────────────────────────────────────────────────────────
// 10. REF UTILITIES — ref, refMany, read-only enforcement
//
// ref()  → single instance (Ref<T | undefined>)
// refMany() → multiple instances (Ref<T[]>)
// Both resolve after afterNextRender.
// ────────────────────────────────────────────────────────────────

const divRef = ref<HTMLDivElement>();
const _divRefType: Ref<HTMLDivElement | undefined> = divRef;

const svgRef = ref<SVGSVGElement>();
const _svgRefType: Ref<SVGSVGElement | undefined> = svgRef;

const childRef = ref<typeof Child>();
const _childRefType: Ref<{ text: Signal<string> } | undefined> = childRef;

const _childRefAsSignal: Signal<{ text: Signal<string> } | undefined> =
  childRef;

const noExposeRef = ref<typeof NoExpose>();
const _noExposeType: Ref<undefined> = noExposeRef;

const tooltipRef = ref<typeof tooltip>();
const _tooltipRefType: Ref<{ toggle: () => void } | undefined> = tooltipRef;

const rippleRef = ref<typeof ripple>();
const _rippleRefType: Ref<undefined> = rippleRef;

const manyChildren = refMany<typeof Child>();
const _manyType: Ref<{ text: Signal<string> }[]> = manyChildren;

const manyDivs = refMany<HTMLDivElement>();
const _manyDivsType: Ref<HTMLDivElement[]> = manyDivs;

const manySvgs = refMany<SVGSVGElement>();
const _manySvgsType: Ref<SVGSVGElement[]> = manySvgs;

const manyNoExpose = refMany<typeof NoExpose>();
const _manyNoExposeType: Ref<[]> = manyNoExpose;

// @ts-expect-error
divRef.set(document.createElement('div'));
// @ts-expect-error
manyChildren.set([]);

// @ts-expect-error ref does not accept a runtime argument
ref(Child);
// @ts-expect-error refMany does not accept a runtime argument
refMany(Child);

const containerRef = ref<RootNode>();
const _containerRefType: Ref<RootNode | undefined> = containerRef;

const manyContainers = refMany<RootNode>();
const _manyContainersType: Ref<RootNode[]> = manyContainers;

const containerOnlyRef = ref<typeof containerOnly>();
const _containerOnlyRefType: Ref<undefined> = containerOnlyRef;

// ────────────────────────────────────────────────────────────────
// 11. COMPONENT — rootNode declaration (element<...>())
//
// A component declares its root type with `rootNode: element<T>()`, defaulting
// to RootNode when omitted. The declared root is reflected in ComponentInstance
// as its fourth parameter, so it is observable via ComponentRootOf and two
// components that differ only in their root differ in type.
// ────────────────────────────────────────────────────────────────

const ButtonWithBindings = component({
  rootNode: element<HTMLButtonElement>(),
  bindings: {
    type: input<'button' | 'submit' | 'reset'>('button'),
    class: input<string>(''),
    style: input<string>(''),
    disabled: input<boolean>(false),
    click: output<void>(),
    children: fragment.required<() => void>(),
  },
  setup: ({ type, class: className, style, disabled, click, children }) => {
    const _t: 'button' | 'submit' | 'reset' = type();
    const _c: string = className();
    const _s: string = style();
    const _d: boolean = disabled();
    const _rendered: TemplateMarkup = children()();
    click.emit();
    return specificTmpl;
  },
  providers: (inputs) => {
    const _type: InputSignal<'button' | 'submit' | 'reset'> = inputs.type;
    // @ts-expect-error click is an output, excluded from providers
    inputs.click;
    // @ts-expect-error children is a fragment, excluded from providers
    inputs.children;
    return [];
  },
});

type _ButtonWithBindingsInferred = Assert<
  IsEqual<
    typeof ButtonWithBindings extends ComponentInstance<infer B, any, any, any>
      ? B
      : never,
    {
      type: BindingDecl<InputSignal<'button' | 'submit' | 'reset'>, false>;
      class: BindingDecl<InputSignal<string>, false>;
      style: BindingDecl<InputSignal<string>, false>;
      disabled: BindingDecl<InputSignal<boolean>, false>;
      click: OutputEmitterRef<void>;
      children: RequiredFragmentBinding<() => void>;
    }
  >
>;

type _RootNodeKeepsTemplateAst = Assert<
  IsEqual<
    TemplateAstOf<ComponentTemplateOf<typeof ButtonWithBindings>>,
    SpecificTemplateAST
  >
>;

const FlaggedNoBindings = component({
  rootNode: element<HTMLElement>(),
  setup: () => tmpl,
});

const SvgRootNoBindings = component({
  rootNode: element<SVGSVGElement>(),
  setup: () => tmpl,
});

const PlainNoBindings = component({
  setup: () => tmpl,
});

type _NativeRootIsReflected = Assert<
  IsEqual<ComponentRootOf<typeof FlaggedNoBindings>, HTMLElement>
>;
type _SvgNativeRootIsReflected = Assert<
  IsEqual<ComponentRootOf<typeof SvgRootNoBindings>, SVGSVGElement>
>;
type _NativeRootDiffersFromDefault = Assert<
  IsEqual<
    IsEqual<typeof FlaggedNoBindings, typeof PlainNoBindings>,
    false
  >
>;
type _OmittedRootDefaultsToRootNode = Assert<
  IsEqual<ComponentRootOf<typeof PlainNoBindings>, RootNode>
>;
type _FlaggedShape = Assert<
  IsEqual<
    typeof FlaggedNoBindings,
    ComponentInstance<{}, void, TemplateMarkup, HTMLElement>
  >
>;

type RootDeclarationAccepts<
  C extends ComponentInstance<any, any, any, any>,
  Tag extends keyof TestIntrinsicElements,
> = [TestHost<Tag>] extends [ComponentRootOf<C>] ? true : false;

type _BroadRootAcceptsActualButton = Assert<
  IsEqual<RootDeclarationAccepts<typeof FlaggedNoBindings, 'button'>, true>
>;
type _ButtonRootRejectsActualInput = Assert<
  IsEqual<RootDeclarationAccepts<typeof ButtonWithBindings, 'input'>, false>
>;
type _HtmlRootRejectsActualSvg = Assert<
  IsEqual<RootDeclarationAccepts<typeof FlaggedNoBindings, 'svg'>, false>
>;
type _SvgRootAcceptsActualSvg = Assert<
  IsEqual<RootDeclarationAccepts<typeof SvgRootNoBindings, 'svg'>, true>
>;

const _NegRootNodeRawBoolean = component({
  // @ts-expect-error rootNode accepts only an element<...>() declaration
  rootNode: true,
  setup: () => tmpl,
});

const _NegRootNodeRawObject = component({
  // @ts-expect-error rootNode accepts only an element<...>() declaration
  rootNode: {},
  setup: () => tmpl,
});

const _NegRootNodeOutOfDomain = component({
  // @ts-expect-error element<string>() is not a native element (R extends HTMLElement | SVGElement)
  rootNode: element<string>(),
  setup: () => tmpl,
});

const _NegRootNodeIsRootNode = component({
  // @ts-expect-error RootNode is the default, never a declarable root
  rootNode: element<RootNode>(),
  setup: () => tmpl,
});

const _NegRootNodeIsUnion = component({
  // @ts-expect-error a RootNode-containing union is not a declarable root
  rootNode: element<HTMLElement | RootNode>(),
  setup: () => tmpl,
});

const _NegRootNodeIsNever = component({
  // @ts-expect-error element<never>() does not fall back to the RootNode default
  rootNode: element<never>(),
  setup: () => tmpl,
});

// element<T>() is constrained at the call itself, not only in the rootNode slot
// @ts-expect-error string is not a native element type
const _NegElementOutsideRootNode = element<string>();
// @ts-expect-error RootNode is not a native element type
const _NegElementRootNodeOutsideRootNode = element<RootNode>();

const _NegRootNodeInSetup = component({
  rootNode: element<HTMLElement>(),
  bindings: {
    label: input<string>(),
  },
  setup: (bindings) => {
    // @ts-expect-error rootNode is not visible in setup bindings
    bindings.rootNode;
    return tmpl;
  },
});

// ────────────────────────────────────────────────────────────────
// 12. DIRECTIVE — host compatibility with the component's rootNode
//
// A directive applied at <C .../> attaches to C's root, so its declared host
// type must accept that root. The roots here are read back out of REAL
// component instances via ComponentRootOf, then checked against each
// directive's host — plain directive.host vs component-root assignability.
// ────────────────────────────────────────────────────────────────

const ButtonRootComponent = component({
  rootNode: element<HTMLButtonElement>(),
  setup: () => tmpl,
});
const InputRootComponent = component({
  rootNode: element<HTMLInputElement>(),
  setup: () => tmpl,
});
const SvgRootComponent = component({
  rootNode: element<SVGSVGElement>(),
  setup: () => tmpl,
});
const NoElementRootComponent = component({
  // Inert (RootNode) root is expressed by omitting rootNode, not by declaring it.
  setup: () => tmpl,
});

type ButtonRootType = ComponentRootOf<typeof ButtonRootComponent>;
type InputRootType = ComponentRootOf<typeof InputRootComponent>;
type SvgRootType = ComponentRootOf<typeof SvgRootComponent>;
type NoElementRootType = ComponentRootOf<typeof NoElementRootComponent>;

type DirectiveHost<D extends DirectiveInstance<any, any, any>> =
  D extends DirectiveInstance<infer H, any, any> ? H : never;

type DirectiveFitsRoot<RootType, D extends DirectiveInstance<any, any, any>> =
  RootType extends DirectiveHost<D> ? true : false;

// A broad public contract stays broad even when an actual button is valid.
// Native directives inside the template use TestHost<'button'> instead.
type _BroadRootAcceptsGenericDirective = Assert<
  IsEqual<
    DirectiveFitsRoot<ComponentRootOf<typeof FlaggedNoBindings>, typeof tooltip>,
    true
  >
>;
type _BroadRootRejectsButtonOnlyDirective = Assert<
  IsEqual<
    DirectiveFitsRoot<ComponentRootOf<typeof FlaggedNoBindings>, typeof buttonOnly>,
    false
  >
>;

type _ButtonRootAcceptsButtonDirective = Assert<
  IsEqual<DirectiveFitsRoot<ButtonRootType, typeof buttonOnly>, true>
>;
type _ButtonRootAcceptsGenericDirective = Assert<
  IsEqual<DirectiveFitsRoot<ButtonRootType, typeof tooltip>, true>
>;
type _InputRootAcceptsInputDirective = Assert<
  IsEqual<DirectiveFitsRoot<InputRootType, typeof inputOnly>, true>
>;
type _InputRootAcceptsGenericDirective = Assert<
  IsEqual<DirectiveFitsRoot<InputRootType, typeof tooltip>, true>
>;
type _SvgRootAcceptsSvgDirective = Assert<
  IsEqual<DirectiveFitsRoot<SvgRootType, typeof svgOnly>, true>
>;
type _SvgRootRejectsHtmlDirective = Assert<
  IsEqual<DirectiveFitsRoot<SvgRootType, typeof tooltip>, false>
>;
type _ButtonRootRejectsSvgDirective = Assert<
  IsEqual<DirectiveFitsRoot<ButtonRootType, typeof svgOnly>, false>
>;
type _SvgRootAcceptsLogicalDirective = Assert<
  IsEqual<DirectiveFitsRoot<SvgRootType, typeof logDirective>, true>
>;
// @ts-expect-error an input-host directive cannot attach to a <button> root
const _negButtonRootRejectsInputDirective: DirectiveFitsRoot<
  ButtonRootType,
  typeof inputOnly
> = true;
// @ts-expect-error a button-host directive cannot attach to an <input> root
const _negInputRootRejectsButtonDirective: DirectiveFitsRoot<
  InputRootType,
  typeof buttonOnly
> = true;

type _NoElementRootRejectsDomDirective = Assert<
  IsEqual<DirectiveFitsRoot<NoElementRootType, typeof tooltip>, false>
>;
type _NoElementRootAcceptsContainerDirective = Assert<
  IsEqual<DirectiveFitsRoot<NoElementRootType, typeof containerOnly>, true>
>;

type _NoElementRootAcceptsLogicalDirective = Assert<
  IsEqual<DirectiveFitsRoot<NoElementRootType, typeof logDirective>, true>
>;
type _ButtonRootAcceptsLogicalDirective = Assert<
  IsEqual<DirectiveFitsRoot<ButtonRootType, typeof logDirective>, true>
>;

type _ButtonRootRejectsContainerDirective = Assert<
  IsEqual<DirectiveFitsRoot<ButtonRootType, typeof containerOnly>, false>
>;

// ────────────────────────────────────────────────────────────────
// 13. DERIVATION — only inputs, setup returns Signal<T>
// ────────────────────────────────────────────────────────────────

const simulation = derivation({
  bindings: {
    qty: input.required<number>(),
    item: input.required<Item>(),
  },
  setup: ({ qty, item }) => computed(() => item().desc + ' x ' + qty()),
});

const _simType: DerivationInstance<
  { qty: InputSignal<number>; item: InputSignal<Item> },
  string
> = simulation;

const simple = derivation({
  setup: () => computed(() => 42),
});

const _simpleType: DerivationInstance<{}, number> = simple;

const _NegDerivationNonInput = derivation({
  // @ts-expect-error derivations cannot declare model bindings
  bindings: {
    changed: model<number>(),
  },
  setup: () => computed(() => 1),
});

const _NegDerivationOutput = derivation({
  // @ts-expect-error derivations cannot declare output bindings
  bindings: {
    changed: output<number>(),
  },
  setup: () => computed(() => 1),
});

const _NegDerivationFragment = derivation({
  // @ts-expect-error derivations cannot declare fragment bindings
  bindings: {
    content: fragment<() => void>(),
  },
  setup: () => computed(() => 1),
});

// ────────────────────────────────────────────────────────────────
// 14. INJECTION TOKEN
// ────────────────────────────────────────────────────────────────

const noFactoryToken = injectionToken<string>();
const _noFactoryTokenType: DiToken<string> = noFactoryToken;

const withFactoryToken = injectionToken({
  factory: () => {
    const counter = signal(0);
    return {
      value: counter.asReadonly(),
      increase: () => counter.update((v) => v + 1),
    };
  },
});
const _withFactoryTokenType: DiToken<{
  value: Signal<number>;
  increase: () => void;
}> = withFactoryToken;

const rootToken = injectionToken({
  autoProvided: true,
  factory: () => {
    const counter = signal(0);
    return {
      value: counter.asReadonly(),
      decrease: () => counter.update((v) => v - 1),
    };
  },
});
const _rootTokenType: DiToken<{
  value: Signal<number>;
  decrease: () => void;
}> = rootToken;

const multiNoFactoryToken = injectionToken.multi<number>();
const _multiNoFactoryTokenType: DiMultiToken<number> = multiNoFactoryToken;

const multiToken = injectionToken.multi({
  factory: () => Math.random(),
});
const _multiTokenType: DiMultiToken<number> = multiToken;

const explicitFalseWithFactory = injectionToken({
  autoProvided: false,
  factory: () => 99,
});
const _explicitFalseWithFactoryType: DiToken<number> = explicitFalseWithFactory;

const arrayValueToken = injectionToken<string[]>({ debugName: 'tags' });
const _arrayValueTokenType: DiToken<string[]> = arrayValueToken;

const arrayValueWithFactory = injectionToken({
  factory: () => ['a', 'b', 'c'],
});
const _arrayValueWithFactoryType: DiToken<string[]> = arrayValueWithFactory;

const _provideArrayValue = provide(arrayValueToken, () => ['x', 'y']);

// @ts-expect-error DiMultiToken is not assignable to DiToken
const _multiNotAssignableToNonMulti: typeof arrayValueToken =
  multiNoFactoryToken;

const emptyConfigToken = injectionToken<string>({});
const _emptyConfigTokenType: DiToken<string> = emptyConfigToken;

const unknownTypeToken = injectionToken<unknown>();
const _unknownValue: unknown = inject(unknownTypeToken);
const _unknownCast = <string>inject(unknownTypeToken);

const _negAutoProvidedNoFactory = injectionToken<string>({
  // @ts-expect-error autoProvided: true requires a factory
  autoProvided: true,
});

// @ts-expect-error use injectionToken.multi(...) for multi tokens
const _negOldMultiNoFactory = injectionToken<number>({ multi: true });

// @ts-expect-error multi: false is no longer accepted; omit the option
const _negOldMultiFalseNoFactory = injectionToken<string>({ multi: false });

const _negMultiAutoProvidedTrue = injectionToken.multi({
  // @ts-expect-error autoProvided is not an option for injectionToken.multi(...)
  autoProvided: true,
  factory: () => 1,
});

// ────────────────────────────────────────────────────────────────
// 15. INJECT
// ────────────────────────────────────────────────────────────────

const _injectedChild: { text: Signal<string> } = inject(Child);

// Without expose, inject reads as undefined — the same as ref<typeof NoExpose>()
const _injectedNoExpose = inject(NoExpose);
type _InjectedNoExpose = Assert<IsEqual<typeof _injectedNoExpose, undefined>>;
const _injectedNoExposeDirective = inject(ripple);
type _InjectedNoExposeDirective = Assert<IsEqual<typeof _injectedNoExposeDirective, undefined>>;
const _optionalNoExpose = inject(NoExpose, { optional: true });
type _OptionalNoExpose = Assert<IsEqual<typeof _optionalNoExpose, undefined | null>>;

const _injectedTooltip: { toggle: () => void } = inject(tooltip);

// A union of declaration tokens maps member by member
declare const childOrTooltip: typeof Child | typeof tooltip;
const _injectedUnion = inject(childOrTooltip);
type _InjectedUnion = Assert<
  IsEqual<
    typeof _injectedUnion,
    { text: Signal<string> } | { toggle: () => void }
  >
>;

const _injectedWithFactory: { value: Signal<number>; increase: () => void } =
  inject(withFactoryToken);
const _injectedNoFactory: string = inject(noFactoryToken);
const _injectedMulti: number[] = inject(multiToken);
const _injectedMultiNoFactory: number[] = inject(multiNoFactoryToken);

const _optionalInjectedNoFactory: string | null = inject(noFactoryToken, {
  optional: true,
});
const _requiredInjectedNoFactory: string = inject(noFactoryToken, {
  optional: false,
});

// @ts-expect-error generic is token type, not value type
inject<string>(withFactoryToken);

// @ts-expect-error generic is token type, not value type
inject<string>(multiToken);

const _injectedStore: Store = inject(Store);

abstract class AbstractService {
  abstract run(): void;
}
class ConcreteService extends AbstractService {
  run() {}
}

const _injectedAbstract: AbstractService = inject(AbstractService);

class GenericClass<T extends number> {
  value!: T;
}
const _injectedGeneric: GenericClass<number> = inject(GenericClass);

abstract class GenericAbstract<T extends string> {
  abstract get(): T;
}
const _injectedGenericAbstract: GenericAbstract<string> =
  inject(GenericAbstract);

const _injectedAttr: string = inject(new HostAttributeToken('role'));
const _injectedAttrOptional: string | null = inject(
  new HostAttributeToken('role'),
  { optional: true },
);

const legacyToken = new InjectionToken<number>('legacyToken');
const _injectedLegacy: number = inject(legacyToken);
const _injectedLegacyOptional: number | null = inject(legacyToken, {
  optional: true,
});

// ────────────────────────────────────────────────────────────────
// 16. PROVIDE
// ────────────────────────────────────────────────────────────────

const _providersShorthand = [
  provide(withFactoryToken),
  provide(multiToken),
  provide(rootToken),
];

// @ts-expect-error provide(token) shorthand requires token with factory
provide(noFactoryToken);

// @ts-expect-error provide(token) shorthand requires token with factory
provide(multiNoFactoryToken);

const _providersExplicitFactory = [
  provide(noFactoryToken, () => 'explicit'),
  provide(multiNoFactoryToken, () => 42),
  provide(withFactoryToken, () => ({
    value: signal(0).asReadonly(),
    increase: () => {},
  })),
  provide(Store, () => new Store()),
  provide(legacyToken, () => 10),
  provide(rootToken, () => ({
    value: signal(0).asReadonly(),
    decrease: () => {},
  })),
  provide(multiToken, () => 99),
];

// @ts-expect-error factory for multi token must return number, not number[]
provide(multiToken, () => [1, 2, 3]);

// @ts-expect-error factory for non-multi string[] token must return string[]
provide(arrayValueToken, () => 'single');

// @ts-expect-error factory returns boolean, not Store
provide(Store, () => true);

const _provideAbstract = provide(AbstractService, () => new ConcreteService());

// @ts-expect-error factory returns string, not AbstractService
provide(AbstractService, () => 'wrong');

// @ts-expect-error factory returns number, not string
provide(noFactoryToken, () => 123);

// @ts-expect-error factory returns string, not number
provide(multiToken, () => 'wrong');

// @ts-expect-error class shorthand is not allowed; use explicit factory form
provide(Store);

// @ts-expect-error legacy token shorthand is not allowed; use explicit factory form
provide(legacyToken);

// @ts-expect-error factory returns string, not number
provide(legacyToken, () => 'wrong');

// ────────────────────────────────────────────────────────────────
// 17. INTERFACE CONFORMANCE — satisfies on bindings and expose
//
// Opt-in structural check, same as class implements:
// the developer chooses to add satisfies, TS validates the shape.
//
// satisfies applies excess-property checking on object literals,
// so the interface must cover all keys in the object — or use
// an intersection with Record<string, ComponentBindingValue>
// to allow extra keys in the component binding surface.
// ────────────────────────────────────────────────────────────────

interface Sortable {
  sortKey: InputSignal<string>;
  sortDirection: InputSignal<'asc' | 'desc'>;
}

const SortableTable = component({
  bindings: {
    sortKey: input.required<string>(),
    sortDirection: input.required<'asc' | 'desc'>(),
  } satisfies Sortable,
  setup: ({ sortKey, sortDirection }) => tmpl,
});

const SortableTableExtra = component({
  bindings: {
    sortKey: input.required<string>(),
    sortDirection: input.required<'asc' | 'desc'>(),
    pageSize: input<number>(),
  } satisfies Sortable & Record<string, ComponentBindingValue>,
  setup: ({ sortKey, sortDirection, pageSize }) => tmpl,
});

interface Paginated {
  page: InputSignal<number>;
  pageSize: InputSignal<number>;
}

const SortablePaginatedTable = component({
  bindings: {
    sortKey: input.required<string>(),
    sortDirection: input.required<'asc' | 'desc'>(),
    page: input.required<number>(),
    pageSize: input.required<number>(),
  } satisfies Sortable & Paginated,
  setup: ({ sortKey, sortDirection, page, pageSize }) => tmpl,
});

interface Dismissable {
  message: InputSignal<string>;
  dismiss: OutputEmitterRef<void>;
}

const dismissableTooltip = directive({
  host: ref<HTMLElement>(),
  bindings: {
    message: input.required<string>(),
    dismiss: output<void>(),
  } satisfies Dismissable,
  setup: ({ message, dismiss }, { host }) => {},
});

interface QuantityBound {
  qty: InputSignal<number>;
  item: InputSignal<Item>;
}

const quantityDerivation = derivation({
  bindings: {
    qty: input.required<number>(),
    item: input.required<Item>(),
  } satisfies QuantityBound,
  setup: ({ qty, item }) => computed(() => qty() * 2),
});

const quantityDerivationExtra = derivation({
  bindings: {
    qty: input.required<number>(),
    item: input.required<Item>(),
    discount: input<number>(),
  } satisfies QuantityBound & Record<string, DerivationBindingValue>,
  setup: ({ qty, discount }) => computed(() => qty() * (discount() ?? 1)),
});

const _NegDerivationBindingValueStillValidated = derivation({
  // @ts-expect-error derivations cannot declare model bindings
  bindings: {
    changed: model<number>(),
  } satisfies Record<string, DerivationBindingValue>,
  setup: () => computed(() => 1),
});

// DerivationBindingValue means inputs only: satisfies itself rejects
// outputs and fragments (models still need the derivation validator above)
const _derivationSurfaceInputs = {
  qty: input.required<number>(),
} satisfies Record<string, DerivationBindingValue>;
const _derivationSurfaceOutput = {
  // @ts-expect-error an output is not a derivation binding value
  changed: output<number>(),
} satisfies Record<string, DerivationBindingValue>;
const _derivationSurfaceFragment = {
  // @ts-expect-error a fragment is not a derivation binding value
  content: fragment<() => void>(),
} satisfies Record<string, DerivationBindingValue>;

interface Toggleable {
  toggle: () => void;
  isOpen: Signal<boolean>;
}

const Accordion = component({
  setup: () => {
    const open = signal(false);

    return {
      template: tmpl,
      expose: {
        toggle: () => open.update((v) => !v),
        isOpen: open.asReadonly(),
      } satisfies Toggleable,
    };
  },
});

const accordionRef = ref<typeof Accordion>();
const _accordionRefType: Ref<Toggleable | undefined> = accordionRef;

const toggleDirective = directive({
  host: ref<HTMLElement>(),
  setup: ({}, { host }) => {
    const open = signal(false);

    return {
      toggle: () => open.update((v) => !v),
      isOpen: open.asReadonly(),
    } satisfies Toggleable;
  },
});

const toggleDirRef = ref<typeof toggleDirective>();
const _toggleDirRefType: Ref<Toggleable | undefined> = toggleDirRef;

const _NegMissingKey = component({
  bindings: {
    sortKey: input.required<string>(),
    // @ts-expect-error sortDirection is missing from Sortable
  } satisfies Sortable,
  setup: ({ sortKey }) => tmpl,
});

const _NegWrongBindingType = component({
  bindings: {
    sortKey: input.required<string>(),
    // @ts-expect-error sortDirection should be InputSignal<'asc' | 'desc'>
    sortDirection: input<number>(),
  } satisfies Sortable,
  setup: ({ sortKey, sortDirection }) => tmpl,
});

const _NegMissingExpose = component({
  setup: () => ({
    template: tmpl,
    expose: {
      toggle: () => {},
      // @ts-expect-error isOpen is missing from Toggleable
    } satisfies Toggleable,
  }),
});

// ────────────────────────────────────────────────────────────────
// 18. GENERIC DECLARATIONS — generic(<T>() => declaration)
//
// The inner call is an ordinary declaration with T in scope. The
// declaration keeps the factory's type: typeof Select<User> instantiates
// it, typeof Select reads at the constraint. Use-site inference is a
// template check; UseSiteBindings and the ctor declarations below
// simulate the type constructor the template type checker generates
// for <Select ... />.
// ────────────────────────────────────────────────────────────────

interface Identified {
  id: string;
}

export const GenericSelect = generic(<T extends Identified>() =>
  component({
    bindings: {
      items: input.required<T[]>(),
      selected: model<T | undefined>(),
      label: input.required<(item: T) => string>(),
      change: output<T>(),
      option: fragment<(item: T) => void>(),
    },
    setup: ({ items, selected, change }) => {
      const first = computed(() => items()[0]);

      // @ts-expect-error T is only known to be Identified inside setup
      const _n: number = first();

      return {
        template: tmpl,
        expose: {
          first,
          pick: (item: T) => {
            selected.set(item);
            change.emit(item);
          },
        },
      };
    },
  }),
);

// Type-level instantiation
const _userSelect = ref<typeof GenericSelect<User>>();
type _UserSelectExpose = Assert<
  IsEqual<
    ReturnType<typeof _userSelect>,
    { first: Signal<User>; pick: (item: User) => void } | undefined
  >
>;

// Uninstantiated: read at the constraint
const _anySelect = ref<typeof GenericSelect>();
const _anyId: string | undefined = _anySelect()?.first().id;
// @ts-expect-error the constraint Identified has no name
const _anyName = _anySelect()?.first().name;

// @ts-expect-error number does not satisfy the constraint Identified
type _NumberSelect = typeof GenericSelect<number>;

type _GenericSelectRoot = Assert<
  IsEqual<ComponentRootOf<typeof GenericSelect>, RootNode>
>;

// A native-element root survives the wrapper; it never mentions T
// (root types of a generic declaration are read at the constraint)
export const GenericButton = generic(<T,>() =>
  component({
    rootNode: element<HTMLButtonElement>(),
    bindings: {
      value: input.required<T>(),
      pressed: output<T>(),
    },
    setup: ({ value, pressed }) => {
      const press = () => pressed.emit(value());
      return tmpl;
    },
  }),
);

type _GenericButtonRoot = Assert<
  IsEqual<ComponentRootOf<typeof GenericButton>, HTMLButtonElement>
>;

export const GenericUntyped = generic(<T,>() =>
  component({
    bindings: {
      value: input.required<T>(),
      done: output(),
      raw: input(),
      level: model(),
      count: input(0),
    },
    setup: ({ done, raw, level, count }) => {
      type _Done = Assert<IsEqual<typeof done, OutputEmitterRef<void>>>;
      type _Raw = Assert<IsEqual<typeof raw, InputSignal<unknown>>>;
      type _Level = Assert<IsEqual<typeof level, ModelSignal<unknown>>>;
      type _Count = Assert<IsEqual<typeof count, InputSignal<number>>>;
      // @ts-expect-error void output takes no payload (would pass if T were any)
      done.emit(1);
      return tmpl;
    },
  }),
);

export const genericUntypedDirective = generic(<T extends HTMLElement>() =>
  directive({
    host: ref<T>(),
    bindings: { done: output(), raw: input(), picked: output<T>() },
    setup: ({ done, raw, picked }) => {
      type _Done = Assert<IsEqual<typeof done, OutputEmitterRef<void>>>;
      type _Raw = Assert<IsEqual<typeof raw, InputSignal<unknown>>>;
      type _Picked = Assert<IsEqual<typeof picked, OutputEmitterRef<T>>>;
    },
  }),
);

export const genericUntypedDerivation = generic(<T,>() =>
  derivation({
    bindings: { value: input.required<T>(), raw: input(), count: input(0) },
    setup: ({ raw, count }) => {
      type _Raw = Assert<IsEqual<typeof raw, InputSignal<unknown>>>;
      type _Count = Assert<IsEqual<typeof count, InputSignal<number>>>;
      return computed(() => count());
    },
  }),
);

// @ts-expect-error the factory must return a declaration
export const _NotADeclaration = generic(<T,>() => 42);

// Known gap, pinned on purpose: calling a generic declaration type-checks,
// because its call signature is what `typeof GenericSelect<User>` needs.
// The compiler rejects the call (D008). If the types ever reject it, turn
// this into a @ts-expect-error and drop the compiler-only note in the spec.
const _calledAsValue = GenericSelect<User>();
type _CalledAsValue = Assert<
  IsEqual<typeof _calledAsValue, DeclarationOf<typeof GenericSelect<User>>>
>;

const _injectedSelect = inject(GenericSelect);
const _injectedId: string = _injectedSelect.first().id;

// Use-site inference: simulated type constructor
// Mirrors §12 UseSite: a model is bound two-way (model:, a WritableSignal)
// or one-way (a plain value). An input is supplied at its write type W, which
// differs from the read type under a transform: InputSignal<T> is
// InputSignalWithTransform<T, T>, so matching InputSignal<infer T> would
// infer never for input(0, { transform: (s: string) => Number(s) }).
type UseSiteValue<V> =
  V extends ModelSignal<infer T>
    ? WritableSignal<T> | T
    : V extends InputSignalWithTransform<any, infer W>
      ? W
      : V extends OutputEmitterRef<infer T>
        ? (value: T) => void
        : V extends FragmentBinding<infer F>
          ? F
          : never;

type UseSiteBindings<C> =
  DeclarationOf<C> extends ComponentInstance<infer B, any, any, any>
    ? { [K in keyof B]?: UseSiteValue<B[K]> }
    : never;

// A transformed input is supplied at its write type; setup reads the
// transformed type (InferredAllKinds: parsed reads number)
type _TransformedInputWritesString = Assert<
  IsEqual<UseSiteBindings<typeof InferredAllKinds>['parsed'], string | undefined>
>;
type _PlainInputWritesItsType = Assert<
  IsEqual<UseSiteBindings<typeof InferredAllKinds>['count'], number | undefined>
>;
type _UnknownTransformWritesUnknown = Assert<
  IsEqual<UseSiteValue<typeof _unknownTransform>, unknown>
>;

// <GenericSelect ...> : what the template type checker would generate,
// with the type parameter list copied from the factory
declare function genericSelectCtor<T extends Identified>(
  bindings: UseSiteBindings<typeof GenericSelect<T>>,
): T;

declare const users: User[];
declare const currentUser: WritableSignal<User | undefined>;

// <GenericSelect items={users} model:selected={currentUser}
//   label={(u) => u.name} on:change={(u) => u.name} />
const _inferred = genericSelectCtor({
  items: users,
  selected: currentUser,
  label: (u) => u.name,
  change: (u) => u.name,
});
type _InferredIsUser = Assert<IsEqual<typeof _inferred, User>>;

// <GenericSelect items={users} selected={users[0]} label={(u) => u.name} />
// — the model bound one-way contributes to inference as a plain value
const _inferredOneWay = genericSelectCtor({
  items: users,
  selected: users[0],
  label: (u) => u.name,
});
type _InferredOneWayIsUser = Assert<IsEqual<typeof _inferredOneWay, User>>;

// a one-way model value alone is enough to infer T
const _fromOneWayModel = genericSelectCtor({ selected: users[0] });
type _FromOneWayModelIsUser = Assert<IsEqual<typeof _fromOneWayModel, User>>;

genericSelectCtor({
  items: users,
  // @ts-expect-error a one-way model value must still match T
  selected: 42,
});

// @fragment option(item: User) { ... } contributes to inference as well
const _fromFragment = genericSelectCtor({ option: (_item: User) => {} });
type _FromFragmentIsUser = Assert<IsEqual<typeof _fromFragment, User>>;

genericSelectCtor({
  items: users,
  // @ts-expect-error label reads a property User does not have
  label: (u) => u.missing,
});

// @ts-expect-error items do not satisfy the constraint Identified
genericSelectCtor({ items: [1, 2] });

// Generic directive and derivation
export const genericSortable = generic(<T extends Identified>() =>
  directive({
    host: ref<HTMLElement>(),
    bindings: {
      items: input.required<T[]>(),
      sorted: output<T[]>(),
    },
    setup: ({ items, sorted }) => ({
      sort: () => sorted.emit([...items()]),
    }),
  }),
);

const _userSortable = ref<typeof genericSortable<User>>();
type _UserSortableExpose = Assert<
  IsEqual<ReturnType<typeof _userSortable>, { sort: () => void } | undefined>
>;

// A host type may mention T: the use site instantiates it together
// with the bindings. The host element is a separate argument, so a
// binding named host cannot collide with it
export const genericPicker = generic(<T extends HTMLElement>() =>
  directive({
    host: ref<T>(),
    bindings: { picked: output<T>(), host: input<string>('') },
    setup: ({ picked }, { host }) => ({
      pick: () => {
        const el = host();
        if (el) picked.emit(el);
      },
    }),
  }),
);

// A synchronous setup may return a bare T: the sync check is a constraint,
// resolved through T's own constraint, not a conditional deferred on T
export const genericValue = generic(<T extends string>() =>
  directive({
    host: ref<HTMLElement>(),
    bindings: { value: input.required<T>() },
    setup: ({ value }) => value(),
  }),
);

export const _genericUnconstrainedValue = generic(<T,>() =>
  directive({
    host: ref<HTMLElement>(),
    // @ts-expect-error an unconstrained T may be a Promise (with no overload
    // matching, TS also reports the no-bindings overload's mismatch)
    bindings: { value: input.required<T>() },
    // @ts-expect-error an unconstrained T may be a Promise
    setup: ({ value }) => value(),
  }),
);

declare function genericPickerCtor<T extends HTMLElement>(
  host: T,
  bindings: UseSiteDirectiveBindings<typeof genericPicker<T>>,
): T;

type UseSiteDirectiveBindings<D> =
  DeclarationOf<D> extends DirectiveInstance<any, infer B, any>
    ? { [K in keyof B]?: UseSiteValue<B[K]> }
    : never;

declare const inputEl: HTMLInputElement;
declare const divEl: HTMLDivElement;
declare const rootNode: RootNode;

// <input use:genericPicker(on:picked={(el) => el.value}) />
const _pickedInput = genericPickerCtor(inputEl, { picked: (el) => el.value, host: 'label' });
type _PickedInputIsInput = Assert<IsEqual<typeof _pickedInput, HTMLInputElement>>;

// <div use:genericPicker(on:picked={(el) => el.value}) />
// @ts-expect-error the host fixes T = HTMLDivElement, which has no value
genericPickerCtor(divEl, { picked: (el) => el.value });

// <Comp use:genericPicker() /> on a default (RootNode) root
// @ts-expect-error RootNode does not satisfy HTMLElement
genericPickerCtor(rootNode, {});

export const genericLabel = generic(<T,>() =>
  derivation({
    bindings: {
      value: input.required<T>(),
      format: input.required<(value: T) => string>(),
    },
    setup: ({ value, format }) => computed(() => format()(value())),
  }),
);

type _GenericLabelResult = Assert<
  IsEqual<
    DeclarationOf<typeof genericLabel<User>> extends DerivationInstance<any, infer R>
      ? R
      : never,
    string
  >
>;
