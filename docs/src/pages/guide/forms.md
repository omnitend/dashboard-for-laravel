---
layout: ../../layouts/DashboardLayout.astro
title: Forms
---

# Form System

The library includes a type-safe form system with validation, auto-generated forms, and composables.

## useForm Composable

The `useForm` composable provides type-safe form state management and submission.

### Basic Usage

```vue
<script setup lang="ts">
import { useForm, DButton, DFormInput } from '@omnitend/dashboard-for-laravel'

const form = useForm({
  name: '',
  email: '',
  password: ''
})

const handleSubmit = async () => {
  await form.post('/api/users', {
    onSuccess: (data) => {
      console.log('User created:', data)
    },
    onError: (errors) => {
      console.log('Validation failed:', errors)
    }
  })
}
</script>

<template>
  <form @submit.prevent="handleSubmit">
    <DFormGroup label="Name" :error="form.errors.name">
      <DFormInput v-model="form.data.name" />
    </DFormGroup>

    <DFormGroup label="Email" :error="form.errors.email">
      <DFormInput v-model="form.data.email" type="email" />
    </DFormGroup>

    <DButton type="submit" :disabled="form.processing">
      {{ form.processing ? 'Submitting...' : 'Submit' }}
    </DButton>
  </form>
</template>
```

### Form State

The `useForm` composable returns a form object with the following properties:

```typescript
interface UseFormReturn<T> {
  // Form data (reactive) - access via form.data.fieldName
  data: T

  // State
  processing: boolean                // Is form submitting?
  errors: ValidationErrors           // Validation errors
  hasErrors: ComputedRef<boolean>    // Are there any errors?
  recentlySuccessful: boolean        // Was last submit successful? (clears after 1.5s)
  wasSuccessful: boolean             // Did the latest submit succeed? (until the next submit)

  // Methods
  post(url: string, options?: FormSubmitOptions): Promise<any>
  put(url: string, options?: FormSubmitOptions): Promise<any>
  patch(url: string, options?: FormSubmitOptions): Promise<any>
  delete(url: string, options?: FormSubmitOptions): Promise<any>
  reset(): void                      // Reset to initial values
  clearErrors(): void                // Clear all errors
  clearError(field: string): void    // Clear specific field error
}
```

### HTTP Methods

```typescript
// POST request
await form.post('/api/users')

// PUT request
await form.put('/api/users/1')

// PATCH request
await form.patch('/api/users/1')

// DELETE request
await form.delete('/api/users/1')
```

### Callbacks

```typescript
await form.post('/api/users', {
  onSuccess: (data) => {
    console.log('Success:', data)
    // Navigate away, show toast, etc.
  },
  onError: (errors) => {
    console.log('Validation failed:', errors)
  }
})
```

### Error Handling

```vue
<script setup lang="ts">
const form = useForm({
  email: ''
})
</script>

<template>
  <!-- Show error for specific field -->
  <DFormGroup label="Email" :error="form.errors.email">
    <DFormInput v-model="form.data.email" />
  </DFormGroup>

  <!-- Clear specific error -->
  <DButton @click="form.clearError('email')">
    Clear Email Error
  </DButton>

  <!-- Clear all errors -->
  <DButton @click="form.clearErrors()">
    Clear All Errors
  </DButton>
</template>
```

### Shaping the payload before submit

When the submitted payload differs from the form's field state — fields
assembled from other component state, computed values, renamed keys — pass a
`transform` to the submit call. **Do not mutate `form.data`** (e.g. in a
validation guard) to reshape the payload: that corrupts the form's own state and
its validation bindings. `transform` receives a **copy** of the data and returns
the payload to send, so form state stays intact — even if the transform mutates
what it receives:

```ts
await form.put(`/api/products/${id}`, {
  transform: (data) => ({
    ...data,
    // assembled from separate UI state, not a form field:
    allergens: selectedAllergens.value.map((a) => a.id),
    web_shop_available: availabilityToggle.value,
  }),
});
```

The transform applies only to that submit. Returning a new object (spread) is
the tidiest style; a mutating transform is safe too, since it only sees the copy.

### Tips

