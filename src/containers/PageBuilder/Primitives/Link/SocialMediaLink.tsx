import React from 'react';
import classNames from 'classnames';

import { ExternalLink } from '../../../../components';
import {
  facebookIcon,
  instagramIcon,
  linkedinIcon,
  pinterestIcon,
  tiktokIcon,
  xIcon,
  youtubeIcon,
} from './Icons';

import css from './SocialMediaLink.module.css';

export type PlatformType = 'facebook' | 'instagram' | 'linkedin' | 'pinterest' | 'tiktok' | 'twitter' | 'youtube';

interface IconConfig {
  icon: React.FC<{ ariaLabel?: string }>;
  name: string;
}

interface PlatformConf {
  [key: string]: IconConfig;
}

const PLATFORM_CONF: PlatformConf = {
  facebook: { icon: facebookIcon, name: 'Facebook' },
  instagram: { icon: instagramIcon, name: 'Instagram' },
  linkedin: { icon: linkedinIcon, name: 'LinkedIn' },
  pinterest: { icon: pinterestIcon, name: 'Pinterest' },
  tiktok: { icon: tiktokIcon, name: 'TikTok' },
  twitter: { icon: xIcon, name: 'X' },
  youtube: { icon: youtubeIcon, name: 'YouTube' },
};

const getIconConf = (platform: string): React.FC<{ ariaLabel?: string }> | null => {
  const icon = PLATFORM_CONF[platform]?.icon || null;
  return icon;
};

const getIconTitle = (platform: string): string => {
  return PLATFORM_CONF[platform]?.name || platform;
};

export const supportedPlatforms: PlatformType[] = [
  'facebook',
  'instagram',
  'linkedin',
  'pinterest',
  'tiktok',
  'twitter',
  'youtube',
];

export interface SocialMediaLinkProps extends React.ButtonHTMLAttributes<HTMLAnchorElement> {
  className?: string;
  rootClassName?: string;
  title?: string;
  platform: PlatformType;
  href: string;
}

/**
 * Link element which internally uses NamedLink or ExternalLink
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {string?} props.title
 * @param {('facebook' | 'instagram' | 'linkedin' | 'pinterest' | 'tiktok' | 'twitter' | 'youtube')} props.platform social media service platform
 * @param {string} props.href social media service profile
 * @returns {JSX.Element} social media link (wraps a platform-specific SVG icon)
 */
export const SocialMediaLink = React.forwardRef<HTMLAnchorElement, SocialMediaLinkProps>(
  (props, ref) => {
    const Icon = getIconConf(props.platform);

    const { className, rootClassName, href, platform } = props;
    const classes = classNames(rootClassName || css.link, className);
    const titleMaybe = Icon ? { title: getIconTitle(platform) } : {};
    const ariaLabelMaybe = titleMaybe.title ? { 'aria-label': titleMaybe.title } : {};
    const children = Icon ? <Icon {...ariaLabelMaybe} /> : platform;
    const linkProps = { className: classes, href, children, ...titleMaybe };

    // Markdown parser (rehype-sanitize) might return undefined href
    if (!href || !platform) {
      return null;
    }

    // ExternalLink doesn't support ref, so we don't pass it
    return <ExternalLink {...linkProps} />;
  }
);

SocialMediaLink.displayName = 'SocialMediaLink';
