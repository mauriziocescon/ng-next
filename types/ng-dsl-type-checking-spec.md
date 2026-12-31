# Type Checking Judgment Specification

## `.ng` Template DSL

This document defines what the **template type checker** must verify — the
structure inside `@{ ... }` that TypeScript cannot check on its own: element and
component bindings, directives, root nodes, fragments, control flow, and refs.

Expressions are **not** in that set. Everything inside `{ ... }` is a plain
TypeScript expression, typed by TypeScript; §2 states only the scope, the forms
the DSL rejects, and how TypeScript's diagnostics are mapped back into the
`.ng` file. This specification does not restate TypeScript's typing rules.

Out of scope: parser, lowering pipeline, non-template TS helper APIs (`inject()`,
`provide()`, `injectionToken()`, opt-in `satisfies`).

Expected pipeline:

1. parse `@{ ... }` into a template tree, handing each `{ ... }` region to the
   TypeScript parser and carrying the resulting expression node opaquely;
2. assign the markup literal the type `TemplateMarkup<TAst>`;
3. check the tree using the judgments below, delegating expression typing to
   TypeScript;
4. lower the checked tree to runtime instructions.

The tree's concrete shape is the compiler's concern and is deliberately not
specified here — `TemplateAST` (`ng-types.ts`) is an opaque nominal token.
The judgments are stated over the node vocabulary in Notation.

Normative language follows RFC 2119: **must** / **must not** are required for
conformance; **may** describes implementation freedom.

---

## Notation

| Symbol | Meaning |
|--------|---------|
| `Γ` | Type environment (scope) |
| `Γ ⊢ e : T` | Under Γ, expression e has type T |
| `Γ ⊢ node ✓` | Under Γ, template node type-checks |
| `B(X)` | Bindings record of component/directive/derivation X |
| `E(X)` | Expose type of X |
| `T(C)` | Template markup type of component C |
| `H(D)` | Host element type of directive D |
| `I(tag)` | Intrinsic element host type (e.g. `I("button") = HTMLButtonElement`) |
| `RR(C)` | Renderable root nodes of C's template (excludes `@let`/`@derive`/`@fragment` and whitespace-only text) (§5.1) |
| `RN(C)` | The sole renderable root of C when C declares a native-element `rootNode`; undefined otherwise (§5.1) |
| `DeclaredRoot(C)` | Public root contract carried as R in `ComponentInstance`; the declared `element<T>()` type, or `RootNode` when omitted |
| `ActualRoot(C)` | Native element type `I(tag(RN(C)))`, resolved at declaration time; undefined for a default `RootNode` root (§5.1) |
| `Root(C)` | Root type used for directive compatibility at `<C .../>`: `DeclaredRoot(C)` (§6) |
| `⊑` | Assignability (subtype) |
| `≡` | Exact type equality |

Component metadata shape:

```
C : ComponentInstance<B, E, M, R>
B = bindings record
E = expose type (void when absent)
M = TemplateMarkup<TAst>
R = root type (RootNode when rootNode omitted; the declared element<T>() type, T ⊑ HTMLElement | SVGElement, otherwise)
```

### Template node vocabulary

The judgments are stated over the fields below. They name the **roles** a
parsed node carries, not a data structure — a compiler is free to represent
them however it likes.

| Node | Fields |
|------|--------|
| element (native or component) | `name`, `attributes`, `inputs`, `attrBindings`, `models`, `outputs`, `classes`, `styles`, `animations`, `references`, `directives`, `fragments`, `children` |
| directive application | `directiveName`, `inputs`, `models`, `outputs`, `fragments`, `ref` |
| fragment | `name`, `origin` (`inline` \| `implicitChildren`), `parameters`, `children` |
| derive | `name`, `derivation`, `inputs` |
| binding entry | `name`, plus `value` or `handler`; input entries also carry `once` |
| animate binding | `phase` (`enter` \| `leave`), `kind` (`class` \| `event`), `value` or `handler` |
| ref | `target` (a single identifier) |

`attributes` are static `name="literal"` pairs, interpreted as native
attributes (§4) or string-valued component inputs (§5). `inputs` are `name={expr}`
bindings, equivalently written `bind:name={expr}` — the prefix is optional
syntax and carries no separate judgment. Per §10.2 an input entry may target
either an input or a fragment binding. `attrBindings` are `attr:name={expr}`
bindings (§4). A component element's `fragments` are
the fragments *delivered* to it; a `@fragment` declaration anywhere else is an
ordinary child node (§10.1).

---

## 1. Scope Resolution

```
SCOPE-RESOLVE
─────────────────────────────────────────────────────────────────
Γ = Γ_template ∪ Γ_setup ∪ Γ_module ∪ Γ_intrinsic

Lookup priority: Γ_template > Γ_setup > Γ_module > Γ_intrinsic
First match wins.
```

- `Γ_template`: `@let`, `@derive`, `@fragment` declarations/parameters,
  `@for` item + context variables, `@if` aliases
- `Γ_setup`: variables/functions in the lexical setup scope captured by `@{ ... }`
- `Γ_module`: top-level imports, constants, enums, interfaces
- `Γ_intrinsic`: ECMAScript globals (`lib.es*`: `Math`, `JSON`, `Date`, …)
  and the WinterTC Minimum Common API (`console`, `setTimeout`, `URL`, …)

Browser host globals (`window`, `document`, `name`, `status`, `event`, …) are
not in Γ, including inside arrow bodies. Using one is D045; deliberate access
is written `globalThis.x`. Types are unaffected, and setup code outside
`@{ ... }` keeps the full global scope.

Derivation, component, and directive references must be simple identifiers (single
lexical name resolved through the scope chain). Dot-notation, conditional
expressions, or any non-identifier forms are parse errors.

Such an identifier is not inside a `{ ... }` region, so §2's diagnostic mapping
does not apply to it and D001 is not the code. A name that resolves to nothing
is D002; a name that resolves to the wrong kind — a `use:` target that is not a
directive, a `@derive` target that is not a derivation, a tag that is neither
intrinsic nor a component — is D003.

---

## 2. Expressions

Template expressions use `{expr}` syntax and are **plain TypeScript expressions**.

This specification does not restate TypeScript's typing rules. The `.ng` parser
owns the template grammar; each `{ ... }` region is handed to the TypeScript
parser and TypeScript assigns the expression its type. What follows is only
what the DSL adds: the scope the expression is checked in, the forms the DSL
rejects, and how TypeScript's diagnostics are reported.

```
EXPRESSION
─────────────────────────────────────────────────────────────────
{ e }    where e is a TypeScript expression
Γ        the template scope from §1 (SCOPE-RESOLVE)

TypeScript assigns   Γ ⊢ e : T
─────────────────────────────────────────────────────────────────
Γ ⊢ { e } ✓


RESTRICTED-FORMS
─────────────────────────────────────────────────────────────────
The following TypeScript forms must be rejected inside `{ ... }`:

  assignment (=, +=, ++, --, ...)      declaration statements
  await, yield                          class expressions
  import()                              comma operator
  new                                   satisfies
  type assertions (as, <T>)

Rejection must name the offending form           → D040

Scope of the ban: it applies to the binding expression and to every
expression nested within it, but NOT to the body of an arrow function
appearing in the expression. An arrow body is ordinary TypeScript — a
handler such as `on:click={() => { count.set(0); log(); }}` may contain
statements, and the DSL does not reach inside it.
─────────────────────────────────────────────────────────────────


DIAGNOSTIC-MAPPING
─────────────────────────────────────────────────────────────────
TypeScript diagnostics for e are reported at sourceSpan(e) in the `.ng` file.

D001 (unresolved identifier) and D017 (expression not assignable to a
binding type) are TypeScript diagnostics surfaced through this mapping, not
independent judgments of this specification. D045 (§1) is not: TypeScript
accepts those identifiers.
─────────────────────────────────────────────────────────────────


TEXT-INTERPOLATION
─────────────────────────────────────────────────────────────────
Γ ⊢ e : T    (any type — stringified at render;
              null/undefined render as empty string)
─────────────────────────────────────────────────────────────────
Γ ⊢ {e} ✓
```

The template tree carries each expression opaquely — its spans plus the
TypeScript node — and does not model its internals. The same holds for the type
annotations on `@fragment` parameters (§10.1): they are TypeScript types,
carried as written and resolved by TypeScript.

### 2.1 Markup Literal Typing

```
MARKUP-LITERAL
─────────────────────────────────────────────────────────────────
parse(@{ source }) = TAst : TemplateAST
─────────────────────────────────────────────────────────────────
Γ ⊢ @{ source } : TemplateMarkup<TAst>
```

`TemplateMarkup<TAst>` is opaque nominal markup — assignable to generic
`TemplateMarkup` but not vice versa.

### 2.2 Template Tree Traversal

```
CHECK-NODES(Γ, nodes)
─────────────────────────────────────────────────────────────────
Declaration forms extend Γ for the nodes that follow, so a child list is
checked left to right with Γ threaded through:

  Γ₀ = Γ

  for i in 0 .. n-1:
    Γᵢ ⊢ nodesᵢ ✓
    Γᵢ₊₁ = Γᵢ ∪ bind(nodesᵢ)

  bind(@let name = e)          = { name : T }           (§11)
  bind(@derive name = D(...))  = { name : Signal<T> }   (§9)
  bind(@fragment name(...))    = { name : Fragment<F> } (§10.1, standalone)
  bind(_)                      = ∅

Each node's own children are checked under its scoped Γ — the @for item and
context variables, @if aliases, @fragment parameters.
─────────────────────────────────────────────────────────────────
```

All three declaration forms are forward-scoped: a name is visible only to the
nodes that follow it, and does not escape the child list it is declared in. A
`@fragment` name is also visible inside its own body, for recursion (§10.1).
Elements count too: a `@let` inside a `<div>` is not visible after `</div>`,
unlike in Angular today.

The template root is the entry point: `CHECK-NODES(Γ, root.nodes)`, with Γ
assembled per §1 (SCOPE-RESOLVE).

### 2.3 Comments

`//` line comments and `/* */` block comments are permitted in markup and are
**discarded at parse time**. There is no comment node in the template tree, and
no judgment applies to them.

A comment is recognized only where a template node may begin. Inside text
content and attribute values, `//` and `/*` are ordinary characters — so
`<p>https://example.com</p>` is text, not a comment. Comments inside `{ ... }`
are TypeScript's, handled by the TypeScript parser.

---

## 3. Shared Binding Checks

These parameterized rules are reused by native elements (§4), components (§5),
directives (§7), and derivations (§9).

