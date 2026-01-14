import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import classNames from 'classnames';

import {
  ExternalLink,
  IconArrowHead,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  NamedLink,
} from '../../../../../components';

import css from './LinksMenu.module.css';

interface LinkConfig {
  text: string;
  type: 'internal' | 'external';
  href?: string;
  route?: {
    name: string;
    params?: Record<string, string>;
    to?: string;
    pageId?: string;
    tab?: string;
  };
}

interface LinkComponentProps {
  linkConfig: LinkConfig;
  currentPage?: string;
}

/**
 * Link components to be shown inside the dropdown.
 */
const LinkComponent: React.FC<LinkComponentProps> = ({ linkConfig, currentPage }) => {
  const { text, type, href, route } = linkConfig;
  const getCurrentPageClass = (page: string) => {
    const hasPageName = (name: string) => currentPage?.indexOf(name) === 0;
    const isCMSPage = (pageId: string) => hasPageName('CMSPage') && currentPage === `${page}:${pageId}`;
    const isInboxPage = (tab: string) => hasPageName('InboxPage') && currentPage === `${page}:${tab}`;
    const isCurrentPage = currentPage === page;
    return isCMSPage(route?.params?.pageId || '') || isInboxPage(route?.params?.tab || '') || isCurrentPage
      ? css.currentPage
      : null;
  };

  if (type === 'internal' && route) {
    const { name, params, to } = route || {};
    const className = classNames(css.menuLink, getCurrentPageClass(name));
    return (
      <NamedLink name={name} params={params} to={to as any} className={className}>
        <span className={css.menuItemBorder} />
        {text}
      </NamedLink>
    );
  }
  return (
    <ExternalLink href={href} className={css.menuLink}>
      <span className={css.menuItemBorder} />
      {text}
    </ExternalLink>
  );
};

interface MeasureMoreMenuProps {
  width?: number;
  setWidth: (width: number) => void;
  label: React.ReactNode;
}

/**
 * When the links menu shows "More" label (instead of "Menu"), the label width needs to be measured.
 */
const MeasureMoreMenu: React.FC<MeasureMoreMenuProps> = props => {
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const { width, setWidth, label } = props;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && moreMenuRef.current && !width) {
      setWidth(moreMenuRef.current.offsetWidth);
    }
  }, [mounted, moreMenuRef, width, setWidth]);

  const styleWrapper: { style?: React.CSSProperties } = !!width
    ? {}
    : {
        style: {
          position: 'absolute',
          top: '-2000px',
          left: '-2000px',
          width: 'auto',
          height: 'var(--topbarHeightDesktop)',
          display: 'flex',
          flexDirection: 'row',
        },
      };

  return !width && mounted
    ? ReactDOM.createPortal(
        <div
          id="measureMoreLabel"
          className={css.linkMenuLabel}
          ref={moreMenuRef}
          {...styleWrapper}
        >
          {label}
        </div>,
        document.body
      )
    : null;
};

interface MenuLabelContentProps {
  showMoreLabel: boolean;
  isOpen: boolean;
  intl: any;
}

/**
 * Menu label has text (Menu vs More) and arrow up vs down
 */
const MenuLabelContent: React.FC<MenuLabelContentProps> = ({ showMoreLabel, isOpen, intl }) => {
  const menuLabel = showMoreLabel
    ? intl.formatMessage({ id: 'TopbarDesktop.LinksMenu.more' })
    : intl.formatMessage({ id: 'TopbarDesktop.LinksMenu.all' });
  return (
    <span className={css.linkMenuLabelWrapper}>
      {menuLabel}
      <IconArrowHead
        direction="down"
        size="small"
        rootClassName={css.arrowIcon}
        aria-label={menuLabel}
      />
    </span>
  );
};

interface LinksMenuProps {
  id?: string;
  currentPage?: string;
  links: LinkConfig[];
  showMoreLabel: boolean;
  moreLabelWidth?: number;
  setMoreLabelWidth: (width: number) => void;
  intl: any;
}

/**
 * Menu that shows custom links with label showing either "Menu" or "More".
 */
const LinksMenu: React.FC<LinksMenuProps> = props => {
  const [isOpen, setIsOpen] = useState(false);
  const { id, currentPage, links, showMoreLabel, moreLabelWidth, setMoreLabelWidth, intl } = props;
  const contentPlacementOffset = moreLabelWidth ? -1 * (moreLabelWidth / 2) : 24;
  return (
    <>
      <Menu
        id={id}
        contentPlacementOffset={contentPlacementOffset}
        contentPosition="left"
        isOpen={isOpen}
        onToggleActive={setIsOpen}
        skipFocusOnNavigation={true}
      >
        <MenuLabel
          id="links-menu-label"
          className={css.linkMenuLabel}
          isOpenClassName={css.linkMenuIsOpen}
          isOpen={isOpen}
          onToggleActive={() => setIsOpen(!isOpen)}
        >
          <MenuLabelContent showMoreLabel={showMoreLabel} isOpen={isOpen} intl={intl} />
        </MenuLabel>
        <MenuContent className={css.linkMenuContent} isOpen={isOpen}>
          {links.map((linkConfig, index) => {
            return (
              <MenuItem key={`${linkConfig.text}_${index}`}>
                <LinkComponent linkConfig={linkConfig} currentPage={currentPage} />
              </MenuItem>
            );
          })}
        </MenuContent>
      </Menu>
      <MeasureMoreMenu
        width={moreLabelWidth}
        setWidth={setMoreLabelWidth}
        label={<MenuLabelContent showMoreLabel={true} isOpen={false} intl={intl} />}
      />
    </>
  );
};

export default LinksMenu;
