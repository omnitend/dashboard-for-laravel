---
layout: ../../layouts/DashboardLayout.astro
title: TypeScript
---

# TypeScript

The library is written in TypeScript and includes full type definitions for all components, composables, and utilities.

## Type Definitions

All types are automatically available when you import from the library:

```typescript
import {
  useForm,
  DButton,
  type FieldDefinition,
  type UseFormReturn,
  type ValidationErrors
} from '@omnitend/dashboard-for-laravel'
```

## Component Props

All components have full TypeScript prop definitions:

```vue
<script setup lang="ts">
import { DButton } from '@omnitend/dashboard-for-laravel'
import type { ButtonVariant, Size } from 'bootstrap-vue-next'

// TypeScript knows about all valid props
const variant: ButtonVariant = 'primary'
const size: Size = 'lg'
</script>

<template>
  <DButton :variant="variant" :size="size">
    Click Me
  </DButton>
</template>
```

## Form Types

### UseFormReturn

```typescript
import type { UseFormReturn } from '@omnitend/dashboard-for-laravel'

interface UserForm {
  name: string
  email: string
  password: string
}

const form: UseFormReturn<UserForm> = useForm({
  name: '',
  email: '',
  password: ''
})

// TypeScript knows about form fields
form.name // ✓ OK
form.email // ✓ OK
form.invalid // ✗ Error
```

### FieldDefinition

```typescript
import type { FieldDefinition } from '@omnitend/dashboard-for-laravel'

const fields: FieldDefinition[] = [
  {
    key: 'name',
    label: 'Name',
    type: 'text', // Type-checked
    required: true
  },
  {
    key: 'country',
    label: 'Country',
    type: 'select',
    options: [
      { value: 'UK', text: 'United Kingdom' }
    ]
  }
]
```

### ValidationErrors

```typescript
import type { ValidationErrors } from '@omnitend/dashboard-for-laravel'

const errors: ValidationErrors = {
  email: ['The email field is required.'],
  password: ['The password must be at least 8 characters.']
}

// Access errors
const emailError = errors.email?.[0] // string | undefined
```

## Available Types

### Form Types

```typescript
import type {
  FieldType,
  FieldOption,
  FieldDefinition,
  ValidationErrors,
  FormError,
  FormSubmitOptions,
  FormState,
  UseFormReturn
} from '@omnitend/dashboard-for-laravel'
```

### Component Types

```typescript
import type {
  TableField,
  PaginationData,
  NavigationItem,
  NavigationGroup,
  Navigation
} from '@omnitend/dashboard-for-laravel'
```

### API Types

```typescript
import type {
  ApiError,
  ApiResponse
} from '@omnitend/dashboard-for-laravel'
```

## Type Inference

The library uses TypeScript's type inference extensively:

```typescript
// Form data types are inferred
const form = useForm({
  name: '',          // inferred as string
  age: 0,           // inferred as number
  active: false      // inferred as boolean
})

// TypeScript knows the types
form.name = 'John'    // ✓ OK
form.name = 123       // ✗ Error: Type 'number' is not assignable to type 'string'
```

### defineForm

`defineForm` types `form.data` from the field list. Each field's data type
comes from its `default`, or from its `type` when it has none:

```typescript
type Status = 'draft' | 'sent'

const { form } = defineForm([
  { key: 'email', type: 'email', default: '' },       // string
  { key: 'remember', type: 'checkbox', default: false }, // boolean
  { key: 'count', type: 'number', default: 0 },        // number
  { key: 'nickname', type: 'text' },                   // string (no default)
  { key: 'due', type: 'date', default: null },         // string | null
  { key: 'roles', type: 'checkbox-group', default: ['admin'] }, // string[]
  {
    key: 'lines',
    type: 'repeater',                                  // { name: string; qty: number }[]
    fields: [
      { key: 'name', type: 'text' },
      { key: 'qty', type: 'number', default: 1 },
    ],
  },
  { key: 'status', type: 'select', default: 'draft' as Status }, // Status
  { key: 'supplier_id', type: 'select' },              // any
])

form.data.email = 'someone@example.com' // ✓ OK
form.data.count = 'five'                // ✗ Error
```

The rules:

- A literal default gives its primitive: `''` is `string`, `0` is `number`,
  `false` is `boolean`. An inline array gives an array of its elements'
  types.
- With no default, the type follows what the field starts as: `boolean` for
  checkbox and switch, `number` for number, currency and percentage, `string`
  for the text, date and time types, an array of rows (typed from `fields`)
  for a repeater, `any[]` for checkbox-group and switch-list.
