import React, { useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import classNames from 'classnames';

import { FormattedMessage } from '../../../../../util/reactIntl';

import { ExternalLink, NamedLink } from '../../../../../components';

import css from './PriorityLinks.module.css';

interface LinkConfig {
  text: string;
  type: 'internal' | 'external';
  href?: string;
  route?: {
    name: string;
    params?: Record<string, string>;
    to?: string;
  };
  highlight?: boolean;
  width?: number;
  cumulatedWidth?: number;
}

interface CreateListingMenuLinkProps {
  customLinksMenuClass: string;
}

/**
 * Create component that shows only a single "Post a new listing" link.
 */
export const CreateListingMenuLink: React.FC<CreateListingMenuLinkProps> = props => {
  return (
    <div className={props.customLinksMenuClass}>
      <NamedLink name="NewListingPage" className={classNames(css.priorityLink, css.highlight)}>
        <span className={css.priorityLinkLabel}>
          <FormattedMessage id="TopbarDesktop.createListing" />
        </span>
      </NamedLink>
    </div>
  );
};

interface PriorityLinkProps {
  linkConfig: LinkConfig;
}

/**
 * Link component that can be used on TopbarDesktop.
 */
const PriorityLink: React.FC<PriorityLinkProps> = ({ linkConfig }) => {
  const { text, type, href, route, highlight } = linkConfig;
  const classes = classNames(css.priorityLink, { [css.highlight]: highlight });
  const id = `priority-link-${text.toLowerCase().replace(/ /g, '-')}`;

  if (type === 'internal' && route) {
    const { name, params, to } = route || {};
    return (
      <NamedLink name={name} params={params} to={to as any} className={classes} id={id}>
        <span className={css.priorityLinkLabel}>{text}</span>
      </NamedLink>
    );
  }
  return (
    <ExternalLink href={href} className={classes}>
      <span className={css.priorityLinkLabel}>{text}</span>
    </ExternalLink>
  );
};

interface PriorityLinksProps {
  links: LinkConfig[];
  priorityLinks: LinkConfig[];
  setLinks: (links: LinkConfig[]) => void;
}

/**
 * Create priority links, which are visible on the desktop layout on the Topbar.
 */
const PriorityLinks: React.FC<PriorityLinksProps> = props => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isMeasured = props.links?.[0]?.width;
    if (containerRef.current && !isMeasured) {
      const linksFromRenderedWrapper = Array.from(containerRef.current.childNodes);
      let cumulatedWidth = 0;
      const linksWithWidths = props.links.reduce((links, l, i) => {
        const width = linksFromRenderedWrapper[i] ? (linksFromRenderedWrapper[i] as HTMLElement).offsetWidth : 0;
        cumulatedWidth = cumulatedWidth + width;
        return [...links, { ...l, width, cumulatedWidth }];
      }, [] as LinkConfig[]);
      props.setLinks(linksWithWidths);
    }
  }, [containerRef, props.links, props.setLinks]);

  const { links, priorityLinks } = props;
  const isServer = typeof window === 'undefined';
  const isMeasured = links?.[0]?.width && (priorityLinks.length === 0 || priorityLinks?.[0]?.width);
  const styleWrapper: { style?: React.CSSProperties } = !!isMeasured
    ? {}
    : {
        style: {
          position: 'absolute',
          top: '-2000px',
          left: '-2000px',
          width: '100%',
          height: 'var(--topbarHeightDesktop)',
          display: 'flex',
          flexDirection: 'row',
        },
      };
  const linkConfigs = isMeasured ? priorityLinks : links;

  return isMeasured || isServer ? (
    <div className={css.priorityLinkWrapper} {...styleWrapper} ref={containerRef}>
      {linkConfigs.map((linkConfig, index) => {
        return <PriorityLink key={`${linkConfig.text}_${index}`} linkConfig={linkConfig} />;
      })}
    </div>
  ) : (
    ReactDOM.createPortal(
      <div className={css.priorityLinkWrapper} {...styleWrapper} ref={containerRef}>
        {linkConfigs.map((linkConfig, index) => {
          return <PriorityLink key={`${linkConfig.text}_${index}`} linkConfig={linkConfig} />;
        })}
      </div>,
      document.body
    )
  );
};

export default PriorityLinks;