Each rule starts with `name ∈ keys(B)`, so an unknown binding is reported by the
rule that checks it: D011, or D027 for an inline `@fragment` (§3.4). A
directive's `name={expr}` with an unknown name resolves to no fragment, so it is
checked as an input and is D011 as well. Native elements resolve against the
DOM instead (§4, D010).

### 3.1 Input Check

```
CHECK-INPUT(Γ, B, input)
─────────────────────────────────────────────────
input.name ∈ keys(B)                                  → D011 if absent
BindingKind<B[input.name]> ∈ {input, model}           → D014 otherwise
B[input.name] : InputSignalWithTransform<T, W>
Γ ⊢ input.value : U    U ⊑ W                          → D017 on mismatch
─────────────────────────────────────────────────
```

A bound value is checked against the input's write type W; setup reads
the read type T. They differ only under a transform:
`input(0, { transform: (s: string) => Number(s) })` is
`InputSignalWithTransform<number, string>`, so a consumer supplies a
string and setup reads a number. Without a transform,
`InputSignal<T>` = `InputSignalWithTransform<T, T>`, so W = T. A model
has no transform: one-way binding checks against its T.

### 3.2 Model Check

```
CHECK-MODEL(Γ, B, model)
─────────────────────────────────────────────────
model.name ∈ keys(B)                                  → D011 if absent
BindingKind<B[model.name]> = model                    → D014 otherwise
B[model.name] : ModelSignal<T>
Γ ⊢ model.value : WritableSignal<U>                   → D018 if not writable
U ⊑ T  and  T ⊑ U                                     → D017 on mismatch
─────────────────────────────────────────────────
```

A two-way binding reads U as T and writes T back as U, so both directions
are checked. `WritableSignal<U> ⊑ WritableSignal<T>` is not enough:
TypeScript compares `set` bivariantly and accepts a `signal<string>` for a
`model<string>()`, whose T is `string | undefined`.

### 3.3 Output Check

```
CHECK-OUTPUT(Γ, B, output)
─────────────────────────────────────────────────
output.name ∈ keys(B)                                 → D011 if absent
BindingKind<B[output.name]> = output                  → D014 otherwise
B[output.name] : OutputEmitterRef<T>
Γ ⊢ output.handler : U
U ⊑ ((e: T) → void)                                   → D017 on mismatch
       (arity-safe: () → void is assignable)
─────────────────────────────────────────────────
```

### 3.4 Fragment Check

```
CHECK-FRAGMENT(Γ, B, frag)
─────────────────────────────────────────────────
frag.name ∈ keys(B)                                        → D027 if absent
BindingKind<B[frag.name]> = fragment                       → D014 otherwise
B[frag.name] : FragmentBinding<F>
frag.parameters = (p₁: T₁, ..., pₘ: Tₘ)
Fragment<(p₁: T₁, ..., pₘ: Tₘ) => void> ⊑ Fragment<F>      → D026
Γ' = Γ ∪ { frag.name : Fragment<(p₁: T₁, ..., pₘ: Tₘ) => void> }
       ∪ { paramᵢ.name : Tᵢ }
CHECK-NODES(Γ', frag.children)
─────────────────────────────────────────────────
```

Delivery is assignability — the same rule as a fragment prop (§10.2), so a
fragment is accepted or rejected identically whichever way it is delivered.
With `FragmentArgs<F> = [A₁, ..., Aₙ]` that means m ≤ n and Aᵢ ⊑ Tᵢ: a
fragment may ignore trailing arguments, and each parameter it declares must
accept what the receiver passes in that position.

This is the **inline** delivery form — a `@fragment` declared as a direct
child of a component element (§10.2). A `@fragment` anywhere else declares a
name without delivering it and is checked by FRAGMENT-DEF (§10.1) instead.
The by-value form `name={expr}` is CHECK-FRAGMENT-PROP (§10.2).

The `children` binding name is reserved at **declaration** time (D005): if
present in a component's `bindings`, it must be a `FragmentBinding<() => void>`.
Call-site delivery rules for all fragments (including `children`) are in §10.2.

### 3.5 Required Bindings Check

```
CHECK-REQUIRED(B, provided, context_label)
─────────────────────────────────────────────────
required(k) is a property of how k was declared, not of its type:

  input.required<T>()    required     input<T>() / input<T>(d)  optional
  model.required<T>()    required     model<T>()                optional
  fragment.required<F>() required     fragment<F>()             optional

∀ k ∈ keys(B) where required(k):
  BindingKind<B[k]> = input     → k ∈ provided_inputs
  BindingKind<B[k]> = model     → k ∈ provided_inputs ∪ provided_models
  BindingKind<B[k]> = fragment  → k ∈ provided_fragments

  provided_inputs     one-way entries: static `name="literal"` and `name={expr}`
                      inputs (with or without once:) whose binding is an
                      input or a model
  provided_models     two-way entries: `model:name={expr}`
  provided_fragments  every delivery mechanism of §10.2 (fragment props,
                      inline @fragment, implicit children)

Violation → D015 (component), D016 (directive), D031 (derivation)
─────────────────────────────────────────────────
```

A required model is satisfied by either form: binding it one-way is legal
(§5), and only drops the writeback.

Every binding declaration carries required-ness in its type, so a checker
reads `required(k)` from `B` — including across package boundaries:

  fragments          `RequiredFragmentBinding<F>` vs `OptionalFragmentBinding<F>`
  inputs and models  `BindingDecl<S, true>` vs `BindingDecl<S, false>`, where S
                     is the Angular signal (`InputSignal<User>`, `ModelSignal<T>`)

`BindingDecl` is a brand on the declaration only (`ng-types.ts`): setup,
providers and derivations receive the plain Angular signal S. Angular's own
`input.required<User>()` and `input<User>(d)` both erase to `InputSignal<User>`,
which is why the DSL's `input` / `model` wrap their return types.

### 3.6 Binding Identity Constraints

The checker compares native attribute, property and model names without
prefixes or DOM alias resolution.

```
NO-DUPLICATE-BINDINGS(node)
─────────────────────────────────────────────────
∀ name: |{a ∈ attributes | a.name = name}| ≤ 1
∀ name: |{b ∈ inputs ∪ models ∪ attrBindings | b.name = name}| ≤ 1
∀ name: |{b ∈ outputs | b.name = name}| ≤ 1
|references| ≤ 1
Violation → D012

A fragment must be delivered once, by one mechanism (§10.2). Let
delivered(name) = the fragment props in inputs, the inline fragments, and
the implicit children fragment, taken together:

∀ name: |delivered(name)| ≤ 1

  both occurrences are inline fragments  → D028
  otherwise (mechanisms differ)          → D012

Two occurrences of the same name in the same list get the more specific
code; a name arriving by two different mechanisms is an ordinary duplicate.

Exception: a pair differing only in the once: modifier — once:prop and prop
on the same element — is D021, not D012, for the same reason.

classes: repeatable (multiple class:name allowed per element)
styles: repeatable (multiple style:prop allowed per element)
animate: uses ANIMATE-CONSTRAINTS (§4.2)
∀ name: |{d ∈ directives | d.directiveName = name}| ≤ 1  → D025 (§7.1)
─────────────────────────────────────────────────


NO-DUPLICATE-DIRECTIVE-BINDINGS(dir)
─────────────────────────────────────────────────
The bindings carried by a single `use:D(...)` application have their own
identity slots, independent of the element's:

∀ name: |{b ∈ dir.inputs ∪ dir.models | b.name = name}| ≤ 1
∀ name: |{b ∈ dir.outputs | b.name = name}| ≤ 1
∀ name: |{b ∈ dir.fragments | b.name = name}| ≤ 1
|dir.ref| ≤ 1
Violation → D012

The once: exception of NO-DUPLICATE-BINDINGS applies here too: once:prop
and prop on the same application is D021.
─────────────────────────────────────────────────


NO-STATIC-DYNAMIC-CLASH(node)
─────────────────────────────────────────────────
∀ a ∈ attributes:  a.name ∉ {b.name | b ∈ inputs ∪ models ∪ attrBindings}   → D013

classes and styles may coexist with a static attribute or
dynamic binding for the same base name on native elements.
─────────────────────────────────────────────────
```

### 3.7 Ref Check

```
CHECK-REF(Γ, E, ref)
─────────────────────────────────────────────────
ref.target.name = x       x : Ref<X> ∈ Γ                → D030 otherwise

mode:  many    if X ⊑ readonly unknown[]   (a refMany() target)
       single  otherwise                    (a ref() target)

produced value:
  single:  P = undefined          if E = void,  E | undefined   otherwise
  many:    P = []                 if E = void,  E[]             otherwise

P ⊑ X                                                    → D030
─────────────────────────────────────────────────
```

The check is assignability, not equality: `Ref` is read-only, so a ref
declared with a broader type safely receives a narrower value —
`<div ref={el}>` accepts `el = ref<HTMLElement>()` as well as
`ref<HTMLDivElement>()`. Mode comes from the declared type, so
a variable typed `Ref<unknown>` is a single ref and `refMany<HTMLElement>()` a list.

For native elements, `E = H` (the host element type).
For components, `E = E(C)` (the expose type).
For directives, `E = E(D)` (the directive expose type).

Note: a `ref()` variable (`Ref<T | undefined>`) may appear at multiple sites
across the template. The last active site in rendered template order wins; when
it is removed, the ref falls back to the previous active site, or `undefined` when
none remains. This supports patterns like `@if`/`@else` branches sharing a ref. Use
`refMany()` when collecting multiple simultaneously-active instances.

### 3.8 once: Binding

```
ONCE-BINDING
─────────────────────────────────────────────────
once: applies ONLY to inputs (InputSignal) — component, directive and
derivation inputs. It is not a DOM feature.

once:model:*                       → D020
once:on:*                          → D020
once:attr:*                        → D020
once: on a native element property → D020
once: on a fragment prop (§10.2)   → D020
once:prop + prop on same target    → D021
─────────────────────────────────────────────────
```

The `model:`/`on:`/`attr:` cases are parse-time (the grammar admits `once:` only before
an input name); the other two are check-time, resolved via §4 and the binding
record (§10.2).

---

## 4. Native Element