- `default: null` gives that type or `null`.
- `select`, `autocomplete`, `radio`, `component`, `image` and `file` are `any`
  with no default, `default: null` or `default: ''`, because the field does
  not say what its values are. Give them a typed default:
  `default: null as number | null`. Any other literal types them as usual
  (`default: 'UK'` is `string`).
- A type you write with `as` is kept: a union (`'draft' as Status`), an
  interface array (`[] as Line[]`, `[] as readonly Line[]`), a branded
  string or number, a template pattern (`` `id_${string}` ``). A single
  literal is always widened, `as` or not (`'x' as 'x'` is `string`).
- An enum member is a single literal too: `default: Colour.Red` is `string`
  (`number` for a numeric enum). Write `default: Colour.Red as Colour`.
- A repeater with inline `fields` types its rows from them, even when an
  inline `default: [{ ... }]` seeds some rows. A typed default
  (`[] as Line[]`) is kept as written.
- In any other inline array, strings, numbers and booleans widen
  (`['admin']` is `string[]`), but objects are not worked out: an inline
  array holding an object (or `null`) is `any[]`, unless the element's type
  is a union, which is kept. Type it yourself:
  `default: [{ id: 1, label: 'One' }] as Option[]`.
- A default that may be `undefined` (`default: props.product?.name`) is
  typed without it: the field starts from its type's default then, so
  write `''` or `null` to clear it, not `undefined`.
- For a nullable column, give the field `default: null`; a text field with
  no default is `string` and will not take `null`.
- A key used by two fields (the same field on two tabs) has the union of
  both fields' types.
- An inline OBJECT default keeps its literal, read-only type. Write
  `default: {} as Address`.

A cleared number input can hold `null` or `''` at runtime; type the field
`default: null as number | null` where that matters.

## Generic Types

Some utilities use generics for maximum type safety:

```typescript
interface User {
  id: number
  name: string
  email: string
}

const form = useForm<User>({
  id: 0,
  name: '',
  email: ''
})

// TypeScript enforces the User interface
form.name = 'John'   // ✓ OK
form.invalid = true  // ✗ Error: Property 'invalid' does not exist
```

## Component Slot Types

Slots are typed with their bindings:

```vue
<script setup lang="ts">
import { DDropdown } from '@omnitend/dashboard-for-laravel'

interface User {
  name: string
  email: string
}

const user: User = {
  name: 'John Doe',
  email: 'john@example.com'
}
</script>

<template>
  <DDropdown>
    <!-- Slot props are typed -->
    <template #button-content>
      {{ user.name }}
    </template>
  </DDropdown>
</template>
```

## Usage Patterns

### Define Interfaces

For complex forms, define interfaces for your data structures:

```typescript
interface Customer {
  id: number
  business_name: string
  contact_name: string
  email: string
  phone: string
}

const form = useForm<Customer>({
  id: 0,
  business_name: '',
  contact_name: '',
  email: '',
  phone: ''
})
```

### Type Field Definitions

You can type your field definitions for better IDE support:

```typescript
import type { FieldDefinition } from '@omnitend/dashboard-for-laravel'

const fields: FieldDefinition[] = [
  // Fields here are type-checked
]
```

### Type Imports

Using `import type` keeps type imports separate from value imports:

```typescript
import { useForm } from '@omnitend/dashboard-for-laravel'
import type { ValidationErrors } from '@omnitend/dashboard-for-laravel'
```

### Strict Mode

The library works best with TypeScript strict mode enabled:

```json
{
  "compilerOptions": {
    "strict": true
  }
}
```

## IDE Support

The library works great with:

- **VS Code** - Full IntelliSense and autocomplete
- **WebStorm** - Type checking and refactoring
- **Volar** - Vue 3 + TypeScript support

### Recommended VS Code Extensions

- **Vue - Official** (Volar) - Vue 3 language support
- **TypeScript Vue Plugin** - TypeScript support in `.vue` files
- **ESLint** - Linting

## Troubleshooting

### Types not available

Make sure the package is installed:

```bash
npm install @omnitend/dashboard-for-laravel
```

### Circular dependency errors

This usually means types aren't properly imported. Use `import type`:

```typescript
// Good
import type { UseFormReturn } from '@omnitend/dashboard-for-laravel'

// Avoid
import { UseFormReturn } from '@omnitend/dashboard-for-laravel'
```

### Volar not working

Restart the Vue Language Server in VS Code:

1. Open Command Palette (Cmd/Ctrl + Shift + P)
2. Type "Restart Vue Server"
3. Select "Vue: Restart Vue Server"

## Next Steps

- [Form System](/guide/forms) - Type-safe form handling
- [Component Reference](/components/) - Typed component APIs
- [Examples](/examples/common-patterns) - TypeScript examples
