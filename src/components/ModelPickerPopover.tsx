import {
  InlineModelSelector,
  ModelPickerPopoverProps,
  InlineModelSelectorProps,
  ModelOptionItem,
  getVendorForModel,
  getVendorDisplayName,
  getModelTierBadge,
  getModelDescription,
} from './InlineModelSelector';

export type {
  ModelPickerPopoverProps,
  InlineModelSelectorProps,
  ModelOptionItem,
};

export {
  getVendorForModel,
  getVendorDisplayName,
  getModelTierBadge,
  getModelDescription,
  InlineModelSelector,
};

export const ModelPickerPopover = InlineModelSelector;
export default ModelPickerPopover;
