import { NOTIFICATION_DATA_MAX_BYTES } from '../constants';

export interface FcmPayloadOptions {
  tokens: string[];
  title: string;
  body: string;
  imageUrl?: string | null;
  data?: Record<string, unknown> | null;
}

export interface FcmMulticastMessage {
  tokens: string[];
  notification?: {
    title: string;
    body: string;
    imageUrl?: string;
  };
  data?: Record<string, string>;
  android?: {
    notification?: {
      imageUrl?: string;
    };
  };
  apns?: {
    fcmOptions?: {
      imageUrl?: string;
    };
    fcm_options?: {
      image?: string;
    };
    payload?: {
      aps?: {
        'mutable-content'?: number;
      };
    };
  };
  webpush?: {
    notification?: {
      image?: string;
    };
  };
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

  if (options.imageUrl) {
    const url = options.imageUrl.trim();
    if (url) {
      if (payload.notification) {
        payload.notification.imageUrl = url;
      }

      payload.android = {
        notification: {
          imageUrl: url,
        },
      };

      payload.apns = {
        fcmOptions: {
          imageUrl: url,
        },
        fcm_options: {
          image: url,
        },
        payload: {
          aps: {
            'mutable-content': 1,
          },
        },
      };

      payload.webpush = {
        notification: {
          image: url,
        },
      };
    }
  }

  return payload;
}
