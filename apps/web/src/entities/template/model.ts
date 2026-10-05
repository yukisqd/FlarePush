import type { TemplatePublic, CreateNotificationInput } from '@flare/shared';

/**
 * Maps a saved template onto the notification composer payload shape.
 * The operator still picks target apps at send time; template provides
 * title / body / imageUrl / data only.
 */
export function templateToComposerFields(template: TemplatePublic): {
  title: string;
  body: string;
  imageUrl: string;
  dataEntries: Array<{ key: string; value: string }>;
} {
  return {
    title: template.title,
    body: template.body,
    imageUrl: template.imageUrl || '',
    dataEntries: Object.entries(template.data || {}).map(([key, value]) => ({
      key,
      value,
    })),
  };
}

/**
 * Builds a send-ready notification payload from a template plus operator-selected apps.
 * Validated by CreateNotificationRequestSchema at the call site / composer.
 */
export function templateToNotificationInput(
  template: TemplatePublic,
  appIds: string[]
): CreateNotificationInput {
  return {
    title: template.title,
    body: template.body,
    imageUrl: template.imageUrl || undefined,
    data: template.data || {},
    appIds,
  };
}
