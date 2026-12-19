# User schema rollout

Increment the current schema version in [the onboarding policy](../apps/account-backend/src/auth/services/user-schema.ts) when changing the profile schema. Advance the required version to match only when users must complete or review their data again. Keep both versions monotonic and update profile validation and the form for any new requirements.

Keep both `isOnboarded` and `userSchemaVersion` administrator-writable in production Keycloak. Use the `ADMIN_EDIT` unmanaged attribute policy or equivalent attribute-level permissions.

Integrations consume the shared `isOnboarded` boolean. Continue normal token refresh or live-status checks because an issued token keeps its claims after the stored flag changes.