- Bind to `form.data.*` (or `form.field('name')`) so validation state stays in sync.
- Reshape the outbound payload with `transform` (above), never by mutating `form.data`.
- `reset()` restores the initial snapshot; pass a list of keys to reset specific fields only.

## DXForm Component

Generate a form from field definitions. Add a `tabs` prop for multi-tab
editors; everything else (field types, conditional fields, per-field slots,
async options, nested repeaters) works the same flat or tabbed. See the
[DXForm component reference](/components/extended/DXForm) for the full API.

```vue
<script setup lang="ts">
import { useForm, DXForm } from '@omnitend/dashboard-for-laravel'
import type { FieldDefinition } from '@omnitend/dashboard-for-laravel'

const form = useForm({
  name: '',
  email: '',
  country: 'UK',
  accept_terms: false
})

const fields: FieldDefinition[] = [
  {
    key: 'name',
    label: 'Full Name',
    type: 'text',
    required: true,
    placeholder: 'Enter your name'
  },
  {
    key: 'email',
    label: 'Email Address',
    type: 'email',
    required: true
  },
  {
    key: 'country',
    label: 'Country',
    type: 'select',
    required: true,
    options: [
      { value: 'UK', text: 'United Kingdom' },
      { value: 'US', text: 'United States' },
      { value: 'CA', text: 'Canada' }
    ]
  },
  {
    key: 'accept_terms',
    label: 'I accept the terms and conditions',
    type: 'checkbox',
    required: true
  }
]

const handleSubmit = async () => {
  await form.post('/api/users')
}
</script>

<template>
  <DXForm
    :fields="fields"
    :form="form"
    submit-text="Create Account"
    @submit="handleSubmit"
  />
</template>
```

### Field Types

Supported field types:

- `text`, `email`, `password`, `tel`, `number`, `url` - Text-based inputs
- `date`, `datetime-local`, `datetime`, `time` - Date/time pickers
- `textarea` - Multi-line text
- `select` - Dropdown select (sync `options` or async `optionsLoader`)
- `checkbox` - Checkbox
- `switch` - Toggle with contextual on/off text and an on-state style (`textWhenTrue` / `textWhenFalse`)
- `switch-list` - A list of labelled toggle rows from `options` (allergens,
  feature flags, opt-ins); the model is an **array** of the on rows' option
  values, like `checkbox-group`. Prefer `switchVariant: 'neutral'` for lists
- `radio` - Radio button group (requires `options`)
- `currency`, `percentage` - Numeric input with a `£`/`%` affix

