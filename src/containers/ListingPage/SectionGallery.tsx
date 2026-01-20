import React from 'react';
import ListingImageGallery from './ListingImageGallery/ListingImageGallery';

import css from './ListingPage.module.css';

interface SectionGalleryProps {
  listing: {
    images: any[];
  };
  variantPrefix?: string;
}

const SectionGallery = (props: SectionGalleryProps) => {
  const { listing, variantPrefix } = props;
  const images = listing.images;
  const imageVariants = ['scaled-small', 'scaled-medium', 'scaled-large', 'scaled-xlarge'];
  const thumbnailVariants = variantPrefix
    ? [variantPrefix, `${variantPrefix}-2x`, `${variantPrefix}-4x`]
    : [];

  return (
    <section className={css.productGallery} data-testid="carousel">
      <ListingImageGallery
        images={images}
        imageVariants={imageVariants}
        thumbnailVariants={thumbnailVariants}
      />
    </section>
  );
};

export default SectionGallery;