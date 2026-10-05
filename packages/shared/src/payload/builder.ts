import {
  NOTIFICATION_DATA_MAX_BYTES,
  FCM_TOPIC_MAX_LENGTH,
  FCM_TOPIC_PATTERN,
} from '../constants';

export interface FcmPayloadOptions {
  tokens: string[];
  title: string;
  body: string;
  imageUrl?: string | null;
  data?: Record<string, unknown> | null;
}

export interface FcmTopicPayloadOptions {
  topic: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  data?: Record<string, unknown> | null;
}

/** Image-bearing platform blocks, identical for token and topic messages. */
interface PlatformImageBlocks {
  android: {
    notification: { imageUrl: string };
  };
  apns: {
    fcmOptions: { imageUrl: string };
    fcm_options: { image: string };
    payload: { aps: { 'mutable-content': number } };
  };
  webpush: {
    notification: { image: string };
  };
}

export interface FcmMulticastMessage extends Partial<PlatformImageBlocks> {
  tokens: string[];
  notification?: {
    title: string;
    body: string;
    imageUrl?: string;
  };
  data?: Record<string, string>;
}

// A topic message targets a topic, never tokens. `topic` and `tokens` are
// mutually exclusive in the FCM v1 Admin API: a message carrying both is
// rejected, so this type deliberately has no `tokens` field at all.
export interface FcmTopicMessage extends Partial<PlatformImageBlocks> {
  topic: string;
  notification?: {
    title: string;
    body: string;
    imageUrl?: string;
  };
  data?: Record<string, string>;
}

/**
 * Sanitizes data dictionary into string:string format and validates max 4KB size per FCM spec.
 */
export function sanitizeFcmData(
  rawData?: Record<string, unknown> | null
): Record<string, string> {
  if (!rawData || Object.keys(rawData).length === 0) {
    return {};
  }

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawData)) {
    if (value === null || value === undefined) continue;
    result[key] = typeof value === 'string' ? value : String(value);
  }

  const serialized = JSON.stringify(result);
  const byteLength = Buffer.byteLength(serialized, 'utf8');
  if (byteLength > NOTIFICATION_DATA_MAX_BYTES) {
    throw new Error(`FCM data payload size (${byteLength} bytes) exceeds 4KB limit`);
  }

  return result;
}

/**
 * Attaches the image to the notification block and every platform block that
 * FCM clients read it from. Shared by both builders so a topic message and a
 * token message carry identical image payloads.
 */
function applyImage<T extends { notification?: { title: string; body: string; imageUrl?: string } }>(
  payload: T,
  imageUrl?: string | null
): T {
  const url = imageUrl?.trim();
  if (!url) return payload;

  if (payload.notification) {
    payload.notification.imageUrl = url;
  }

  const blocks: PlatformImageBlocks = {
    android: {
      notification: { imageUrl: url },
    },
    apns: {
      fcmOptions: { imageUrl: url },
      fcm_options: { image: url },
      payload: {
        aps: {
          'mutable-content': 1,
        },
      },
    },
    webpush: {
      notification: { image: url },
    },
  };

  Object.assign(payload, blocks);
  return payload;
}

/**
 * Builds a compliant FCM multicast message payload for Android, iOS, and Web.
 */
export function buildFcmMulticastPayload(options: FcmPayloadOptions): FcmMulticastMessage {
  const payload: FcmMulticastMessage = {
    tokens: options.tokens,
    notification: {
      title: options.title,
      body: options.body,
    },
  };

  if (options.data && Object.keys(options.data).length > 0) {
    payload.data = sanitizeFcmData(options.data);
  }

  return applyImage(payload, options.imageUrl);
}

/**
 * Builds an FCM topic message. Carries `topic` and never `tokens`.
 *
 * The topic is re-validated here so an invalid name can never reach the Admin
 * SDK from a caller that skipped `topicSchema` (e.g. a queued job payload).
 */
export function buildTopicMessage(options: FcmTopicPayloadOptions): FcmTopicMessage {
  const topic = options.topic?.trim();
  if (
    !topic ||
    topic.length > FCM_TOPIC_MAX_LENGTH ||
    !FCM_TOPIC_PATTERN.test(topic)
  ) {
    throw new Error(`Invalid FCM topic name: ${String(options.topic)}`);
  }

  const payload: FcmTopicMessage = {
    topic,
    notification: {
      title: options.title,
      body: options.body,
    },
  };

  if (options.data && Object.keys(options.data).length > 0) {
    payload.data = sanitizeFcmData(options.data);
  }

  return applyImage(payload, options.imageUrl);
}
