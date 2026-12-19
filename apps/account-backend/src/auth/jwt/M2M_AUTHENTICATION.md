# M2M Authentication For Account Manager gRPC

The M2M gRPC service uses OAuth 2.0 client credentials with Keycloak service-account tokens. Callers authenticate with Keycloak, receive a JWT access token, and send it as `authorization: Bearer <token>` gRPC metadata.

Configure service accounts and audience mappers using [Keycloak M2M Setup](M2M_KEYCLOAK_SETUP.md).

## Contracts Package

Use `@cacic-fct/account-manager-m2m-contracts` in callers for the canonical protobuf contract, role names, setting keys, and shared types.

```bash
bun add @cacic-fct/account-manager-m2m-contracts
```

```ts
import { M2M_PRIVACY_ROLES, M2M_USER_ROLES, PRIVACY_SETTING_TYPES } from '@cacic-fct/account-manager-m2m-contracts';

const requiredRole = M2M_PRIVACY_ROLES.WRITE;
const usersRequiredRole = M2M_USER_ROLES.READ;
const analyticsSetting = PRIVACY_SETTING_TYPES.ANALYTICS_TRACKING;
```

## Requesting A Token

```bash
curl -X POST "https://sso.cacic.com.br/realms/cacic-sso/protocol/openid-connect/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials" \
  -d "client_id=cacic-event-manager-m2m" \
  -d "client_secret=<client-secret>"
```

Decode the returned access token before wiring the API call. It must contain:

```json
{
  "aud": ["cacic-account-manager-audience"],
  "azp": "cacic-event-manager-m2m",
  "preferred_username": "service-account-cacic-event-manager-m2m",
  "resource_access": {
    "cacic-account-manager-audience": {
      "roles": ["privacy:write"]
    }
  }
}
```

## gRPC Calls

```bash
grpcurl \
  -import-path ./node_modules/@cacic-fct/account-manager-m2m-contracts/proto \
  -proto cacic/m2m/account_manager/v1.proto \
  -H "authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{"userId":"USER_ID"}' \
  account-manager:50051 \
  cacic.m2m.account_manager.v1.AccountManagerM2M/GetPrivacySettings
```

```bash
grpcurl \
  -import-path ./node_modules/@cacic-fct/account-manager-m2m-contracts/proto \
  -proto cacic/m2m/account_manager/v1.proto \
  -H "authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{"enrollmentNumbers":["24123456"]}' \
  account-manager:50051 \
  cacic.m2m.account_manager.v1.AccountManagerM2M/LookupUsersByEnrollment
```

## Common Failures

- `401 Unauthorized`: token is missing, invalid, expired, has the wrong issuer, or does not include `KEYCLOAK_M2M_AUDIENCE` in `aud`.
- `403 Forbidden`: token is valid, but caller is not in `KEYCLOAK_M2M_ALLOWED_CLIENTS`, is not a service-account token, or lacks the required role under `resource_access[KEYCLOAK_M2M_AUDIENCE].roles`.