A `number` or text field can show its unit beside the input with `append`
("Online notice" with "minutes" after the box, rather than "Online notice
(minutes)" in the label) or `prepend`; see the Field Definition below.
- `image`, `file` - File input (`image` previews the selection, or an existing
  URL-string value). When a form field holds a selected `File`, `useForm`
  submits the whole form as `multipart/form-data` automatically — a `put`/`patch`
  is sent as `POST` with a `_method` field (PHP only parses multipart bodies on
  POST, so Laravel reads `_method` to route it). No extra config needed.
- `component` - Renders your own `field.component` (escape hatch)
- `repeater` - Nested, repeatable sub-form (see [DXRepeater](/components/extended/DXRepeater))

### Field Definition

```typescript
interface FieldDefinition {
  key: string                       // Form data key (or a dot path for nested values)
  type: FieldType                   // Input type (see Field Types above)
  label?: string | ((model) => string)   // Static, or derived from the live model
  placeholder?: string
  required?: boolean
  help?: string                     // Always-visible help text below the field
  hint?: string | ((model) => string)    // Hint text (may be model-derived)
  info?: string | ((model) => string)    // Popover help from an info icon on the label
  class?: string                    // CSS class for the form group
  inputProps?: Record<string, any>  // Extra props forwarded to the input

  // Options (select / radio)
  options?: FieldOption[]                              // Static options
  optionsLoader?: (model) => Promise<FieldOption[]>    // Async options
  reloadOptionsOnChange?: boolean   // Re-run optionsLoader when the model changes

  // Visibility & state — a boolean, or a function of the live form model
  when?: boolean | ((model) => boolean)       // Show/hide (cross-field reactive)
  readonly?: boolean | ((model) => boolean)
  disabled?: boolean | ((model) => boolean)

  // Numeric (number / currency / percentage)
  step?: number | string
  min?: number | string
  max?: number | string
  append?: string | ((model) => string)  // Unit text in a cell after the input
                                    // ("minutes"). number, text, email, url, tel and
                                    // percentage (replaces its "%"); currency's
                                    // per-unit cell ("per case"). Plaintext shows
                                    // "120 minutes". No append/prepend: no input group
  prepend?: string | ((model) => string) // Text in a cell before the input ("every");
                                    // same types, except currency (currencySymbol)
  currencySymbol?: string           // Default: "£"
  decimals?: number                 // Currency only. Minor-unit precision the display
                                    // value is formatted to on blur/seed (default: 2;
                                    // pass 0 for a currency with no minor unit, e.g. JPY)
  minorUnits?: boolean              // Currency only. Model stores integer minor units
                                    // (pence) but the input shows/edits major units
                                    // (pounds): display = value / 10^decimals, submit =
                                    // round(input × 10^decimals). min/max/step stay in
                                    // major units

  // File (image / file)
  accept?: string                   // e.g. "image/*"

  // Switch (toggle)
  textWhenTrue?: string | ((model) => string)    // Label shown when on (falls back to label)
  textWhenFalse?: string | ((model) => string)   // Label shown when off (falls back to label)
  switchVariant?: 'success' | 'neutral'          // On-state colour (default 'success')
  switchPlain?: boolean                          // No filled box: just the label and toggle

  // Custom control (component)
  component?: Component             // Rendered with v-model + { field, model } props

  // Repeater (nested sub-form)
  fields?: FieldDefinition[]        // Sub-field definitions for each row
  addLabel?: string                 // "Add row" button label (default: "Add")
  minItems?: number
  maxItems?: number

  default?: any                     // Initial value (defineForm, repeater rows, and
                                    // DXTable's create modal). Seeded on PRESENCE, so
                                    // `default: null` seeds null — which is what a select
                                    // whose "none" option is `value: null` needs. A field
                                    // with no `default` at all starts as ''
  rows?: number                     // Textarea rows (default: 3)
  span?: boolean                    // Full-width; render via the #span(<key>) slot
}
```

The `model` passed to every predicate (`when`, `readonly`, `disabled`,
function-valued `label`/`hint`) is the **live form data**, so fields react to
each other as the user types.

### Conditional fields

Use `when` to show a field only when other fields have certain values:

```typescript
const fields: FieldDefinition[] = [
  { key: 'on_sale', type: 'checkbox', label: 'On sale' },
  {
    key: 'sale_price',
    type: 'currency',
    label: 'Sale price',
    // Re-evaluated reactively against the live form data.
    when: (model) => model.on_sale === true,
  },
]
```

When `tabs` are used, a tab whose fields are all hidden disappears
automatically (unless it has a custom `#tab-content` slot).

### Dynamic labels, hints, and state

`label`, `hint`, `readonly`, and `disabled` all accept a function of the model:

```typescript
{
  key: 'discount',
  type: 'percentage',
  label: (model) => (model.tier === 'vip' ? 'VIP discount' : 'Discount'),
  hint: (model) => `Applied to £${model.subtotal ?? 0}`,
  disabled: (model) => model.tier === 'free',
  readonly: (model) => model.locked === true,
}
```

### Async select options

Populate a select from the server with `optionsLoader`. It runs on mount, and
again on any model change when `reloadOptionsOnChange` is set (stale responses
are ignored; a loader error falls back to static `options`):

```typescript
{
  key: 'city',
  type: 'select',
  label: 'City',
  optionsLoader: async (model) => {
    const res = await fetch(`/api/cities?country=${model.country}`)
    return res.json() // [{ value, text }]
  },
  reloadOptionsOnChange: true, // refetch when `country` changes
}
```

### Per-field slots

Override a single field without giving up the rest of the form. Slots are keyed
by field key:

```vue
<template>
  <DXForm :form="form" :fields="fields">
    <!-- Replace the input control -->
    <template #value(rating)="{ value, update }">
      <StarRating :model-value="value" @update:model-value="update" />
    </template>

    <!-- Add or override the hint text below a field -->
    <template #hint(sku)>
      Format: <code>ABC-123</code>
    </template>

    <!-- Full-width custom block (for a field marked `span: true`) -->
    <template #span(gallery)="{ value, update }">
      <GalleryEditor :images="value" @change="update" />
    </template>
  </DXForm>
</template>
```

Slot props: `#value(<key>)` and `#span(<key>)` receive
`{ field, model, value, update }` (call `update(newValue)` to write back);
`#info(<key>)` and `#hint(<key>)` receive `{ field, model }`.

### Repeaters (nested sub-forms)

A `repeater` field renders a repeatable group of sub-fields backed by an array
on the form:

```vue
<script setup lang="ts">
const form = useForm({
  reference: 'ORD-1001',
  lines: [{ description: '', quantity: 1, unit_price: 0 }],
})

const fields: FieldDefinition[] = [
  { key: 'reference', type: 'text', label: 'Order reference' },
  {
    key: 'lines',
    type: 'repeater',
    label: 'Line items',
    addLabel: 'Add line',
    minItems: 1,
    maxItems: 20,
    fields: [
      { key: 'description', type: 'text', label: 'Description' },
      { key: 'quantity', type: 'number', label: 'Qty', default: 1 },
      { key: 'unit_price', type: 'currency', label: 'Unit price' },
    ],
  },
]
</script>

<template>
  <DXForm :form="form" :fields="fields" @submit="handleSubmit" />
</template>
```

Each row binds to `form.data.lines[i]`. Server validation errors keyed in
Laravel's dotted style (`lines.0.unit_price`) map straight to the right row.
For a custom row layout, use the `#repeater-row(<key>)` slot or render
[DXRepeater](/components/extended/DXRepeater) directly.

### Tabs

Pass a `tabs` array to group fields into a multi-tab editor. Tabs can be
conditional (`when`) and lazily mounted (`lazy`), and the form auto-switches to
the first tab containing a validation error after a failed submit:

```vue
<template>
  <DXForm
    :form="form"
    :fields="fields"
    :tabs="[
      { key: 'general', label: 'General', fieldKeys: ['name', 'email'] },
      { key: 'address', label: 'Address', fieldKeys: ['country'], lazy: true },
    ]"
    @submit="handleSubmit"
  />
</template>
```

Each tab is `{ key, label?, fieldKeys, when?, lazy? }`. Like field labels,
`label` may be a function of the model (the live form data merged with any
`context`), so a tab title can reflect the record — handy for a related-records
count:

```ts
{ key: 'products', label: (model) => `Products (${model.products_count ?? 0})`,
  fieldKeys: [] }
```

The full prop and slot reference lives on the
[DXForm component page](/components/extended/DXForm).

## useContainerWidth

Bootstrap's breakpoints are **media** queries — they only ever see the window.
On a dashboard that is often the wrong measurement: a page narrowed by the
persistent sidebar, or a form inside a modal, has very little room while the
viewport is wide, so no breakpoint fires and a horizontal form cramps itself.

`useContainerWidth` closes that gap. It observes an element's **own rendered
width** with a `ResizeObserver` and exposes it reactively, so a template can
choose a layout from the space it actually has:

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { useContainerWidth } from '@omnitend/dashboard-for-laravel'

const { containerRef, width, isBelow, isNarrowerThan } = useContainerWidth({
  threshold: 640,
})

// One observer can drive several independent decisions.
const stackRows = computed(() => isNarrowerThan(576))
const hideDetailColumn = computed(() => isNarrowerThan(900))
</script>

<template>
  <div ref="containerRef">
    <p>{{ width }}px — {{ isBelow ? 'narrow' : 'wide' }}</p>
  </div>
</template>
```

`DXForm`'s [`layout="auto"`](/components/extended/DXForm) is built on it.

You can also hand it an existing ref or a getter, which is how you observe
*conditionally* — return `null` and nothing is observed at all:

```ts
const formEl = ref<HTMLElement | null>(null)
const { isBelow } = useContainerWidth(
  () => (props.responsive ? formEl.value : null),
  { threshold: 640 },
)
```

### Options

| Option | Default | Meaning |
| --- | --- | --- |
| `threshold` | – | Width `isBelow` compares against. Pass a getter if it changes at runtime. |
| `hysteresis` | `0` | Band that stops `isBelow` flipping back and forth at the boundary (see below). |
| `initialWidth` | `0` | Width assumed before the first measurement and under SSR. |
| `box` | `'content-box'` | Which box to report. `'border-box'` matches `getBoundingClientRect()`. |
| `debounce` | `0` | Extra delay before publishing a width. Rarely needed. |

### Returns

`containerRef`, `width`, `hasMeasured`, `isBelow`, `isNarrowerThan(px)`, and
`stop()` (called automatically when the owning scope is disposed).

### Three things worth knowing

**It degrades to the narrow layout.** With no `ResizeObserver` — server
rendering, or a very old browser — `width` stays at `initialWidth` (`0`), so
`isBelow` is `true` and `hasMeasured` is `false`. Unknown width therefore means
"assume the narrowest", which is the safe direction: a stacked layout is legible
at any width, whereas a wide layout guessed wrongly truncates content. It also
keeps the server-rendered markup identical to the first client render.

**Mind the feedback loop.** Whatever you render from `isBelow` can change the
observed width, and then you have an oscillation: the narrow layout is taller →
an ancestor with `overflow: auto` gains a vertical scrollbar → the container
loses ~15-17px → it crosses back over the threshold → repeat, forever. Set
`hysteresis` wider than a scrollbar (24px is comfortable) whenever the layout
you drive can affect the container's width. `isNarrowerThan` is deliberately raw
— it keeps no state, so apply your own margin if you need one.

**A hidden container is unmeasured, not 0px wide.** While the element is not
rendered (`display: none`: a `v-show`, an inactive tab pane, a closed modal
that stays mounted) `width` keeps its last real value and `isBelow` does not
change. When it is shown again, its width is judged against the plain
`threshold`, without the `hysteresis` band, so it gets the same layout a first
render at that width would.

## Laravel Integration

### Form Requests

On the Laravel side, use `BaseFormRequest` for validation:

```php
use OmniTend\LaravelDashboard\Http\Requests\BaseFormRequest;

class CreateUserRequest extends BaseFormRequest
{
    public function rules()
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'unique:users'],
            'password' => ['required', 'string', 'min:8'],
        ];
    }
}
```

### API Responses

Use the `HasApiResponses` trait for consistent responses:

```php
use OmniTend\LaravelDashboard\Traits\HasApiResponses;

