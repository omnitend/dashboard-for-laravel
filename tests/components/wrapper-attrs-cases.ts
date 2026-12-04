/**
 * One representative instance of every wrapper that binds `$attrs` on its
 * root, for `wrapper-attrs-once.test.ts`. Each case renders the component
 * with the consumer's attributes (`attrs`) inside whatever parent it needs;
 * overlays render in place (`teleportDisabled`) so the container holds them.
 */
import { h, type Component, type VNode } from 'vue';
import DAccordion from '../../resources/js/components/base/DAccordion.vue';
import DAccordionItem from '../../resources/js/components/base/DAccordionItem.vue';
import DAlert from '../../resources/js/components/base/DAlert.vue';
import DBadge from '../../resources/js/components/base/DBadge.vue';
import DCard from '../../resources/js/components/base/DCard.vue';
import DCol from '../../resources/js/components/base/DCol.vue';
import DContainer from '../../resources/js/components/base/DContainer.vue';
import DDropdownDivider from '../../resources/js/components/base/DDropdownDivider.vue';
import DDropdownItem from '../../resources/js/components/base/DDropdownItem.vue';
import DFormGroup from '../../resources/js/components/base/DFormGroup.vue';
import DFormInput from '../../resources/js/components/base/DFormInput.vue';
import DFormTextarea from '../../resources/js/components/base/DFormTextarea.vue';
import DListGroup from '../../resources/js/components/base/DListGroup.vue';
import DListGroupItem from '../../resources/js/components/base/DListGroupItem.vue';
import DModal from '../../resources/js/components/base/DModal.vue';
import DNav from '../../resources/js/components/base/DNav.vue';
import DNavbarBrand from '../../resources/js/components/base/DNavbarBrand.vue';
import DNavbarNav from '../../resources/js/components/base/DNavbarNav.vue';
import DNavbarToggle from '../../resources/js/components/base/DNavbarToggle.vue';
import DNavItem from '../../resources/js/components/base/DNavItem.vue';
import DOffcanvas from '../../resources/js/components/base/DOffcanvas.vue';
import DPagination from '../../resources/js/components/base/DPagination.vue';
import DRow from '../../resources/js/components/base/DRow.vue';
import DSpinner from '../../resources/js/components/base/DSpinner.vue';
import DXTable from '../../resources/js/components/extended/DXTable.vue';

export interface WrapperCase {
  name: string;
  /** Render the wrapper with these consumer attributes. */
  render: (attrs: Record<string, unknown>) => VNode;
}

const text = (content: string) => () => content;
const own = (component: Component, props: Record<string, unknown>, attrs: Record<string, unknown>, children?: unknown) =>
  h(component, { ...props, ...attrs }, children as never);

export const wrapperCases: WrapperCase[] = [
  { name: 'DAccordionItem', render: (attrs) => h(DAccordion, {}, () => own(DAccordionItem, { title: 'Item', visible: true }, attrs, text('Body'))) },
  { name: 'DAlert', render: (attrs) => own(DAlert, { variant: 'info' }, attrs, text('Notice')) },
  { name: 'DBadge', render: (attrs) => own(DBadge, { variant: 'info' }, attrs, text('New')) },
  { name: 'DCard', render: (attrs) => own(DCard, { title: 'Card' }, attrs, text('Body')) },
  { name: 'DCol', render: (attrs) => h(DRow, {}, () => own(DCol, { md: 6 }, attrs, text('Column'))) },
  { name: 'DContainer', render: (attrs) => own(DContainer, {}, attrs, text('Content')) },
  { name: 'DDropdownDivider', render: (attrs) => h('ul', [own(DDropdownDivider, {}, attrs)]) },
  { name: 'DDropdownItem', render: (attrs) => h('ul', [own(DDropdownItem, { href: '#' }, attrs, text('Item'))]) },
  { name: 'DFormGroup', render: (attrs) => own(DFormGroup, { label: 'Name' }, attrs, () => h('span', 'Value')) },
  { name: 'DFormInput', render: (attrs) => own(DFormInput, { modelValue: 'Ada' }, attrs) },
  { name: 'DFormTextarea', render: (attrs) => own(DFormTextarea, { modelValue: 'Notes' }, attrs) },
  { name: 'DListGroupItem', render: (attrs) => h(DListGroup, {}, () => own(DListGroupItem, {}, attrs, text('Item'))) },
  { name: 'DModal', render: (attrs) => own(DModal, { modelValue: true, title: 'Modal', teleportDisabled: true, noFade: true }, attrs, text('Body')) },
  { name: 'DNav', render: (attrs) => own(DNav, {}, attrs, () => h('li', 'Item')) },
  { name: 'DNavbarBrand', render: (attrs) => own(DNavbarBrand, { href: '#' }, attrs, text('Brand')) },
  { name: 'DNavbarNav', render: (attrs) => own(DNavbarNav, {}, attrs, () => h('li', 'Item')) },
  { name: 'DNavbarToggle', render: (attrs) => own(DNavbarToggle, { target: 'nav-collapse' }, attrs) },
  { name: 'DNavItem', render: (attrs) => h(DNav, {}, () => own(DNavItem, { href: '#' }, attrs, text('Link'))) },
  { name: 'DOffcanvas', render: (attrs) => own(DOffcanvas, { modelValue: true, title: 'Panel', teleportDisabled: true, noFade: true }, attrs, text('Body')) },
  { name: 'DPagination', render: (attrs) => own(DPagination, { totalRows: 30, perPage: 10, modelValue: 1 }, attrs) },
  { name: 'DRow', render: (attrs) => own(DRow, {}, attrs, text('Row')) },
  { name: 'DSpinner', render: (attrs) => own(DSpinner, {}, attrs) },
  // No explicit bind of its own: its root is DContainer, through which a
  // class on <DXTable> reaches the page.
  {
    name: 'DXTable',
    render: (attrs) =>
      own(DXTable, { items: [{ id: 1, name: 'Ale' }], fields: [{ key: 'name', label: 'Name' }], card: false }, attrs),
  },
];