```
ELEMENT-RESOLUTION
─────────────────────────────────────────────────────────────────
tag ∈ IntrinsicElements           → INTRINSIC-ELEMENT
tag ∉ IntrinsicElements ∧ resolve(tag, Γ) ≠ ∅ → COMPONENT-ELEMENT (§5)
tag ∉ IntrinsicElements ∧ resolve(tag, Γ) = ∅ → D002

The template root is in the SVG namespace when DeclaredRoot(C) ⊑ SVGElement
(§5.1), otherwise HTML. Other elements inherit their parent's namespace.
Children of SVG <foreignObject> default to HTML. An <svg> always starts an
SVG subtree.
IntrinsicElements = lib.dom's HTMLElementTagNameMap for HTML or
SVGElementTagNameMap for SVG.
A hyphenated tag is intrinsic only when registered in HTMLElementTagNameMap
(global augmentation); otherwise D002.

Known limitation: a component with the default rootNode has an HTML
template root, so it cannot have SVG content such as <g> or <circle> at
its root. Declare an SVG rootNode, or wrap the content in <svg>.
─────────────────────────────────────────────────────────────────


INTRINSIC-ELEMENT
─────────────────────────────────────────────────────────────────
tag ∈ IntrinsicElements    H = I(tag)

∀ attr ∈ node.attributes:       CHECK-NATIVE-TEXT-ATTR(Γ, tag, attr)
∀ input ∈ node.inputs:          CHECK-NATIVE-INPUT(Γ, H, input)
∀ ab ∈ node.attrBindings:       CHECK-NATIVE-ATTR(Γ, tag, ab)
∀ output ∈ node.outputs:        CHECK-NATIVE-OUTPUT(Γ, tag, output)
∀ model ∈ node.models:          CHECK-NATIVE-MODEL(Γ, H, model)
∀ cls ∈ node.classes:           CLASS-BINDING(Γ, cls)
∀ sty ∈ node.styles:            STYLE-BINDING(Γ, sty)
∀ anim ∈ node.animations:       CHECK-ANIMATE-BINDING(Γ, anim)
∀ dir ∈ node.directives:        CHECK-DIRECTIVE-USE(Γ, H, dir)
∀ ref ∈ node.references:        CHECK-REF(Γ, H, ref)
CHECK-NODES(Γ, node.children)
NO-DUPLICATE-BINDINGS(node)
NO-STATIC-DYNAMIC-CLASH(node)
─────────────────────────────────────────────────────────────────
Γ ⊢ <tag ...> ✓
```

A native element has no fragment *delivery* surface, but a `@fragment`
declared among its children is an ordinary declaration — it introduces a name
in scope and is checked by FRAGMENT-DEF (§10.1), exactly as `<ng-template>`
inside a `<div>` works today. It is not an error.

Native-specific binding rules (resolve properties/events from the DOM type
system rather than a `bindings` record):

```
CHECK-NATIVE-TEXT-ATTR
─────────────────────────────────────────────────
attr.name ∈ Attrs(tag)                                 → D010 on failure
x="v" ≡ attr:x={'v'} except for class and style, which supply static styling.


CHECK-NATIVE-INPUT
─────────────────────────────────────────────────
input.name ≠ "className"                               → D010 otherwise
input.name ∈ Props(H)    Props(H)[input.name] = T      → D010 if absent
  (exception: class and style, T = string)
input.once = false                                     → D020 otherwise
Γ ⊢ input.value : U     U ⊑ T                          → D017 on mismatch

Names are DOM property names (tabIndex, ariaLabel, htmlFor); there is no
attribute-to-property alias table. A hyphenated name is D010, with the hint
"use attr:name={…} or the camelCase property".


CHECK-NATIVE-ATTR
─────────────────────────────────────────────────
attr:name={expr}
ab.name ∉ {"class", "style"}                           → D010 otherwise
ab.name ∈ Attrs(tag)                                   → D010 if absent
Γ ⊢ ab.value : U
U ⊑ string | number | boolean | null | undefined       → D017 on mismatch

null and undefined remove the attribute. Other values are stringified.
For boolean attributes, attr:disabled={false} leaves the attribute present,
while disabled={false} clears it.


CHECK-NATIVE-OUTPUT
─────────────────────────────────────────────────
output.name ∈ Events(tag)                              → D010 if absent
Ev = Events(tag)[output.name]
Γ ⊢ output.handler : U
U ⊑ ((e: Ev) → void)    (same arity-safe rule as §3.3)  → D017 on mismatch


CHECK-NATIVE-MODEL
─────────────────────────────────────────────────
tag ∈ {"input", "select", "textarea"}                  → D019 otherwise
model.name ∈ ModelableProps(H)                         → D010 if absent
ModelableProps(H)[model.name] = T
Γ ⊢ model.value : WritableSignal<U>                    → D018 if not writable
U ⊑ T  and  T ⊑ U                                      → D017 on mismatch

As in CHECK-MODEL (§3.2). The DOM can write any string, so a
signal<'a' | 'b'> cannot bind to a native `value`.
```

Native surface for `tag` in its resolved namespace (`H = I(tag)`):

- `Props(H)`: the writable, non-function properties of `H`, excluding `on*`
  handler properties.
- `Events(tag)`: `HTMLElementEventMap` / `SVGElementEventMap` plus element-specific events.
- `Attrs(tag)`: an Angular-owned map of attribute names: global and per-tag
  attributes, `aria-*` and any `data-*`, excluding `on*`. Values are strings.
- A registered custom element may declare extra attribute names and custom
  events through an augmentable interface exported by Angular (e.g.
  `NgCustomElements { 'my-el': { attributes?: 'variant'; events?: { picked:
  CustomEvent<string> } } }`); they extend `Attrs(tag)` and `Events(tag)`.

Property and `attr:` bindings to URL/HTML contexts are sanitized as in Angular
today.

### 4.1 class: and style: Typing

`class:` and `style:` apply **only** to native elements. Using them on component
elements is a compile-time error (D023).

```
CLASS-BINDING
─────────────────────────────────────────────────
class:name={expr}    Γ ⊢ expr : T    (any type — truthiness)


STYLE-BINDING
─────────────────────────────────────────────────
style:prop={expr}    Γ ⊢ expr : string | number | null
```

### 4.2 animate: Typing

```
CHECK-ANIMATE-BINDING(Γ, anim)
─────────────────────────────────────────────────
anim.kind = "class"  → ANIMATE-CLASS-BINDING(Γ, anim.value)
anim.kind = "event"  → ANIMATE-EVENT-BINDING(Γ, anim.handler)
Both forms are subject to ANIMATE-CONSTRAINTS.
─────────────────────────────────────────────────


ANIMATE-CLASS-BINDING
─────────────────────────────────────────────────
animate:phase={expr}   where phase ∈ {"enter", "leave"}
Γ ⊢ expr : string | string[]                           → D038 on mismatch


ANIMATE-EVENT-BINDING
─────────────────────────────────────────────────
on:animate:phase={handler}   where phase ∈ {"enter", "leave"}
Γ ⊢ handler : (event: AnimationCallbackEvent) => void   → D039 on mismatch

AnimationCallbackEvent = { target: Element; animationComplete: VoidFunction; }


ANIMATE-CONSTRAINTS
─────────────────────────────────────────────────
- applies ONLY to native elements (not components → D034)
- phase must be "enter" or "leave" → D035 (parse-time: the grammar admits only
  those two phase names)
- at most one animate:enter and one animate:leave (class form) per element → D036
- at most one on:animate:enter and one on:animate:leave per element        → D037
- both phases and both forms (class + event) can coexist on the same element
─────────────────────────────────────────────────
```

---

## 5. Component Element

```
COMPONENT-ELEMENT
─────────────────────────────────────────────────────────────────
C = resolve(tag, Γ)
C : ComponentInstance<B, E, M, R>                          → D003 otherwise
  (a generic C is first instantiated: B, E are those of
   GENERIC-INSTANTIATION(C, node), §12; M and R never mention T)

node.classes ≠ []        → D023
node.styles ≠ []         → D023
node.animations ≠ []     → D034
node.attrBindings ≠ []   → D011  (attr: is native-only)

∀ attr ∈ node.attributes:  CHECK-COMP-TEXT-INPUT(Γ, B, attr)
∀ b ∈ node.inputs:         dispatch on BindingKind<B[b.name]> (§12):
                             b.name ∉ keys(B) → D011
                             input    → CHECK-INPUT(Γ, B, b)
                             model    → CHECK-INPUT(Γ, B, b)   (see note)
                             fragment → CHECK-FRAGMENT-PROP(Γ, B, b)
                             output   → D014
                             unknown  → D014
∀ model ∈ node.models:     CHECK-MODEL(Γ, B, model)
∀ output ∈ node.outputs:   CHECK-OUTPUT(Γ, B, output)
Γ_content = Γ ∪ { frag.name : Fragment<F_frag>
                  | frag ∈ node.fragments, frag.origin = "inline" }
  (F_frag = frag's declared parameter list => void, §10.1)
∀ frag ∈ node.fragments where frag.origin = "inline":
  CHECK-FRAGMENT(Γ_content, B, frag)
∀ frag ∈ node.fragments where frag.origin = "implicitChildren":
  B["children"] : FragmentBinding<() => void>                    → D027
  CHECK-NODES(Γ_content, frag.children)
∀ ref ∈ node.references:   CHECK-REF(Γ, E, ref)
node.children = []         (nested content is lowered to the
                            "implicitChildren" fragment — §10.2)
∀ dir ∈ node.directives:  CHECK-DIRECTIVE-USE(Γ, Root(C), dir)
CHECK-REQUIRED(B, provided, "component")
NO-DUPLICATE-BINDINGS(node)
NO-STATIC-DYNAMIC-CLASH(node)
─────────────────────────────────────────────────────────────────
Γ ⊢ <C ...> ✓
```

Every component accepts directives syntactically; incompatibility is reported by
HOST-COMPAT (§7) as D024.

**On binding a `model()` one-way.** `model` dispatches to CHECK-INPUT because
`ModelSignal<T> ⊑ InputSignal<T>` (§3.5), so one-way binding is legal and
writeback needs `model:` (D018).

Component-specific rule:

```
CHECK-COMP-TEXT-INPUT
─────────────────────────────────────────────────
attr.name ∈ keys(B)                                    → D011 if absent
B[attr.name] : InputSignalWithTransform<T, W>          → D014 on wrong kind
attr.value is string literal V    V : literal type
V ⊑ W                                                  → D017 on mismatch
─────────────────────────────────────────────────
```

### 5.1 Component Declaration Contracts

TypeScript API well-formedness rules (not template-node judgments):

