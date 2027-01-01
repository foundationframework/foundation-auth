'use client';
// @ottili/foundation-auth — client component `./components/CompanySwitcher`
//
// The company picker that drives `planCompanySwitch` + `switchCompany` (../company-switch.ts).
// The scope travels in the path (`/c/{slug}`), never in a cookie, a header or a request
// body — so the picker is a navigation control, not a form that submits a tenant id.
//
// States: `loading` (the list is being fetched), `empty` (no companies), `ready` (the picker is
// open and the user may choose), `switching` (a switch is in flight), `error` (the fetch or
// the switch failed). Keyboard: the list is a roving tab stop, `Enter`/`Space` selects,
// `↑`/`↓` cycle, `Home`/`End` jump, `Esc` closes the picker.

import { createElement, useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { AuthButton } from './Button.js';
import { AuthHeading } from './Heading.js';
import { useAuthI18n } from '../i18n/provider.js';
import type { CompanySummary, CompanySwitcherProps, CompanySwitcherState } from '../props.js';

export type { CompanySummary, CompanySwitcherProps, CompanySwitcherState };

const optionId = (slug: string): string => `ottili-company-option--${slug}`;

export function CompanySwitcher(props: CompanySwitcherProps): ReactElement {
  const { t } = useAuthI18n();
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const move = useCallback(
    (delta: number) => {
      setActiveIndex((index) => {
        const next = index + delta;
        if (next < 0) return 0;
        if (next >= props.companies.length) return props.companies.length - 1;
        return next;
      });
    },
    [props.companies.length],
  );

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLUListElement>) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        move(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        move(-1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        setActiveIndex(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setActiveIndex(Math.max(0, props.companies.length - 1));
      } else if (event.key === 'Enter' || event.key === 'Space') {
        event.preventDefault();
        const company = props.companies[activeIndex];
        if (company) props.onSwitch(company.slug);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        props.onClose();
      }
    },
    [activeIndex, move, props],
  );

  useEffect(() => {
    if (props.state === 'ready') listRef.current?.focus();
  }, [props.state]);

  const body =
    props.state === 'loading'
      ? createElement('p', { 'aria-live': 'polite' }, t('auth.state.loading'))
      : props.state === 'empty'
        ? createElement('p', null, t('auth.company_switch.not_found'))
        : props.state === 'switching'
          ? createElement('p', { 'aria-live': 'polite' }, t('auth.state.loading'))
          : props.state === 'error'
            ? createElement(
                'div',
                { className: 'ottili-company-switcher__error' },
                createElement('p', null, props.errorMessage ?? t('auth.state.error')),
                createElement(AuthButton, { labelKey: 'auth.error.retry', onClick: props.onRetry }),
              )
            : createElement(
                'ul',
                {
                  ref: listRef,
                  className: 'ottili-company-switcher__list',
                  role: 'listbox',
                  tabIndex: 0,
                  'aria-label': t('auth.company_switch.label'),
                  'aria-activedescendant':
                    props.companies[activeIndex] === undefined
                      ? undefined
                      : optionId(props.companies[activeIndex]?.slug ?? ''),
                  onKeyDown,
                },
                props.companies.map((company, index) =>
                  createElement(
                    'li',
                    {
                      key: company.slug,
                      id: optionId(company.slug),
                      role: 'option',
                      'aria-selected': company.slug === props.currentSlug,
                      'data-ottili-company': company.slug,
                      className: `ottili-company-switcher__item${index === activeIndex ? ' is-focused' : ''}${company.slug === props.currentSlug ? ' is-current' : ''}`,
                      onClick: () => props.onSwitch(company.slug),
                    },
                    company.name,
                  ),
                ),
              );

  return createElement(
    'div',
    {
      className: 'ottili-company-switcher',
      'data-ottili-state': props.state,
    },
    createElement(AuthHeading, { level: 2, id: 'ottili-company-switcher__title' }, t('auth.company_switch.title')),
    createElement('p', null, t('auth.company_switch.description')),
    body,
    props.children,
  );
}

export default CompanySwitcher;
