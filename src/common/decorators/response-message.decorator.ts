import { SetMetadata } from '@nestjs/common';

export const RESPONSE_MESSAGE_KEY = 'response_message';
export const SKIP_RESPONSE_TRANSFORM_KEY = 'skip_response_transform';

/**
 * Sets a custom `message` field in the unified API response for a route or controller.
 */
export const ResponseMessage = (message: string) =>
  SetMetadata(RESPONSE_MESSAGE_KEY, message);

/**
 * Opts a route or controller out of the global TransformResponseInterceptor
 * (useful for webhooks, raw text/HTML responses, or custom streams).
 */
export const SkipResponseTransform = () =>
  SetMetadata(SKIP_RESPONSE_TRANSFORM_KEY, true);