```
STATIC-DECLARATION
─────────────────────────────────────────────────────────────────
A declaration is a call to component(...), directive(...) or
derivation(...), identified by the resolved symbol (the function
imported from Angular), not by its local name. Every declaration must be
statically analyzable: the compiler reads its whole shape from source,
without executing code and without type inference.

The callee is the imported binding itself — a named import (renaming in
the import clause is fine) or a namespace member (`ng.component`). A
local alias (`const c = component; c({...})`) is not recognized → D008.

Statically resolvable value: a literal, or an identifier bound by a
module-level `const` (in this file or imported) to a statically
resolvable value. Calls, spreads, conditionals and computed keys are
not statically resolvable. A `const` imported from a declaration file may
have no initializer: it is resolvable when its declared type is a string
literal type, which is then its value.

Declaration site
  the call is the initializer of a module-level `const`       → D008
  (not created inside a function, loop, or conditional)

Generic declaration
  the initializer may instead be generic(<factory>), where the
  factory is an inline arrow function with
    at least one type parameter (constraints and defaults allowed)
    no value parameters
    an expression body that is a direct component(...),
      directive(...) or derivation(...) call                  → D008
  the inner call is the declaration: every rule below applies
  to it unchanged, with the factory's type parameters in scope
  generic(...) has no runtime effect: the compiler unwraps it

  the declared const is a declaration, not a function: a call
    (`Select()`, `Select<User>()`, `Select?.()`) is rejected      → D008
  its type keeps the factory's call signature only so that type
    queries can instantiate it (`typeof Select<User>`); TypeScript
    alone accepts the call, so the compiler must reject it
  every other use is unchanged: a tag, `use:` or `@derive` target,
    `inject(Select)`, `ref<typeof Select>()`, an import or export

Config
  the argument is an object literal                            → D008
  no spread, no computed keys                                  → D008
  no shorthand properties (`{ bindings, setup }` is a reference
    to outer variables, not an inline value)                   → D004 / D008
  setup is an inline arrow function or function expression     → D008
  style / styleUrl is a statically resolvable string           → D008

Declaration primitives                                         → D004
  per BINDING-PRIMITIVE-PLACEMENT (bindings, rootNode, host)
  and FRAGMENT-SIGNATURE (fragment type arguments)

Providers                                                      → D007
  per PROVIDERS-STATIC

The same rule applies to directive(...) (§7.2) and derivation(...)
(§9.1); keys a declaration kind does not admit are already rejected by
its TypeScript signature.

A generic declaration is read at its type parameters' constraints
wherever no instantiation is available: refs and inject() of
`typeof C` (an explicit `typeof C<User>` instantiates it), root types
(§6), and providers — tokens are module-level consts, so what providers
registers cannot vary with T. A directive's host type may mention T:
it is instantiated with the bindings (§7). Use sites instantiate it by inference
(§12 GENERIC-INSTANTIATION).

Precedence: D008 is reported before any rule that inspects the config's
contents. A setup that is not inline reports D008, and its @{ } literal
does not also report D009.
─────────────────────────────────────────────────────────────────


SETUP-RETURN
─────────────────────────────────────────────────────────────────
setup returns: M | { template: M } | { template: M, expose: E }
where M : TemplateMarkup<TAst>
The object form is exact: a key other than template / expose → D008
Any other return shape → D008
→ component(...) : ComponentInstance<B, E, M, R>

When declarations reference each other's expose, annotate the exposed
locals that depend on the other declaration; otherwise TypeScript reports
a circular inference error. `satisfies` does not break the cycle.

  const tabs = refMany<typeof Tab>();      // Tab injects Tabs
  const labels: Signal<string[]> = computed(() => tabs().map(t => t.label()));


SINGLE-TEMPLATE-RULE
─────────────────────────────────────────────────────────────────
setup body contains exactly one @{ } literal (markup literal).
That literal must appear only at the tail position:
  - Direct return: setup: () => @{ ... }
  - Block return:  setup: () => { ...; return @{ ... }; }
  - Object return: setup: () => { ...; return { template: @{ ... }, expose }; }

Multiple @{ } literals in setup → D009
@{ } inside branches, loops, or non-tail position → D009
─────────────────────────────────────────────────────────────────


PROVIDERS-INPUTS-ONLY
─────────────────────────────────────────────────────────────────
For component(...) and directive(...), providers receives
Pick<B, input keys only>. Models (including ModelSignal's InputSignal
supertype), outputs, and fragments are excluded → D007.
The selected input signals retain their declared value types, including
undefined for optional inputs.


PROVIDERS-STATIC
─────────────────────────────────────────────────────────────────
For component(...) and directive(...), when providers is present:

  providers is an inline arrow function or function expression
  its body is an array literal, or a block whose only statement is
    `return <array literal>;`
  each element is a direct call provide(token) or provide(token, factory)
  no spread, no conditional elements, no holes
  token is an identifier (optionally namespace-qualified, `ns.Token`)
    resolving to a module-level class declaration, or to a const
    initialized by injectionToken(...), injectionToken.multi(...) or
    new InjectionToken(...)
  for a const imported from a declaration file, which has no initializer,
    its declared type must be DiToken, DiMultiToken (or their factory
    variants DiTokenWithFactory, DiMultiTokenWithFactory) or
    InjectionToken
Violation → D007

Factories are ordinary TypeScript: they may contain any logic and read
inputs. Only the list itself — which tokens, how many, in what order —
must be static.


BINDING-PRIMITIVE-PLACEMENT
─────────────────────────────────────────────────────────────────
input(), input.required(), model(), output(), fragment() and
fragment.required() may appear only as direct property values of the
`bindings` object literal of component(...), directive(...) or
derivation(...).

  bindings is an object literal                    (not a reference)
    optionally wrapped in `satisfies T` for interface conformance,
    or in parentheses; nothing else (no `as`, no calls)
  keys are identifiers or string literals          (no computed keys)
  no spread
  each value is a direct call to a binding primitive
                                                   (no conditionals,
                                                    no wrapper calls)

element<T>() may appear only as the direct value of `rootNode`.
A directive's `host` must be a direct ref<H>() call.

Calling a binding primitive or element() anywhere else — in setup,
providers, or module scope — or breaking any premise above → D004.

Since a primitive cannot be called outside `bindings`, a shared record
(`bindings: shared` or `...shared`) is rejected at its own definition
as well: there is no static way to reuse bindings.


FRAGMENT-SIGNATURE
─────────────────────────────────────────────────────────────────
The type argument of fragment<F>() / fragment.required<F>() is required,
written inline, and is a function type:

  (p₁: T₁, ..., pₙ: Tₙ) => void        n ≥ 0; () => void for no parameters

  every parameter is named and typed
  no optional parameters (p?: T), no rest parameters (...p: T[])
  no type parameters of its own, no `this` parameter (it may refer
    to the type parameters of an enclosing generic declaration)
  the return type is written `void`
  not a type alias or any other indirection
Violation → D004

An array payload is an ordinary parameter: (rows: Row[]) => void.

`ng-types.ts` enforces most of this as types: a missing type argument,
a non-void return, and optional or rest parameters make fragment()
return a FragmentSignatureError whose message names the rule; a non-
function type argument fails the FragmentSignature constraint; an
unnamed parameter is TS7051 under `strict`. Aliases, type parameters,
`this` parameters, and the literal spelling of `void` are checked by the
compiler.

The return type carries no meaning — invoking a source yields opaque
TemplateMarkup (§10.1) — and is fixed to `void` so there is one way to
write it. Parameter names are documentation: they reach the callable
signature and the generated contract, but D026 compares parameter lists
positionally — an inline @fragment's parameter names need not equal the
binding's.
─────────────────────────────────────────────────────────────────


RESERVED-COMPONENT-BINDINGS
─────────────────────────────────────────────────────────────────
if "children" ∈ keys(B):  B["children"] : FragmentBinding<() => void>   → D005 otherwise

if "ref" ∈ keys(B) (component only):  → D006
─────────────────────────────────────────────────────────────────


ON-PREFIX-WARNING
─────────────────────────────────────────────────────────────────
∀ k ∈ keys(B) of component(...), directive(...) or derivation(...):
  k starts with "on" → D022 (warning)

Reported once at the declaration site, not at each call site.
─────────────────────────────────────────────────────────────────


ELEMENT-ROOT
─────────────────────────────────────────────────────────────────
`rootNode` defaults to `RootNode` when omitted; it is not declared as
`element<RootNode>()`. Declaring `element<T>()` with `T ⊑ HTMLElement | SVGElement`
(e.g. `element<HTMLElement>()`, `element<HTMLButtonElement>()`,
`element<SVGSVGElement>()`) opts into a native-element root. The declared
root type is reflected in `ComponentInstance` as its `R` parameter, read via
`ComponentRootOf<C>`.
The bound `T ⊑ HTMLElement | SVGElement` is checked on the `element<T>()` call
itself (`element<string>()`, `element<RootNode>()` are TypeScript errors there).
`element<never>()` is rejected too: it does not fall back to the `RootNode`
default — omit `rootNode` for that.

RR(C) = the root nodes of T(C), excluding
  - declaration-only nodes: @let, @derive, @fragment
  - whitespace-only text
A top-level @let or @fragment declaration beside the root element is therefore
not a second root.

When C declares a native-element rootNode (rootNode: element<T>() where T ⊑ HTMLElement | SVGElement):
  |RR(C)| = 1                                    → D041 otherwise
  RN(C) = the single member of RR(C)
  RN(C) is not a block construct (@if/@for/@switch/@defer/@boundary)  → D042
  RN(C) is a native element                                          → D043
  ActualRoot(C) = I(tag(RN(C)))
  DeclaredRoot(C) = T
  ActualRoot(C) ⊑ DeclaredRoot(C)                                     → D044 otherwise
  Root(C) = DeclaredRoot(C)

  A block construct is any control-flow block (@if/@for/@switch), a @defer
  block (or its companion @placeholder/@loading/@error blocks), or a @boundary
  block. RN(C) must be a statically/unconditionally present node, not nested in
  any of these.

  Diagnostic precedence: D041 is checked first, then D042, then D043, then D044.
  D044 is checked only after a valid native root has been established. D042 is
  the specific case of D043 that has a better message, so a block-wrapped root
  reports D042 and never D043.

Otherwise C has the default rootNode:
  RN(C) and ActualRoot(C) are undefined
  DeclaredRoot(C) = Root(C) = RootNode     no root diagnostic applies

Root(C) is what a directive applied at a `<C .../>` call site attaches to; see
§6 for resolution and §7 for the RootNode-root (inert) mechanism.
─────────────────────────────────────────────────────────────────
```

**Proposed provider semantics (components and directives):** call `providers(inputs)`
synchronously once per instance after input seeding, outside an injection context
and without reactive tracking. Input reads are allowed; `inject()` is unavailable.
Register the returned array before `setup`; resolve value factories lazily in an
injection context using Angular's normal provider semantics. Input changes do not
rerun the callback, rebuild registrations, or automatically recreate services;
retained input signals remain readable.

Token identities, registration count/order, and provider kinds are fixed across
instances, preserving repeated multi-token order. PROVIDERS-STATIC enforces this
by construction: the list is an array literal of direct `provide(...)` calls with
statically resolvable tokens, so it cannot vary per instance. Closures and values
may depend on inputs, including conditional logic inside factories;
input-dependent token/list selection is rejected (D007). The TypeScript sketches
in `ng-types.ts` cannot express this; it is a compiler check.

