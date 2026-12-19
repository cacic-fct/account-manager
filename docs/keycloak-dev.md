# Keycloak development realm

Start the local Keycloak instance from this repository:

```bash
docker compose -f docker/docker-compose.keycloak.yml up
```

Keycloak listens on `http://localhost:8080`. The admin console credentials are
`admin` / `admin`.

The `cacic-sso` realm is imported from `docker/keycloak/cacic-sso-realm.json`.
If you change the realm file and Keycloak keeps old data, recreate the
container before starting it again.

Login and incoming M2M tokens require an explicit active result from Keycloak's
introspection endpoint. Configure `cacic-account-manager` as a confidential client
and add an Audience mapper with Included Client Audience `cacic-account-manager`,
Add to access token enabled, and Add to ID token disabled. The browser client's
dedicated mapper and the `cacic-account-manager-audience` M2M scope include this
mapper in the development realm. Keep the existing `cacic-account-manager-audience`
audience for M2M role checks. A separate mapper includes `cacic-event-manager` in
the corresponding M2M scope for Event Manager introspection.

## Development users

All users use the password `1`.

| Email                  | Purpose                                                                  |
| ---------------------- | ------------------------------------------------------------------------ |
| `super-admin@unesp.br` | Super admin in Account Manager and Event Manager.                        |
| `aluno@unesp.br`       | Verified Unesp student, CACiC student entity member, regular app access. |
| `professor@unesp.br`   | Verified Unesp professor with Event Manager access only.                 |
| `externo@gmail.com`    | External user with incomplete onboarding and no app roles.               |

Development client credentials are in the [realm fixture](../docker/keycloak/cacic-sso-realm.json). Configure production secrets separately.

To force Google login in a local production-like test, set:

```bash
KEYCLOAK_LOGIN_IDP_HINT=google
```

## CACiC Voto permissions

In a shared realm, register the Voto browser client `cacic-voto` and its
`access`, `super-admin`, `election-observer`, and `poll#read`, `poll#create`,
`poll#edit`, `poll#delete`, `poll#publish`, and `poll#kiosk` client roles.
Account Manager discovers those roles from Keycloak and can synchronize
scheduled user and group assignments. CACiC Voto reads its effective roles
directly from Keycloak. A scheduled assignment takes effect for Voto once it
has been synchronized and appears in the user's session claims.
