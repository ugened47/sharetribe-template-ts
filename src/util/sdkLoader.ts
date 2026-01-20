/**
 * SDK Loader - migrated to TypeScript SDK
 *
 * This file now exports from @vansite/ts-sharetribe-flex-sdk
 * which provides complete TypeScript type definitions.
 */

import {
  SharetribeSdk,
  transit,
  util,
  sdkTypes,
  SdkConfig,
} from '@vansite/ts-sharetribe-flex-sdk';

const createInstance = (config: SdkConfig) => new SharetribeSdk(config);

// Extract types from sdkTypes
const { UUID, LatLng, LatLngBounds, Money, BigDecimal } = sdkTypes;

// create image variant from variant name, desired width and aspectRatio
const createImageVariantConfig = (
  name: string,
  width: number,
  aspectRatio: number
): Record<string, string> => {
  let variantWidth = width;
  let variantHeight = Math.round(aspectRatio * width);

  if (variantWidth > 3072 || variantHeight > 3072) {
    if (typeof window !== 'undefined') {
      console.error(`Dimensions of custom image variant (${name}) are too high (w:${variantWidth}, h:${variantHeight}).
      Reduce them to max 3072px. https://www.sharetribe.com/api-reference/marketplace.html#custom-image-variants`);
    }

    if (variantHeight > 3072) {
      variantHeight = 3072;
      variantWidth = Math.round(variantHeight / aspectRatio);
    } else if (variantHeight > 3072) {
      variantWidth = 3072;
      variantHeight = Math.round(aspectRatio * variantWidth);
    }
  }

  return {
    [`imageVariant.${name}`]: util.objectQueryString({
      w: variantWidth,
      h: variantHeight,
      fit: 'crop',
    }),
  };
};

// Export SDK functions and types for backward compatibility
export {
  createInstance,
  transit,
  util,
  sdkTypes,
  UUID,
  LatLng,
  LatLngBounds,
  Money,
  BigDecimal,
  createImageVariantConfig,
};

// Also export the types object for direct access
export const types = sdkTypes;

// For backward compatibility
export type Sdk = SharetribeSdk;