---

## 6. Root Resolution

A directive applied at `<C .../>` attaches to C's root in one step and no
further: attachment is non-transitive. A component whose entire template is
`<Other />` is legal, its root type is still `RootNode`, and directives applied
to it never reach `Other`.

```
ROOT-RESOLUTION
─────────────────────────────────────────────────────────────────
Native element N:
  Root(N) = I(tag(N))

Component C declaring a native-element rootNode:
  RN(C) = the single renderable root node of T(C)
                (§5.1 ELEMENT-ROOT; D041/D042/D043/D044)
  RN(C) is a native element by rule, so resolution terminates here.
  ActualRoot(C) ⊑ DeclaredRoot(C) was checked at declaration time.
  Root(C) = DeclaredRoot(C)

Component C with the default rootNode:
  Root(C) = RootNode
  T(C) is not inspected at all, so resolution terminates immediately.

Directive checks pass Root(C) as H_host to CHECK-DIRECTIVE-USE (§7).
─────────────────────────────────────────────────────────────────
```

RN(C) and Root(C) follow §5.1 ELEMENT-ROOT (D041/D042/D043/D044).
For a generic declaration (§5.1) Root(C) is read at the type parameters'
constraints. A root that mentions a type parameter (`rootNode: element<T>()`)
needs no separate rule: no concrete root element is assignable to an
arbitrary T, so ELEMENT-ROOT reports D044.

---

## 7. Directive Application

```
CHECK-DIRECTIVE-USE(Γ, H_host, dir)
─────────────────────────────────────────────────────────────────
D = resolve(dir.directiveName, Γ)                  → D002 if unresolved
D : DirectiveInstance<H_D, B_D, E_D>               → D003 otherwise
  (a generic D is first instantiated: B_D, E_D by
   GENERIC-INSTANTIATION(D, dir), §12, with H_host as host — so
   HOST-COMPAT holds against the instantiated H_D)

HOST-COMPAT:  H_host ⊑ H_D                         → D024

∀ input ∈ dir.inputs:       CHECK-INPUT(Γ, B_D, input)
∀ output ∈ dir.outputs:     CHECK-OUTPUT(Γ, B_D, output)
∀ model ∈ dir.models:       CHECK-MODEL(Γ, B_D, model)
∀ frag ∈ dir.fragments:     CHECK-DIRECTIVE-FRAGMENT(Γ, B_D, frag)
CHECK-REQUIRED(B_D, provided, "directive")
NO-DUPLICATE-DIRECTIVE-BINDINGS(dir)

if dir.ref:   CHECK-REF(Γ, E_D, dir.ref)
─────────────────────────────────────────────────────────────────
Γ ⊢ use:D(...) ✓
```

Compatibility is structural, so DOM types with compatible members are
interchangeable: `host: ref<HTMLDivElement>()` also accepts an `<input>`. `host`
guarantees the members a directive can use, not the tag name.

HOST-COMPAT (`H_host ⊑ H_D`) is ordinary TypeScript assignability, D024 on
failure, with `H_host = Root(C)` (§5.1 ELEMENT-ROOT). So a default RootNode root
(§6) rejects a DOM-only `host: ref<HTMLElement>()` as D024 and accepts hosts that
admit RootNode (`host: ref<RootNode>()`, `host: ref<HTMLElement | RootNode>()`),
while `host: ref<RootNode>()` fails against native elements and native-element-rootNode
components. A RootNode host is inert: it attaches, runs setup, injects, and reads
its own bindings, but cannot reach the DOM through `host`, since RootNode is a
members-less brand. Use `isRootNode` to distinguish host kinds: it narrows
`HTMLElement | RootNode`, does not export its brand symbol, and avoids
`instanceof` (which fails under SSR).

Fragment-specific check for directives:

```
CHECK-DIRECTIVE-FRAGMENT(Γ, B_D, frag)
─────────────────────────────────────────────────
CHECK-FRAGMENT-PROP(Γ, B_D, frag)                      (§10.2)
  required declaration → source must be Fragment<F>
  optional declaration → source may be Fragment<F> | undefined
  once: is rejected                                  → D020
─────────────────────────────────────────────────
```

Inline `@fragment` is component-only; directives receive fragments only by
reference via `name={expr}`, and an inline `@fragment` in a directive use is
rejected as D029 (parse-time). Since `name={expr}` cannot distinguish
`dir.inputs` from `dir.fragments` at parse time (the §10.2 ambiguity), the split
is made after `D` resolves by `BindingKind<B_D[name]>` (§12), as COMPONENT-ELEMENT does.

### 7.1 Directive Uniqueness

A directive may be instantiated at most once per resolved host element.
Repeated directive identifiers on the same element are compile-time errors
(D025). Other collisions, including those between a component's native root
and its call site, are runtime errors.

### 7.2 Directive Declaration Contracts

TypeScript API well-formedness rules (not template-node judgments):

```
DIRECTIVE-PROVIDERS
─────────────────────────────────────────────────────────────────
With bindings B:
  providers?: (inputs: InputsOnly<B>) => Provider[]
Without a bindings record:
  providers?: () => Provider[]

InputsOnly uses PROVIDERS-INPUTS-ONLY (§5.1); excluded binding access → D007.
The list itself follows PROVIDERS-STATIC (§5.1) → D007.
The declaration follows STATIC-DECLARATION (§5.1): `host` a direct
ref<H>() call, `bindings` an object literal, `setup` inline → D004 / D008.
The callback must return Angular Provider[]; other type mismatches → D017.
Host context and setup's expose result are not callback arguments.
Provider semantics follow §5.1.
─────────────────────────────────────────────────────────────────
```

```
DIRECTIVE-SETUP-SYNC
─────────────────────────────────────────────────────────────────
setup: (bindings, { host }) => E    where E ⋢ PromiseLike<any>
setup runs synchronously inside the directive's injection context; an
async setup (or any setup returning a PromiseLike) would resume outside
it and expose a Promise → D008
Inside generic(...), a setup returning a type parameter T is checked
through T's constraint: <T extends string> passes, an unconstrained T
(which may be a Promise) → D008
─────────────────────────────────────────────────────────────────
```

`providers` is declaration configuration, not a consumer-bindable key and not
part of `B`. It does not change `DirectiveInstance<H, B, E>`, host compatibility,
required consumer bindings, or expose/ref inference. It is also permitted on
inert `RootNode` directives: lack of a DOM surface does not prevent DI.

---

## 8. Control Flow

### 8.1 @if

```
IF
─────────────────────────────────────────────────
Γ ⊢ expression : T    (any type — truthiness)

FLOW: branches must be checked as if lowered to a TypeScript if/else-if/else
      chain in declaration order — own condition true, preceding ones false.
      Regions are parsed per §2 but checked in that one flow context.

if alias: Γ' = Γ ∪ { alias : expression narrowed to truthy (per FLOW) }
else:     Γ' = Γ
CHECK-NODES(Γ', branch.children)
```

Γ carries declarations, FLOW carries narrowing — TypeScript's, so there is no
narrowing operator here. It reaches identifiers and property-access paths, not
repeated calls: `@if (user()) { {user().name} }` leaves `user()` possibly-null.
The alias form (`expressionAlias`) covers that case.

### 8.2 @for

```
FOR
─────────────────────────────────────────────────
Γ ⊢ expression : Iterable<T> | T[]
Γ ⊢ trackBy : expression referencing item/context vars

Γ' = Γ ∪ {
  itemName : T,
  $index : number, $count : number,
  $first : boolean, $last : boolean,
  $even : boolean, $odd : boolean,
} ∪ aliases

CHECK-NODES(Γ', children)
if empty block: CHECK-NODES(Γ, empty.children)
```

### 8.3 @switch

```
SWITCH
─────────────────────────────────────────────────
Γ ⊢ expression : T
∀ case:
  Γ ⊢ case.expression : U    U comparable to T
  CHECK-NODES(Γ, case.children)

FLOW: cases must be checked as if lowered to a TypeScript switch statement, so
      a discriminant narrows in each case body and `@default` sees the residual.
```

Same reach and limits as §8.1 — and no alias form here, so a `@switch` on a call
expression narrows nothing.

---

## 9. @derive

```
DERIVE
─────────────────────────────────────────────────────────────────
D = resolve(derivation_name, Γ)                    → D002 if unresolved
D : DerivationInstance<B_D, T>                     → D003 otherwise
  (a generic D is first instantiated by
   GENERIC-INSTANTIATION(D, node), §12)

∀ input ∈ node.inputs:  CHECK-INPUT(Γ, B_D, input)
CHECK-REQUIRED(B_D, provided, "derivation")
Any non-input binding form → D032

Γ' = Γ ∪ { node.name : Signal<T> }
─────────────────────────────────────────────────────────────────
Γ ⊢ @derive name = D(...)    producing Γ'
```

Scoped like `@let` (§11). The instance lives as long as its enclosing view; each
`@for` iteration owns an independent instance.

### 9.1 Derivation Declaration Contract

A TypeScript API well-formedness rule (not a template-node judgment):

```
DERIVATION-BINDINGS-INPUTS-ONLY
─────────────────────────────────────────────────────────────────
∀ k ∈ keys(B) of derivation(...):  BindingKind<B[k]> = input
Model, output or fragment binding → D033

A derivation has no DOM surface — no host, no events, no content — so the
only binding kind that means anything is an input.

The declaration follows STATIC-DECLARATION (§5.1): `bindings` an object
literal (D004), `setup` inline (D008).
─────────────────────────────────────────────────────────────────
```

Enforced at the type level by `ValidateDerivationBindings` (`ng-types.ts`),
which maps a non-input binding to `never`. D032 is the template-side
counterpart: D033 rejects the *declaration*, D032 the *call site*.

---

## 10. Fragment & @render

### 10.1 @fragment Declaration

```
FRAGMENT-DEF
─────────────────────────────────────────────────────────────────
@fragment name(p₁: T₁, ..., pₙ: Tₙ) { children }

As a direct child of a component element: delivered to the parent's matching
binding, checked via CHECK-FRAGMENT(Γ, B_parent, frag) — §10.2.

Anywhere else — native element, control-flow block, template root — it is
standalone: it declares a name without delivering it.
  Γ' = Γ ∪ { name : Fragment<F> } ∪ { p₁: T₁, ..., pₙ: Tₙ }
  CHECK-NODES(Γ', children)

In both cases name : Fragment<F>, where F = (p₁: T₁, ..., pₙ: Tₙ) => void
— the declared parameter list (() => void for none), the same form
FRAGMENT-SIGNATURE requires of a binding. Where the name is visible:

  standalone  forward-scoped like @let and @derive: the siblings that follow
              it in source order and their descendants, and its own body;
              not before it or outside its child list
  inline      throughout the component's content (Γ_content, §5), in any
              order: the implicit children, the other inline fragments, and
              its own body; not on the component's own bindings or outside it
─────────────────────────────────────────────────────────────────
```

