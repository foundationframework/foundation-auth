'use client';
// @ottili/foundation-auth — client component `./components/Heading`
//
// The heading the auth surfaces use. The page owns the `h1`; an auth surface is a section
// of a page and therefore renders an `h2`. The level is not a context: it is a prop, so a
// surface says what it is instead of inheriting an ambient one.

import { createElement, type ReactElement } from 'react';
import type { AuthHeadingProps } from '../props.js';

export type { AuthHeadingProps };

export function AuthHeading(props: AuthHeadingProps): ReactElement {
  return createElement(
    `h${props.level}`,
    { id: props.id, className: props.className ?? 'ottili-auth-heading' },
    props.children,
  );
}

export default AuthHeading;
