import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'is_public';

/** Marks a route or controller as publicly accessible without authentication. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