class UserController extends Controller
{
    use HasApiResponses;

    public function store(CreateUserRequest $request)
    {
        $user = User::create($request->validated());

        return $this->success($user, 'User created successfully');
    }
}
```

The form composable will automatically:
- Parse validation errors
- Update `form.errors`
- Call the appropriate callback

## Example: Complete Form

```vue
<script setup lang="ts">
import { useForm, DCard, DXForm } from '@omnitend/dashboard-for-laravel'
import { useRouter } from 'vue-router'

const router = useRouter()

const form = useForm({
  name: '',
  email: '',
  password: ''
})

const fields = [
  {
    key: 'name',
    label: 'Name',
    type: 'text',
    required: true
  },
  {
    key: 'email',
    label: 'Email',
    type: 'email',
    required: true
  },
  {
    key: 'password',
    label: 'Password',
    type: 'password',
    required: true
  }
]

const handleSubmit = async () => {
  await form.post('/api/users', {
    onSuccess: () => {
      router.push('/users')
    },
    onError: (errors) => {
      console.log('Validation errors:', errors)
    }
  })
}
</script>

<template>
  <DCard>
    <template #header>
      <h3>Create User</h3>
    </template>

    <DXForm
      :fields="fields"
      :form="form"
      submit-text="Create User"
      @submit="handleSubmit"
    />
  </DCard>
</template>
```

## Next Steps

- [DXForm](/components/extended/DXForm) - Form component API (props, events, slots)
- [DXField](/components/extended/DXField) - Single-field renderer
- [DXRepeater](/components/extended/DXRepeater) - Repeatable nested sub-forms
- [Examples](/examples/common-patterns) - More form examples