A `@render` of a standalone fragment therefore always comes after everything the
fragment can capture. Such a fragment may render itself recursively, but two
sibling standalone fragments cannot be mutually recursive.

An inline fragment is always delivered to the component, and the component's
content can use it too:

```ts
<Table>
  @fragment row(i: Item) { <span>{i.desc}</span> } // delivered to Table's `row`
  @render(row(first()))                            // also rendered in `children`
</Table>
```

To render a fragment without delivering it, declare it outside the component.

A standalone declaration is the DSL's local named template — the role
`<ng-template #name>` plus `ngTemplateOutlet` plays today. It is not an error:

```ts
<div>
  @fragment row(i: Item) { <span>{i.desc}</span> }
  @for (item of items(); track item.id) { @render(row(item)) }
</div>
```

Parameter type annotations are ordinary TypeScript types, carried as written
and resolved by TypeScript in Γ (§2).

`Fragment<F>` is a branded callable source returning opaque `TemplateMarkup`.
It is distinct from `FragmentBinding<F>`, which is non-callable declaration
metadata. Requiredness belongs to the receiving binding declaration, not to a
lexical source. Local sources are invoked directly, as `row(item)` above;
received sources are read through signals before invocation (§10.2).

### 10.2 Fragment Delivery

Three mechanisms deliver a fragment to a component binding.

**By value (fragment prop):** `<Component fragmentName={expr} />`

```
CHECK-FRAGMENT-PROP(Γ, B, prop)
─────────────────────────────────────────────────
prop.name ∈ keys(B)                                        → D011 if absent
prop.once = false                                          → D020 otherwise

B[prop.name] : RequiredFragmentBinding<F>
  Γ ⊢ prop.value : U   U ⊑ Fragment<F>                     → D017 on mismatch

B[prop.name] : OptionalFragmentBinding<F>
  Γ ⊢ prop.value : U   U ⊑ Fragment<F> | undefined         → D017 on mismatch
─────────────────────────────────────────────────
```

**Inline:** `@fragment name(...) { ... }` as a direct child of a component
element, delivered to the matching binding and checked by CHECK-FRAGMENT
(§3.4).
- Parent must have binding `name: FragmentBinding<F>` → D027
- Its parameter list must be assignable to `F`, exactly as for a fragment
  prop: fewer parameters are allowed → D026
- The same name must not also arrive as a fragment prop → D012
- No duplicate inline fragment with the same name → D028
- It is checked in Γ_content (§5) plus its parameters. A `@let` or `@derive`
  directly inside the component belongs to the implicit children, so an inline
  fragment cannot see it; declare it before the component

**Implicit children:** non-fragment direct child content inside
`<Component>...</Component>`, lowered to a fragment named `children` with
origin `implicitChildren`. Parent must have `children: FragmentBinding<() => void>`
→ D027.

All three work for `children`. Providing the same fragment name through more
than one mechanism is a duplicate (D012 / D028).

A fragment prop and an input binding share `name={expr}` syntax and are
disambiguated by the component's binding record `B` through `BindingKind` (§12).

### 10.3 @render Invocation

```
RENDER
─────────────────────────────────────────────────────────────────
Γ ⊢ expr : TemplateMarkup | undefined

if expr is a fragment invocation f(a₁, ..., aₙ)  (incl. f?.(...)):
  Γ ⊢ f : Fragment<F> | undefined
  (a₁, ..., aₙ) are the arguments of a call to F: exactly n,
    each Γ ⊢ aᵢ : Uᵢ with Uᵢ ⊑ Aᵢ (FragmentArgs<F>)         → D026

Optional: if options.injector present:
  Γ ⊢ options.injector : Injector | null | undefined
─────────────────────────────────────────────────────────────────
Γ ⊢ @render(expr, { injector? }) ✓
```

An `undefined` expression clears the outlet. Optional fragments use
`@render(optionalFragment()?.())`.

