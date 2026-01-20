declare module 'react-image-gallery' {
  import { Component } from 'react';

  export interface ReactImageGalleryItem {
    original: string;
    originalAlt?: string;
    thumbnail?: string;
    thumbnailAlt?: string;
    fullscreen?: string;
    originalClass?: string;
    thumbnailClass?: string;
    renderItem?: (item: ReactImageGalleryItem) => React.ReactNode;
    renderThumbInner?: (item: ReactImageGalleryItem) => React.ReactNode;
  }

  export interface ReactImageGalleryProps {
    items: ReactImageGalleryItem[];
    showThumbnails?: boolean;
    showFullscreenButton?: boolean;
    showPlayButton?: boolean;
    showNav?: boolean;
    showBullets?: boolean;
    showIndex?: boolean;
    autoPlay?: boolean;
    slideInterval?: number;
    slideOnThumbnailOver?: boolean;
    thumbnailPosition?: 'top' | 'bottom' | 'left' | 'right';
    onSlide?: (currentSlideIndex: number) => void;
    onBeforeSlide?: (currentSlideIndex: number) => void;
    onScreenChange?: (isFull: boolean) => void;
    onPause?: (currentIndex: number) => void;
    onPlay?: (currentIndex: number) => void;
    onClick?: (event: MouseEvent) => void;
    onImageLoad?: (event: Event) => void;
    onImageError?: (event: Event) => void;
    onThumbnailError?: (event: Event) => void;
    renderCustomControls?: () => React.ReactNode;
    renderLeftNav?: (onClick: () => void, disabled: boolean) => React.ReactNode;
    renderRightNav?: (onClick: () => void, disabled: boolean) => React.ReactNode;
    renderPlayPauseButton?: (onClick: () => void, isPlaying: boolean) => React.ReactNode;
    renderFullscreenButton?: (onClick: () => void, isFullscreen: boolean) => React.ReactNode;
    startIndex?: number;
    slideDuration?: number;
    swipingTransitionDuration?: number;
    additionalClass?: string;
    thumbnailPosition?: string;
    preventDefaultTouchmoveEvent?: boolean;
    stopPropagation?: boolean;
    flickThreshold?: number;
    swipeThreshold?: number;
    transitionDuration?: number;
    infinite?: boolean;
    lazyLoad?: boolean;
    showThumbnails?: boolean;
    disableKeyDown?: boolean;
    disableSwipe?: boolean;
    disableThumbnailScroll?: boolean;
    useBrowserFullscreen?: boolean;
    preventDefaultTouchmoveEvent?: boolean;
    [key: string]: any;
  }

  export default class ReactImageGallery extends Component<ReactImageGalleryProps, any> {}
}
