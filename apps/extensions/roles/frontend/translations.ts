import { defineTranslations } from 'shared';
import { updates } from '../../../../core/frontend/updates/texts.ts';

export default defineTranslations({
  items: {},
  translations: {
    roles: {
      default: 'Role for new users',
      defaultText:
        'Everybody gets it who signs up or is created without a role. Owners always have every permission on their own servers. On servers of others, the permissions of the role are added to the ones the owner gave.',
      none: 'No role',
      saved: 'Saved.',
    },
    updates,
  },
});