D026 is a template-side code only. It is the invocation half of the fragment
contract; §3.4 is the declaration half (an inline `@fragment`'s parameter list).
They differ in arity on purpose: a call must supply every argument (fragment
signatures have no optional or rest parameters, §5.1), while a delivered
fragment may declare fewer parameters and ignore the rest.

**Injector resolution.** Fragment views retain declaration-site DI ancestry,
including native-node providers, wherever rendered. A non-null `options.injector`
supplies an embedded-view injector: fragment-local nodes, the override, and
declaration ancestry participate under Angular's lookup rules and injection flags.
Unresolved tokens may fall back through declaration ancestry. Omitted, `undefined`,
and `null` mean no override. Rendering inside another component does not
automatically select its providers.

---

## 11. @let

```
LET
─────────────────────────────────────────────────
Γ ⊢ value : T
Γ' = Γ ∪ { name : T }
─────────────────────────────────────────────────
Γ ⊢ @let name = expr;   producing Γ'
```

`name` is visible to subsequent siblings and their descendants only (forward-scoped).

---

## 12. Auxiliary Definitions

```
FragmentArgs<F> = Parameters<F>

F is a fragment signature (p₁: T₁, ..., pₙ: Tₙ) => void (FRAGMENT-SIGNATURE,
§5.1), so FragmentArgs<F> is [p₁: T₁, ..., pₙ: Tₙ], and [] for () => void.


BindingKind<V> =
  V extends ModelSignal<any>       → model
  V extends InputSignal<any>       → input
  V extends OutputEmitterRef<any>  → output
  V extends FragmentBinding<any>   → fragment
  otherwise                        → unknown
```

```
GENERIC-INSTANTIATION(D, node)
─────────────────────────────────────────────────────────────────
D = generic(<T₁ extends C₁ = D₁, ..., Tₙ extends Cₙ = Dₙ>() => decl)

The checker emits one type constructor per generic declaration, its
type parameter list copied syntactically from the factory. D is a const,
so the instantiated declaration is reached through a value-type query
with an instantiation expression, typeof D<T₁, ...>, in both the
parameter object and the return type:

  ctor<T₁ extends C₁ = D₁, ...>(
    bindings: { [k in keyof B]?: UseSite<B[k]> },
  ): DeclarationOf<typeof D<T₁, ...>>

  directive ctor<T₁ extends C₁ = D₁, ...>(
    host: H,
    bindings: { [k in keyof B]?: UseSite<B[k]> },
  ): DeclarationOf<typeof D<T₁, ...>>

  where B, H = the bindings and host type of DeclarationOf<typeof D<T₁, ...>>

  UseSite<input<T, W>>     = W                  (the write type, W = T
                                                 without a transform;
                                                 once: alike)
  UseSite<model<V>>        = WritableSignal<V>  (model:) or V (one-way)
  UseSite<output<V>>       = (value: V) => void (on: handler)
  UseSite<fragment<F>>     = F                  (inline @fragment: its
                                                 parameter list; name={x}:
                                                 Fragment<F>)

The host is a separate argument, passed H_host (§7), so it cannot
collide with a binding named `host`.

The checker checks one call per use site, with every binding the node provides —
static and dynamic inputs, models, outputs, inline and implicit
fragments — as a single object argument. T is inferred by TypeScript
call inference over all arguments together; a parameter that neither
the host nor any binding determines takes its default, then its
constraint. The instantiated
declaration replaces D in the judgment that requested it (§5, §7, §9).

Errors are the call's TypeScript diagnostics, mapped to the binding they
point at → D017 (constraint violations included); on host → D024.
─────────────────────────────────────────────────────────────────
```

This is the shape Angular's template type checker already uses for
generic directive classes (type constructors). Explicit use-site type
arguments (`<Select<User> ... />`) are not specified: inference, with the
constraint as fallback, is the only instantiation at use sites.

---

## 13. Diagnostic Summary

| Code | Category | Condition | Severity |
|------|----------|-----------|----------|
| D001 | Resolution | Unresolved identifier in template expression (mapped TS diagnostic, §2) | Error |
| D002 | Resolution | Unresolved reference: element tag (neither intrinsic nor in scope), `use:` directive name, or `@derive` derivation name | Error |
| D003 | Resolution | Reference resolves to the wrong kind (tag that is not a component, `use:` target that is not a directive, `@derive` target that is not a derivation) | Error |
| D045 | Resolution | Browser host global used in a template expression (§1); write `globalThis.x` | Error |
| D004 | Declaration | Declaration primitive not written directly in its slot: `input()`/`output()`/`model()`/`fragment()` outside an inline `bindings` object literal; `bindings` not an object literal (reference, shorthand, spread, computed key; `satisfies` is allowed); `rootNode` not a direct `element<T>()` call; `host` not a direct `ref<H>()` call; fragment type argument missing or not an inline `(p: T, ...) => void` signature | Error |
| D005 | Declaration | Reserved `children` binding is not a `FragmentBinding<() => void>` | Error |
| D006 | Declaration | Reserved `ref` binding declared on a component | Error |
| D007 | Declaration | Component/directive `providers` is not statically analyzable (not an inline function returning an array literal of direct `provide(...)` calls with resolvable tokens), or reads model/output/fragment bindings | Error |
| D008 | Declaration | Declaration is not statically analyzable (callee is a local alias, not a module-level `const` initializer, config not an object literal, spread or computed key, `setup` not inline, `style`/`styleUrl` not a resolvable string, `generic(...)` factory not an inline parameterless arrow with type parameters whose body is a direct declaration call, a generic declaration called as a function), or setup does not return `TemplateMarkup`, `{ template }` or `{ template, expose }` (extra keys included), or a directive setup returns a `PromiseLike` (e.g. `async`) | Error |
| D009 | Declaration | Multiple `@{ }` literals in setup or `@{ }` not in tail position | Error |
| D010 | Binding: Existence | Unknown or disallowed native attribute, property or event | Error |
| D011 | Binding: Existence | Unknown binding on component, directive, or derivation | Error |
| D012 | Binding: Existence | Duplicate binding identity (including duplicate refs or fragments) | Error |
| D013 | Binding: Existence | Static attribute + dynamic binding clash (same name, including `attr:`) | Error |
| D014 | Binding: Existence | Binding bound with the syntax of a different kind (e.g. an `output()` bound as an input) | Error |
| D015 | Binding: Required | Missing required component input/model/fragment | Error |
| D016 | Binding: Required | Missing required directive input/model/fragment | Error |
| D017 | Binding: Types | Type mismatch (expression not assignable to binding type; mapped TS diagnostic, §2) | Error |
| D018 | Binding: Types | `model:` bound to non-writable signal (component or native element) | Error |
| D019 | Binding: Types | `model:` on non-modelable native element | Error |
| D020 | Binding: Modifiers | `once:` on a non-input target (`model:`, `on:`, `attr:`, native element property, fragment prop) | Error |
| D021 | Binding: Modifiers | `once:prop` + `prop` duplicate on same element | Error |
| D022 | Binding: Modifiers | `on`-prefixed binding name | Warning |
| D023 | Binding: Scope | `class:` or `style:` on component element | Error |
| D024 | Directives | Directive host incompatible with the element or the component's root type, including a DOM-element directive on a component with the default (RootNode) root | Error |
| D025 | Directives | Duplicate directive identifier on the same element | Error |
| D026 | Fragments | `@render` invocation arguments do not match `FragmentArgs<F>` (§10.3), or an inline `@fragment`'s parameter list is not assignable to the receiving binding (§3.4) | Error |
| D027 | Fragments | Fragment delivered to a component element has no matching parent binding | Error |
| D028 | Fragments | Duplicate inline fragment name under same parent | Error |
| D029 | Fragments | Inline `@fragment` declaration inside directive `use:` binding | Error |
| D030 | Refs | `ref=` variable type incompatible with expose | Error |
| D031 | Derivation | Missing required derivation input | Error |
| D032 | Derivation | Derivation uses non-input binding form (parse-time) | Error |
| D033 | Derivation | `derivation(...)` declares a model, output or fragment binding | Error |
| D034 | Animate | `animate:` on component element | Error |
| D035 | Animate | Invalid animate phase (not `enter`/`leave`) | Error |
| D036 | Animate | Duplicate `animate:enter` or `animate:leave` class binding | Error |
| D037 | Animate | Duplicate `on:animate:enter` or `on:animate:leave` event binding | Error |
| D038 | Animate | `animate:` expression type mismatch (not `string \| string[]`) | Error |
| D039 | Animate | `on:animate:` handler type mismatch | Error |
| D040 | Expressions | Restricted TypeScript form used inside `{ ... }` | Error |
| D041 | Root node | a native-element `rootNode` is declared but the template does not have exactly one renderable root node | Error |
| D042 | Root node | a native-element `rootNode` is declared but the root node is a block construct: a control-flow block (`@if`/`@for`/`@switch`), a `@defer` block, or a `@boundary` block | Error |
| D043 | Root node | a native-element `rootNode` is declared but the root node is not a native element | Error |
| D044 | Root node | The actual native root element type is not assignable to the declared `rootNode` type | Error |

### 13.1 Diagnostic Examples

One example per diagnostic — just enough to show the violation.

```ts
// D001 — unresolved identifier
<h1>{userName}</h1> // ❌ D001

// D001 — a standalone @fragment is forward-scoped (§10.1)
@render(node(root()))                        // ❌ D001: used before its declaration
@fragment node(n: TreeNode) {
  <li>{n.label}</li>
  @for (c of n.children; track c.id) { @render(node(c)) } // ✅ recursion
}
@render(node(root()))                        // ✅

// D002 — unresolved element
<FancyCard title={'hello'} /> // ❌ D002

// D003 — reference resolves, but to the wrong kind
const helper = (x: number) => x * 2;
<helper />                              // ❌ D003: not a component
<div use:helper()>X</div>               // ❌ D003: not a directive
@derive total = helper(x={1});          // ❌ D003: not a derivation
// Contrast D002, where nothing resolves at all:
<div use:noSuchDirective()>X</div>      // ❌ D002

// D004 — binding primitive outside bindings
const Broken = component({
  setup: () => {
    const name = input<string>(); // ❌ D004
    return @{ <span>{name()}</span> };
  },
});

// D004 — bindings not written inline
const shared = { disabled: input(false) };          // ❌ D004: primitive outside bindings
export const RefBindings = component({ bindings: shared, setup: () => @{} })         // ❌ D004: bindings is a reference
export const SpreadBindings = component({ bindings: { ...shared }, setup: () => @{} })  // ❌ D004: spread
export const ComputedKey = component({ bindings: { [key]: input() }, setup: () => @{} }) // ❌ D004: computed key
export const CondBinding = component({ bindings: { v: flag ? input(1) : input(2) }, setup: () => @{} }) // ❌ D004: conditional
export const Shorthand = component({ bindings, setup: () => @{} })   // ❌ D004: shorthand is a reference
// Permitted: satisfies keeps the literal statically analyzable
export const Sorted = component({
  bindings: { sort: output<SortEvent>() } satisfies Sortable,
  setup: () => @{},
}); // ✅

// D004 — fragment type argument not an inline `(p: T, ...) => void` signature
bindings: { row: fragment() }                                  // ❌ D004: signature required
bindings: { row: fragment<void>() }                            // ❌ D004: write () => void
bindings: { row: fragment<[item: Item]>() }                    // ❌ D004: write (item: Item) => void
bindings: { row: fragment<(Item) => void>() }                  // ❌ D004: unnamed parameter
bindings: { row: fragment<(item: Item) => TemplateMarkup>() }  // ❌ D004: return type must be void
bindings: { row: fragment<(item: Item, i?: number) => void>() } // ❌ D004: optional parameter
bindings: { row: fragment<(...items: Item[]) => void>() }      // ❌ D004: rest parameter
bindings: { row: fragment<RowSignature>() }                    // ❌ D004: alias, not inline
bindings: { row: fragment<(item: Item, index: number) => void>() } // ✅
bindings: { children: fragment<() => void>() }                 // ✅

// D004 — rootNode / host not a direct call
const root = element<HTMLButtonElement>();          // ❌ D004
export const d = directive({ host: myHost, setup: () => {} })  // ❌ D004: host must be a direct ref<H>() call

// D005 — children is not a fragment
bindings: { children: input<string>() } // ❌ D005

// D006 — reserved `ref` binding declared on a component
bindings: { ref: input<string>() } // ❌ D006

// D007 — component or directive providers reads non-input
providers: (inputs) => [provide(Store, () => new Store(inputs.selected))] // ❌ D007: selected is a model

// D007 — providers list not statically analyzable
providers: () => sharedProviders                                   // ❌ D007: not an array literal
providers: ({ mode }) => [mode() ? provide(A) : provide(B)]        // ❌ D007: conditional element
providers: () => [...baseProviders, provide(Store)]                // ❌ D007: spread
providers: () => [provide(pickToken())]                            // ❌ D007: token not resolvable
providers: () => { const p = [provide(A)]; return p; }             // ❌ D007: extra statements
// Permitted: logic and input reads inside factories
providers: ({ mode }) => [provide(Api, () => mode() === 'mock' ? new MockApi() : new HttpApi())] // ✅

// D008 — invalid setup return
component({ setup: () => ({ expose: {} }) }) // ❌ D008
component({ setup: () => ({ template: @{}, expose: {}, extra: 1 }) }) // ❌ D008: extra key
directive({ host: ref<HTMLElement>(), setup: async () => ({}) })     // ❌ D008: async directive setup

// D008 — declaration not statically analyzable
const config = { setup: () => @{ <span>X</span> } };
export const A = component(config);                      // ❌ D008: config is a reference
export const B = component({ ...base, setup: () => @{} }); // ❌ D008: spread
export const C = component({ setup: sharedSetup });      // ❌ D008: setup not inline
export const D = component({ style: theme(), setup: () => @{} }); // ❌ D008: style not resolvable
const c = component;
export const F = c({ setup: () => @{} });                // ❌ D008: callee is a local alias
function makeComponent() {
  return component({ setup: () => @{} });                // ❌ D008: not a module-level const
}
// Permitted: a const string is statically resolvable
const CSS = `.x { color: red; }`;
export const E = component({ style: CSS, setup: () => @{} }); // ✅

// D008 — generic declaration not statically analyzable
export const G1 = generic(<T,>(items: T[]) => component({ setup: () => @{} })); // ❌ D008: value parameter
export const G2 = generic(<T,>() => { return component({ setup: () => @{} }); }); // ❌ D008: block body
export const G3 = generic(() => component({ setup: () => @{} }));           // ❌ D008: no type parameter
export const G4 = generic(<T,>() => makeSelect<T>());                        // ❌ D008: not a direct declaration call
export const Select = generic(<T extends { id: string }>() =>
  component({
    bindings: { items: input.required<T[]>(), label: input.required<(item: T) => string>() },
    setup: ({ items, label }) => @{ ... },
  }),
); // ✅

// D008 — a generic declaration called as a function (TypeScript accepts it)
const UserSelect = Select<User>();                  // ❌ D008: not a function
type UserSelectDecl = typeof Select<User>;          // ✅ type-level instantiation
const sel = ref<typeof Select<User>>();             // ✅
const api = inject(Select);                         // ✅ a value use, not a call

// D009 — multiple @{ } literals / early return with markup
const Bad = component({
  setup: ({ flag }) => {
    if (flag()) {
      return @{ <span>A</span> }; // ❌ D009: @{ } not in tail position
    }
    return @{ <span>B</span> };
  },
});

// D009 — @{ } inside a branch (even without early return)
const AlsoBad = component({
  setup: () => {
    const tmpl = condition ? @{ <span>A</span> } : @{ <span>B</span> }; // ❌ D009
    return tmpl;
  },
});

// D010 — unknown native property
<div colour="red">Hello</div> // ❌ D010
<div on:clik={handler}>Hello</div> // ❌ D010: unknown event
<div aria-label={x()}>X</div>      // ❌ D010: use attr:aria-label or ariaLabel
<div attr:data-id={id()}>X</div>   // ✅
<svg><circle cx={x()} /></svg>      // ❌ D010: cx is read-only (SVGAnimatedLength)
<svg><circle attr:cx={x()} /></svg> // ✅

// D017 — native event handler type mismatch
<button on:click={(e: KeyboardEvent) => {}}>X</button> // ❌ D017
<button on:click={() => {}}>X</button>                 // ✅ arity-safe

// D011 — unknown component binding
<UserDetail user={u()} role="admin" /> // ❌ D011: 'role' not in bindings

// D012 — duplicate binding
<button disabled={true} disabled={false}>Click</button> // ❌ D012

// D012 — duplicate static attribute
<div id="a" id="b">Content</div> // ❌ D012

// D012 — one name, one write: attribute and property binding together
<div attr:id={a()} id={b()}>Content</div> // ❌ D012

// D012 — duplicate children (explicit prop + implicit nested content)
<Card children={body}><p>Also children</p></Card> // ❌ D012

// D013 — static + dynamic clash
<div id="static" id={dynamicId()}>Content</div> // ❌ D013
<input value="a" model:value={text} />          // ❌ D013

// D014 — binding bound with the syntax of a different kind
<UserDetail user={u()} makeAdmin={handler} />  // ❌ D014: makeAdmin is an
                                               //    output(); use on:makeAdmin
<UserDetail on:user={handler} />               // ❌ D014: user is an input
<UserDetail model:user={u} />                  // ❌ D014: user is an input, not a model()
<button use:tooltip(on:message={handler})>X</button> // ❌ D014: on directives too
<UserDetail on:role={handler} />               // ❌ D011: no binding named role
// Permitted: a model() may be bound one-way — ModelSignal ⊑ InputSignal, and
// the writeback half is simply not requested (§5)
<UserDetail user={u()} email={'a@b.c'} />      // ✅

// D015 — missing required component binding
<Card><p>Body</p></Card> // ❌ D015: required 'title' missing

// Permitted: a required model is provided by either form (§3.5), given
// bindings: { value: model.required<string>() }
<Field model:value={text} />  // ✅ two-way
<Field value={text()} />      // ✅ one-way — not a missing binding
<Field value="fixed" />       // ✅ static string input, one-way
<Field />                     // ❌ D015: required 'value' missing

// D016 — missing required directive input
<button use:tooltip()>Save</button> // ❌ D016: 'message' required

// D017 — type mismatch
<Counter count={'five'} /> // ❌ D017: string not assignable to number

// D017 — model: is checked in both directions (§3.2)
// Given size = signal<'s' | 'm'>('s'), email = signal<string>('')
<input model:value={size} />        // ❌ D017: the DOM can write any string
<Field model:value={email} />       // ✅ value: model.required<string>()
<OptionalField model:value={email} /> // ❌ D017: value: model<string>() can write undefined

// D017 — generic instantiation (Select above, users: User[])
<Select items={users} label={(u) => u.name} />    // ✅ T = User
<Select items={users} label={(u) => u.missing} /> // ❌ D017: 'missing' does not exist on User
<Select items={[1, 2]} label={(n) => ''} />       // ❌ D017: number does not satisfy { id: string }

// D018 — model bound to non-writable
<input model:value={computed(() => 'x')} /> // ❌ D018

// D019 — model: on non-modelable element
<div model:value={text}>X</div> // ❌ D019

// D020 — once: on model/output
<UserDetail once:model:email={email} user={u()} /> // ❌ D020

// D020 — once: on a native element property (once: is an input feature)
<div once:id={staticId()}>X</div> // ❌ D020
<div once:attr:id={staticId()}>X</div> // ❌ D020

// D021 — once:prop + prop duplicate
<Counter once:count={5} count={n()} /> // ❌ D021

// D022 — on-prefix warning
bindings: { onSubmit: output<void>() } // ⚠️ D022

// D023 — class:/style: on component element
<UserDetail class:active={true} user={u()} /> // ❌ D023
<UserDetail style:color={'red'} user={u()} /> // ❌ D023

// D024 — directive host incompatible
<div use:inputMask(mask={'###'})>X</div> // ❌ D024: HTMLDivElement ⊄ HTMLInputElement
export const picker = generic(<T extends HTMLElement>() =>
  directive({ host: ref<T>(), bindings: { picked: output<T>() }, setup: () => {} }),
);
<input use:picker(on:picked={(el) => el.value}) /> // ✅ T = HTMLInputElement, from the host
<div use:picker(on:picked={(el) => el.value}) />   // ❌ D017: the host fixes T = HTMLDivElement; no value
<MultiTags use:picker() />                         // ❌ D024: RootNode (default root, below) does not satisfy HTMLElement

// D024 — a DOM-element directive on a component with no element root.
// tooltip declares host: ref<HTMLElement>(); MultiTags has the default rootNode,
// so Root(MultiTags) = RootNode, which is not an HTMLElement.
const MultiTags = component({
  setup: () => @{
    <p>one</p>
    <p>two</p>
  },
});
<MultiTags use:tooltip(message={'x'}) />     // ❌ D024
<MultiTags use:logDirective() />             // ✅ host: ref<HTMLElement | RootNode>()

// D025 — same directive identifier twice
<button use:tooltip(message={'A'}) use:tooltip(message={'B'})>X</button> // ❌ D025

// D026 — fragment arg mismatch at the invocation (§10.3).
// A receiver declared with fragment.required<(label: string, index: number) => void>()
// receives row : Signal<Fragment<(label: string, index: number) => void>>. Read it, then invoke the source:
@render(row()(item))        // ❌ D026: 1 argument, expected 2
@render(row()(label, 0))    // ✅

// D026 — the same code on the declaration side (§3.4): an inline @fragment's
// parameter list must be assignable to the parent binding it is delivered to.
// Given List declares row: fragment.required<(item: Item, index: number) => void>()
<List>
  @fragment row(i: Item, n: number, extra: string) { ... } // ❌ D026: 3 parameters, receiver passes 2
</List>
<List>
  @fragment row(i: User) { ... }                           // ❌ D026: Item ⋢ User
</List>
<List>
  @fragment row(i: Item) { <span>{i.name}</span> }         // ✅ ignores the index, as row={src} would
</List>

// D027 — no matching parent fragment binding
<Card title={'X'}>@fragment footer() { <p>X</p> }</Card> // ❌ D027

// Permitted: inside a native element there is nothing to deliver to, so the
// same declaration is a local named template (§10.1) — not an error
<div>@fragment row(i: Item) { <span>{i.desc}</span> }</div> // ✅

// D028 — duplicate inline fragment
<List>
  @fragment row(i: Item) { <span>{i.name}</span> }
  @fragment row(i: Item) { <b>{i.name}</b> }  // ❌ D028
</List>

// D029 — inline fragment inside use:
<button use:popover(@fragment content() { <div>Body</div> })>X</button> // ❌ D029

// D030 — ref type incompatible
const child = ref<HTMLDivElement>();
<Child ref={child} /> // ❌ D030: expects Ref<{ value: Signal<number> } | undefined>

// D030 — assignability, not equality: a broader ref is fine, a narrower one is not
const anyEl = ref<HTMLElement>();
const button = ref<HTMLButtonElement>();
<div ref={anyEl}>X</div>      // ✅ HTMLDivElement ⊑ HTMLElement
<div ref={button}>X</div>     // ❌ D030: HTMLDivElement ⋢ HTMLButtonElement

// D031 — missing required derivation input
@derive total = price(); // ❌ D031: 'item' required

// D032 — derivation non-input binding
@derive total = price(model:item={x}); // ❌ D032

// D033 — derivation declares a non-input binding
derivation({ bindings: { changed: model<number>() }, /* ... */ }) // ❌ D033

// D034 — animate: on component element
<Card animate:enter={'fade'} /> // ❌ D034

// D035 — invalid animate phase
<div animate:show={'fade'}>X</div> // ❌ D035

// D036 — duplicate animate:enter class binding
<div animate:enter={'a'} animate:enter={'b'}>X</div> // ❌ D036

// D037 — duplicate on:animate:leave event binding
<div on:animate:leave={f1} on:animate:leave={f2}>X</div> // ❌ D037

// D038 — animate: expression type mismatch
<div animate:enter={42}>X</div> // ❌ D038: number not assignable

// D039 — on:animate: handler type mismatch
<div on:animate:enter={(x: string) => {}}>X</div> // ❌ D039

// D040 — restricted form inside { }
<button on:click={count = 5}>X</button>              // ❌ D040: assignment
<span>{value as string}</span>                        // ❌ D040: type assertion
<span>{new Date().getFullYear()}</span>               // ❌ D040: new
// Permitted: an arrow body is ordinary TypeScript, statements included
<button on:click={() => { count.set(0); log(); }}>X</button> // ✅

// D041 — a native-element rootNode with more than one renderable root node
const TwoRoots = component({
  rootNode: element<HTMLButtonElement>(),
  setup: () => @{
    <button>A</button>
    <button>B</button>                       // ❌ D041
  },
});

// D041 — a native-element rootNode with no renderable root node.
// @let is declaration-only, so it does not count as the root.
const NoRoot = component({
  rootNode: element<HTMLElement>(),
  setup: () => @{
    @let n = 1;                              // ❌ D041: zero renderable roots
  },
});

// OK — a declaration beside the root element is not a second root
const WithLet = component({
  rootNode: element<HTMLButtonElement>(),
  setup: () => @{
    @let label = 'x';
    <button>{label}</button>                 // ✅ exactly one renderable root
  },
});

// D042 — a native-element rootNode with a control-flow root
const CondRoot = component({
  rootNode: element<HTMLButtonElement>(),
  setup: () => @{
    @if (cond()) {                           // ❌ D042
      <button>X</button>
    }
  },
});

// D043 — a native-element rootNode with a root that is not a native element
const Inner = component({ setup: () => @{ <button>x</button> } });
const CompRoot = component({
  rootNode: element<HTMLElement>(),
  setup: () => @{ <Inner /> },               // ❌ D043
});

// D044 — a native root whose type violates the declared root contract
const WrongRootType = component({
  rootNode: element<HTMLButtonElement>(),
  setup: () => @{ <input /> },              // ❌ D044: HTMLInputElement ⊄ HTMLButtonElement
});

// OK — the actual root may be more specific than the declared contract
const BroadRoot = component({
  rootNode: element<HTMLElement>(),
  setup: () => @{ <button>X</button> },      // ✅ HTMLButtonElement ⊑ HTMLElement
});
<BroadRoot use:tooltip(message={'x'}) />     // ✅ tooltip accepts HTMLElement
// buttonOnly declares host: ref<HTMLButtonElement>(); call-site checks use
// the public HTMLElement contract, even though the private root is a button.
<BroadRoot use:buttonOnly() />              // ❌ D024: HTMLElement ⊄ HTMLButtonElement

// OK — an SVG rootNode puts the template root in the SVG namespace (§4)
const Marker = component({
  rootNode: element<SVGGElement>(),
  setup: () => @{ <g><circle r="4" /></g> }, // ✅ SVGGElement
});
const DefaultMarker = component({
  setup: () => @{ <g><circle r="4" /></g> }, // ❌ D002: default root, HTML namespace
});

// OK — the same template with the default rootNode. Root = RootNode, and the
// directives applied to <NoFlag /> never reach Inner (attachment is not
// transitive).
const NoFlag = component({
  setup: () => @{ <Inner /> },               // ✅
});

// D045 — browser host global in a template expression
<p>{status}</p>                              // ❌ D045: window.status
<button on:click={() => track(event)}>Go</button> // ❌ D045: window.event
<p>{globalThis.location.href}</p>            // ✅ explicit
```
